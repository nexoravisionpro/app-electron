# Core Point 1.0.3-crm.16 · siete módulos operativos

Los siete módulos aparecen como accesos directos en la barra lateral y dentro de Módulos empresariales. Cada expediente conserva responsable, prioridad, vencimiento, estado, notas, historial y exportación CSV/PDF. Cada una de las ocho acciones propias guarda un dato con revisión optimista y movimiento auditable en Supabase; el servidor valida el módulo y el paso. La consola de gestión puede mostrar, ocultar y renombrar cada módulo.

| Módulo | Ocho funciones propias |
| --- | --- |
| Pedidos de clientes | Producto/SKU; unidades solicitadas; precio unitario acordado; fecha prometida; responsable de surtido; unidades surtidas (sin exceder pedido); guía de despacho; evidencia de entrega. |
| Reposición de existencias | Producto/SKU; mínimo objetivo; existencia observada; cálculo de unidades sugeridas; proveedor propuesto; fecha prometida; autorización de solicitud; referencia de recepción. |
| Devoluciones y cambios | Referencia de venta; producto/SKU; unidades devueltas; motivo; inspección; decisión; solución acordada; comprobante de cierre. |
| Rutas de reparto | Origen; destino; conductor; unidad; salida; referencia de carga; arribo (posterior a salida); evidencia de entrega. |
| Inspección de lotes | Identificador; criterio de aceptación; muestra; resultado; evidencia; acción correctiva; revisor; disposición documental. |
| Turnos de producción | Línea; producto; meta de unidades; equipo; inicio; unidades producidas; merma (sin exceder producción); referencia de cierre. |
| Seguimiento de servicio | Referencia de caso; canal; urgencia; agente; fecha de respuesta; diagnóstico; solución; confirmación de cierre. |

Estos expedientes documentan y coordinan los procesos. No descuentan existencias automáticamente, no generan cobros ni revierten ventas. La referencia de recepción o entrega no sustituye los movimientos de inventario y POS que se registran en sus módulos correspondientes.

## Instalación de Windows

El instalador NSIS se prueba en una carpeta temporal durante CI, además de comprobar el paquete y arrancar la aplicación. El instalador no dispone de certificado Authenticode de editor. Si SmartScreen advierte que el editor es desconocido, verifica la suma SHA-256 publicada junto al EXE y usa **Más información → Ejecutar de todas formas** únicamente si coincide con la descarga de GitHub. No desactives SmartScreen.
