# Segunda etapa: plataforma web del área de sistemas

Esta etapa prepara la arquitectura; todavía no publica una página ni crea cuentas administrativas. El módulo de inventario de la primera etapa sigue funcionando sin depender de la web.

## Objetivo y alcance

Una consola web privada permitirá que personal autorizado del área de sistemas atienda tickets, invite y desactive usuarios, asigne permisos personalizados y gestione configuraciones de Core Point por negocio. La modificación de Core Point desde la plataforma se hará mediante cambios tipados y versionados que la aplicación sincronizará y podrá revertir. Una modificación del código fuente o del instalador requerirá una rama de GitHub, pruebas, revisión y un release firmado; un formulario web no ejecutará código arbitrario en las computadoras de clientes.

## Aislamiento y permisos

Hoy muchos registros de Core Point usan `user_id` como propietario de la cuenta. Sus puestos locales del escritorio no son suficientes para autorizar usuarios de la web. La nueva plataforma necesita una entidad `organization` con `owner_user_id`, membresías `organization_members` y políticas por organización. Una migración gradual asignará los registros existentes al negocio del propietario antes de permitir que nuevos usuarios los consulten. Nunca se debe reinterpretar `user_id` como si fuera el ID del nuevo empleado.

Permisos propuestos: `tickets.read`, `tickets.assign`, `tickets.close`, `users.invite`, `users.disable`, `permissions.manage`, `settings.read`, `settings.write`, `changes.request`, `changes.approve`, `changes.deploy`. El backend verificará membresía y alcance del negocio en cada petición; el frontend solo ocultará acciones que no correspondan. Un administrador de sistemas de Nexora podrá acceder a negocios asignados explícitamente; el cliente solo a su propia organización. Las operaciones críticas exigirán segundo factor y aprobación separada.

## Contratos de la primera versión web

| Recurso | Acciones | Confirmación / auditoría |
| --- | --- | --- |
| Tickets | Crear, asignar, comentar, cambiar estado, adjuntar evidencia | Historial, responsable y SLA |
| Usuarios | Invitar, reenviar invitación, suspender, reactivar | Identidad de quien ejecutó y motivo |
| Permisos | Crear perfil, asignar permisos, revisar acceso efectivo | Versión y aprobador |
| Configuraciones | Consultar y proponer parámetros del negocio | Validación de esquema y vista previa |
| Cambios remotos | Aprobar, programar, aplicar, revertir | Versión, equipo afectado y resultado |

La aplicación de escritorio leerá únicamente configuraciones firmadas o autorizadas para su organización. Cada cambio incluirá `organization_id`, tipo de ajuste, versión anterior, nueva versión, autor, aprobador, fecha de aplicación y estado de sincronización. El cliente confirmará recepción; si falla, se conserva la versión anterior. Para ajustes de permisos, el servidor aplica la política inmediatamente y el escritorio refresca la sesión. Para cambios de interfaz se requiere un mecanismo de configuración limitado a componentes permitidos, sin HTML o JavaScript libre.

## Secuencia del segundo paso

1. Definir negocio, dominios y quién será administrador principal.
2. Diseñar y migrar organizaciones y membresías sin alterar el aislamiento actual.
3. Construir autenticación de la consola, segundo factor y permisos verificados en servidor.
4. Implementar tickets, usuarios y perfiles de permiso con auditoría.
5. Implementar cambios remotos versionados, sincronización y reversión en Core Point.
6. Probar dos negocios distintos, usuarios con accesos diferentes y recuperación ante desconexión.
7. Desplegar en un dominio privado y preparar el proceso de publicación de nuevas versiones del escritorio.

No incluye contabilidad ni CFDI. La plataforma web será una herramienta de administración; las operaciones del POS seguirán transacciones de inventario y ventas propias del escritorio.
