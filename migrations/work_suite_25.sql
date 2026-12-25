-- Core Point: tres flujos adicionales y compatibilidad con configuraciones anteriores.
alter table public.cp_work_records drop constraint if exists cp_work_records_kind_check;
alter table public.cp_work_records add constraint cp_work_records_kind_check check (kind in (
 'prospectos','segmentos','cuentas_clave','renovaciones','referidos','visitas','objeciones','encuestas','secuencias',
 'proyectos','ordenes_trabajo','entregas','calidad','solicitudes','aprobaciones','incidencias','procedimientos','mantenimiento',
 'compras_operativas','recepciones','activos','garantias','contratos','auditorias','capacitaciones'));

create or replace function cp_private.portal_valid_config(c jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare section text; item text; entry jsonb;
  view_names text[]:=array['operacion','dashboard','historial','inventario','gastos','agenda','crm','cotizaciones','empleados','inteligencia','caja','config','gestion','planning','reportes','atencion','work-suite'];
  work_names text[]:=array['prospectos','segmentos','cuentas_clave','renovaciones','referidos','visitas','objeciones','encuestas','secuencias','proyectos','ordenes_trabajo','entregas','calidad','solicitudes','aprobaciones','incidencias','procedimientos','mantenimiento','compras_operativas','recepciones','activos','garantias','contratos','auditorias','capacitaciones'];
begin
 if jsonb_typeof(c)<>'object' or length(c::text)>14000 then return false; end if;
 if not cp_private.portal_valid_config_v1(c - 'views' - 'workspace' - 'appearance') then return false; end if;
 if (select count(*) from jsonb_object_keys(c))=3 then return true; end if;
 if (select count(*) from jsonb_object_keys(c))<>6 or not (c ?& array['views','workspace','appearance']) then return false; end if;
 if jsonb_typeof(c->'views')<>'object' or (select count(*) from jsonb_object_keys(c->'views'))<>cardinality(view_names) then return false; end if;
 if jsonb_typeof(c->'workspace')<>'object' or (select count(*) from jsonb_object_keys(c->'workspace'))not in (22,cardinality(work_names)) then return false; end if;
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
