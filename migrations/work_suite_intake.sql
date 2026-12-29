-- Una sola transacción para el expediente y sus pasos. Se conservan los RPC anteriores.
create or replace function public.cp_work_intake(
 p_request_id uuid,p_action text,p_record_id uuid,p_data jsonb,p_expected_revision integer
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 v_keys text[]; k text; v_value text; v_row jsonb; v_old jsonb := '{}'::jsonb;
 v_user uuid := auth.uid(); v_replay boolean;
begin
 if v_user is null or p_request_id is null or p_action is distinct from 'save'
  or jsonb_typeof(p_data->'steps') is distinct from 'object'
  or jsonb_typeof(p_data->'details') is distinct from 'object'
 then raise exception 'Solicitud de captura inválida'; end if;
 v_keys:=case (p_data->>'kind')
  when 'pedidos_clientes' then array['sku','quantity','unit_price','delivery_on','picker','picked_qty','dispatch_ref','delivery_proof']
  when 'reposicion' then array['sku','minimum','observed','suggested','supplier','promised_on','approval_ref','receipt_ref']
  when 'devoluciones_operativas' then array['sale_ref','sku','quantity','reason','inspection','decision','resolution','closure_ref']
  when 'rutas_reparto' then array['origin','destination','driver','vehicle','departure_on','load_ref','arrival_on','proof']
  when 'lotes_calidad' then array['lot','standard','sample_size','result','evidence','corrective','reviewer','disposition']
  when 'turnos_produccion' then array['line','product','target_qty','staff','started_on','actual_qty','scrap_qty','close_ref']
  when 'seguimiento_servicio' then array['ticket_ref','channel','severity','agent','response_on','diagnosis','solution','closure_ref']
  else null end;

 if v_keys is null or not ((p_data->'steps') ?& v_keys) or (p_data->'steps') - v_keys <> '{}'::jsonb then
  raise exception 'Pasos incorrectos para este módulo';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text||p_request_id::text,0));
 select exists(select 1 from public.cp_work_requests where user_id=v_user and request_id=p_request_id) into v_replay;
 if not v_replay then
  if p_record_id is not null then
   select details into v_old from public.cp_work_records
    where id=p_record_id and user_id=v_user and revision=p_expected_revision and kind=p_data->>'kind';
   if not found then raise exception 'El expediente cambió. Actualiza antes de guardar.'; end if;
  end if;
  foreach k in array v_keys loop
   if (v_old->k) is distinct from (p_data->'details'->k) then
    raise exception 'Se requiere la versión original de cada paso';
   end if;
  end loop;
 end if;
 -- El identificador y el contenido completo se validan incluso en un reintento.
 v_row:=public.cp_work_manage(p_request_id,p_action,p_record_id,p_data,p_expected_revision);
 if v_replay then
  return (select to_jsonb(r) from public.cp_work_records r where r.id=(v_row->>'id')::uuid and r.user_id=v_user);
 end if;
 foreach k in array v_keys loop
  v_value:=btrim(coalesce(p_data->'steps'->>k,''));
  if v_value=coalesce(v_row->'details'->>k,'') then continue; end if;
  if k='suggested' and nullif(v_row->'details'->>k,'')::numeric=nullif(v_value,'')::numeric then continue; end if;
  if v_value='' then raise exception 'Un paso guardado no se puede borrar'; end if;
  v_row:=public.cp_work_step((v_row->>'id')::uuid,(v_row->>'revision')::integer,k,v_value);
 end loop;
 v_old:=v_row->'details';
 if p_data->>'kind'='reposicion' and ((v_old->>'minimum') is null or (v_old->>'observed') is null
  or nullif(v_old->>'suggested','')::numeric is distinct from greatest(0,nullif(v_old->>'minimum','')::numeric-nullif(v_old->>'observed','')::numeric)) then
  raise exception 'Verifica el mínimo y la existencia observada';
 elsif nullif(v_old->>'picked_qty','')::numeric > nullif(v_old->>'quantity','')::numeric
  or nullif(v_old->>'scrap_qty','')::numeric > nullif(v_old->>'actual_qty','')::numeric
  or nullif(v_old->>'defects','')::numeric > nullif(v_old->>'sample_size','')::numeric then
  raise exception 'Las cantidades no corresponden al expediente';
 elsif v_old->>'arrival_on' < v_old->>'departure_on' then
  raise exception 'La llegada debe ser posterior o igual a la salida';
 end if;
 return v_row;
end $$;
revoke all on function public.cp_work_intake(uuid,text,uuid,jsonb,integer) from public,anon;
grant execute on function public.cp_work_intake(uuid,text,uuid,jsonb,integer) to authenticated;
