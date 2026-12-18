-- Dieciocho flujos operativos de Core Point. Las escrituras pasan por una RPC con revisión e idempotencia.
create table public.cp_work_records (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 kind text not null check (kind in ('prospectos','segmentos','cuentas_clave','renovaciones','referidos','visitas','objeciones','encuestas','secuencias','proyectos','ordenes_trabajo','entregas','calidad','solicitudes','aprobaciones','incidencias','procedimientos','mantenimiento')),
 title text not null check (length(title) between 1 and 160), party text not null default '', contact text not null default '',
 owner_name text not null default '', due_on date, priority text not null default 'normal' check(priority in ('baja','normal','alta','urgente')),
 status text not null default 'pendiente' check(status in ('pendiente','en_proceso','en_espera','terminado','cancelado')),
 description text not null default '', reference text not null default '', details jsonb not null default '{}'::jsonb check(jsonb_typeof(details)='object'),
 revision integer not null default 1, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.cp_work_events (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), record_id uuid not null references public.cp_work_records(id),
 action text not null, message text not null, revision integer not null, created_at timestamptz not null default now()
);
create table public.cp_work_requests (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), request_id uuid not null,
 fingerprint text not null, result jsonb not null, created_at timestamptz not null default now(), unique(user_id,request_id)
);
do $$ declare t text; begin
 foreach t in array array['cp_work_records','cp_work_events','cp_work_requests'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy %I on public.%I for select to authenticated using (user_id=(select auth.uid()))',t||'_owner_read',t);
  execute format('create index %I on public.%I(user_id,id)',t||'_owner_idx',t);
 end loop;
end $$;
create index cp_work_records_kind_date_idx on public.cp_work_records(user_id,kind,due_on);
create index cp_work_events_record_idx on public.cp_work_events(user_id,record_id,created_at);

create function public.cp_work_manage(p_request_id uuid,p_action text,p_record_id uuid,p_data jsonb,p_expected_revision integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_old public.cp_work_records%rowtype; v_new public.cp_work_records%rowtype;
 v_prior public.cp_work_requests%rowtype; v_hash text; v_result jsonb; v_title text; v_status text; v_note text;
begin
 if v_user is null or p_request_id is null or p_action not in ('save','transition','note') or p_data is null or jsonb_typeof(p_data)<>'object' then raise exception 'Solicitud inválida'; end if;
 v_hash := md5(p_action||coalesce(p_record_id::text,'')||p_data::text||coalesce(p_expected_revision::text,''));
 select * into v_prior from public.cp_work_requests where user_id=v_user and request_id=p_request_id;
 if found then if v_prior.fingerprint<>v_hash then raise exception 'Identificador de solicitud reutilizado'; end if; return v_prior.result; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text||p_request_id::text,0));
 select * into v_prior from public.cp_work_requests where user_id=v_user and request_id=p_request_id;
 if found then if v_prior.fingerprint<>v_hash then raise exception 'Identificador de solicitud reutilizado'; end if; return v_prior.result; end if;
 if p_record_id is not null then
  select * into v_old from public.cp_work_records where id=p_record_id and user_id=v_user for update;
  if not found then raise exception 'Registro no disponible'; end if;
  if p_expected_revision is distinct from v_old.revision then raise exception 'El registro cambió; recarga antes de guardar'; end if;
 elsif p_action<>'save' then raise exception 'Selecciona un registro'; end if;
 if length(p_data::text)>20000 or jsonb_typeof(coalesce(p_data->'details','{}'::jsonb))<>'object' or (select count(*) from jsonb_object_keys(coalesce(p_data->'details','{}'::jsonb)))>24 then raise exception 'Datos exceden el límite'; end if;
 if p_action='save' then
  v_title := btrim(p_data->>'title');
  if length(v_title) not between 1 and 160 or length(coalesce(p_data->>'description',''))>6000 then raise exception 'Revisa título y descripción'; end if;
  if p_record_id is null then
   insert into public.cp_work_records(user_id,kind,title,party,contact,owner_name,due_on,priority,description,reference,details)
   values(v_user,p_data->>'kind',v_title,left(coalesce(p_data->>'party',''),160),left(coalesce(p_data->>'contact',''),160),left(coalesce(p_data->>'owner_name',''),120),nullif(p_data->>'due_on','')::date,coalesce(p_data->>'priority','normal'),coalesce(p_data->>'description',''),left(coalesce(p_data->>'reference',''),120),coalesce(p_data->'details','{}'::jsonb)) returning * into v_new;
  else
   if p_data->>'kind' is distinct from v_old.kind then raise exception 'No se puede mover el registro entre módulos'; end if;
   update public.cp_work_records set title=v_title,party=left(coalesce(p_data->>'party',''),160),contact=left(coalesce(p_data->>'contact',''),160),owner_name=left(coalesce(p_data->>'owner_name',''),120),due_on=nullif(p_data->>'due_on','')::date,priority=coalesce(p_data->>'priority','normal'),description=coalesce(p_data->>'description',''),reference=left(coalesce(p_data->>'reference',''),120),details=coalesce(p_data->'details','{}'::jsonb),revision=revision+1,updated_at=now()
   where id=p_record_id returning * into v_new;
  end if;
  v_note:=case when p_record_id is null then 'Registro creado' else 'Datos actualizados' end;
 elsif p_action='transition' then
  v_status:=p_data->>'status';
  if v_status not in ('pendiente','en_proceso','en_espera','terminado','cancelado') or v_status=v_old.status then raise exception 'Estado inválido'; end if;
  if v_old.status in ('terminado','cancelado') and v_status not in ('pendiente','en_proceso') then raise exception 'Reabre el registro antes'; end if;
  update public.cp_work_records set status=v_status,revision=revision+1,updated_at=now() where id=p_record_id returning * into v_new;
  v_note:='Estado: '||v_old.status||' → '||v_status;
 else
  v_note:=btrim(p_data->>'message');
  if length(v_note) not between 1 and 2000 then raise exception 'Escribe una nota de hasta 2,000 caracteres'; end if;
  update public.cp_work_records set revision=revision+1,updated_at=now() where id=p_record_id returning * into v_new;
 end if;
 insert into public.cp_work_events(user_id,record_id,action,message,revision) values(v_user,v_new.id,p_action,v_note,v_new.revision);
 v_result:=to_jsonb(v_new);
 insert into public.cp_work_requests(user_id,request_id,fingerprint,result) values(v_user,p_request_id,v_hash,v_result);
 return v_result;
end $$;
revoke all on function public.cp_work_manage(uuid,text,uuid,jsonb,integer) from public,anon;
grant execute on function public.cp_work_manage(uuid,text,uuid,jsonb,integer) to authenticated;
