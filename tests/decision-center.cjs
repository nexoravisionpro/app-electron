const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM}=require(process.env.JSDOM_PATH||'/tmp/cp-ops-tests/node_modules/jsdom');
const root=path.join(__dirname,'..'),engine=require('../decision-engine.js'),from='2026-12-01',to='2026-12-31',now=new Date('2026-12-13T12:00:00');
const date='2026-12-10T10:00:00Z',owner='owner-a';
const tables={
 productos:[{id:1,nombre:'Uno',precio:100},{id:2,nombre:'Dos',precio:60},{id:3,nombre:'Tres',precio:40}],
 producto_existencias:[{id:1,producto_id:1,cantidad:5},{id:2,producto_id:2,cantidad:10},{id:3,producto_id:3,cantidad:4}],
 cp_sales:[{id:'s1',created_at:date,customer_name:'Ana',phone:'5215555555555',total:260,refunded_total:100,status:'partially_refunded'},{id:'s2',created_at:'2026-12-11T11:00:00Z',customer_name:'Ana',phone:'5215555555555',total:100,refunded_total:0,status:'completed'}],
 cp_sale_items:[{id:'i1',sale_id:'s1',product_id:1,name:'Uno',quantity:2,returned_quantity:1,unit_price:100,unit_cost:50,created_at:date},{id:'i2',sale_id:'s1',product_id:2,name:'Dos',quantity:1,returned_quantity:0,unit_price:60,unit_cost:30,created_at:date},{id:'i3',sale_id:'s2',product_id:1,name:'Uno',quantity:1,returned_quantity:0,unit_price:100,unit_cost:50,created_at:'2026-12-11T11:00:00Z'}],
 cp_returns:[{id:'r1',created_at:date}],cp_return_items:[{id:'ri',return_id:'r1',product_id:1,name:'Uno',quantity:1,line_refund:100,created_at:date}],
 cp_crm_deals:[{id:'d1',titulo:'Venta futura',cliente:'Ana',importe:500,etapa:'negociación',responsable:'Luis',proximo_contacto:'2026-12-12'}],
 cp_crm_tasks:[{id:'t1',titulo:'Llamar a Ana',responsable:'Luis',fecha_limite:'2026-12-12',estado:'pendiente'}],
 cotizaciones:[{id:'q1',cliente:'Ana',monto:100,estado:'aceptada',validez:'2026-12-20',created_at:date},{id:'q2',cliente:'Beto',monto:50,estado:'pendiente',validez:'2026-12-01',created_at:date}],
 cp_purchase_orders:[{id:'o1',supplier_name:'Proveedor',status:'ordenada',expected_on:'2026-12-11',total:200}],
 cp_service_cases:[{id:'c1',priority:'alta',status:'abierto',due_on:'2026-12-12'},{id:'c2',priority:'normal',status:'resuelto',due_on:'2026-12-11'}]
};
const names={products:'productos',stock:'producto_existencias',sales:'cp_sales',items:'cp_sale_items',returns:'cp_returns',returnItems:'cp_return_items',deals:'cp_crm_deals',tasks:'cp_crm_tasks',quotes:'cotizaciones',purchases:'cp_purchase_orders',cases:'cp_service_cases'};
const data={from,...Object.fromEntries(Object.entries(names).map(([k,t])=>[k,tables[t]]))};
const results=Object.fromEntries(Object.keys(engine.definitions).map(k=>[k,engine.report(k,data,now)]));
assert.equal(Object.keys(results).length,13);
for(const r of Object.values(results)){assert(r.headers.length>0&&r.rows.length>0,r.kind);assert(r.rows.every(row=>row.length===r.headers.length),r.kind);}
assert.equal(results.abc.rows[0][0],'A');
assert.equal(results.abc.rows[0][3],200);
assert(results.coverage.rows.some(r=>r[0]==='Uno'&&r[1]===5));
assert.deepEqual(results.dormant.rows.map(r=>r[0]),['Tres']);
assert.equal(results.margin.rows.find(r=>r[0]==='Uno')[4],100);
assert.equal(results.hours.rows[0][1],1);
assert.equal(results.baskets.rows[0][2],1);
assert.equal(results.returns.rows[0][2],100);
assert.equal(results.repeat.rows[0][2],2);
assert.equal(results.pipeline.rows[0][3],1);
assert.equal(results.followups.rows.length,2);
assert(results.quotes.summary.includes('50 %'));
assert.equal(results.purchases.rows[0][3],1);
assert.equal(results.sla.rows.find(r=>r[0]==='alta')[2],1);
const dom=new JSDOM('<!doctype html><div id="view-reportes"><div class="cp-insights"><header class="page-header"></header></div></div>',{url:'https://corepoint.test',runScripts:'outside-only'});
const w=dom.window,ctx=dom.getInternalVMContext(),opened=[],csvs=[],pdfs=[];
w._currentUserId=owner;w.cpHasPermission=()=>true;w.showToast=()=>{};w.switchView=view=>opened.push(view);w.cargarConfig=()=>({nombreNegocio:'Prueba'});w.cpDocuments={savePdf:async d=>{pdfs.push(d);return {saved:true}}};
w.URL.createObjectURL=()=>'/test.csv';w.URL.revokeObjectURL=()=>{};w.HTMLAnchorElement.prototype.click=function(){csvs.push(this.download)};
class Q{constructor(t){this.t=t;this.filters=[];this.max=500;}select(){return this}eq(k,v){this.filters.push(r=>r[k]===v);return this}gte(k,v){this.filters.push(r=>r[k]>=v);return this}lt(k,v){this.filters.push(r=>r[k]<v);return this}gt(k,v){this.filters.push(r=>r[k]>v);return this}order(){return this}limit(n){this.max=n;return this}then(a,b){return Promise.resolve({data:(tables[this.t]||[]).map(r=>({user_id:owner,...r})).filter(r=>this.filters.every(f=>f(r))).slice(0,this.max),error:null}).then(a,b)}}
w.sb={from:t=>new Q(t)};
for(const file of ['decision-engine.js','decision_center.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
const el=id=>w.document.getElementById(id),tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 el('cp-open-decisions').click();assert.equal(el('cp-dec-kind').options.length,13);assert.equal(el('cp-decisions').hidden,false);
 el('cp-dec-kind').value='abc';el('cp-dec-kind').dispatchEvent(new w.Event('change'));el('cp-dec-from').value=from;el('cp-dec-to').value=to;
 el('cp-dec-generate').click();await tick();await tick();
 assert(el('cp-dec-summary').textContent.includes('productos con ventas'));
 assert(el('cp-dec-table').textContent.includes('Uno'));
 el('cp-dec-search').value='Dos';el('cp-dec-search').dispatchEvent(new w.Event('input'));assert(el('cp-dec-count').textContent.includes('1 coincidencias'));
 el('cp-dec-table').querySelector('[data-sort="3"]').click();
 el('cp-dec-csv').click();assert.equal(csvs.length,1);
 el('cp-dec-pdf').click();await tick();assert.equal(pdfs.length,1);assert.equal(pdfs[0].rows.length,1);
 el('cp-dec-action').click();assert.deepEqual(opened,['inventario']);
 el('cp-back-reports').click();assert(el('cp-decisions').hidden);
 w._currentUserId='other';w.cpLoadDecisionCenter();assert(el('cp-dec-csv').disabled&&el('cp-dec-table').textContent==='');
 console.log('DECISIONS_OK: 13 cálculos, filtros, orden, exportación, sesión y navegación');dom.window.close();
})().catch(e=>{console.error(e);dom.window.close();process.exit(1)});
