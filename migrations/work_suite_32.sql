-- Siete expedientes operativos, ocho pasos auditables por expediente.
-- No altera existencias, ventas ni caja: los comprobantes documentan los procesos.
alter table public.cp_work_records drop constraint if exists cp_work_records_kind_check;
alter table public.cp_work_records add constraint cp_work_records_kind_check check (kind in (
 'prospectos','segmentos','cuentas_clave','renovaciones','referidos','visitas','objeciones','encuestas','secuencias',
 'proyectos','ordenes_trabajo','entregas','calidad','solicitudes','aprobaciones','incidencias','procedimientos','mantenimiento',
 'compras_operativas','recepciones','activos','garantias','contratos','auditorias','capacitaciones',
 'pedidos_clientes','reposicion','devoluciones_operativas','rutas_reparto','lotes_calidad','turnos_produccion','seguimiento_servicio'));

create or replace function public.cp_work_step(p_record_id uuid,p_expected_revision integer,p_step text,p_value text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_old public.cp_work_records%rowtype; v_new public.cp_work_records%rowtype;
 v_keys text[]; v_index integer; v_value text:=btrim(coalesce(p_value,'')); v_number numeric;
begin
 if auth.uid() is null or p_record_id is null or p_expected_revision is null or p_step is null then raise exception 'Solicitud inválida'; end if;
 select * into v_old from public.cp_work_records where id=p_record_id and user_id=auth.uid() for update;
 if not found then raise exception 'Expediente no disponible'; end if;
 if v_old.revision<>p_expected_revision then raise exception 'El expediente cambió; vuelve a cargarlo'; end if;
 v_keys:=case v_old.kind
  when 'pedidos_clientes' then array['sku','quantity','unit_price','delivery_on','picker','picked_qty','dispatch_ref','delivery_proof']
  when 'reposicion' then array['sku','minimum','observed','suggested','supplier','promised_on','approval_ref','receipt_ref']
  when 'devoluciones_operativas' then array['sale_ref','sku','quantity','reason','inspection','decision','resolution','closure_ref']
  when 'rutas_reparto' then array['origin','destination','driver','vehicle','departure_on','load_ref','arrival_on','proof']
  when 'lotes_calidad' then array['lot','standard','sample_size','result','evidence','corrective','reviewer','disposition']
  when 'turnos_produccion' then array['line','product','target_qty','staff','started_on','actual_qty','scrap_qty','close_ref']
  when 'seguimiento_servicio' then array['ticket_ref','channel','severity','agent','response_on','diagnosis','solution','closure_ref']
  else null end;
 v_index:=array_position(v_keys,p_step);
 if v_index is null then raise exception 'Paso no permitido para el módulo'; end if;
 if p_step='suggested' and v_old.kind='reposicion' then
  if nullif(v_old.details->>'minimum','') is null or nullif(v_old.details->>'observed','') is null then raise exception 'Captura el mínimo y la existencia observada primero'; end if;
  v_value:=greatest(0,(v_old.details->>'minimum')::numeric-(v_old.details->>'observed')::numeric)::text;
 elsif length(v_value) not between 1 and 2000 then raise exception 'Completa el dato (máximo 2,000 caracteres)'; end if;
 if p_step=any(array['quantity','unit_price','minimum','observed','suggested','picked_qty','sample_size','target_qty','actual_qty','scrap_qty']) then
  if v_value !~ '^([0-9]{1,9})(\.[0-9]{1,3})?$' then raise exception 'Indica un número no negativo de hasta tres decimales'; end if;
  v_number:=v_value::numeric;
  if p_step=any(array['quantity','sample_size','target_qty']) and v_number<=0 then raise exception 'La cantidad debe ser mayor a cero'; end if;
  if p_step='picked_qty' and (nullif(v_old.details->>'quantity','') is null or v_number>(v_old.details->>'quantity')::numeric) then raise exception 'El surtido no puede exceder las unidades solicitadas'; end if;
  if p_step='scrap_qty' and nullif(v_old.details->>'actual_qty','') is not null and v_number>(v_old.details->>'actual_qty')::numeric then raise exception 'La merma no puede exceder lo producido'; end if;
 elsif p_step=any(array['delivery_on','promised_on','departure_on','arrival_on','started_on','response_on']) then
  if v_value !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Fecha inválida'; end if;
  perform v_value::date;
  if p_step='arrival_on' and nullif(v_old.details->>'departure_on','') is not null and v_value<(v_old.details->>'departure_on') then raise exception 'El arribo no puede preceder a la salida'; end if;
 elsif p_step='decision' and v_value<>all(array['Aceptar','Rechazar','Revisar']) then raise exception 'Decisión inválida';
 elsif p_step='result' and v_value<>all(array['Conforme','Observación','No conforme']) then raise exception 'Resultado inválido';
 elsif p_step='disposition' and v_value<>all(array['Liberación documental','Retención','Rechazo']) then raise exception 'Disposición inválida';
 elsif p_step='channel' and v_value<>all(array['Correo','WhatsApp','Teléfono','Mostrador','Web']) then raise exception 'Canal inválido';
 elsif p_step='severity' and v_value<>all(array['Normal','Alta','Crítica']) then raise exception 'Urgencia inválida'; end if;
 if v_index>=6 and exists(select 1 from unnest(v_keys[1:v_index-1]) as prior(key) where nullif(v_old.details->>prior.key,'') is null) then
  raise exception 'Completa los pasos previos antes de avanzar';
 end if;
 if v_old.details->>p_step=v_value then raise exception 'El dato ya tiene ese valor'; end if;
 update public.cp_work_records set details=jsonb_set(details,array[p_step],to_jsonb(v_value),true),revision=revision+1,updated_at=now()
  where id=v_old.id returning * into v_new;
 insert into public.cp_work_events(user_id,record_id,action,message,revision)
  values(auth.uid(),v_old.id,'paso',left(p_step||': '||v_value,2000),v_new.revision);
 return to_jsonb(v_new);
end $$;
revoke all on function public.cp_work_step(uuid,integer,text,text) from public,anon;
grant execute on function public.cp_work_step(uuid,integer,text,text) to authenticated;

-- Permite configuraciones anteriores y las siete nuevas entradas del portal.
create or replace function cp_private.portal_valid_config(c jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare section text; item text; entry jsonb;
  view_names text[]:=array['operacion','dashboard','historial','inventario','gastos','agenda','crm','cotizaciones','empleados','inteligencia','caja','config','gestion','planning','reportes','atencion','work-suite'];
  work_names text[]:=array['prospectos','segmentos','cuentas_clave','renovaciones','referidos','visitas','objeciones','encuestas','secuencias','proyectos','ordenes_trabajo','entregas','calidad','solicitudes','aprobaciones','incidencias','procedimientos','mantenimiento','compras_operativas','recepciones','activos','garantias','contratos','auditorias','capacitaciones','pedidos_clientes','reposicion','devoluciones_operativas','rutas_reparto','lotes_calidad','turnos_produccion','seguimiento_servicio'];
begin
 if jsonb_typeof(c)<>'object' or length(c::text)>14000 then return false; end if;
 if not cp_private.portal_valid_config_v1(c - 'views' - 'workspace' - 'appearance') then return false; end if;
 if (select count(*) from jsonb_object_keys(c))=3 then return true; end if;
 if (select count(*) from jsonb_object_keys(c))<>6 or not (c ?& array['views','workspace','appearance']) then return false; end if;
 if jsonb_typeof(c->'views')<>'object' or (select count(*) from jsonb_object_keys(c->'views'))<>cardinality(view_names) then return false; end if;
 if jsonb_typeof(c->'workspace')<>'object' or (select count(*) from jsonb_object_keys(c->'workspace'))not in (22,25,cardinality(work_names)) then return false; end if;
 for section in select unnest(array['views','workspace']) loop
  for item,entry in select key,value from jsonb_each(c->section) loop
   if not (item=any(case when section='views' then view_names else work_names end))
      or jsonb_typeof(entry)<>'object' or (select count(*) from jsonb_object_keys(entry))<>2
      or not(entry ?& array['enabled','label']) or jsonb_typeof(entry->'enabled')<>'boolean'
      or jsonb_typeof(entry->'label')<>'string' or length(btrim(entry->>'label')) not between 2 and 50 then return false; end if;
  end loop;
 end loop;
 entry:=c->'appearance';
 if jsonb_typeof(entry)<>'object' or (select count(*) from jsonb_object_keys(entry))<>2
   or not(entry ?& array['accent','subtitle']) or jsonb_typeof(entry->'accent')<>'string'
   or (entry->>'accent') !~ '^#[0-9a-fA-F]{6}$' or jsonb_typeof(entry->'subtitle')<>'string'
   or length(entry->>'subtitle')>80 then return false; end if;
 return true;
end $$;
