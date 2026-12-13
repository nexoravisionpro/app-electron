const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM}=require(process.env.JSDOM_PATH||'/tmp/cp-ops-tests/node_modules/jsdom');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'Facture01.html'),'utf8');
const dom=new JSDOM(html,{url:'https://corepoint.test',runScripts:'outside-only'}),w=dom.window,ctx=dom.getInternalVMContext();
w.matchMedia=()=>({matches:false,addEventListener(){}});w.setTimeout=()=>0;w.setInterval=()=>0;w.requestAnimationFrame=()=>0;w.HTMLElement.prototype.scrollIntoView=()=>{};w.confirm=()=>true;w.TextEncoder=TextEncoder;w.crypto.randomUUID=()=>'00000000-0000-4000-8000-000000000001';w.showToast=()=>{};
const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];for(const i of [5,6,18])vm.runInContext(scripts[i][2],ctx,{filename:'inline-'+i});
w.showToast=()=>{};w._currentUserId='owner-a';w.cpHasPermission=()=>true;w.cpCanOpenView=()=>true;w.cpIsOperationalSession=()=>true;
class Query{constructor(table){this.table=table}select(){return this}order(){return this}limit(){return this}gt(){return this}gte(){return this}then(resolve,reject){return Promise.resolve({data:[],error:null}).then(resolve,reject)}}
const calls=[];w.sb={from:table=>new Query(table),rpc:async(name,args)=>{calls.push({name,args});return {data:{id:'saved'},error:null}}};
w.cargarProductos=async()=>{};w.initAlmacenes=async()=>{};w.initStockConfig=async()=>{};
vm.runInContext(fs.readFileSync(path.join(root,'management.js'),'utf8'),ctx,{filename:'management.js'});
vm.runInContext(fs.readFileSync(path.join(root,'planning.js'),'utf8'),ctx,{filename:'planning.js'});
const run=s=>vm.runInContext(s,ctx),el=id=>w.document.getElementById(id);
(async()=>{
 assert(el('view-planning')&&el('sb-planning'),'La nueva vista debe formar parte del router');
 w.switchView('planning');for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));
 assert(el('view-planning').classList.contains('active'));
 assert(el('cp-planning-list').textContent.includes('Reabastecimiento')||el('cp-planning-status').textContent.includes('actualizada'));
 run("catalogoProductos=[{id:1,nombre:'Producto',nombreRaw:'Producto',unidad:'pza',codigo:'P1',costo:1,stockMin:0,pzModo:'',piezas:[],grupoId:null,atributos:{},lotes:[]}];almacenes=[{id:'00000000-0000-4000-8000-000000000002',nombre:'Principal',activo:true}];existenciasAlmacen={1:{'00000000-0000-4000-8000-000000000002':5}};_catalogoCompleto=true;_almacenesDatosListos=true");
 el('cp-planning').querySelector('[data-plan-tab="counts"]').click();el('cp-planning-new').click();
 el('cp-planning-form').querySelector('[name="counted"]').value='4';el('cp-planning-form').querySelector('[name="reason"]').value='Recuento físico';
 el('cp-planning-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));
 assert.equal(calls.length,1);assert.equal(calls[0].name,'cp_cycle_count_once');
 assert.deepEqual(Object.keys(calls[0].args).sort(),['p_counted','p_expected_name','p_expected_stock','p_new_name','p_product_id','p_reason','p_request_id','p_warehouse_id'].sort());
 w.switchView('agenda');assert(!el('view-planning').classList.contains('active'));
 console.log('PLANNING_DOM_OK: navegación, conteo físico y firma RPC');dom.window.close();
})().catch(error=>{console.error(error);dom.window.close();process.exit(1)});
