-- Operaciones adicionales sin modificar existencias: cinco flujos persistentes
-- y dos exploradores sobre los lotes/series actuales del catálogo.
create table public.cp_inventory_records (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 kind text not null check(kind in ('location','count_plan','supplier_profile','snapshot','discrepancy')),
 product_id bigint references public.productos(id), warehouse_id uuid references public.almacenes(id), supplier_id uuid references public.cp_business_suppliers(id),
 title text not null check(length(title) between 1 and 160), due_on date,
 status text not null check(status in ('activo','inactivo','pendiente','en_proceso','terminado','cancelado','cerrado')),
 details jsonb not null default '{}'::jsonb check(jsonb_typeof(details)='object'),
 revision integer not null default 1, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.cp_inventory_events (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 record_id uuid not null references public.cp_inventory_records(id), action text not null, message text not null,
 revision integer not null, created_at timestamptz not null default now()
);
create table public.cp_inventory_requests (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 request_id uuid not null, fingerprint text not null, result jsonb not null,
 created_at timestamptz not null default now(), unique(user_id,request_id)
);
do $$ declare t text; begin
 foreach t in array array['cp_inventory_records','cp_inventory_events','cp_inventory_requests'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy %I on public.%I for select to authenticated using(user_id=(select auth.uid()))',t||'_read',t);
  execute format('create index %I on public.%I(user_id,id)',t||'_owner_idx',t);
 end loop;
end $$;
create index cp_inventory_record_kind_idx on public.cp_inventory_records(user_id,kind,due_on);
create index cp_inventory_event_record_idx on public.cp_inventory_events(user_id,record_id,created_at);
create unique index cp_inventory_location_unique on public.cp_inventory_records(user_id,product_id,warehouse_id)
 where kind='location' and status='activo';
create unique index cp_inventory_supplier_unique on public.cp_inventory_records(user_id,product_id,supplier_id)
 where kind='supplier_profile' and status='activo';

create function public.cp_inventory_manage(p_request_id uuid,p_action text,p_id uuid,p_data jsonb,p_revision integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); old public.cp_inventory_records%rowtype; row public.cp_inventory_records%rowtype;
 prior public.cp_inventory_requests%rowtype; fingerprint text; output jsonb; k text; t text; s text;
 pid bigint; wid uuid; sid uuid; due date; payload jsonb; note text; n integer;
begin
 if u is null or p_request_id is null or p_action not in ('save','transition','note') or jsonb_typeof(p_data) is distinct from 'object'
 then raise exception 'Solicitud inválida'; end if;
 fingerprint:=md5(p_action||coalesce(p_id::text,'')||p_data::text||coalesce(p_revision::text,''));
 perform pg_advisory_xact_lock(hashtextextended(u::text||':inventory:'||p_request_id::text,0));
 select * into prior from public.cp_inventory_requests where user_id=u and request_id=p_request_id;
 if found then
  if prior.fingerprint<>fingerprint then raise exception 'Referencia usada con otros datos'; end if;
  return prior.result;
 end if;
 if p_id is not null then
  select * into old from public.cp_inventory_records where id=p_id and user_id=u for update;
  if not found then raise exception 'Registro no disponible'; end if;
  if old.revision is distinct from p_revision then raise exception 'El registro cambió; actualiza antes de guardar'; end if;
 elsif p_action<>'save' then raise exception 'Selecciona un registro'; end if;
 if p_action='save' then
  if p_id is not null and old.kind='snapshot' then raise exception 'Un corte cerrado no se puede editar'; end if;
  k:=p_data->>'kind';t:=btrim(p_data->>'title');pid:=nullif(p_data->>'product_id','')::bigint;
  wid:=nullif(p_data->>'warehouse_id','')::uuid;sid:=nullif(p_data->>'supplier_id','')::uuid;
  due:=nullif(p_data->>'due_on','')::date;payload:=coalesce(p_data->'details','{}'::jsonb);
  if k not in ('location','count_plan','supplier_profile','snapshot','discrepancy') or length(t) not between 1 and 160
    or jsonb_typeof(payload)<>'object' or length(payload::text)>12000 or (select count(*) from jsonb_object_keys(payload))>20
  then raise exception 'Revisa los datos del registro'; end if;
  if p_id is not null and (k is distinct from old.kind or pid is distinct from old.product_id or wid is distinct from old.warehouse_id or sid is distinct from old.supplier_id)
  then raise exception 'El producto y las relaciones no se pueden cambiar; crea otro registro'; end if;
  if pid is not null and not exists(select 1 from public.productos where id=pid and user_id=u) then raise exception 'Producto no disponible'; end if;
  if wid is not null and not exists(select 1 from public.almacenes where id=wid and user_id=u and activo) then raise exception 'Almacén no disponible'; end if;
  if sid is not null and not exists(select 1 from public.cp_business_suppliers where id=sid and user_id=u and active) then raise exception 'Proveedor no disponible'; end if;
  if k='location' then
   if pid is null or wid is null or length(btrim(coalesce(payload->>'code',''))) not between 1 and 80
    or coalesce(payload->>'capacity','')!~'^\d{1,12}(\.\d{1,3})?$' then raise exception 'Indica producto, almacén, ubicación y capacidad'; end if;
  elsif k='count_plan' then
   if pid is null or wid is null or due is null or length(btrim(coalesce(payload->>'assignee',''))) not between 1 and 120
   then raise exception 'Programa producto, almacén, responsable y fecha'; end if;
  elsif k='supplier_profile' then
   if pid is null or sid is null or coalesce(payload->>'lead_days','')!~'^\d{1,3}$'
     or (payload->>'lead_days')::integer not between 1 and 365 or coalesce(payload->>'minimum_order','')!~'^\d{1,12}(\.\d{1,3})?$'
   then raise exception 'Indica producto, proveedor, plazo y pedido mínimo'; end if;
  elsif k='snapshot' then
   if p_id is not null then raise exception 'El corte es inmutable'; end if;
   select count(*) into n from public.productos p left join public.producto_existencias e on e.producto_id=p.id and e.user_id=u
      and (wid is null or e.almacen_id=wid) where p.user_id=u;
   if n>5000 then raise exception 'Más de 5,000 filas; elige un almacén o exporta primero'; end if;
   select jsonb_build_object('rows',coalesce(jsonb_agg(jsonb_build_object('product_id',p.id,'warehouse_id',e.almacen_id,
      'quantity',coalesce(e.cantidad,0),'name',p.nombre,'unit_price',p.precio) order by p.id,e.almacen_id),'[]'::jsonb),
      'scope',case when wid is null then 'Todos los almacenes' else (select nombre from public.almacenes where id=wid and user_id=u) end)
     into payload from public.productos p left join public.producto_existencias e on e.producto_id=p.id and e.user_id=u
       and (wid is null or e.almacen_id=wid) where p.user_id=u;
  elsif k='discrepancy' then
   if pid is null or wid is null or coalesce(payload->>'expected','')!~'^\d{1,12}(\.\d{1,3})?$'
      or coalesce(payload->>'observed','')!~'^\d{1,12}(\.\d{1,3})?$'
      or length(btrim(coalesce(payload->>'reason',''))) not between 3 and 1000
   then raise exception 'Indica cantidades y un motivo de al menos tres caracteres'; end if;
  end if;
  s:=case when k='snapshot' then 'cerrado' when k in ('location','supplier_profile') then 'activo' else 'pendiente' end;
  if p_id is null then
   insert into public.cp_inventory_records(user_id,kind,product_id,warehouse_id,supplier_id,title,due_on,status,details)
   values(u,k,pid,wid,sid,t,due,s,payload) returning * into row;
   note:='Registro creado';
  else
   update public.cp_inventory_records set title=t,due_on=due,details=payload,revision=revision+1,updated_at=now()
   where id=p_id returning * into row;note:='Datos actualizados';
  end if;
 elsif p_action='transition' then
  if old.kind='snapshot' then raise exception 'El corte es inmutable'; end if;
  s:=p_data->>'status';
  if s=old.status or (old.kind in ('location','supplier_profile') and s not in ('activo','inactivo'))
   or (old.kind in ('count_plan','discrepancy') and s not in ('pendiente','en_proceso','terminado','cancelado'))
   or s is null then raise exception 'Estado no permitido'; end if;
  if old.kind='count_plan' and s='terminado' and not exists(
    select 1 from public.cp_cycle_counts c where c.user_id=u and c.product_id=old.product_id and c.warehouse_id=old.warehouse_id and c.created_at>=old.created_at)
  then raise exception 'Registra primero el conteo físico en Planeación'; end if;
  if old.kind='discrepancy' and s='terminado' and length(btrim(coalesce(p_data->>'resolution','')))<3
  then raise exception 'Escribe una resolución de al menos tres caracteres'; end if;
  update public.cp_inventory_records set status=s,
   details=case when old.kind='discrepancy' and s='terminado' then details||jsonb_build_object('resolution',left(p_data->>'resolution',2000)) else details end,
   revision=revision+1,updated_at=now() where id=p_id returning * into row;
  note:='Estado: '||old.status||' → '||s;
 else
  note:=btrim(p_data->>'message');
  if length(note) not between 1 and 2000 then raise exception 'Escribe una nota de hasta 2,000 caracteres'; end if;
  update public.cp_inventory_records set revision=revision+1,updated_at=now() where id=p_id returning * into row;
 end if;
 insert into public.cp_inventory_events(user_id,record_id,action,message,revision) values(u,row.id,p_action,note,row.revision);
 output:=to_jsonb(row);
 insert into public.cp_inventory_requests(user_id,request_id,fingerprint,result) values(u,p_request_id,fingerprint,output);
 return output;
end $$;
revoke all on function public.cp_inventory_manage(uuid,text,uuid,jsonb,integer) from public,anon;
grant execute on function public.cp_inventory_manage(uuid,text,uuid,jsonb,integer) to authenticated;
