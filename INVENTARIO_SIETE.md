# Inventario · siete funciones nuevas

Se accede desde **Inventario → 7 herramientas nuevas de inventario**. La pantalla de inicio no cambia. Cada vista permite búsqueda, filtros, CSV y PDF; los registros persistentes tienen historial, revisión e identificador para reintentos seguros.

1. **Ubicaciones físicas.** Asigna una ubicación principal y capacidad a cada producto por almacén. Muestra existencia actual y espacio restante; se puede desactivar una ubicación sin borrar su historial. No distribuye cantidades entre varias gavetas.
2. **Lotes y caducidad.** Explora lotes ya registrados, fechas vencidas o próximas y descuadres entre cantidades de lotes y existencias. Es una consulta; no bloquea ventas automáticamente.
3. **Series individuales.** Busca códigos de piezas individuales y detecta series duplicadas o cantidades incompatibles con el catálogo. Es una consulta sobre el registro actual de piezas.
4. **Conteos programados.** Programa producto, almacén, responsable y fecha. Para finalizar un plan, debe existir un conteo físico registrado después de crear el plan. La corrección de existencias se hace desde el conteo existente en Planeación.
5. **Proveedor por producto.** Relaciona producto y proveedor activo, plazo de entrega, pedido mínimo, SKU del proveedor y condiciones. No crea órdenes de compra por sí solo.
6. **Cortes de inventario.** Guarda una fotografía inmutable de cantidades y precios del catálogo en todos los almacenes o uno seleccionado. Compara el corte con existencias actuales, incluyendo nuevos almacenes. Se limita a 5,000 filas por corte y no ajusta stock.
7. **Investigación de diferencias.** Documenta cantidad esperada, observada, motivo, responsable y resolución. Cerrar el caso exige una resolución; cualquier ajuste real se registra con las funciones actuales de conteo o Kardex.

La base valida propiedad de productos, almacenes y proveedores, aísla filas por cuenta y no concede escritura directa a los clientes. Los permisos de puesto actuales en el escritorio controlan la visibilidad de estas opciones; la segunda etapa de la consola web incorporará permisos personalizados verificados en el servidor.
