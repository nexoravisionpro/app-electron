-- El alta comercial se limita a mensualidades. Nunca se asignan administradores por registro.
alter table cp_private.service_accounts add constraint service_monthly_only check (modality='mensual') not valid;
alter table cp_private.service_accounts validate constraint service_monthly_only;

-- Solo para el propietario de la base de datos, desde el editor SQL de Supabase.
create function cp_private.set_service_admin(p_email text,p_grant boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare selected uuid;
begin
 if p_grant is null then raise exception 'Especifica alta o revocación'; end if;
 select id into strict selected from auth.users where lower(email)=lower(btrim(p_email)) and email_confirmed_at is not null and deleted_at is null;
 if p_grant then
  insert into cp_private.service_admins(user_id) values(selected) on conflict do nothing;
  return 'Administrador comercial habilitado';
 end if;
 delete from cp_private.service_admins where user_id=selected;
 return 'Acceso comercial revocado';
exception when no_data_found then raise exception 'No existe una cuenta confirmada para este correo';
end $$;
revoke all on function cp_private.set_service_admin(text,boolean) from public,anon,authenticated;
