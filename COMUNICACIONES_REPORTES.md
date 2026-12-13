# Cotizaciones, reportes y atención al cliente

## Cotizaciones

El formulario conserva partidas libres o tomadas del catálogo, cantidad, precio unitario, descuento total, impuesto, vigencia, condiciones, notas, correo, entrega estimada, fecha interna de seguimiento y anticipo propuesto. El precio del catálogo se copia al abrir la propuesta: no reserva existencias ni se recalcula después sin editarla. La fecha interna de seguimiento aparece en el CRM, pero no en el PDF entregado al cliente. El PDF incluye entrega y anticipo propuesto.

Las cotizaciones se pueden descargar como PDF o preparar para enviar por correo o WhatsApp. El mensaje resume las primeras doce partidas; la aplicación de correo no adjunta archivos automáticamente. El operador debe revisar y enviar el mensaje, y adjuntar el PDF guardado cuando haga falta. La aceptación prepara una venta, pero no registra automáticamente un cobro.

## Reportes

La vista Reportes reúne 21 fuentes operativas: ventas, devoluciones, catálogo, existencias, cotizaciones, contactos, oportunidades, tareas, casos y contactos de atención, llamadas, campañas, compras, proveedores, compromisos, abonos, gastos, agenda, conteos, activos y producción. Se elige módulo y rango de fechas; la vista previa muestra hasta cien filas y el CSV/PDF contiene todas las filas leídas, con límite de diez mil. Los perfiles locales limitan la lista de fuentes. Los importes de cotizaciones y oportunidades son propuestas, no ventas cobradas.

El botón Correo o WhatsApp prepara un resumen, sin datos de las filas individuales. Para compartir el detalle, el operador descarga el CSV o PDF y lo adjunta manualmente. La aplicación no afirma que haya enviado el mensaje.

## Atención

La bandeja muestra los casos de posventa existentes y permite registrar comunicaciones salientes, entrantes o notas internas por correo, WhatsApp, teléfono, visita, redes y otros canales. Ofrece plantillas para recepción, seguimiento y resolución. Un mensaje saliente por correo o WhatsApp se registra primero como **preparado**; solo el operador puede marcarlo **confirmado** después de enviarlo. Se puede reabrir el borrador en la aplicación externa. Las llamadas, visitas y redes se registran manualmente.

Los registros se almacenan en `cp_service_messages`, asociados al caso y la cuenta autenticada, con lectura protegida por RLS y escritura mediante `cp_service_message_manage`. El ID conserva un reintento sin crear duplicados. La migración `migrations/service_communications.sql` y el ajuste posterior de privilegios ya se aplicaron al proyecto conectado. No volver a aplicar la migración sobre ese proyecto sin revisar el historial.

Ante una respuesta de red incierta, la referencia local queda pendiente para reintentar sin duplicar. Si la base rechaza los datos, la referencia se libera. El operador puede descartarla tras revisar el historial del caso.

## Límites

El envío automático y la recepción desde bandejas de correo o WhatsApp Business API requieren un proveedor configurado y autorización de acceso; esta entrega abre el correo y WhatsApp del operador. No incluye contabilidad ni CFDI. El PDF se guarda en la aplicación de escritorio; la prueba en Windows y macOS reales aún está pendiente.
