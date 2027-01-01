'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),targetArch=process.env.COREPOINT_ARTIFACT_ARCH||process.arch;
// Solo lo ejecuta CI en un perfil temporal. No inicia sesión ni escribe en Supabase.
async function checkNavigation(win,out){
 let phase='fixture';
 try{
 await win.webContents.executeJavaScript(`(()=>{
  const u='00000000-0000-4000-8000-000000000001',now=new Date().toISOString(),day=fechaLocalNomina(new Date());
  const owned=r=>({user_id:u,created_at:now,...r});
  const sale=owned({id:'qa-sale',legacy_ticket_id:'1',customer_name:'Cliente de prueba',phone:'',concept:'Venta de prueba',total:500,refunded_total:0,status:'completed',payment_method:'Transferencia'});
  const expense=owned({id:'qa-expense',descripcion:'Servicio de prueba',categoria:'Servicios',monto:100,proveedor:'Proveedor de prueba',fecha:day,details:{paymentStatus:'Pagado',paidOn:day,method:'Transferencia'}});
  const appointment=owned({id:'qa-appointment',titulo:'Cita de prueba',cliente:'Cliente de prueba',fecha:day,hora:'12:00',prioridad:'normal',hecho:false,details:{status:'confirmada',responsable:'Equipo de prueba',duracion:30}});
  const ticket=owned({id:1,cliente:'Cliente de prueba',concepto:'Venta de prueba',monto:500,telefono:''});
  const rows={
   cp_business_suppliers:[owned({id:'qa-supplier',name:'Proveedor de prueba',contact:'Equipo de compras',phone:'',email:'',rfc:'',address:'Domicilio de prueba',terms:'Pago contra entrega',active:true,revision:0})],
   cp_purchase_orders:[owned({id:'qa-order',supplier_id:'qa-supplier',warehouse_id:'qa-warehouse',supplier_name:'Proveedor de prueba',reference:'OC-QA',expected_on:day,items:[{product_id:1,description:'Producto de prueba',quantity:2,unit_cost:100}],subtotal:200,discount:0,tax:16,total:232,status:'ordenada',revision:1})],
   cp_finance_accounts:[owned({id:'qa-receivable',kind:'cobrar',party:'Cliente de prueba',concept:'Saldo de prueba',reference:'QA-001',phone:'',amount:200,due_on:day,status:'abierta'}),owned({id:'qa-payable',kind:'pagar',party:'Proveedor de prueba',concept:'Pago de prueba',reference:'QA-002',phone:'',amount:232,due_on:day,status:'abierta'})],
   cp_finance_payments:[],cp_service_cases:[owned({id:'qa-case',subject:'Seguimiento de prueba',customer:'Cliente de prueba',category:'Soporte',priority:'alta',status:'abierto',owner_name:'Equipo de prueba',due_on:day,description:'Caso de muestra exclusivo de la compilación',resolution:''})],
   cp_case_events:[],cp_service_messages:[owned({id:'qa-message',case_id:'qa-case',channel:'telefono',direction:'entrante',recipient:'',body:'Llamada de prueba',state:'registrado'})],
   cp_crm_contacts:[],cp_crm_deals:[],cp_crm_tasks:[],cp_crm_calls:[],cp_crm_campaigns:[],
   cp_inventory_records:[owned({id:'qa-location',kind:'location',product_id:1,warehouse_id:'qa-warehouse',supplier_id:null,title:'Pasillo A · prueba',due_on:null,status:'activo',details:{code:'A-01',capacity:'20'},revision:1})],cp_inventory_events:[],
   cp_work_records:[owned({id:'qa-work-crm',kind:'prospectos',title:'Prospecto de prueba',party:'Cliente QA',contact:'',owner_name:'Vendedor QA',due_on:day,priority:'alta',status:'pendiente',description:'Seguimiento comercial',reference:'QA-CRM',details:{source:'Redes'},revision:1}),owned({id:'qa-work-normal',kind:'proyectos',title:'Proyecto de prueba',party:'Empresa QA',contact:'',owner_name:'Operador QA',due_on:day,priority:'normal',status:'en_proceso',description:'Proyecto operativo',reference:'QA-ERP',details:{milestone:'Fase uno'},revision:1}),owned({id:'qa-contract',kind:'contratos',title:'Contrato QA',party:'Cliente QA',contact:'',owner_name:'',due_on:day,priority:'alta',status:'pendiente',description:'Compromiso de prueba',reference:'CT-QA',details:{starts_on:day,ends_on:day,renewal:'Automática',amount:'1500',obligations:'Entrega'},revision:1})],cp_work_events:[],
   cp_fixed_assets:[],cp_production_recipes:[],cp_production_plans:[],cp_cycle_counts:[],cp_sale_items:[],
   cp_business_goals:[owned({id:'qa-goal',month:day.slice(0,7)+'-01',sales_goal:1000,expense_budget:400,notes:'Meta de prueba'})],
   cp_business_events:[owned({id:'qa-event',action:'supplier.save',entity_id:'qa-supplier',summary:'Cuenta de prueba · supplier.save'})],
   cp_sales:[sale],tickets:[ticket],productos:[owned({id:1,nombre:'[QA] Producto de prueba (5 piezas) {costo:100.00} {min:8}',precio:150})],
   almacenes:[owned({id:'qa-warehouse',nombre:'Almacén de prueba',activo:true})],producto_existencias:[owned({id:'qa-stock',producto_id:1,almacen_id:'qa-warehouse',cantidad:5})],
   producto_stock_config:[owned({id:'qa-stock-config',producto_id:1,stock_minimo:8,stock_maximo:12,punto_reorden:8,stock_seguridad:2})],gastos:[expense],citas:[appointment]
  };
  for(const m of window.CPWorkSuite.modules.slice(25)) rows.cp_work_records.push(owned({id:'qa-'+m.kind,kind:m.kind,title:m.title+' de prueba',party:'Cliente QA',contact:'',owner_name:'Operador QA',due_on:day,priority:'normal',status:'pendiente',description:'Expediente sintético',reference:'QA-OPERACIÓN',details:{},revision:1}));
  window.__qaWriteAttempts=0;
  window.sb={auth:{getSession:async()=>({data:{session:null},error:null})},from(table){const filters=[];let cap=500,one=false;return {select(){return this},eq(k,v){filters.push(r=>r[k]===v);return this},gte(k,v){filters.push(r=>r[k]>=v);return this},lte(k,v){filters.push(r=>r[k]<=v);return this},lt(k,v){filters.push(r=>r[k]<v);return this},gt(k,v){filters.push(r=>r[k]>v);return this},order(){return this},limit(n){cap=n;return this},range(){return this},maybeSingle(){one=true;return this},then(resolve,reject){return Promise.resolve().then(()=>{const data=(rows[table]||[]).filter(r=>filters.every(f=>f(r))).slice(0,cap);return {data:one?(data[0]||null):data,error:null};}).then(resolve,reject)},insert(){window.__qaWriteAttempts++;throw Error('CI no permite escrituras')},update(){window.__qaWriteAttempts++;throw Error('CI no permite escrituras')},delete(){window.__qaWriteAttempts++;throw Error('CI no permite escrituras')}}},rpc(name,params){if(name==='cp_work_step'){const index=rows.cp_work_records.findIndex(r=>r.id===params.p_record_id),row=rows.cp_work_records[index];if(!row||row.revision!==params.p_expected_revision)return Promise.resolve({data:null,error:{message:'Revisión incorrecta'}});const next={...row,details:{...row.details,[params.p_step]:params.p_value},revision:row.revision+1};rows.cp_work_records[index]=next;return Promise.resolve({data:next,error:null})}window.__qaWriteAttempts++;throw Error('CI no permite operaciones de escritura')}};
  window._currentUserId=u;window._cfgNegocio={nombreNegocio:'Negocio de prueba · QA'};
  document.querySelector('.nav-title').textContent='Negocio de prueba · QA';
  ['login-overlay','section-pass-overlay','cp-operator-overlay','splash','welcome-premium'].forEach(id=>{const e=document.getElementById(id);if(e){e.style.display='none';e.classList.remove('open');}});
  window._cpOperatorRequired=false;
  ['gestion','empleados','agenda','gastos','cotizaciones','dashboard','inventario','historial','planning','reportes','atencion','crm','work-suite'].forEach(name=>seccionesDesbloqueadas.add(name));
  chartJsReady=true;_historialEstado='listo';baseDeDatosLocal=[ticket];
  _empleadosEstado='listo';empleadosDB=[owned({id:'qa-employee',nombre:'Empleado de prueba',rol:'Encargado',telefono:'',salario:5000,bono:0,deduccion:0,status:'activo',turno:'Flexible',details:{code:'QA-001',department:'Operaciones',hired:day,contract:'Indefinido'}})];pagosNominaDB=[];
  _citasEstado='listo';citasDB=[appointment];_gastosEstado='listo';gastosDB=[expense];
  _cotizacionesEstado='listo';cotizacionesDB=[owned({id:'qa-quote',cliente:'Cliente de prueba',concepto:'Cotización de prueba',monto:116,validez:day,estado:'pendiente',details:{}})];
  return true;
 })()`);
 win.setSize(1440,1000);win.showInactive();
 phase='alta del propietario y captura por teclado';
 const onboarding=await win.webContents.executeJavaScript(`(async()=>{
  _cfgCargada=true;window._PIN_ADMIN=null;
  window.cpOpenOperatorModal(true);document.getElementById('cp-operator-select').value='owner';window.cpPrepareOperatorLogin();
  const setup=!document.getElementById('cp-operator-recovery').hidden;
  const save=guardarConfigLocal;
  try{
   guardarConfigLocal=async d=>d.pin.startsWith('pbkdf2$');
   const stored=await cpStoreOwnerPin('384926');
   const valid=await cpOwnerPinMatches('384926');
   const wrong=await cpOwnerPinMatches('1234');
   const noSecret=!('pin' in cpSafePreferences({pin:window._PIN_ADMIN}));
   return {setup,stored,valid,wrong,noSecret,sandbox:typeof require==='undefined'};
  }finally{guardarConfigLocal=save;window._PIN_ADMIN=null}
 })()`);
 assert(onboarding.setup&&onboarding.stored&&onboarding.valid&&!onboarding.wrong&&onboarding.noSecret&&onboarding.sandbox,'Alta y verificación del propietario '+JSON.stringify(onboarding));
 phase='ingreso de operador';
 const denied=await win.webContents.executeJavaScript(`(()=>{_cfgCargada=true;window._PIN_ADMIN='9876';window.cpOpenOperatorModal(true);document.getElementById('cp-operator-select').value='owner';window.cpPrepareOperatorLogin();document.getElementById('cp-operator-pin').value='1234';document.getElementById('cp-operator-submit').click();return {open:document.getElementById('cp-operator-overlay').classList.contains('open'),message:document.getElementById('cp-operator-help').textContent,state:document.getElementById('cp-operator-help').dataset.state,button:document.getElementById('cp-operator-submit').disabled}})()`);
 assert(denied.open&&denied.message.includes('PIN incorrecto')&&denied.state==='error'&&!denied.button,'Un PIN incorrecto debe mostrar error visible y permitir otro intento');
 const admitted=await win.webContents.executeJavaScript(`(()=>{document.getElementById('cp-operator-pin').value='9876';document.getElementById('cp-operator-submit').click();return {open:document.getElementById('cp-operator-overlay').classList.contains('open'),required:window._cpOperatorRequired,actor:window.cpEnterpriseStatus().actor.id,writes:window.__qaWriteAttempts}})()`);
 assert(!admitted.open&&!admitted.required&&admitted.actor==='owner'&&admitted.writes===0,'El PIN válido debe cerrar el acceso y abrir la sesión sin escrituras remotas');
 await new Promise(resolve=>setTimeout(resolve,80));
 const operationalMenu=await win.webContents.executeJavaScript(`(()=>{const group=document.getElementById('sb-ops7'),list=document.getElementById('cp-ops7-list');const visible=!document.getElementById('cp-operational-menu').hidden&&getComputedStyle(group).display!=='none';group.click();return {visible,expanded:group.getAttribute('aria-expanded'),count:list.querySelectorAll('[data-work-top]').length,shown:[...list.querySelectorAll('[data-work-top]')].filter(b=>!b.hidden&&getComputedStyle(b).display!=='none').length}})()`);
 assert.deepEqual(operationalMenu,{visible:true,expanded:'true',count:7,shown:7},'Los siete módulos deben ser visibles desde el menú después de ingresar');
 fs.writeFileSync(path.join(out,'modulos-siete-visible.png'),(await win.webContents.capturePage()).toPNG());

 const checks=[];
 async function check(name,activate,screenshot){
  phase='vista '+name+' / '+activate.slice(0,90);
  await win.webContents.executeJavaScript(activate);
  await new Promise(resolve=>setTimeout(resolve,180));
  const result=await win.webContents.executeJavaScript(`(()=>{
   const e=document.getElementById('view-'+${JSON.stringify(name)}),r=e.getBoundingClientRect(),style=getComputedStyle(e);
   const active=Array.from(document.querySelectorAll('.view[id^="view-"].active')).map(v=>v.id);
   const text=e.innerText.trim();const hit=document.elementFromPoint(Math.min(innerWidth-10,r.x+r.width/2),Math.max(100,Math.min(innerHeight-20,r.y+35)));
   return {view:${JSON.stringify(name)},display:style.display,width:r.width,height:r.height,active,textLength:text.length,uncovered:!!hit&&e.contains(hit),writes:window.__qaWriteAttempts};
  })()`);
  checks.push(result);
  fs.writeFileSync(path.join(out,'navegacion-progreso-'+process.platform+'-'+targetArch+'.json'),JSON.stringify({checks,targetArch,hostArch:process.arch,nativeLaunchTested:targetArch===process.arch},null,2));
  if(screenshot){const image=await win.webContents.capturePage();assert(!image.isEmpty());fs.writeFileSync(path.join(out,screenshot),image.toPNG());}
  assert.notEqual(result.display,'none',name+' debe ser visible');assert(result.width>300&&result.height>60,name+' debe ocupar espacio visible');assert(result.textLength>20,name+' debe mostrar contenido');assert(result.uncovered,name+' no debe quedar tapado por otra capa');assert.deepEqual(result.active,['view-'+name]);assert.equal(result.writes,0);
 }
 await check('gestion',`document.getElementById('sb-gestion').scrollIntoView({block:'nearest'});document.getElementById('sb-gestion').click();`,'gestion-inicio.png');
 const labels=['Proveedores','Compras','Por cobrar','Por pagar','Posventa y soporte','Reposición','Metas y presupuestos','Bitácora'];
 for(const label of labels)await check('gestion',`Array.from(document.querySelectorAll('#mgmt-tabs button')).find(b=>b.textContent.trim()===${JSON.stringify(label)}).click();`,label==='Proveedores'?'gestion-proveedores.png':null);
 for(const name of ['empleados','agenda','gastos','cotizaciones','dashboard'])await check(name,`document.getElementById('sb-'+${JSON.stringify(name)}).click();`,name==='empleados'?'empleados-visible.png':null);
 for(const name of ['planning','reportes','atencion','crm'])await check(name,`document.getElementById('sb-'+${JSON.stringify(name)}).click();`,name==='reportes'?'reportes-visible.png':name==='atencion'?'atencion-visible.png':null);
 await check('reportes',`document.getElementById('sb-reportes').click();document.getElementById('cp-open-decisions').click();`);
 await win.webContents.executeJavaScript(`(()=>{document.getElementById('cp-dec-kind').value='hours';document.getElementById('cp-dec-from').value='2020-01-01';document.getElementById('cp-dec-to').value='2099-12-31';document.getElementById('cp-dec-generate').click();})()`);
 await new Promise(resolve=>setTimeout(resolve,300));
 const decisions=await win.webContents.executeJavaScript(`({tools:document.getElementById('cp-dec-kind').options.length,visible:!document.getElementById('cp-decisions').hidden,summary:document.getElementById('cp-dec-summary').textContent,csv:document.getElementById('cp-dec-csv').disabled,pdf:document.getElementById('cp-dec-pdf').disabled})`);
 assert.equal(decisions.tools,13,'El centro debe ofrecer las 13 herramientas');
 assert(decisions.visible&&decisions.summary.includes('tickets')&&!decisions.csv&&!decisions.pdf,'Analizar debe mostrar las ventas y habilitar exportaciones');
 fs.writeFileSync(path.join(out,'decisiones-visible.png'),(await win.webContents.capturePage()).toPNG());
 assert(await win.webContents.executeJavaScript(`(()=>{document.getElementById('cp-back-reports').click();return document.getElementById('cp-decisions').hidden})()`),'Volver a reportes debe cerrar las herramientas');
 await win.webContents.executeJavaScript(`(()=>{document.getElementById('cp-report-kind').value='ventas';document.getElementById('cp-report-from').value=fechaLocalNomina(new Date());document.getElementById('cp-report-to').value=fechaLocalNomina(new Date());document.getElementById('cp-report-load').click();})()`);
 await new Promise(resolve=>setTimeout(resolve,250));
 const report=await win.webContents.executeJavaScript(`({status:document.getElementById('cp-report-status').textContent,csv:document.getElementById('cp-report-csv').disabled,pdf:document.getElementById('cp-report-pdf').disabled})`);
 assert(report.status.includes('1 registros')&&!report.csv&&!report.pdf,'El botón Generar reporte debe cargar ventas y habilitar descargas');
 await win.webContents.executeJavaScript(`document.getElementById('sb-atencion').click()`);
 await new Promise(resolve=>setTimeout(resolve,250));
 const service=await win.webContents.executeJavaScript(`(()=>{const c=document.querySelector('#cp-service-cases [data-case]');if(c)c.click();return {caseVisible:!!c,template:!!document.getElementById('cp-service-template'),composer:!document.getElementById('cp-service-composer').hidden}})()`);
 assert(service.caseVisible&&service.template,'Atención debe mostrar el caso y su compositor');
 await new Promise(resolve=>setTimeout(resolve,250));
 assert(await win.webContents.executeJavaScript(`!document.getElementById('cp-service-composer').hidden`),'El botón del caso debe abrir el historial');
 const quote=await win.webContents.executeJavaScript(`(()=>{document.getElementById('sb-cotizaciones').click();abrirNuevaCotizacion();const overlay=document.getElementById('modal-cot-overlay');return {open:overlay.classList.contains('open'),catalog:!!document.getElementById('ops-cot-catalog'),delivery:!!document.getElementById('ops-cot-delivery'),deposit:!!document.getElementById('ops-cot-deposit')}})()`);
 assert(quote.open&&quote.catalog&&quote.delivery&&quote.deposit,'La ventana de cotización debe abrir y mostrar sus campos nuevos');
 assert(await win.webContents.executeJavaScript(`(()=>{cerrarModalCot();return !document.getElementById('modal-cot-overlay').classList.contains('open')})()`),'El botón de cerrar cotización debe despejar la pantalla');
 await check('gestion',`document.getElementById('sb-gestion').click();`);
 phase='paneles avanzados';
 const advancedCount=await win.webContents.executeJavaScript(`({modules:document.querySelectorAll('[data-advanced-open]').length,options:Object.values(window.CPAdvanced?.definitions||{}).reduce((n,d)=>n+Object.keys(d.modes).length,0),home:!!document.querySelector('#view-operacion [data-advanced-open]')})`);
 assert.equal(advancedCount.modules,15,'Las opciones avanzadas deben aparecer en 15 módulos');
 assert.equal(advancedCount.options,45,'Deben estar disponibles 45 herramientas contextuales');
 assert.equal(advancedCount.home,false,'La pantalla inicial debe conservarse sin opciones nuevas');
 await check('work-suite',`document.querySelector('[data-work-kind=proyectos]').click();`,'trabajo-empresarial.png');
 await new Promise(resolve=>setTimeout(resolve,200));
 assert(await win.webContents.executeJavaScript(`document.getElementById('cp-work-list').textContent.includes('Proyecto de prueba')`),'Proyectos debe mostrar registros reales de la cuenta');
 await check('crm',`document.querySelector('[data-work-kind=prospectos]').click();`,'crm-prospectos.png');
 await new Promise(resolve=>setTimeout(resolve,200));
 assert(await win.webContents.executeJavaScript(`document.getElementById('cp-work-list').textContent.includes('Prospecto de prueba')`),'Prospectos debe mostrar registros reales de la cuenta');
 assert(await win.webContents.executeJavaScript(`document.querySelectorAll('[data-work-kind]:not([hidden])').length===32`),'Los 32 módulos deben estar visibles para el dueño');
 phase='captura de mantenimiento';
 await win.webContents.executeJavaScript(`document.querySelector('[data-work-kind=mantenimiento]').click()`);
 await new Promise(resolve=>setTimeout(resolve,160));
 const preview=await win.webContents.executeJavaScript(`(()=>{
  document.querySelector('[data-work-action=new]').click();
  const form=document.getElementById('cp-work-form');
  for(const [key,value] of Object.entries({equipment:'Telar industrial · TL-04',type:'Preventivo',title:'Lubricación y ajuste de tensión',location:'Planta 1 · Tejido',owner_name:'Equipo técnico',performed_on:'2026-12-15',frequency:'30',hours:'3',rate:'250',parts:'420',downtime:'4'})){
   const node=form.elements.namedItem(key);node.value=value;node.dispatchEvent(new Event('input',{bubbles:true}));
  }
  return {day:form.elements.namedItem('due_on').value,cost:document.getElementById('cp-entry-metrics').innerText,valid:form.checkValidity()};
 })()`);
 assert(preview.day==='2027-01-14'&&preview.cost.replace(/[^0-9]/g,'').includes('117000')&&preview.valid,'Fecha y costo de mantenimiento '+JSON.stringify(preview));
 await new Promise(resolve=>setTimeout(resolve,200));
 fs.writeFileSync(path.join(out,'captura-mantenimiento.png'),(await win.webContents.capturePage()).toPNG());
 await win.webContents.executeJavaScript(`document.querySelector('[data-work-action=cancel]').click()`);
 phase='siete módulos operativos';
 for(const kind of ['pedidos_clientes','reposicion','devoluciones_operativas','rutas_reparto','lotes_calidad','turnos_produccion','seguimiento_servicio']){
  await win.webContents.executeJavaScript(`document.querySelector('[data-work-kind=${kind}]').click()`);
  await new Promise(resolve=>setTimeout(resolve,140));
  const checks=await win.webContents.executeJavaScript(`(()=>{document.querySelector('[data-work-action=new]').click();const count=window.CPWorkSuite.byKind['${kind}'].fields.filter(f=>!document.getElementById('cp-work-form').elements.namedItem(f.key)).length;document.querySelector('[data-work-action=cancel]').click();return {title:document.getElementById('cp-work-title').textContent,count,buttons:document.querySelectorAll('[data-work-kind=${kind}]').length}})()`);
  assert(checks.title&&checks.count===0&&checks.buttons===1,kind+' debe crear un expediente y aparecer en el panel');
  assert(await win.webContents.executeJavaScript(`!document.getElementById('sb-${kind}').hidden`),kind+' debe aparecer en el menú principal');
  await win.webContents.executeJavaScript(`document.querySelector('[data-work-record=qa-${kind}]').click()`);
  const actions=await win.webContents.executeJavaScript(`document.querySelectorAll('#cp-work-detail [data-work-step]').length`);
  assert.equal(actions,8,kind+' debe ofrecer ocho funciones en el expediente');
 }
 phase='programar ruta y revisar el mapa';
 await win.webContents.executeJavaScript(`document.querySelector('[data-work-kind=rutas_reparto]').click()`);
 await new Promise(resolve=>setTimeout(resolve,150));
 const routeCheck=await win.webContents.executeJavaScript(`(()=>{
   const visible=!document.getElementById('cp-follow').hidden;
   document.querySelector('[data-work-action=new]').click();
   const form=document.getElementById('cp-work-form');
   form.elements.namedItem('origin').value='San Francisco del Rincón, Guanajuato';
   form.elements.namedItem('destination').value='León, Guanajuato';
   const canvas=form.querySelector('.rt-map');
   form.querySelector('[data-draw]').click();
   const rect=canvas.getBoundingClientRect();
   for(const [dx,dy] of [[0.28,0.70],[0.46,0.6],[0.66,0.37]]){
    const args={clientX:rect.left+rect.width*dx,clientY:rect.top+rect.height*dy};
    canvas.onpointerdown({target:canvas,clientX:args.clientX,clientY:args.clientY,pointerId:-1});
    canvas.onpointerup(args);
   }
   return {visible,points:canvas.querySelectorAll('circle').length,select:!!form.querySelector('.rt-device'),link:typeof window.cpRoutes?.gps==='function'};
 })()`);
 assert(routeCheck.visible&&routeCheck.points===2&&routeCheck.select&&routeCheck.link,'Mapa, recorrido manual y vínculo de unidad '+JSON.stringify(routeCheck));
 await win.webContents.executeJavaScript(`document.querySelector('[data-work-action=cancel]').click();document.getElementById('cp-follow').click()`);
 assert(await win.webContents.executeJavaScript(`!!document.querySelector('.rt-follow[open] .rt-live')`),'Seguimiento visible');
 await win.webContents.executeJavaScript(`document.querySelector('.rt-follow [data-stop]').click()`);
 phase='guardar paso operativo';
 await win.webContents.executeJavaScript(`(()=>{document.querySelector('[data-work-kind=pedidos_clientes]').click();})()`);
 await new Promise(resolve=>setTimeout(resolve,150));
 const before=await win.webContents.executeJavaScript(`(()=>{document.querySelector('[data-work-record=qa-pedidos_clientes]').click();document.querySelector('[data-work-step=sku]').click();const dialog=document.getElementById('cp-work-step-dialog');dialog.querySelector('[name=sku]').value='QA-SKU-01';dialog.querySelector('button[type=submit]').click();return {open:dialog.open,step:dialog.dataset.key}})()`);
 assert(before.open&&before.step==='sku','El paso debe abrir un formulario y poder guardarse');
 await new Promise(resolve=>setTimeout(resolve,250));
 const after=await win.webContents.executeJavaScript(`({open:document.getElementById('cp-work-step-dialog').open,history:document.getElementById('cp-work-detail').textContent.includes('QA-SKU-01'),writes:window.__qaWriteAttempts})`);
 assert(!after.open&&after.history&&after.writes===0,'El paso debe guardarse y mostrarse sin escrituras remotas en CI: '+JSON.stringify(after));
 phase='módulos nuevos';
 for(const kind of ['contratos','auditorias','capacitaciones']){
  await win.webContents.executeJavaScript(`document.querySelector('[data-work-kind=${kind}]').click()`);
  await new Promise(resolve=>setTimeout(resolve,150));
  const checks=await win.webContents.executeJavaScript(`(()=>{document.querySelector('[data-work-action=new]').click();const count=window.CPWorkSuite.byKind['${kind}'].fields.filter(f=>!document.getElementById('cp-work-form').elements.namedItem(f.key)).length;document.querySelector('[data-work-action=cancel]').click();return {title:document.getElementById('cp-work-title').textContent,count,reports:document.querySelectorAll('#cp-work-domain [data-work-report]').length}})()`);
  assert(checks.title&&checks.count===0,kind+' debe incluir todos los datos de su operación');
  assert.equal(checks.reports,7,kind+' debe ofrecer seis vistas y el regreso al listado');
 }
 await win.webContents.executeJavaScript(`document.querySelector('[data-work-kind=contratos]').click()`);
 await new Promise(resolve=>setTimeout(resolve,150));
 phase='filtro de contratos';
 const contract=await win.webContents.executeJavaScript(`(()=>{document.querySelector('[data-work-report=vencen]').click();const title=document.getElementById('cp-work-list').textContent;document.querySelector('[data-work-action=select-visible]').click();return {title,selected:document.getElementById('cp-work-selected-count').textContent,writes:window.__qaWriteAttempts}})()`);
 assert(contract.title.includes('Contrato QA')&&contract.selected.includes('1 seleccionados')&&contract.writes===0,'Vistas y selección de contratos deben funcionar sin escribir');
 await win.webContents.executeJavaScript(`document.querySelector('#view-gestion [data-advanced-open]').click()`);
 await new Promise(resolve=>setTimeout(resolve,350));
 phase='consulta de gestión';
 const advancedGestion=await win.webContents.executeJavaScript(`({visible:!document.querySelector('#view-gestion .cp-advanced-panel').hidden,status:document.querySelector('#view-gestion [data-advanced-status]').textContent,table:document.querySelector('#view-gestion [data-advanced-table]').textContent,csv:document.querySelector('#view-gestion [data-advanced-csv]').disabled})`);
 assert(advancedGestion.visible&&advancedGestion.status.includes('registros')&&advancedGestion.table.includes('Proveedor de prueba')&&!advancedGestion.csv,'Gestión avanzada debe consultar órdenes reales y habilitar exportación');
 fs.writeFileSync(path.join(out,'gestion-avanzada.png'),(await win.webContents.capturePage()).toPNG());
 await win.webContents.executeJavaScript(`document.querySelector('#view-gestion [data-advanced-close]').click();document.getElementById('sb-inventario').click();document.querySelector('#view-inventario [data-advanced-open]').click()`);
 await new Promise(resolve=>setTimeout(resolve,350));
 const advancedStock=await win.webContents.executeJavaScript(`({visible:!document.querySelector('#view-inventario .cp-advanced-panel').hidden,table:document.querySelector('#view-inventario [data-advanced-table]').textContent})`);
 assert(advancedStock.visible&&advancedStock.table.includes('Almacén de prueba'),'Inventario avanzado debe mostrar las existencias por almacén');
 await win.webContents.executeJavaScript(`document.getElementById('cp-inv7-open').click()`);
 await new Promise(resolve=>setTimeout(resolve,350));
 phase='siete herramientas de inventario';
 const inventorySeven=await win.webContents.executeJavaScript(`({tabs:document.querySelectorAll('[data-inv7-tab]').length,visible:!document.getElementById('cp-inv7').hidden,record:document.getElementById('cp-inv7-list').textContent.includes('Pasillo A'),writes:window.__qaWriteAttempts})`);
 assert(inventorySeven.visible&&inventorySeven.tabs===7&&inventorySeven.record&&inventorySeven.writes===0,'Las siete herramientas deben mostrar ubicaciones de la cuenta sin escribir');
 await win.webContents.executeJavaScript(`document.querySelector('[data-inv7-tab=lots]').click()`);
 assert(await win.webContents.executeJavaScript(`document.getElementById('cp-inv7-count').textContent.includes('Lotes y caducidad')`),'La pestaña de lotes debe responder');
 await win.webContents.executeJavaScript(`document.querySelector('[data-inv7-tab=snapshots]').click();document.getElementById('cp-inv7-new').click()`);
 assert(await win.webContents.executeJavaScript(`document.getElementById('cp-inv7-dialog').open&&document.getElementById('cp-inv7-fields').querySelector('[name=warehouse_id]')!==null`),'El formulario de corte debe abrir y permitir escoger almacén');
 await win.webContents.executeJavaScript(`document.getElementById('cp-inv7-cancel').click()`);
 assert(await win.webContents.executeJavaScript(`!document.getElementById('cp-inv7-dialog').open&&window.__qaWriteAttempts===0`),'Cancelar debe cerrar sin guardar');
 fs.writeFileSync(path.join(out,'inventario-avanzado.png'),(await win.webContents.capturePage()).toPNG());
 phase='navegación por teclado';
 const keyboard=await win.webContents.executeJavaScript(`(()=>{const send=(target,key,extra={})=>target.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...extra}));send(document,'k',{ctrlKey:true});const palette=document.getElementById('cp-keyboard-palette');const input=document.getElementById('cp-keyboard-search');if(palette.hidden)return {opened:false};input.value='cotizaciones';input.dispatchEvent(new Event('input',{bubbles:true}));const matches=document.getElementById('cp-keyboard-results').textContent.includes('Cotizaciones');send(input,'Enter');return {opened:true,matches,closed:palette.hidden,view:document.querySelector('.view.active')?.id,writes:window.__qaWriteAttempts}})()`);
 assert(keyboard.opened&&keyboard.matches&&keyboard.closed&&keyboard.view==='view-cotizaciones'&&keyboard.writes===0,'Ctrl+K, búsqueda y Enter deben abrir Cotizaciones sin escrituras');
 fs.writeFileSync(path.join(out,'teclado-visible.png'),(await win.webContents.capturePage()).toPNG());
 const result={passed:true,fixture:'Datos sintéticos y perfil temporal; sin sesión real ni escrituras',checks};
 fs.writeFileSync(path.join(out,'navegacion-'+process.platform+'-'+targetArch+'.json'),JSON.stringify({...result,targetArch,hostArch:process.arch,nativeLaunchTested:targetArch===process.arch},null,2));
 return {passed:true,viewsChecked:checks.length,screenshots:['gestion-inicio.png','gestion-proveedores.png','empleados-visible.png','reportes-visible.png','atencion-visible.png','decisiones-visible.png','gestion-avanzada.png','inventario-avanzado.png']};
 }catch(error){throw new Error('Navegación en '+phase+': '+(error.stack||error));}
}
module.exports={checkNavigation};
