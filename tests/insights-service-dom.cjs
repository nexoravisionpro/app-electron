const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM}=require(process.env.JSDOM_PATH||'/tmp/cp-ops-tests/node_modules/jsdom');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'Facture01.html'),'utf8');
const dom=new JSDOM(html,{url:'https://corepoint.test',runScripts:'outside-only'}),w=dom.window,ctx=dom.getInternalVMContext(),opened=[],pdfs=[],csvs=[];
w.matchMedia=()=>({matches:false,addEventListener(){}});w.setTimeout=()=>0;w.setInterval=()=>0;w.requestAnimationFrame=()=>0;w.HTMLElement.prototype.scrollIntoView=()=>{};w.confirm=()=>true;w.TextEncoder=TextEncoder;w.showToast=()=>{};w.open=url=>{opened.push(url);return{}};w.crypto.randomUUID=()=>'00000000-0000-4000-8000-000000000099';
w.URL.createObjectURL=()=>'/report.csv';w.URL.revokeObjectURL=()=>{};w.HTMLAnchorElement.prototype.click=function(){csvs.push(this.download)};
const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];for(const i of [5,6,18])vm.runInContext(scripts[i][2],ctx,{filename:'inline-'+i});w.onload=()=>{};
w.showToast=()=>{};w._currentUserId='owner-a';w.cpHasPermission=()=>true;w.cpCanOpenView=()=>true;w.cpIsOperationalSession=()=>true;w.cargarConfig=()=>({nombreNegocio:'Comercial del Centro'});w.cpDocuments={savePdf:async d=>{pdfs.push(d);return{saved:true}}};
const caseId='00000000-0000-4000-8000-000000000010',tables={cp_sales:[{id:'s-1',user_id:'owner-a',created_at:'2026-12-05T15:00:00Z',customer_name:'Cliente',concept:'Venta',total:100,status:'completed',refunded_total:0,payment_method:'efectivo'}],cp_service_cases:[{id:caseId,user_id:'owner-a',subject:'Entrega',customer:'Cliente',phone:'5215555555555',category:'Soporte',priority:'alta',status:'abierto',owner_name:'Ana',due_on:'2026-12-20',description:'Revisar entrega',resolution:'',created_at:'2026-12-05T15:00:00Z',updated_at:'2026-12-05T15:00:00Z'}],cp_case_events:[],cp_service_messages:[]};
class Q{constructor(t){this.t=t;this.filters=[]}select(){return this}eq(k,v){this.filters.push(r=>r[k]===v);return this}gte(k,v){this.filters.push(r=>r[k]>=v);return this}lte(k,v){this.filters.push(r=>r[k]<=v);return this}lt(k,v){this.filters.push(r=>r[k]<v);return this}gt(k,v){this.filters.push(r=>r[k]>v);return this}order(){return this}limit(){return this}then(a,b){return Promise.resolve({data:(tables[this.t]||[]).filter(r=>this.filters.every(f=>f(r))),error:null}).then(a,b)}}
w.sb={from:t=>new Q(t),rpc:async(name,args)=>{assert.equal(name,'cp_service_message_manage');if(args.p_action==='create'&&!tables.cp_service_messages.some(m=>m.id===args.p_id))tables.cp_service_messages.push({id:args.p_id,user_id:'owner-a',case_id:args.p_case_id,...args.p_data,state:'preparado',created_at:'2026-12-05T16:00:00Z'});if(args.p_action==='confirm')tables.cp_service_messages.find(m=>m.id===args.p_id).state='confirmado';return{data:{id:args.p_id},error:null}}};
for(const name of ['insights.js','service_center.js'])vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),ctx,{filename:name});
const el=id=>w.document.getElementById(id),tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 assert(el('view-reportes')&&el('view-atencion'));
 w.switchView('reportes');el('cp-report-kind').value='ventas';el('cp-report-from').value='2026-12-01';el('cp-report-to').value='2026-12-31';el('cp-report-load').click();await tick();await tick();
 assert(el('cp-report-status').textContent.includes('1 registros'));assert(el('cp-report-preview').textContent.includes('Cliente'));
 el('cp-report-csv').click();assert.equal(csvs.length,1);assert(csvs[0].includes('ventas'));
 el('cp-report-pdf').click();await tick();assert.equal(pdfs.length,1);assert.equal(pdfs[0].rows.length,1);
 el('cp-report-email').value='cliente@example.com';el('cp-report-mail').click();assert(opened.some(u=>u.startsWith('mailto:')&&u.includes('Reporte')));
 w.switchView('atencion');await tick();await tick();el('cp-service-cases').querySelector('[data-case]').click();await tick();await tick();
 el('cp-service-channel').value='correo';el('cp-service-recipient').value='cliente@example.com';el('cp-service-body').value='Hola, estamos revisando la entrega.';el('cp-service-save').click();await tick();await tick();
 assert.equal(tables.cp_service_messages.length,1);assert.equal(tables.cp_service_messages[0].state,'preparado');assert(opened.filter(u=>u.startsWith('mailto:')).length>=2);
 el('cp-service-timeline').querySelector('[data-confirm]').click();await tick();await tick();assert.equal(tables.cp_service_messages[0].state,'confirmado');
 console.log('INSIGHTS_SERVICE_OK: reporte, PDF, correo preparado, registro y confirmación de atención');w.onload=null;dom.window.close();
})().catch(error=>{console.error(error);w.onload=null;dom.window.close();process.exit(1)});
