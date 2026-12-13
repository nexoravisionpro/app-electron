create table if not exists public.cp_service_messages (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 case_id uuid not null references public.cp_service_cases(id) on delete cascade,
 channel text not null check(channel in ('correo','whatsapp','telefono','presencial','redes','otro')),
 direction text not null check(direction in ('saliente','entrante','nota')),
 recipient text not null default '',
 body text not null check(length(trim(body)) between 1 and 4000),
 state text not null check(state in ('preparado','registrado','confirmado')),
 created_at timestamptz not null default now(),
 confirmed_at timestamptz
);
create index if not exists cp_service_messages_case_idx on public.cp_service_messages(user_id,case_id,created_at desc);
alter table public.cp_service_messages enable row level security;
create policy cp_service_messages_read on public.cp_service_messages for select to authenticated using(user_id=(select auth.uid()));
grant select on public.cp_service_messages to authenticated;

create or replace function public.cp_service_message_manage(p_id uuid,p_case_id uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); old public.cp_service_messages%rowtype; c text; d text; s text; r text; b text;
begin
 if u is null or p_id is null or p_case_id is null or not exists(select 1 from public.cp_service_cases where id=p_case_id and user_id=u) then raise exception 'Caso no disponible';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text||':service:'||p_id::text,0));
 if p_action='create' then
  c:=p_data->>'channel';d:=p_data->>'direction';r:=trim(coalesce(p_data->>'recipient',''));b:=trim(coalesce(p_data->>'body',''));
  s:=case when d='saliente' and c in ('correo','whatsapp') then 'preparado' else 'registrado' end;
  if c not in ('correo','whatsapp','telefono','presencial','redes','otro') or d not in ('saliente','entrante','nota') or length(b) not between 1 and 4000 or length(r)>254 then raise exception 'Mensaje inválido';end if;
  select * into old from public.cp_service_messages where id=p_id and user_id=u;
  if found then
   if old.case_id is distinct from p_case_id or old.channel is distinct from c or old.direction is distinct from d or old.recipient is distinct from r or old.body is distinct from b then raise exception 'Referencia usada con otro mensaje';end if;
  else
   insert into public.cp_service_messages(id,user_id,case_id,channel,direction,recipient,body,state) values(p_id,u,p_case_id,c,d,r,b,s);
  end if;
 elsif p_action='confirm' then
  update public.cp_service_messages set state='confirmado',confirmed_at=now() where id=p_id and case_id=p_case_id and user_id=u and state='preparado';
  if not found and not exists(select 1 from public.cp_service_messages where id=p_id and case_id=p_case_id and user_id=u and state='confirmado') then raise exception 'Mensaje no disponible para confirmar';end if;
 else raise exception 'Acción desconocida';end if;
 return jsonb_build_object('id',p_id);
end $$;
revoke all on function public.cp_service_message_manage(uuid,uuid,text,jsonb) from public;
grant execute on function public.cp_service_message_manage(uuid,uuid,text,jsonb) to authenticated;

-- Supabase puede conceder privilegios por defecto al esquema public; restringirlos explícitamente.
revoke all on public.cp_service_messages from public, anon, authenticated;
grant select on public.cp_service_messages to authenticated;
revoke all on function public.cp_service_message_manage(uuid,uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.cp_service_message_manage(uuid,uuid,text,jsonb) to authenticated;
