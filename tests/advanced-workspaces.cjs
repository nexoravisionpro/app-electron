const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const model=require('../advanced-engine.js'),today='2026-12-17';
const datasets={
 products:[{id:1,nombre:'Uno',precio:100},{id:2,nombre:'Dos',precio:60},{id:3,nombre:'Tres',precio:20}],
 stock:[{id:1,producto_id:1,almacen_id:'w1',cantidad:2},{id:2,producto_id:2,almacen_id:'w1',cantidad:20}],
 warehouses:[{id:'w1',nombre:'Central',activo:true}],stockConfig:[{id:1,producto_id:1,stock_minimo:5,stock_maximo:10,punto_reorden:6,stock_seguridad:2},{id:2,producto_id:2,stock_minimo:2,stock_maximo:10,punto_reorden:3,stock_seguridad:1}],
 sales:[{id:'s1',created_at:today+'T10:00:00Z',customer_name:'Ana',total:160,refunded_total:0,status:'completed',ticket_status:'pending',payment_method:'Efectivo'}],
 items:[{id:'i1',sale_id:'s1',product_id:1,name:'Uno',quantity:2,returned_quantity:0,unit_price:50}],
 returns:[{id:'r1',created_at:today,sale_id:'s1',reason:'Defecto',total:50,restocked:false}],
 cashSessions:[{id:'c1',status:'open',opened_at:today,operator_name:'Luis',opening_amount:100},{id:'c2',status:'closed',opened_at:today,closed_at:today,operator_name:'Ana',variance:-20}],
 deals:[{id:'d1',titulo:'Venta futura',cliente:'Ana',etapa:'Negociación',importe:500,responsable:'Luis',proximo_contacto:'2026-12-16'}],
 tasks:[{id:'t1',titulo:'Llamar',responsable:'Luis',fecha_limite:'2026-12-16',estado:'pendiente'}],
 contacts:[{id:'a',nombre:'Ana',correo:'ana@example.com',activo:true},{id:'b',nombre:'Ana 2',correo:'ana@example.com',activo:true}],
 quotes:[{id:'q1',cliente:'Ana',concepto:'Instalación',monto:100,validez:'2026-12-16',estado:'pendiente'},{id:'q2',cliente:'Beto',concepto:'Equipo',monto:200,validez:'2026-12-20',estado:'aceptada'}],
 employees:[{id:'e1',nombre:'Ana',rol:'Encargada',turno:'Matutino',status:'activo',details:{hired:'2026-01-01'}}],
 staffEvents:[{id:'se1',employee_id:'e1',kind:'Retardo',day:today,minutes:15,note:'Tráfico'}],
 appointments:[{id:'a1',titulo:'Entrega',cliente:'Ana',fecha:'2026-12-16',hora:'10:00',hecho:false,details:{responsable:'Luis'}},{id:'a2',titulo:'Visita',cliente:'Beto',fecha:today,hora:'11:00',hecho:false,details:{responsable:'Luis'}}],
 expenses:[{id:'g1',descripcion:'Papelería',categoria:'Oficina',proveedor:'Papel',monto:50,fecha:today,details:{paymentStatus:'Pendiente'}}],
 purchases:[{id:'o1',supplier_name:'Proveedor',reference:'OC-1',expected_on:'2026-12-16',total:200,status:'ordenada'}],
 suppliers:[{id:'su1',name:'Proveedor',contact:'',phone:'',email:'',active:true}],
 plans:[{id:'p1',recipe_id:'re1',quantity:5,due_on:today,status:'planeada'}],
 recipes:[{id:'re1',name:'Kit',product_id:2,components:[{product_id:1,quantity:2}],active:true}],
 assets:[{id:'as1',name:'Impresora',location:'Tienda',service_due_on:'2026-12-16',status:'activo'}],
 counts:[{id:'co1',product_id:1,warehouse_id:'w1',expected_quantity:5,counted_quantity:2,variance:-3,reason:'Merma'}],
 cases:[{id:'ca1',subject:'Entrega',customer:'Ana',priority:'alta',status:'abierto',owner_name:'Luis',due_on:'2026-12-16'}],
 messages:[{id:'m1',case_id:'ca1',channel:'correo',direction:'saliente',recipient:'ana@example.com',state:'preparado',created_at:today}]
};
assert.equal(Object.keys(model.definitions).length,15);
const modes=Object.entries(model.definitions).flatMap(([view,d])=>Object.keys(d.modes).map(mode=>[view,mode]));
assert.equal(modes.length,45);
for(const [view,mode] of modes){
 const report=model.compute(view,mode,datasets,{today,days:7});
 assert(report.headers.length>=3,view+'/'+mode);assert(report.rows.length>=1,view+'/'+mode);
 assert(report.rows.every(r=>r.cells.length===report.headers.length),view+'/'+mode);
}
assert.equal(model.compute('inventario','reponer',datasets,{today}).rows[0].cells[3],4);
assert.equal(model.compute('inventario','excedentes',datasets,{today}).rows[0].cells[3],10);
assert.equal(model.compute('planning','materiales',datasets,{today}).rows[0].cells[4],8);
assert.equal(model.compute('crm','duplicados',datasets,{today}).rows.length,2);
assert.equal(model.compute('atencion','mensajes',datasets,{today}).rows[0].action.id,'ca1');
assert.throws(()=>model.compute('operacion','x',datasets),/no disponible/);
const {JSDOM}=require(process.env.JSDOM_PATH||'/tmp/cp-ops-tests/node_modules/jsdom'),root=path.join(__dirname,'..');
const html='<!doctype html>'+Object.keys(model.definitions).map(view=>'<div class="view" id="view-'+view+'"></div>').join('');
const dom=new JSDOM(html,{url:'https://corepoint.test',runScripts:'outside-only'}),w=dom.window,ctx=dom.getInternalVMContext(),opened=[],downloads=[],pdfs=[];
w._currentUserId='owner';w.cpHasPermission=()=>true;w.showToast=()=>{};w.cargarConfig=()=>({nombreNegocio:'Negocio QA'});w.cpManagementInventory=id=>opened.push(id);w.cpDocuments={savePdf:async data=>{pdfs.push(data);return{saved:true}}};
w.URL.createObjectURL=()=>'/report.csv';w.URL.revokeObjectURL=()=>{};w.HTMLAnchorElement.prototype.click=function(){downloads.push(this.download)};
class Query{constructor(table){this.table=table;this.filters=[];this.size=500}select(){return this}eq(k,v){this.filters.push(r=>r[k]===v);return this}gt(k,v){this.filters.push(r=>r[k]>v);return this}order(){return this}limit(n){this.size=n;return this}then(a,b){const key=Object.entries(model.sources).find(([,spec])=>spec[0]===this.table)[0];return Promise.resolve({data:(datasets[key]||[]).map(r=>({user_id:'owner',...r})).filter(r=>this.filters.every(f=>f(r))).slice(0,this.size),error:null}).then(a,b)}}
w.sb={from:table=>new Query(table)};
for(const file of ['advanced-engine.js','advanced-workspaces.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
const el=id=>w.document.getElementById(id),tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 assert.equal(w.document.querySelectorAll('[data-advanced-open]').length,15);
 assert.equal(w.document.querySelector('#view-operacion [data-advanced-open]'),null);
 el('view-inventario').querySelector('[data-advanced-open]').click();await tick();await tick();
 const panel=el('view-inventario').querySelector('.cp-advanced-panel');
 assert.equal(panel.hidden,false);assert(panel.textContent.includes('Central'));
 panel.querySelector('[data-advanced-search]').value='Uno';panel.querySelector('[data-advanced-search]').dispatchEvent(new w.Event('input'));
 assert(panel.querySelector('[data-advanced-count]').textContent.includes('1 coincidencias'));
 const group=panel.querySelector('[data-advanced-group]');group.value='4';group.dispatchEvent(new w.Event('change'));assert(panel.querySelector('[data-advanced-group-result]').textContent.includes('grupos'));
 const box=panel.querySelector('[data-advanced-column="1"]');box.checked=false;box.dispatchEvent(new w.Event('change',{bubbles:true}));assert.equal(panel.querySelectorAll('th').length,5);
 w.cpAsk=async()=> 'Consulta QA';panel.querySelector('[data-advanced-save]').click();await tick();assert.equal(panel.querySelector('[data-advanced-preset]').value,'Consulta QA');panel.querySelector('[data-advanced-search]').value='';panel.querySelector('[data-advanced-preset]').dispatchEvent(new w.Event('change'));await tick();await tick();assert.equal(panel.querySelector('[data-advanced-search]').value,'Uno');
 let copied='';Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async text=>{copied=text}},configurable:true});panel.querySelector('[data-advanced-copy]').click();await tick();assert(copied.includes('Uno'));
 const sent=[];w.cpAsk=async()=> 'qa@example.com';w.open=url=>sent.push(url);panel.querySelector('[data-advanced-email]').click();await tick();assert(sent[0].startsWith('mailto:'));
 panel.querySelector('[data-advanced-sort="2"]').click();panel.querySelector('[data-advanced-action]').click();assert.deepEqual(opened,[1]);
 panel.querySelector('[data-advanced-csv]').click();assert.equal(downloads.length,1);
 panel.querySelector('[data-advanced-pdf]').click();await tick();assert.equal(pdfs[0].rows.length,1);
 w._currentUserId='other';w.cpResetCommercialEditors();assert(panel.hidden&&panel.querySelector('[data-advanced-table]').textContent==='');
 console.log('ADVANCED_OK: 45 vistas en 15 módulos, filtros, acciones, exportación y cambio de sesión');dom.window.close();
})().catch(error=>{console.error(error);dom.window.close();process.exit(1)});
