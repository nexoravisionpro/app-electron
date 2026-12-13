# Planeación, inventario, CRM y POS

La versión de escritorio agrega una vista Planeación y activos, vinculada al catálogo, almacenes y ventas existentes. No agrega contabilidad ni CFDI.

## Funciones

- **Reabastecimiento:** combina ventas netas de los últimos 30 días, stock, mínimos, seguridad y plazo de suministro configurable. La sugerencia es orientativa; el botón abre la sección de compras para revisar proveedor y cantidades.
- **Listas de materiales:** un producto terminado y sus insumos, con cantidades de hasta tres decimales, edición controlada por revisión y activación.
- **Producción:** plan con fecha objetivo y cálculo de materiales faltantes. Terminar el plan actualiza insumos, producto terminado, almacén y kardex en una transacción. Se exige stock suficiente. No admite productos con lotes o series individuales en este flujo.
- **Activos:** inventario de equipos, ubicación, número de serie, vida útil estimada, próxima revisión, notas de mantenimiento y retiro con motivo. La pantalla no calcula depreciación contable.
- **Conteos físicos:** compara una cantidad física con la existencia del almacén y registra diferencia, motivo, ajuste y kardex de forma atómica. Los productos con lotes o series requieren su control específico.
- **CRM:** en el inicio aparecen oportunidades abiertas con próxima fecha vencida o ausente y sin actividad futura vigente; cada fila abre la oportunidad.
- **POS:** hasta diez carritos en espera por cuenta y dispositivo. Guarda referencias de producto y cantidades, sin datos personales ni reserva de existencias. Al recuperar verifica catálogo y existencias y usa precios actuales.

## Datos y operación

Las funciones nuevas de inventario y producción usan referencias únicas para que un reintento de red no duplique un movimiento confirmado. Los borradores pendientes quedan en el dispositivo por cuenta para revisar y reintentar. Las migraciones `planning_assets_recipes.sql`, `production_execution.sql` e `inventory_cycle_counts.sql` documentan el esquema ya aplicado en el proyecto Supabase conectado. No se deben repetir sin revisar su estado en otros proyectos.

Los perfiles de operador del escritorio limitan la interfaz; la cuenta autenticada sigue siendo compartida a nivel de base de datos. Las sugerencias de reposición no sustituyen la revisión de compras. Los carritos en espera no se sincronizan entre dispositivos y pueden perderse si se borran los datos locales.

## Comprobaciones

`node scripts/check-package.cjs` valida JavaScript y archivos del instalador. `node tests/planning-dom.cjs` comprueba navegación y firma de conteos. `node tests/pos-parked-dom.cjs` comprueba guardado, escape de etiquetas y recuperación con precio actualizado. Se conservaron las pruebas de gestión y operaciones existentes.
