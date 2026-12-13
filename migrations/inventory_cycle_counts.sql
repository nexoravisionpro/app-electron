create table if not exists public.cp_cycle_counts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null,
 payload_hash text not null,
 product_id bigint not null references public.productos(id),
 warehouse_id uuid not null references public.almacenes(id),
 expected_quantity numeric(15,3) not null,
 counted_quantity numeric(15,3) not null,
 variance numeric(15,3) not null,
 reason text not null,
 adjustment_id uuid not null references public.cp_stock_adjustments(id),
 created_at timestamptz not null default now(),
 unique(user_id, request_id),
 constraint cp_cycle_counts_reason_check check(length(trim(reason)) between 3 and 500)
);
create index if not exists cp_cycle_counts_user_date_idx on public.cp_cycle_counts(user_id, created_at desc);
alter table public.cp_cycle_counts enable row level security;
create policy cp_cycle_counts_read on public.cp_cycle_counts for select to authenticated using (user_id=(select auth.uid()));

create or replace function public.cp_cycle_count_once(p_request_id uuid,p_product_id bigint,p_warehouse_id uuid,
 p_expected_name text,p_new_name text,p_expected_stock jsonb,p_counted numeric,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); old_count numeric; total numeric; prev public.cp_cycle_counts%rowtype;
 v_hash text; adjusted uuid; new_id uuid; actual_name text;
begin
 if u is null or p_request_id is null or p_product_id is null or p_warehouse_id is null
  or p_expected_name is null or p_new_name is null or jsonb_typeof(p_expected_stock) is distinct from 'object'
  or p_counted is null or p_counted<0 or p_counted>999999999999.999 or round(p_counted,3)<>p_counted
  or length(trim(coalesce(p_reason,''))) not between 3 and 500 then raise exception 'Datos del conteo inválidos';end if;
 v_hash:=md5(jsonb_build_object('product',p_product_id,'warehouse',p_warehouse_id,'old_name',p_expected_name,
    'new_name',p_new_name,'stock',p_expected_stock,'counted',p_counted,'reason',p_reason)::text);
 perform pg_advisory_xact_lock(hashtextextended(u::text||':count:'||p_request_id::text,0));
 select * into prev from public.cp_cycle_counts where user_id=u and request_id=p_request_id;
 if found then
  if v_hash<>prev.payload_hash then raise exception 'Referencia de conteo usada con otros datos';end if;
  return jsonb_build_object('id',prev.id,'adjustment_id',prev.adjustment_id);
 end if;
 select nombre into actual_name from public.productos where id=p_product_id and user_id=u;
 if not found or actual_name like '%{pzm:i}%' or actual_name like '%{lts:%' then raise exception 'Producto no disponible para conteo simple';end if;
 if not exists(select 1 from public.almacenes where id=p_warehouse_id and user_id=u and activo) then raise exception 'Almacén no disponible';end if;
 old_count:=coalesce((p_expected_stock->>p_warehouse_id::text)::numeric,0);
 select coalesce(sum(value::numeric),0)-old_count+p_counted into total from jsonb_each_text(p_expected_stock);
 adjusted:=public.cp_adjust_stock_once(p_request_id,p_product_id,p_expected_name,p_new_name,p_expected_stock,
   jsonb_build_array(jsonb_build_object('almacen_id',p_warehouse_id,'cantidad',p_counted)),total);
 insert into public.cp_cycle_counts(user_id,request_id,payload_hash,product_id,warehouse_id,expected_quantity,counted_quantity,variance,reason,adjustment_id)
 values(u,p_request_id,v_hash,p_product_id,p_warehouse_id,old_count,p_counted,p_counted-old_count,trim(p_reason),adjusted)
 returning id into new_id;
 update public.kardex set documento_tipo='conteo',documento_id=new_id::text,documento='Conteo físico',observaciones=left(trim(p_reason),500)
 where user_id=u and documento_tipo='ajuste' and documento_id=adjusted::text;
 return jsonb_build_object('id',new_id,'adjustment_id',adjusted);
end $$;
revoke all on function public.cp_cycle_count_once(uuid,bigint,uuid,text,text,jsonb,numeric,text) from public;
grant execute on function public.cp_cycle_count_once(uuid,bigint,uuid,text,text,jsonb,numeric,text) to authenticated;
