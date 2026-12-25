'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const model=require('../advanced-engine.js');
const views=Object.keys(model.definitions);
assert.equal(views.length,15,'Opciones operativas en todos los módulos principales salvo inicio');
assert(!views.includes('operacion'),'La pantalla inicial conserva su diseño');
for(const [name,definition] of Object.entries(model.definitions)){
 assert(definition.permission,`${name}: permiso`);
 assert(Object.keys(definition.modes).length>=3,`${name}: consultas sobre datos confirmados`);
 for(const [,sources] of Object.values(definition.modes))for(const source of sources)assert(model.sources[source],`${name}: fuente ${source}`);
}
const actions=['data-advanced-save','data-advanced-columns','data-advanced-group','data-advanced-copy','data-advanced-email'];
const ui=fs.readFileSync(require('node:path').join(__dirname,'..','advanced-workspaces.js'),'utf8');
for(const action of actions)assert(ui.includes(action),`${action}: herramienta disponible`);
const data={sales:[{id:'s1',created_at:'2026-12-24T12:00:00Z',customer_name:'Ana',total:100,refunded_total:0,status:'completed',payment_method:'Efectivo'}],products:[{id:1,nombre:'Producto'}],stock:[],stockConfig:[],quotes:[{id:'q1',cliente:'Ana',concepto:'Equipo',monto:100,validez:'2026-12-20',estado:'pendiente'}],cases:[{id:'c1',subject:'Entrega',customer:'Ana',status:'abierto',due_on:'2026-12-20',priority:'alta'}],suppliers:[{id:'sp1',name:'Proveedor',active:true}],employees:[{id:'e1',nombre:'Luis',rol:'Gerencia',details:{}}],expenses:[{id:'g1',categoria:'Servicios',monto:50}]};
for(const [view,mode] of [['dashboard','ventas_recientes'],['inteligencia','agotados'],['config','stock'],['reportes','diarias']]){
 const report=model.compute(view,mode,data,{today:'2026-12-24',days:7});
 assert.equal(report.rows.length,1,`${view}: datos reales`);
 assert(report.headers.length>=3,`${view}: columnas`);
}
console.log('ADVANCED_COVERAGE_OK');
