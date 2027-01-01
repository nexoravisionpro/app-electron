# Rutas de reparto y seguimiento

En Rutas de reparto, abre Planificar ruta. Indica origen y destino con ciudad y estado. Los botones de zoom, las flechas y el arrastre sirven para ubicar la zona del recorrido.

- **Trazar manualmente** permite seleccionar puntos en el mapa, en orden de visita. Acerca primero el mapa para mayor precisión. Usa Deshacer para retirar el último punto y Terminar trazo para dejar de añadirlos. Esta línea indica tus puntos, sin verificar carreteras ni sentidos.
- **Calcular recorrido** utiliza la clave del proyecto de [Geoapify](https://myprojects.geoapify.com/). Se envían ambas direcciones al proveedor. Verifica que los resultados correspondan a los domicilios antes de guardar. El cálculo de conducción estima distancia y tiempo. No contempla restricciones específicas de un camión. Guarda una versión simplificada del trayecto. La capa base procede de [OpenStreetMap](https://www.openstreetmap.org/copyright).
- **Abrir Google Maps** envía los dos extremos al navegador para consultar indicaciones. El recorrido que muestre Google puede diferir del trazo guardado.

## Conexión a Traccar

1. En el servidor HTTPS de tu empresa añade un dispositivo y configura su identificador en el GPS compatible o en [Traccar Client](https://www.traccar.org/client/) para Android o iOS. El servidor de recepción del equipo puede usar un puerto diferente al de la consola web.
2. Verifica que la unidad aparezca con una posición válida en Traccar. Informa a los conductores sobre el uso de ubicación y limita el rastreo a vehículos y horarios autorizados.
3. Crea una cuenta de lectura limitada a las unidades del negocio y obtén un token temporal de acceso. En la captura abre Conectar servidor Traccar. Usa la dirección HTTPS raíz de la consola, sin rutas ni credenciales en la dirección.
4. Pulsa Consultar dispositivos, elige el rastreador y guarda la ruta. Se almacenan el nombre, identificador interno y servidor. La clave del mapa y el token se conservan en memoria durante la sesión. Desconecta al terminar.
5. Abre Seguimiento GPS en Rutas de reparto, selecciona la ruta y pulsa Consultar posición. Al marcar Cada minuto, Core Point consulta mientras el panel permanece visible. Si la última señal tiene cinco minutos o más, se indica su antigüedad. No confundir una lectura antigua con la posición actual. Core Point no guarda el historial de coordenadas GPS.
6. Para validar la instalación, contrasta dos posiciones consecutivas, velocidad y hora con la consola Traccar. Prueba también la pérdida de señal y la revocación del token. No ofrezcas seguimiento verificado hasta comprobarlo con el equipo real.
