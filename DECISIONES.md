# Centro de decisiones · 13 herramientas

Desde **Reportes → Abrir 13 herramientas**, este módulo consulta registros de la cuenta activa. Requiere permiso de reportes y el permiso del área correspondiente; no modifica inventario, ventas ni CRM. Los datos se actualizan al pulsar **Analizar** o **Actualizar**.

| # | Herramienta | Qué calcula | Acción |
|---|---|---|---|
| 1 | ABC por ingreso estimado | Unidades netas e importe de partidas, clases A/B/C por porcentaje acumulado | Inventario |
| 2 | Cobertura de inventario | Existencia actual, venta diaria del periodo, días de cobertura y alertas | Planeación |
| 3 | Inventario sin movimiento | Productos con existencia y sin unidades vendidas en el periodo | Inventario |
| 4 | Margen de partidas POS | Precio menos costo registrados por unidad neta vendida | Historial |
| 5 | Horas de mayor venta | Tickets, importe neto y promedio por hora local | Historial |
| 6 | Productos comprados juntos | Pares distintos en el mismo ticket y porcentaje de tickets | Historial |
| 7 | Devoluciones por producto | Cantidad, importe y tasa contra partidas vendidas del periodo | Historial |
| 8 | Clientes recurrentes | Compras múltiples agrupadas por últimos diez dígitos del teléfono, o por nombre | CRM |
| 9 | Embudo de oportunidades | Cantidad y valor estimado por etapa, seguimiento vencido | CRM |
| 10 | Seguimientos pendientes | Tareas y oportunidades vencidas o para hoy | CRM |
| 11 | Salud de cotizaciones | Propuestas por estado, aceptación y pendientes vencidas | Cotizaciones |
| 12 | Compras y entregas | Órdenes y entregas por proveedor, pendientes vencidas | Gestión |
| 13 | Atención y plazos | Casos abiertos vencidos, para hoy, resueltos y sin fecha | Atención |

## Uso y límites

- El periodo se aplica a ventas, partidas, devoluciones y cotizaciones por fecha de creación. Existencias, oportunidades, tareas, compras y casos se consultan como estado vigente para no omitir pendientes antiguos. La pantalla indica esta combinación.
- **Buscar** filtra resultados; al pulsar una cabecera se ordenan. Se muestran hasta 100 filas, mientras CSV y PDF incluyen todas las coincidencias. Cada consulta admite hasta 10,000 registros por fuente: se informa un error si se supera el límite, sin mostrar resultados incompletos.
- Los importes ABC y de margen se estiman desde partidas y no distribuyen descuentos generales de tickets. La existencia de inventario es la suma registrada por almacén. Una cotización aceptada no se considera venta.
- No se envían mensajes desde estas herramientas; el botón **Abrir módulo** lleva al módulo autorizado para actuar sobre los registros.
- Las consultas se filtran por el usuario autenticado, se vuelven a validar al cambiar de sesión y se bloquean por los permisos del operador.
