-- Operación de Nexora. Sin importes implícitos, cargos automáticos o bajas de usuarios.
create schema if not exists cp_private;
create table cp_private.service_admins(
 user_id uuid primary key references auth.users(id) on delete cascade
);
create table cp_private.service_accounts(
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null unique references auth.users(id),
 business text not null check(length(business) between 2 and 110),
 modality text not null check(modality in ('mensual','unico')),
 amount numeric(12,2) not null check(amount>0),
 paid_until date, paid_once boolean not null default false,
 revision integer not null default 1,
 created_at timestamptz not null default now()
);
create table cp_private.service_events(
 request_id uuid primary key,
 service_id uuid not null references cp_private.service_accounts(id),
 by_user uuid not null, action text not null, payload jsonb not null,
 amount numeric(12,2), reference text, paid_until date, revision integer not null,
 created_at timestamptz not null default now(), unique(service_id,revision)
);
create unique index service_ref_once on cp_private.service_events(service_id,lower(reference)) where reference is not null;
revoke all on cp_private.service_admins,cp_private.service_accounts,cp_private.service_events from public,anon,authenticated;
alter table cp_private.service_admins enable row level security;
alter table cp_private.service_accounts enable row level security;
alter table cp_private.service_events enable row level security;

-- Solo el equipo autorizado en base de datos puede administrar cuentas comerciales.
create function public.cp_service_plan(p_action text default 'mine',p_data jsonb default '{}',p_request uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); today date:=(now() at time zone 'America/Mexico_City')::date;
 admin boolean; item cp_private.service_accounts%rowtype; prior cp_private.service_events%rowtype;
 acct uuid; amount numeric; ref text; day_limit date; business text; rows jsonb;
begin
 if u is null then raise exception 'Inicia sesión'; end if;
 select exists(select 1 from cp_private.service_admins where user_id=u) into admin;
 if p_action='mine' then
  select * into item from cp_private.service_accounts where account_id=u;
  return jsonb_build_object('admin',admin,'today',today,'plan',case when item.id is null then null else to_jsonb(item)-'account_id' end);
 end if;
 if not admin then raise exception 'Acceso reservado a Nexora'; end if;
 if p_action='list' then
  select coalesce(jsonb_agg((to_jsonb(a)-'account_id')||jsonb_build_object('email',b.email,
   'payments',coalesce((select jsonb_agg(jsonb_build_object('date',e.created_at,'amount',e.amount,'reference',e.reference,'paid_until',e.paid_until) order by e.revision desc) from cp_private.service_events e where e.service_id=a.id and e.action='payment'),'[]'::jsonb)) order by a.created_at desc),'[]'::jsonb)
  into rows from cp_private.service_accounts a join auth.users b on a.account_id=b.id;
  return jsonb_build_object('today',today,'rows',rows);
 end if;
 if p_request is null or p_action is null or p_action not in ('create','payment') or jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text)>1500 then raise exception 'Solicitud inválida'; end if;
 perform pg_advisory_xact_lock(hashtextextended('service.'||p_request::text,0));
 select * into prior from cp_private.service_events where request_id=p_request;
 if found then
  if prior.payload<>p_data or prior.action<>p_action or prior.by_user<>u then raise exception 'Solicitud ya utilizada'; end if;
  return jsonb_build_object('id',prior.service_id,'revision',prior.revision);
 end if;
 if p_action='create' then
  business:=btrim(p_data->>'business');
  if coalesce(length(business),0) not between 2 and 110 or coalesce(p_data->>'modality','') not in ('mensual','unico')
   or coalesce(p_data->>'amount','') !~ '^[0-9]{1,10}([.][0-9]{1,2})?$' or (p_data->>'amount')::numeric<=0 then raise exception 'Revisa nombre, modalidad e importe en pesos'; end if;
  select id into acct from auth.users where lower(email)=lower(btrim(p_data->>'email')) and email_confirmed_at is not null and deleted_at is null;
  if acct is null then raise exception 'Se requiere una cuenta de Core Point existente con correo confirmado'; end if;
  if exists(select 1 from cp_private.service_accounts where account_id=acct) then raise exception 'Esta cuenta ya tiene un plan'; end if;
  insert into cp_private.service_accounts(account_id,business,modality,amount)
   values(acct,business,p_data->>'modality',(p_data->>'amount')::numeric) returning * into item;
 else
  select * into item from cp_private.service_accounts where id=(p_data->>'id')::uuid for update;
  if not found or item.revision is distinct from (p_data->>'revision')::integer then raise exception 'Actualiza y revisa los últimos pagos'; end if;
  if item.paid_once then raise exception 'El pago único ya está registrado'; end if;
  ref:=btrim(p_data->>'reference');
  if coalesce(length(ref),0) not between 3 and 80 then raise exception 'Indica la referencia del pago'; end if;
  if exists(select 1 from cp_private.service_events where service_id=item.id and lower(reference)=lower(ref)) then raise exception 'Referencia ya utilizada'; end if;
  if item.modality='mensual' then
   day_limit:=(greatest(today,item.paid_until+1)+interval '1 month')::date-1;
  end if;
  amount:=item.amount;
  update cp_private.service_accounts set paid_until=day_limit,paid_once=(modality='unico'),revision=revision+1 where id=item.id returning * into item;
 end if;
 insert into cp_private.service_events(request_id,service_id,by_user,action,payload,amount,reference,paid_until,revision)
  values(p_request,item.id,u,p_action,p_data,amount,ref,day_limit,item.revision);
 return jsonb_build_object('id',item.id,'revision',item.revision);
end $$;
revoke all on function public.cp_service_plan(text,jsonb,uuid) from public,anon;
grant execute on function public.cp_service_plan(text,jsonb,uuid) to authenticated;
