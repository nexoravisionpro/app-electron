# Core Point · 18 módulos de trabajo

La pantalla de inicio conserva su diseño. En CRM hay nueve entradas nuevas en el menú comercial; en la operación hay nueve entradas en **Módulos empresariales**. Requieren una sesión iniciada. Los registros se guardan en la misma cuenta y se muestran solo al usuario propietario de esa cuenta.

| CRM | Para qué sirve | Campos especializados |
| --- | --- | --- |
| Prospectos | Calificación y siguiente contacto | Origen, puntuación, necesidad, próximo paso |
| Segmentos | Audiencias comerciales | Criterios, tamaño estimado, canal, propuesta |
| Cuentas clave | Relaciones estratégicas | Nivel, potencial, decisor, plan de crecimiento |
| Renovaciones | Vigencia y retención | Contrato, valor, fecha de renovación, riesgo |
| Referidos | Introducciones y seguimiento | Referente, referido, autorización de contacto, reconocimiento |
| Visitas comerciales | Planeación de visitas | Ubicación, objetivo, resultado, siguiente visita |
| Objeciones | Barreras de venta y respuesta | Tema, argumento, evidencia, resultado |
| Encuestas | Retroalimentación y acciones | Pregunta, calificación, comentarios, seguimiento |
| Secuencias | Pasos manuales de contacto | Cadencia, canal, mensaje base, paso actual |

| Operación general | Para qué sirve | Campos especializados |
| --- | --- | --- |
| Proyectos | Seguimiento de hitos | Hito, presupuesto, avance, alcance |
| Órdenes de trabajo | Ejecución de tareas | Equipo o área, trabajo, materiales, horas |
| Entregas | Seguimiento de envíos | Dirección, transportista, guía, fecha |
| Control de calidad | Inspección y corrección | Lote, criterio, resultado, acción correctiva |
| Solicitudes internas | Peticiones de recursos | Área, recurso, cantidad, justificación |
| Aprobaciones | Registro de decisiones | Solicitante, aprobador, decisión, motivo |
| Incidencias | Problemas de operación | Área, severidad, causa, resolución |
| Procedimientos | Instrucciones de trabajo | Versión, pasos, revisor, fecha de revisión |
| Mantenimiento | Servicios programados | Equipo, tipo, frecuencia, último servicio |

Cada módulo incluye título, parte o cliente, contacto, responsable, referencia, fecha objetivo, prioridad y descripción; permite crear y editar, filtrar por texto, estado, prioridad, fecha y responsable, consultar indicadores, cambiar estados, registrar notas, ver historial y exportar los resultados filtrados a CSV o PDF. El correo y WhatsApp abren la aplicación del operador con un mensaje preparado; el envío requiere su acción. Las secuencias son tareas manuales, no automatizan el envío. Las decisiones de aprobación son registros internos; cambiar ese campo no produce pagos ni autorizaciones externas.

La base conserva un historial de movimientos, aísla los datos por propietario y evita guardar sobre una revisión más reciente. Un reintento de la misma operación usa el mismo identificador. Los permisos de puesto controlan qué módulo ve el operador en la interfaz; la base aísla por cuenta, y no implementa permisos por puesto en el servidor. Se excluyen contabilidad y CFDI.

## Comprobación

La migración `migrations/work_suite_18.sql` crea las tres tablas y la función `cp_work_manage`. El chequeo de paquete valida los archivos nuevos, y el recorrido de navegación con datos sintéticos abre Proyectos y Prospectos, lee sus registros y confirma que la prueba no escribe en la cuenta real.
