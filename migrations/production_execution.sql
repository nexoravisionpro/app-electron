alter table public.cp_production_plans drop constraint if exists cp_production_plans_status_check;
alter table public.cp_production_plans add constraint cp_production_plans_status_check check(status in ('planeada','cancelada','terminada'));
alter table public.cp_production_plans add column if not exists warehouse_id uuid references public.almacenes(id);
alter table public.cp_production_plans add column if not exists finished_at timestamptz;

create or replace function public.cp_finish_production(p_request_id uuid,p_plan_id uuid,p_warehouse_id uuid,p_adjustments jsonb,p_expected_user uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  u uuid:=auth.uid();plan public.cp_production_plans%rowtype;recipe public.cp_production_recipes%rowtype;
  component jsonb; adjustment jsonb;old_name text;pid bigint;need numeric;before_qty numeric;after_qty numeric;
  total numeric;old_stock jsonb;fingerprint text;prior public.cp_planning_requests%rowtype;
  all_products bigint[]:=array[]::bigint[];kind text;result_id uuid;output jsonb;
begin
  if u is null or u is distinct from p_expected_user or p_request_id is null or p_plan_id is null or p_warehouse_id is null
    or jsonb_typeof(p_adjustments) is distinct from 'array' or jsonb_array_length(p_adjustments) not between 2 and 101
    or octet_length(p_adjustments::text)>100000 then raise exception 'Datos de fabricación inválidos';end if;
  fingerprint:=md5(jsonb_build_object('plan',p_plan_id,'warehouse',p_warehouse_id,'adjustments',p_adjustments)::text);
  perform pg_advisory_xact_lock(hashtextextended(u::text||':planning:'||p_request_id::text,0));
  select * into prior from public.cp_planning_requests where user_id=u and request_id=p_request_id;
  if found then
    if prior.fingerprint<>fingerprint then raise exception 'Referencia usada con otra fabricación';end if;
    return prior.result;
  end if;
  select * into plan from public.cp_production_plans where id=p_plan_id and user_id=u for update;
  if not found or plan.status<>'planeada' then raise exception 'El plan no está disponible';end if;
  select * into recipe from public.cp_production_recipes where id=plan.recipe_id and user_id=u;
  if not found or not recipe.active then raise exception 'La receta no está activa';end if;
  if not exists(select 1 from public.almacenes where id=p_warehouse_id and user_id=u and activo)then raise exception 'Almacén no disponible';end if;
  if jsonb_array_length(p_adjustments)<>jsonb_array_length(recipe.components)+1 then raise exception 'Faltan materiales';end if;
  all_products:=array_append(all_products,recipe.product_id);
  for component in select value from jsonb_array_elements(recipe.components) loop
    all_products:=array_append(all_products,(component->>'product_id')::bigint);
  end loop;
  -- Adquirir los bloqueos de todos los productos en orden antes de modificar el primero.
  for pid in select unnest(all_products) order by 1 loop
    perform pg_advisory_xact_lock(hashtextextended(u::text||':stock:'||pid::text,0));
    perform 1 from public.productos where id=pid and user_id=u for update;
    if not found then raise exception 'Producto inexistente';end if;
  end loop;
  for pid in select unnest(all_products) order by 1 loop
    select value into adjustment from jsonb_array_elements(p_adjustments) where (value->>'product_id')::bigint=pid;
    if adjustment is null then raise exception 'Falta un producto';end if;
    if (select count(*) from jsonb_array_elements(p_adjustments) where (value->>'product_id')::bigint=pid)<>1 then raise exception 'Producto duplicado';end if;
    select nombre into old_name from public.productos where id=pid and user_id=u;
    if old_name like '%{pzm:i}%' or old_name like '%{lts:%' then raise exception 'El producto requiere control individual por serie o lote';end if;
    old_stock:=adjustment->'expected_stock';
    if jsonb_typeof(old_stock) is distinct from 'object' or adjustment->>'expected_name' is distinct from old_name then raise exception 'El catálogo cambió; actualiza la producción';end if;
    before_qty:=coalesce((old_stock->>p_warehouse_id::text)::numeric,0);
    if pid=recipe.product_id then need:=plan.quantity;kind:='terminado';
    else
      select (value->>'quantity')::numeric*plan.quantity into need from jsonb_array_elements(recipe.components)
       where (value->>'product_id')::bigint=pid;
      need:=-need;kind:='consumo';
    end if;
    after_qty:=before_qty+need;
    if after_qty<0 or round(after_qty,3)<>after_qty then raise exception 'Material insuficiente o cantidad con más de tres decimales';end if;
    select coalesce(sum(value::numeric),0)+need into total from jsonb_each_text(old_stock);
    result_id:=public.cp_adjust_stock_once(md5(p_plan_id::text||':'||pid::text)::uuid,pid,old_name,adjustment->>'new_name',old_stock,
      jsonb_build_array(jsonb_build_object('almacen_id',p_warehouse_id,'cantidad',after_qty)),total);
    update public.kardex set documento_tipo='produccion',documento_id=p_plan_id::text,
      documento='Plan de producción '||recipe.name,observaciones=kind
      where user_id=u and documento_tipo='ajuste' and documento_id=result_id::text;
  end loop;
  update public.cp_production_plans set status='terminada',finished_at=now(),warehouse_id=p_warehouse_id,revision=revision+1,updated_at=now() where id=p_plan_id and user_id=u;
  output:=jsonb_build_object('id',p_plan_id,'status','terminada');
  insert into public.cp_planning_requests(user_id,request_id,fingerprint,result) values(u,p_request_id,fingerprint,output);
  return output;
end $$;
revoke all on function public.cp_finish_production(uuid,uuid,uuid,jsonb,uuid) from public;
grant execute on function public.cp_finish_production(uuid,uuid,uuid,jsonb,uuid) to authenticated;
