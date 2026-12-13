create table if not exists public.cp_fixed_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'Equipo',
  acquired_on date not null,
  cost numeric(14,2) not null check (cost > 0),
  salvage numeric(14,2) not null default 0 check (salvage >= 0 and salvage < cost),
  useful_months integer not null check (useful_months between 1 and 600),
  location text not null default '',
  serial text not null default '',
  notes text not null default '',
  service_due_on date,
  service_notes text not null default '',
  status text not null default 'activo' check (status in ('activo','retirado')),
  retired_on date,
  revision integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cp_fixed_assets_name_check check (length(trim(name)) between 1 and 200),
  constraint cp_fixed_assets_notes_check check (length(notes) <= 4000)
);
create index if not exists cp_fixed_assets_user_idx on public.cp_fixed_assets(user_id, status, service_due_on);
alter table public.cp_fixed_assets enable row level security;
create policy cp_fixed_assets_read on public.cp_fixed_assets for select to authenticated using (user_id = (select auth.uid()));

create table if not exists public.cp_production_recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id bigint not null references public.productos(id),
  name text not null,
  components jsonb not null,
  notes text not null default '',
  active boolean not null default true,
  revision integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cp_production_recipes_name_check check (length(trim(name)) between 1 and 200),
  constraint cp_production_recipes_components_check check (jsonb_typeof(components) = 'array' and jsonb_array_length(components) between 1 and 100)
);
create index if not exists cp_production_recipes_user_idx on public.cp_production_recipes(user_id, product_id);
alter table public.cp_production_recipes enable row level security;
create policy cp_production_recipes_read on public.cp_production_recipes for select to authenticated using (user_id = (select auth.uid()));

create table if not exists public.cp_production_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recipe_id uuid not null references public.cp_production_recipes(id),
  quantity numeric(14,3) not null check (quantity > 0),
  due_on date,
  status text not null default 'planeada' check(status in ('planeada','cancelada')),
  notes text not null default '',
  revision integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cp_production_plans_user_idx on public.cp_production_plans(user_id, status, due_on);
alter table public.cp_production_plans enable row level security;
create policy cp_production_plans_read on public.cp_production_plans for select to authenticated using (user_id = (select auth.uid()));

create table if not exists public.cp_planning_requests (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  fingerprint text not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key(user_id, request_id)
);
alter table public.cp_planning_requests enable row level security;

