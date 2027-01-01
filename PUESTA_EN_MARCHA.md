# Core Point · Instalación asistida

La entrega se hace a un negocio por cuenta propietaria. Cada caja requiere conexión a Internet. El contrato comercial se controla por mensualidades en MXN y pagos verificados por Nexora. La aplicación no procesa tarjetas ni suspende automáticamente a un cliente por atraso.

## Preparación de Nexora

1. Verifica que las migraciones commercial_service.sql y commercial_monthly.sql estén aplicadas. En la base actual ya están instaladas.
2. Solo el titular de la base usa el editor SQL de Supabase para habilitar un correo confirmado. Sustituye el ejemplo por el correo de Nexora.

    select cp_private.set_service_admin('tu-correo@ejemplo.com', true);

3. Para revocarlo usa la misma instrucción con false. El cambio se comprueba en cada operación. Nunca se distribuye una clave de servidor.
4. Abre CorePoint_Control.html e inicia sesión nuevamente. La sección Comercial es exclusiva para administradores de Nexora. Los permisos ordinarios de cada negocio no otorgan este acceso.

## Entrega asistida

- Confirma con el cliente el precio mensual, su fecha de arranque, el costo de instalación si corresponde, el alcance del soporte, los datos tratados y el proceso de baja. Documenta el acuerdo por separado.
- Crea una cuenta exclusiva para el propietario en Authentication → Users de Supabase. Verifica la titularidad del correo y que el cliente tenga su propia contraseña. No uses una cuenta de Nexora como cuenta operativa del cliente. Los perfiles con PIN dentro del negocio comparten una sesión de base de datos.
- En Comercial registra el nombre del negocio, su correo confirmado y la cuota. El alta queda pendiente hasta que registres un pago. Cada referencia debe ser única por negocio. El primer periodo empieza al registrar el pago. Una renovación anticipada se suma desde el día siguiente al vencimiento. Una atrasada empieza el día de registro. El corte usa hora de Ciudad de México.
- Instala el paquete correspondiente a la plataforma en el equipo de prueba. Para cuentas nuevas, el propietario selecciona su perfil, verifica la contraseña y crea su PIN. Un PIN nuevo se guarda con derivación PBKDF2. Actualiza los equipos del negocio antes de cambiar el PIN, pues los lectores anteriores esperan un valor sin derivar.
- Revisa Configuración → Puesta en marcha. Registra el nombre para tickets, el catálogo inicial y los operadores necesarios. Descarga un diagnóstico y comprueba la generación de PDF.
- En una cuenta de práctica realiza apertura, venta con efectivo, descuento de stock, ticket en la impresora física, devolución y corte. Compara las existencias, el historial y el efectivo al reabrir la aplicación. Comprueba dos cuentas separadas y prueba la pérdida de conexión sin duplicar una venta al reintentar.
- En el negocio definitivo verifica los saldos iniciales y conserva la aceptación del responsable. Evita dejar ventas de prueba en el negocio real. Registra el cobro únicamente después de verificar el pago externo.
- Al cerrar el turno bloquea o cierra sesión. Guarda las exportaciones en almacenamiento cifrado del cliente. El JSON operativo contiene 42 tablas y es una copia de consulta, no una imagen transaccional de toda la base. La importación local solo aplica preferencias. Planea y ensaya la recuperación de la base antes de prometer un plazo de recuperación.

## Límites de la entrega

La edición es de evaluación asistida. La instalación comercial general exige comprobar el hardware, la recuperación y el acceso por cuenta en cada entorno. La firma local para Mac no incluye Developer ID ni notarización. El instalador de Windows carece de certificado de editor. No desactives protecciones del equipo. Los avisos de vencimiento y el historial de pagos documentan el servicio, sin bloquear el uso del programa. No hay cobro bancario integrado, contabilidad ni CFDI.
