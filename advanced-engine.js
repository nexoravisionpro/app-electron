/* Paneles operativos: cálculos sobre registros confirmados de la cuenta. */
((root,factory)=>{const api=factory();root.CPAdvanced=api;if(typeof module==='object'&&module.exports)module.exports=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const num=v=>Number.isFinite(Number(v))?Number(v):0,round=v=>Math.round((v+Number.EPSILON)*100)/100;
 const date=v=>String(v||'').slice(0,10),money=v=>round(num(v));
 const name=v=>String(v||'').replace(/^\[[^\]]*\]\s*/,'').replace(/\s*\{[^}]*\}/g,'').trim();
 const days=(a,b)=>Math.round((Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000);
 const definitions={
  inventario:{permission:'inventory',modes:{almacenes:['Existencias por almacén',['products','stock','warehouses','stockConfig']],reponer:['Reposición configurable',['products','stock','stockConfig']],excedentes:['Excedentes sobre máximo',['products','stock','stockConfig']]}},
  historial:{permission:'history',modes:{tickets:['Comprobantes pendientes',['sales']],devoluciones:['Devoluciones registradas',['returns','sales']],articulos:['Artículos vendidos',['sales','items']]}},
  caja:{permission:'cash',modes:{abiertas:['Cajas abiertas',['cashSessions']],diferencias:['Diferencias al cierre',['cashSessions']],metodos:['Métodos de pago POS',['sales']]}},
  crm:{permission:'quotes',modes:{seguimiento:['Seguimiento vencido',['deals','tasks']],duplicados:['Contactos posiblemente duplicados',['contacts']],embudo:['Oportunidades por etapa',['deals']]}},
  cotizaciones:{permission:'quotes',modes:{vigencia:['Propuestas por vencer',['quotes']],aceptadas:['Propuestas aceptadas',['quotes']],clientes:['Propuestas por cliente',['quotes']]}},
  empleados:{permission:'manage_team',modes:{plantilla:['Plantilla y turnos',['employees']],incidencias:['Incidencias del personal',['employees','staffEvents']],antiguedad:['Antigüedad registrada',['employees']]}},
  agenda:{permission:'schedule',modes:{atrasadas:['Citas atrasadas',['appointments']],proximas:['Próximas citas',['appointments']],responsables:['Carga por responsable',['appointments']]}},
  gastos:{permission:'expenses',modes:{pendientes:['Gastos pendientes',['expenses']],categorias:['Gastos por categoría',['expenses']],proveedores:['Gastos por proveedor',['expenses']]}},
  gestion:{permission:'inventory',modes:{recepciones:['Recepciones pendientes',['purchases']],proveedores:['Fichas de proveedor incompletas',['suppliers']],ordenes:['Órdenes por estado',['purchases']]}},
  planning:{permission:'inventory',modes:{materiales:['Materiales faltantes',['plans','recipes','stock','products']],mantenimiento:['Mantenimiento pendiente',['assets']],conteos:['Diferencias de conteo',['counts','products']]}},
  atencion:{permission:'customers',modes:{plazos:['Casos por fecha objetivo',['cases']],mensajes:['Mensajes sin confirmar',['messages','cases']],canales:['Actividad por canal',['messages']]}},
  dashboard:{permission:'reports',modes:{ventas_recientes:['Ventas recientes',['sales']],clientes:['Ventas por cliente',['sales']],cobros:['Cobros por método',['sales']]}},
  inteligencia:{permission:'reports',modes:{agotados:['Productos agotados',['products','stock']],propuestas:['Cotizaciones pendientes vencidas',['quotes']],servicio:['Casos vencidos',['cases']]}},
  config:{permission:'settings',modes:{stock:['Productos sin reglas de stock',['products','stock','stockConfig']],proveedores:['Proveedores sin contacto',['suppliers']],personal:['Personal sin correo de expediente',['employees']]}},
  reportes:{permission:'reports',modes:{diarias:['Ventas por día',['sales']],egresos:['Gastos por categoría',['expenses']],casos:['Casos por prioridad',['cases']]}}
 };
 const sources={
  products:['productos','id,nombre,precio'],stock:['producto_existencias','id,producto_id,almacen_id,cantidad'],
  warehouses:['almacenes','id,nombre,activo'],stockConfig:['producto_stock_config','id,producto_id,stock_minimo,stock_maximo,punto_reorden,stock_seguridad'],
  sales:['cp_sales','id,created_at,customer_name,total,refunded_total,status,ticket_status,payment_method'],
  items:['cp_sale_items','id,sale_id,product_id,name,quantity,returned_quantity,unit_price'],
  returns:['cp_returns','id,created_at,sale_id,reason,total,restocked'],
  cashSessions:['cp_cash_sessions','id,opened_at,closed_at,operator_name,opening_amount,expected_amount,counted_amount,variance,status'],
  deals:['cp_crm_deals','id,titulo,cliente,etapa,importe,responsable,proximo_contacto'],
  tasks:['cp_crm_tasks','id,titulo,responsable,fecha_limite,estado'],contacts:['cp_crm_contacts','id,nombre,telefono,correo,empresa,activo'],
  quotes:['cotizaciones','id,cliente,concepto,monto,validez,estado,created_at'],
  employees:['empleados','id,nombre,rol,turno,status,details'],staffEvents:['cp_staff_events','id,employee_id,kind,day,minutes,note'],
  appointments:['citas','id,titulo,cliente,fecha,hora,hecho,details'],expenses:['gastos','id,descripcion,categoria,monto,proveedor,fecha,details'],
  purchases:['cp_purchase_orders','id,supplier_name,reference,expected_on,total,status'],
  suppliers:['cp_business_suppliers','id,name,contact,phone,email,active'],
  plans:['cp_production_plans','id,recipe_id,quantity,due_on,status'],recipes:['cp_production_recipes','id,name,product_id,components,active'],
  assets:['cp_fixed_assets','id,name,location,service_due_on,status'],counts:['cp_cycle_counts','id,product_id,warehouse_id,expected_quantity,counted_quantity,variance,reason,created_at'],
  cases:['cp_service_cases','id,subject,customer,priority,status,owner_name,due_on'],
  messages:['cp_service_messages','id,case_id,channel,direction,recipient,state,created_at']
 };
 function compute(view,mode,data,options={}){
  if(!definitions[view]?.modes[mode])throw Error('Opción no disponible');
  const list=k=>data[k]||[],today=options.today||new Date().toISOString().slice(0,10),threshold=Math.min(365,Math.max(1,num(options.days)||7));
  const by=(k,id='id')=>new Map(list(k).map(r=>[String(r[id]),r]));
  const products=by('products'),warehouses=by('warehouses'),cases=by('cases');
  const pName=id=>name(products.get(String(id))?.nombre)||String(id||'Sin producto');
  const stock=new Map();for(const s of list('stock'))stock.set(String(s.producto_id),round((stock.get(String(s.producto_id))||0)+num(s.cantidad)));
  const config=by('stockConfig','producto_id');
  let headers=[],rows=[],note='';
  const add=(cells,action=null)=>rows.push({cells,action});
  const aggregate=(source,key,init,step)=>{const map=new Map();for(const item of source){const k=key(item);map.set(k,step(map.has(k)?map.get(k):init(),item));}return [...map];};
  if(view==='inventario'){
   if(mode==='almacenes'){
    headers=['Producto','Almacén','Existencia','Mínimo','Estado'];
    for(const s of list('stock')){const min=num(config.get(String(s.producto_id))?.stock_minimo),q=num(s.cantidad);
     add([pName(s.producto_id),warehouses.get(String(s.almacen_id))?.nombre||s.almacen_id,q,min,q<=0?'Agotado':q<min?'Bajo':'Disponible'],{kind:'product',id:s.producto_id});}
   }else{
    headers=['Producto','Existencia total',mode==='reponer'?'Punto de reorden':'Máximo','Diferencia','Estado'];
    for(const p of list('products')){const q=stock.get(String(p.id))||0,c=config.get(String(p.id))||{},target=mode==='reponer'?Math.max(num(c.punto_reorden),num(c.stock_minimo),num(c.stock_seguridad)):num(c.stock_maximo);
     const delta=mode==='reponer'?Math.max(0,round(target-q)):Math.max(0,round(q-target));
     if(target>0&&delta>0)add([pName(p.id),q,target,delta,mode==='reponer'?'Comprar / revisar':'Revisar exceso'],{kind:'product',id:p.id});}
    note='Se muestran productos con niveles configurados y diferencia positiva.';
   }
  }
  if(view==='historial'){
   if(mode==='tickets'){headers=['Venta','Cliente','Fecha','Neto MXN','Comprobante'];for(const s of list('sales').filter(s=>['completed','partially_refunded'].includes(s.status)&&s.ticket_status!=='sent'))add([s.id,s.customer_name,date(s.created_at),money(num(s.total)-num(s.refunded_total)),s.ticket_status||'pendiente'],{kind:'history'});}
   if(mode==='devoluciones'){headers=['Devolución','Venta','Fecha','Motivo','Importe MXN','Reintegrado'];for(const r of list('returns'))add([r.id,r.sale_id,date(r.created_at),r.reason,money(r.total),r.restocked?'Sí':'No'],{kind:'history'});}
   if(mode==='articulos'){headers=['Producto','Unidades netas','Venta estimada MXN','Tickets'];const valid=new Set(list('sales').filter(s=>['completed','partially_refunded'].includes(s.status)).map(s=>String(s.id)));for(const [label,a] of aggregate(list('items').filter(i=>valid.has(String(i.sale_id))),i=>i.name||String(i.product_id),()=>({qty:0,total:0,tickets:new Set()}),(a,i)=>{const q=Math.max(0,num(i.quantity)-num(i.returned_quantity));a.qty+=q;a.total+=q*num(i.unit_price);a.tickets.add(i.sale_id);return a;}))add([label,round(a.qty),money(a.total),a.tickets.size],{kind:'history'});}
  }
  if(view==='caja'){
   if(mode==='metodos'){headers=['Método','Tickets','Venta neta MXN'];for(const [method,a] of aggregate(list('sales').filter(s=>['completed','partially_refunded'].includes(s.status)),s=>s.payment_method||'Sin método',()=>({count:0,total:0}),(a,s)=>({count:a.count+1,total:a.total+num(s.total)-num(s.refunded_total)})))add([method,a.count,money(a.total)],{kind:'cash'});}
   else{headers=['Sesión','Operador','Apertura','Cierre','Diferencia MXN','Estado'];for(const s of list('cashSessions').filter(s=>mode==='abiertas'?s.status==='open':s.status!=='open'&&Math.abs(num(s.variance))>.001))add([s.id,s.operator_name,date(s.opened_at),date(s.closed_at),money(s.variance),s.status],{kind:'cash'});}
  }
  if(view==='crm'){
   if(mode==='seguimiento'){headers=['Tipo','Asunto','Cliente / responsable','Fecha','Estado'];for(const d of list('deals').filter(d=>d.proximo_contacto&&date(d.proximo_contacto)<=today&&!['ganada','perdida'].includes(String(d.etapa).toLowerCase())))add(['Oportunidad',d.titulo,d.cliente,date(d.proximo_contacto),date(d.proximo_contacto)<today?'Vencido':'Hoy'],{kind:'crm',page:'deals'});for(const t of list('tasks').filter(t=>t.estado!=='realizada'&&t.fecha_limite&&date(t.fecha_limite)<=today))add(['Tarea',t.titulo,t.responsable,date(t.fecha_limite),date(t.fecha_limite)<today?'Vencida':'Hoy'],{kind:'crm',page:'tasks'});}
   if(mode==='duplicados'){headers=['Coincidencia','Nombre','Empresa','Correo','Teléfono'];const map=new Map();for(const c of list('contacts').filter(c=>c.activo)){const key=(c.correo||'').trim().toLowerCase()||String(c.telefono||'').replace(/\D/g,'').slice(-10);if(!key)continue;const matches=map.get(key)||[];matches.push(c);map.set(key,matches);}for(const [key,cs] of map)if(cs.length>1)for(const c of cs)add([key,c.nombre,c.empresa,c.correo,c.telefono],{kind:'crm',page:'contacts'});note='Coincidencias para revisar manualmente. No se fusionan contactos automáticamente.';}
   if(mode==='embudo'){headers=['Etapa','Oportunidades','Valor estimado MXN','Vencidas'];for(const [stage,a] of aggregate(list('deals'),d=>d.etapa||'Sin etapa',()=>({count:0,value:0,late:0}),(a,d)=>({count:a.count+1,value:a.value+num(d.importe),late:a.late+(d.proximo_contacto&&date(d.proximo_contacto)<today?1:0)})))add([stage,a.count,money(a.value),a.late],{kind:'crm',page:'deals'});}
  }
  if(view==='cotizaciones'){
   if(mode==='vigencia'){headers=['Cliente','Concepto','Importe MXN','Vigencia','Estado'];for(const q of list('quotes').filter(q=>q.estado==='pendiente'&&q.validez&&days(date(q.validez),today)<=threshold))add([q.cliente,q.concepto,money(q.monto),date(q.validez),date(q.validez)<today?'Vencida':'Por vencer'],{kind:'quote',id:q.id});}
   if(mode==='aceptadas'){headers=['Cliente','Concepto','Importe MXN','Vigencia','Estado'];for(const q of list('quotes').filter(q=>q.estado==='aceptada'))add([q.cliente,q.concepto,money(q.monto),date(q.validez),'Aceptada'],{kind:'quote',id:q.id});}
   if(mode==='clientes'){headers=['Cliente','Propuestas','Pendientes','Aceptadas','Importe propuesto MXN'];for(const [client,a] of aggregate(list('quotes'),q=>q.cliente||'Sin cliente',()=>({count:0,pending:0,accepted:0,total:0}),(a,q)=>({count:a.count+1,pending:a.pending+(q.estado==='pendiente'?1:0),accepted:a.accepted+(q.estado==='aceptada'?1:0),total:a.total+num(q.monto)})))add([client,a.count,a.pending,a.accepted,money(a.total)],{kind:'quotes'});}
  }
  if(view==='empleados'){
   const employees=by('employees');
   if(mode==='plantilla'){headers=['Nombre','Puesto','Turno','Estado'];for(const e of list('employees'))add([e.nombre,e.rol,e.turno||'Sin turno',e.status||'Activo'],{kind:'employee',id:e.id});}
   if(mode==='incidencias'){headers=['Empleado','Fecha','Tipo','Minutos','Nota'];for(const e of list('staffEvents').filter(e=>days(today,date(e.day))<=30))add([employees.get(String(e.employee_id))?.nombre||e.employee_id,date(e.day),e.kind,num(e.minutes),e.note],{kind:'employee',id:e.employee_id});note='Incidencias registradas durante los últimos 30 días.';}
   if(mode==='antiguedad'){headers=['Nombre','Ingreso','Meses registrados','Puesto','Estado'];for(const e of list('employees')){const hired=date(e.details?.hired);add([e.nombre,hired||'Sin fecha',hired?Math.max(0,Math.floor(days(today,hired)/30.44)):'—',e.rol,e.status],{kind:'employee',id:e.id});}note='Meses aproximados desde la fecha de ingreso registrada.';}
  }
  if(view==='agenda'){
   if(mode==='responsables'){headers=['Responsable','Citas pendientes','Realizadas','Próximas 7 días'];for(const [owner,a] of aggregate(list('appointments'),c=>c.details?.responsable||'Sin responsable',()=>({pending:0,done:0,soon:0}),(a,c)=>({pending:a.pending+(!c.hecho?1:0),done:a.done+(c.hecho?1:0),soon:a.soon+(!c.hecho&&days(date(c.fecha),today)>=0&&days(date(c.fecha),today)<=7?1:0)})))add([owner,a.pending,a.done,a.soon],{kind:'agenda'});}
   else{headers=['Título','Cliente','Fecha','Hora','Responsable'];for(const c of list('appointments').filter(c=>!c.hecho&&(mode==='atrasadas'?date(c.fecha)<today:days(date(c.fecha),today)>=0&&days(date(c.fecha),today)<=threshold)))add([c.titulo,c.cliente,date(c.fecha),c.hora,c.details?.responsable||'Sin asignar'],{kind:'appointment',id:c.id});}
  }
  if(view==='gastos'){
   if(mode==='pendientes'){headers=['Descripción','Proveedor','Fecha','Categoría','Monto MXN'];for(const e of list('expenses').filter(e=>e.details?.paymentStatus==='Pendiente'))add([e.descripcion,e.proveedor,date(e.fecha),e.categoria,money(e.monto)],{kind:'expense',id:e.id});}
   else{headers=[mode==='categorias'?'Categoría':'Proveedor','Registros','Total MXN','Promedio MXN'];for(const [label,a] of aggregate(list('expenses'),e=>mode==='categorias'?e.categoria||'Sin categoría':e.proveedor||'Sin proveedor',()=>({count:0,total:0}),(a,e)=>({count:a.count+1,total:a.total+num(e.monto)})))add([label,a.count,money(a.total),money(a.total/a.count)],{kind:'expenses'});note='Importes operativos registrados; el estado de pago puede variar.';}
  }
  if(view==='gestion'){
   if(mode==='recepciones'){headers=['Proveedor','Referencia','Prevista','Importe MXN','Estado'];for(const o of list('purchases').filter(o=>o.status==='ordenada'))add([o.supplier_name,o.reference,date(o.expected_on),money(o.total),o.expected_on&&date(o.expected_on)<today?'Atrasada':'Pendiente'],{kind:'management',page:'purchases'});}
   if(mode==='proveedores'){headers=['Proveedor','Contacto','Teléfono','Correo','Dato faltante'];for(const s of list('suppliers').filter(s=>s.active&&(!s.contact||!s.phone||!s.email)))add([s.name,s.contact,s.phone,s.email,[!s.contact&&'contacto',!s.phone&&'teléfono',!s.email&&'correo'].filter(Boolean).join(', ')],{kind:'management',page:'suppliers'});}
   if(mode==='ordenes'){headers=['Estado','Órdenes','Importe MXN','Vencidas'];for(const [status,a] of aggregate(list('purchases'),o=>o.status||'Sin estado',()=>({count:0,total:0,late:0}),(a,o)=>({count:a.count+1,total:a.total+num(o.total),late:a.late+(o.status==='ordenada'&&o.expected_on&&date(o.expected_on)<today?1:0)})))add([status,a.count,money(a.total),a.late],{kind:'management',page:'purchases'});}
  }
  if(view==='planning'){
   if(mode==='materiales'){headers=['Plan','Material','Necesario','Disponible','Faltante'];const recipes=by('recipes');for(const p of list('plans').filter(p=>p.status==='planeada')){const recipe=recipes.get(String(p.recipe_id));for(const c of recipe?.components||[]){const required=round(num(c.quantity)*num(p.quantity)),available=stock.get(String(c.product_id))||0;if(required>available)add([recipe.name,pName(c.product_id),required,available,round(required-available)],{kind:'planning',tab:'plans'});}}}
   if(mode==='mantenimiento'){headers=['Activo','Ubicación','Fecha servicio','Estado'];for(const a of list('assets').filter(a=>a.status==='activo'&&a.service_due_on&&days(date(a.service_due_on),today)<=threshold))add([a.name,a.location,date(a.service_due_on),date(a.service_due_on)<today?'Vencido':'Próximo'],{kind:'planning',tab:'assets'});}
   if(mode==='conteos'){headers=['Producto','Sistema','Contado','Diferencia','Motivo'];for(const c of list('counts').filter(c=>Math.abs(num(c.variance))>.001))add([pName(c.product_id),num(c.expected_quantity),num(c.counted_quantity),num(c.variance),c.reason],{kind:'planning',tab:'counts'});}
  }
  if(view==='atencion'){
   if(mode==='plazos'){headers=['Asunto','Cliente','Prioridad','Responsable','Objetivo','Estado'];for(const c of list('cases').filter(c=>c.status!=='resuelto'&&c.due_on&&days(date(c.due_on),today)<=threshold))add([c.subject,c.customer,c.priority,c.owner_name,date(c.due_on),date(c.due_on)<today?'Vencido':'Próximo'],{kind:'case',id:c.id});}
   if(mode==='mensajes'){headers=['Caso','Canal','Destinatario','Fecha','Estado'];for(const m of list('messages').filter(m=>m.state==='preparado'))add([cases.get(String(m.case_id))?.subject||m.case_id,m.channel,m.recipient,date(m.created_at),m.state],{kind:'case',id:m.case_id});note='Preparado significa que el operador aún debe confirmar el envío.';}
   if(mode==='canales'){headers=['Canal','Entrantes','Salientes','Notas','Pendientes'];for(const [channel,a] of aggregate(list('messages'),m=>m.channel||'Sin canal',()=>({in:0,out:0,notes:0,pending:0}),(a,m)=>({in:a.in+(m.direction==='entrante'?1:0),out:a.out+(m.direction==='saliente'?1:0),notes:a.notes+(m.direction==='nota'?1:0),pending:a.pending+(m.state==='preparado'?1:0)})))add([channel,a.in,a.out,a.notes,a.pending],{kind:'service'});}
  }
  if(view==='dashboard'){
   const valid=list('sales').filter(s=>['completed','partially_refunded'].includes(s.status));
   if(mode==='ventas_recientes'){headers=['Fecha','Cliente','Venta neta MXN','Método'];for(const s of valid.filter(s=>days(today,date(s.created_at))>=0&&days(today,date(s.created_at))<=threshold))add([date(s.created_at),s.customer_name,money(num(s.total)-num(s.refunded_total)),s.payment_method||'Sin método'],{kind:'history'});}
   if(mode==='clientes'){headers=['Cliente','Tickets','Venta neta MXN'];for(const [client,a] of aggregate(valid,s=>s.customer_name||'Sin cliente',()=>({n:0,total:0}),(a,s)=>({n:a.n+1,total:a.total+num(s.total)-num(s.refunded_total)})))add([client,a.n,money(a.total)],{kind:'history'});}
   if(mode==='cobros'){headers=['Método','Tickets','Venta neta MXN'];for(const [method,a] of aggregate(valid,s=>s.payment_method||'Sin método',()=>({n:0,total:0}),(a,s)=>({n:a.n+1,total:a.total+num(s.total)-num(s.refunded_total)})))add([method,a.n,money(a.total)],{kind:'history'});}
  }
  if(view==='inteligencia'){
   if(mode==='agotados'){headers=['Producto','Existencia','Estado'];for(const p of list('products').filter(p=>(stock.get(String(p.id))||0)<=0))add([pName(p.id),stock.get(String(p.id))||0,'Agotado'],{kind:'product',id:p.id});}
   if(mode==='propuestas'){headers=['Cliente','Concepto','Vigencia','Importe MXN'];for(const q of list('quotes').filter(q=>q.estado==='pendiente'&&date(q.validez)<today))add([q.cliente,q.concepto,date(q.validez),money(q.monto)],{kind:'quote',id:q.id});}
   if(mode==='servicio'){headers=['Asunto','Cliente','Responsable','Objetivo'];for(const c of list('cases').filter(c=>c.status!=='resuelto'&&c.due_on&&date(c.due_on)<today))add([c.subject,c.customer,c.owner_name,date(c.due_on)],{kind:'case',id:c.id});}
  }
  if(view==='config'){
   if(mode==='stock'){headers=['Producto','Existencia','Configuración'];for(const p of list('products').filter(p=>!config.has(String(p.id))))add([pName(p.id),stock.get(String(p.id))||0,'Sin mínimo configurado'],{kind:'product',id:p.id});}
   if(mode==='proveedores'){headers=['Proveedor','Contacto','Teléfono','Correo'];for(const s of list('suppliers').filter(s=>s.active&&(!s.contact||!s.phone||!s.email)))add([s.name,s.contact||'—',s.phone||'—',s.email||'—'],{kind:'management',page:'suppliers'});}
   if(mode==='personal'){headers=['Empleado','Puesto','Correo','Estado'];for(const e of list('employees').filter(e=>!e.details?.email))add([e.nombre,e.rol,'Sin correo',e.status||'activo'],{kind:'employee',id:e.id});}
   note='Revisión de datos para completar manualmente. No modifica registros.';
  }
  if(view==='reportes'){
   const valid=list('sales').filter(s=>['completed','partially_refunded'].includes(s.status));
   if(mode==='diarias'){headers=['Día','Tickets','Venta neta MXN'];for(const [d,a] of aggregate(valid,s=>date(s.created_at),()=>({n:0,total:0}),(a,s)=>({n:a.n+1,total:a.total+num(s.total)-num(s.refunded_total)})))add([d,a.n,money(a.total)],{kind:'history'});}
   if(mode==='egresos'){headers=['Categoría','Gastos','Total MXN'];for(const [category,a] of aggregate(list('expenses'),e=>e.categoria||'Sin categoría',()=>({n:0,total:0}),(a,e)=>({n:a.n+1,total:a.total+num(e.monto)})))add([category,a.n,money(a.total)],{kind:'expenses'});}
   if(mode==='casos'){headers=['Prioridad','Casos','Abiertos'];for(const [priority,a] of aggregate(list('cases'),c=>c.priority||'Sin prioridad',()=>({n:0,open:0}),(a,c)=>({n:a.n+1,open:a.open+(c.status!=='resuelto'?1:0)})))add([priority,a.n,a.open],{kind:'service'});}
  }
  return {view,mode,title:definitions[view].modes[mode][0],headers,rows,note,total:rows.length};
 }
 return {definitions,sources,compute};
});