create or replace function public.cp_planning_manage(p_request_id uuid, p_action text, p_entity_id uuid, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid(); prior public.cp_planning_requests%rowtype;
  fingerprint text; result jsonb; rev integer; item jsonb; pid bigint;
  target bigint; v_components jsonb := '[]'::jsonb; seen bigint[] := '{}'::bigint[];
  current_recipe public.cp_production_recipes%rowtype;
  current_plan public.cp_production_plans%rowtype;
begin
  if u is null or p_request_id is null or p_entity_id is null or p_action is null or jsonb_typeof(p_data) is distinct from 'object'
     or octet_length(p_data::text) > 50000 or p_data->>'expected_user' is distinct from u::text then
    raise exception 'Sesión o datos inválidos';
  end if;
  fingerprint := md5(jsonb_build_object('action',p_action,'id',p_entity_id,'data',p_data)::text);
  perform pg_advisory_xact_lock(hashtextextended(u::text || ':planning:' || p_request_id::text, 0));
  select * into prior from public.cp_planning_requests where user_id=u and request_id=p_request_id;
  if found then
    if prior.fingerprint <> fingerprint then raise exception 'Referencia utilizada con otros datos'; end if;
    return prior.result;
  end if;
  rev := nullif(p_data->>'revision','')::integer;
  if p_action = 'asset.save' then
    if nullif(trim(p_data->>'name'),'') is null or length(p_data->>'name')>200
       or (p_data->>'cost')::numeric <= 0 or (p_data->>'cost')::numeric > 999999999999.99
       or (p_data->>'salvage')::numeric < 0 or (p_data->>'salvage')::numeric >= (p_data->>'cost')::numeric
       or (p_data->>'useful_months')::integer not between 1 and 600
       or length(coalesce(p_data->>'notes',''))>4000 then raise exception 'Datos de activo inválidos'; end if;
    perform 1 from public.cp_fixed_assets where id=p_entity_id and user_id=u for update;
    if found then
      update public.cp_fixed_assets set name=trim(p_data->>'name'),category=coalesce(p_data->>'category','Equipo'),
        acquired_on=(p_data->>'acquired_on')::date,cost=(p_data->>'cost')::numeric,salvage=(p_data->>'salvage')::numeric,
        useful_months=(p_data->>'useful_months')::integer,location=coalesce(p_data->>'location',''),serial=coalesce(p_data->>'serial',''),
        notes=coalesce(p_data->>'notes',''),service_due_on=nullif(p_data->>'service_due_on','')::date,
        service_notes=coalesce(p_data->>'service_notes',''),revision=revision+1,updated_at=now()
      where id=p_entity_id and user_id=u and revision=rev and status='activo';
      if not found then raise exception 'El activo cambió o ya fue retirado'; end if;
    else
      if rev is not null then raise exception 'Activo inexistente'; end if;
      insert into public.cp_fixed_assets(id,user_id,name,category,acquired_on,cost,salvage,useful_months,location,serial,notes,service_due_on,service_notes)
      values(p_entity_id,u,trim(p_data->>'name'),coalesce(p_data->>'category','Equipo'),(p_data->>'acquired_on')::date,
      (p_data->>'cost')::numeric,(p_data->>'salvage')::numeric,(p_data->>'useful_months')::integer,
      coalesce(p_data->>'location',''),coalesce(p_data->>'serial',''),coalesce(p_data->>'notes',''),
      nullif(p_data->>'service_due_on','')::date,coalesce(p_data->>'service_notes',''));
    end if;
  elsif p_action='asset.retire' then
    if nullif(trim(p_data->>'reason'),'') is null then raise exception 'Indica el motivo del retiro'; end if;
    update public.cp_fixed_assets set status='retirado',retired_on=current_date,
      notes=left(notes || E'\nRetiro: ' || trim(p_data->>'reason'),4000),revision=revision+1,updated_at=now()
      where id=p_entity_id and user_id=u and revision=rev and status='activo';
    if not found then raise exception 'Activo cambiado o retirado'; end if;
  elsif p_action='recipe.save' then
    target := (p_data->>'product_id')::bigint;
    if nullif(trim(p_data->>'name'),'') is null or length(p_data->>'name')>200
       or not exists(select 1 from public.productos where id=target and user_id=u)
       or jsonb_typeof(p_data->'components') is distinct from 'array'
       or jsonb_array_length(p_data->'components') not between 1 and 100 then raise exception 'Receta inválida'; end if;
    for item in select value from jsonb_array_elements(p_data->'components') loop
      pid := (item->>'product_id')::bigint;
      if pid is null or pid=target or pid=any(seen)
         or not exists(select 1 from public.productos where id=pid and user_id=u)
         or (item->>'quantity')::numeric <= 0 or (item->>'quantity')::numeric > 1000000
         or round((item->>'quantity')::numeric,3) <> (item->>'quantity')::numeric then raise exception 'Material o cantidad inválida'; end if;
      seen := array_append(seen,pid);
      v_components := v_components || jsonb_build_array(jsonb_build_object('product_id',pid,'quantity',(item->>'quantity')::numeric));
    end loop;
    select * into current_recipe from public.cp_production_recipes where id=p_entity_id and user_id=u for update;
    if found then
      if current_recipe.revision is distinct from rev then raise exception 'La receta cambió'; end if;
      update public.cp_production_recipes set product_id=target,name=trim(p_data->>'name'),components=v_components,
       notes=coalesce(p_data->>'notes',''),active=coalesce((p_data->>'active')::boolean,true),revision=revision+1,updated_at=now()
       where id=p_entity_id and user_id=u;
    else
      if rev is not null then raise exception 'Receta inexistente'; end if;
      insert into public.cp_production_recipes(id,user_id,product_id,name,components,notes)
      values(p_entity_id,u,target,trim(p_data->>'name'),v_components,coalesce(p_data->>'notes',''));
    end if;
  elsif p_action='plan.create' then
    if rev is not null or (p_data->>'quantity')::numeric<=0 or (p_data->>'quantity')::numeric>1000000
       or round((p_data->>'quantity')::numeric,3)<>(p_data->>'quantity')::numeric then raise exception 'Cantidad inválida'; end if;
    select * into current_recipe from public.cp_production_recipes where id=(p_data->>'recipe_id')::uuid and user_id=u and active;
    if not found then raise exception 'Receta inexistente'; end if;
    insert into public.cp_production_plans(id,user_id,recipe_id,quantity,due_on,notes)
      values(p_entity_id,u,current_recipe.id,(p_data->>'quantity')::numeric,nullif(p_data->>'due_on','')::date,coalesce(p_data->>'notes',''));
  elsif p_action='plan.cancel' then
    select * into current_plan from public.cp_production_plans where id=p_entity_id and user_id=u for update;
    if not found or current_plan.revision is distinct from rev or current_plan.status<>'planeada' then raise exception 'Plan cambiado o cancelado'; end if;
    update public.cp_production_plans set status='cancelada',revision=revision+1,updated_at=now() where id=p_entity_id and user_id=u;
  else raise exception 'Acción desconocida';
  end if;
  result := jsonb_build_object('id',p_entity_id);
  insert into public.cp_planning_requests(user_id,request_id,fingerprint,result) values(u,p_request_id,fingerprint,result);
  return result;
end $$;
revoke all on function public.cp_planning_manage(uuid,text,uuid,jsonb) from public;
grant execute on function public.cp_planning_manage(uuid,text,uuid,jsonb) to authenticated;
