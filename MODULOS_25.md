# Ampliación operativa de Core Point 1.0.3-crm.13

## Secciones principales

Quince secciones (inventario, historial, caja, CRM, cotizaciones, personal, agenda, gastos, gestión, planeación, atención, reportes, centro inteligente, configuración e informes generales) disponen de cinco herramientas nuevas en su panel avanzado:

1. Guardar, recuperar y eliminar consultas por usuario, sección y dispositivo, con filtros, orden, horizonte y columnas.
2. Elegir columnas visibles sin cambiar los datos fuente; CSV y PDF respetan esa selección.
3. Agrupar los resultados filtrados por cualquier columna y ver conteos, con acceso a las filas originales.
4. Copiar un resumen de hasta 100 filas (las descargas conservan todas las coincidencias).
5. Preparar un correo con las primeras 20 filas y abrir el cliente de correo del operador; no se envía automáticamente.

Cuatro de estas secciones reciben además consultas iniciales sobre datos reales: reportes, centro inteligente, configuración e informes generales. La pantalla de nueva operación conserva su interfaz simple.

## Módulos empresariales y CRM

Los 22 módulos anteriores tienen cinco herramientas nuevas en el expediente compartido:

1. Seleccionar hasta 100 registros visibles para un lote.
2. Cambiar el estado de los seleccionados con revisión de cada registro e historial en el servidor.
3. Reasignar el responsable de los seleccionados con la misma protección; informa los éxitos y los fallos por separado.
4. Guardar, aplicar y eliminar vistas de filtros por usuario, módulo y dispositivo.
5. Descargar el expediente PDF del registro y su historial CSV completo (dos formatos de la herramienta documental).

Los cambios en lote se ejecutan uno por uno y pueden quedar parcialmente completados si otro operador modifica un registro. Las vistas guardadas son locales; los registros y movimientos siguen en Supabase. El PDF requiere la aplicación de escritorio y el nombre del negocio configurado.

## Tres nuevos módulos, seis vistas cada uno

| Módulo | Vistas operativas |
| --- | --- |
| Contratos y compromisos | Vencen en 30 días; vigentes; renovación automática; sin responsable; sin importe; obligaciones abiertas |
| Auditorías internas | Verificaciones vencidas; hallazgos graves; sin acción correctiva; sin evidencia de revisión; verificación próxima; auditorías cerradas |
| Capacitación y competencias | Sesiones próximas; atrasadas; sin instructor; evaluación pendiente; sin constancia; sesiones finalizadas |

Cada vista filtra expedientes reales, abre el detalle y permite exportar el resultado. Los expedientes tienen seis campos propios, validaciones de fechas o datos mínimos, responsable, estado, prioridad, fecha objetivo, notas e historial. La plataforma CorePoint Control puede mostrar, ocultar y renombrar cada módulo. La migración `work_suite_25.sql` admite los nuevos tipos y conserva configuraciones anteriores.

No se añade contabilidad ni CFDI. Los correos y WhatsApp se preparan para envío manual, según la preferencia actual del negocio.
