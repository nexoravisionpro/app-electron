/* Perfiles de captura para los 32 flujos. Las claves originales se conservan al editar. */
(function (root) {
 'use strict';
 const model=root.CPWorkSuite;
 const profiles={};
 const extra=(key,label,type='text',options=[])=>({key,label,type,options});
 const num=(key,label)=>extra(key,label,'number');
 const choice=(key,label,...options)=>extra(key,label,'select',options);
 // Los campos con * son obligatorios. Cada sección conserva el orden de trabajo del área.
 function define(kind,action,verb,labels,sections,extras=[],hint=''){
  const [title,party,contact,owner_name,reference,due_on,description]=labels.split('|');
  const base={title,party,contact,owner_name,reference,due_on,description,priority:'Prioridad'};
  const m=model.byKind[kind];
  m.fields.push(...extras);
  const fields=Object.fromEntries(m.fields.map(f=>[f.key,f]));
  for(const [key,label] of Object.entries(base)){
   fields[key]=extra(key,label,({due_on:'date',description:'textarea',priority:'select'})[key]||'text',
    key==='priority'?['baja','normal','alta','urgente']:[]);
   fields[key].base=true;
  }
  const groups=sections.map(([name,keys])=>({name,fields:keys.split(' ').map(token=>{
   const key=token.replace('*','');
   if(!fields[key])throw Error(kind+' / '+key);
   return {...fields[key],required:token.includes('*')};
  })}));
  profiles[kind]={kind,action,verb,fields,groups,hint,base};
 }
 define('mantenimiento','Programar mantenimiento','Guardar servicio',
 'Trabajo requerido|Taller o proveedor|Contacto técnico|Técnico asignado|Folio de servicio|Servicio programado|Instrucciones y seguridad',[
  ['Equipo e intervención','equipment* type* location priority title*'],
  ['Programación','owner_name* performed_on frequency due_on*'],
  ['Recursos y costos','hours rate parts downtime'],
  ['Orden de servicio','reference party contact description']
 ],[extra('location','Área o ubicación'),num('hours','Mano de obra (h)'),num('rate','Tarifa por hora (MXN)'),num('parts','Refacciones (MXN)'),num('downtime','Paro previsto (h)')],
 'Organiza la intervención, el tiempo de paro y el presupuesto del equipo.');
 define('pedidos_clientes','Capturar pedido','Guardar pedido',
 'Concepto del pedido|Cliente|Teléfono o correo|Ejecutivo de cuenta|Folio del cliente|Fecha límite de preparación|Indicaciones de entrega',[
  ['Cliente y compromiso','party* delivery_on* contact reference'],
  ['Partida del pedido','sku* quantity* unit_price* picker'],
  ['Preparación y envío','picked_qty dispatch_ref delivery_proof'],
  ['Coordinación','owner_name due_on priority description']
 ],[],'Registra una partida y su fecha de entrega. Usa el mismo folio para agrupar varias partidas.');
 define('reposicion','Planear reposición','Guardar reposición',
 'Solicitud de abasto|Área solicitante|Contacto de compras|Comprador|Folio de solicitud|Fecha requerida|Condiciones de suministro',[
  ['Demanda de almacén','sku* warehouse* minimum* observed* suggested'],
  ['Abastecimiento','supplier promised_on unit_cost owner_name due_on'],
  ['Autorización y recepción','approval_ref receipt_ref reference description']
 ],[extra('warehouse','Almacén de destino'),num('unit_cost','Costo por unidad (MXN)')],'Calcula el faltante respecto al mínimo con la existencia que confirmes.');
 define('devoluciones_operativas','Recibir devolución','Guardar devolución',
 'Motivo de devolución|Cliente|Medio de contacto|Atendió|Folio de devolución|Fecha de respuesta|Observaciones del caso',[
  ['Origen de la devolución','sale_ref* party sku* quantity* reason*'],
  ['Inspección y dictamen','inspection decision resolution closure_ref'],
  ['Seguimiento','owner_name due_on contact reference description']
 ],[],'Documenta la revisión y el acuerdo con el cliente. Los reembolsos se procesan en ventas.');
 define('rutas_reparto','Planificar ruta','Guardar ruta',
 'Nombre de ruta|Destinatario|Teléfono de entrega|Coordinador|Folio de viaje|Entrega prevista|Instrucciones al conductor',[
  ['Recorrido','origin* destination* departure_on* due_on distance'],
  ['Unidad y carga','driver* vehicle* load_ref packages'],
  ['Recepción en destino','party contact arrival_on proof description']
 ],[num('distance','Distancia (km)'),num('packages','Bultos')]);
 define('lotes_calidad','Inspeccionar lote','Guardar inspección',
 'Inspección|Proveedor|Contacto de calidad|Inspector|Referencia de entrada|Fecha de dictamen|Observaciones de muestreo',[
  ['Plan de muestreo','lot* product* standard* sample_size* defects owner_name'],
  ['Dictamen de calidad','result evidence corrective reviewer disposition'],
  ['Procedencia','party reference due_on description']
 ],[extra('product','Producto'),num('defects','Piezas con defecto')]);
 define('turnos_produccion','Registrar turno','Guardar turno',
 'Turno|Área de producción|Contacto de planta|Supervisor|Orden de producción|Fin previsto|Incidencias del turno',[
  ['Plan de producción','line* product* shift* started_on* target_qty* owner_name staff'],
  ['Resultado de la jornada','actual_qty scrap_qty close_ref'],
  ['Control de planta','reference due_on description']
 ],[choice('shift','Horario','Matutino','Vespertino','Nocturno','Mixto')],'La producción bruta incluye la merma. La producción útil se calcula al capturar ambas cantidades.');
 define('seguimiento_servicio','Abrir caso de servicio','Guardar caso',
 'Asunto del caso|Cliente|Correo o teléfono|Coordinador|Referencia externa|Próxima revisión|Solicitud del cliente',[
  ['Solicitud y contacto','ticket_ref* channel* party* contact title* description'],
  ['Compromiso de atención','severity* agent* response_on*'],
  ['Resolución','diagnosis solution closure_ref']
 ]);
 define('proyectos','Crear proyecto','Guardar proyecto',
 'Nombre del proyecto|Cliente o área|Contacto del proyecto|Líder del proyecto|Clave de proyecto|Fecha de entrega|Dependencias',[
  ['Alcance y patrocinio','title* party owner_name* scope*'],
  ['Plan de ejecución','milestone due_on* progress priority'],
  ['Control de presupuesto','budget spent reference description']
 ],[num('spent','Costo acumulado (MXN)')]);
 define('ordenes_trabajo','Emitir orden de trabajo','Guardar orden',
 'Trabajo a ejecutar|Área solicitante|Solicitante|Técnico responsable|Orden interna|Fecha de ejecución|Precauciones',[
  ['Solicitud técnica','asset* title* work* party priority'],
  ['Asignación','owner_name* due_on* hours rate'],
  ['Insumos','materials parts reference description']
 ],[num('rate','Tarifa por hora (MXN)'),num('parts','Materiales (MXN)')]);
 define('entregas','Programar entrega','Guardar entrega',
 'Contenido del envío|Destinatario|Teléfono de recepción|Responsable de salida|Pedido de origen|Entrega prometida|Instrucciones de acceso',[
  ['Destino','party* contact address* title*'],
  ['Logística','carrier tracking due_on* delivered_on reference description']
 ]);
 define('calidad','Registrar control de calidad','Guardar control',
 'Producto evaluado|Proveedor|Contacto de origen|Inspector|Folio de control|Revisión prevista|Observaciones',[
  ['Inspección','title* batch* standard* owner_name result*'],
  ['Corrección y verificación','corrective due_on reference description']
 ]);
 define('solicitudes','Solicitar recursos','Enviar a seguimiento',
 'Necesidad|Unidad de negocio|Contacto interno|Solicitante|Folio interno|Se requiere para|Requisitos de entrega',[
  ['Necesidad del área','department* owner_name* resource* quantity* unit* justification*'],
  ['Entrega y presupuesto','due_on* priority unit_cost reference description']
 ],[extra('unit','Unidad de medida'),num('unit_cost','Costo por unidad (MXN)')]);
 define('aprobaciones','Registrar autorización','Guardar dictamen',
 'Asunto a decidir|Área solicitante|Contacto del área|Enlace de seguimiento|Solicitud de origen|Fecha límite de decisión|Condiciones de aprobación',[
  ['Solicitud de autorización','title* reference requester* approver* due_on'],
  ['Dictamen','decision* reason description']
 ]);
 define('incidencias','Reportar incidencia','Guardar incidencia',
 'Incidente reportado|Equipo afectado|Persona que reporta|Encargado de resolver|Folio de evento|Fecha de solución|Impacto en la operación',[
  ['Reporte inicial','area* severity* title* contact description'],
  ['Investigación','cause resolution owner_name due_on priority']
 ]);
 define('procedimientos','Documentar procedimiento','Guardar procedimiento',
 'Nombre del procedimiento|Área de aplicación|Contacto de referencia|Autor|Código documental|Próximo control|Restricciones de uso',[
  ['Identificación documental','title* version* reference party owner_name'],
  ['Método de trabajo','steps* description'],
  ['Control de versión','reviewer* review_on*']
 ]);
 define('compras_operativas','Preparar compra','Guardar solicitud',
 'Objeto de la compra|Área solicitante|Contacto del proveedor|Comprador|Orden de compra|Fecha de solicitud|Condiciones de compra',[
  ['Suministro','supplier* contact reference expected_on* items*'],
  ['Importe y autorización','estimated_total* approval* owner_name priority description']
 ]);
 define('recepciones','Recibir mercancía','Guardar recepción',
 'Mercancía recibida|Proveedor|Transportista|Recibió|Remisión|Fecha de recepción|Observaciones de descarga',[
  ['Documento de entrada','purchase_ref* shipment party due_on* title*'],
  ['Conteo físico','expected_qty* received_qty* discrepancy'],
  ['Responsable de recepción','owner_name reference description']
 ]);
 define('activos','Dar de alta equipo','Guardar activo',
 'Nombre del equipo|Proveedor de origen|Contacto de soporte|Encargado de activos|Etiqueta patrimonial|Próxima inspección|Condiciones del activo',[
  ['Identificación del activo','title* serial* reference location* custodian*'],
  ['Adquisición y cobertura','acquired_on warranty_until party contact description']
 ]);
 define('garantias','Abrir reclamación','Guardar reclamación',
 'Reclamación|Cliente|Contacto del cliente|Encargado de garantía|Folio de garantía|Fecha de seguimiento|Condiciones de cobertura',[
  ['Compra y cliente','sale_ref* product* party* contact claim*'],
  ['Revisión técnica','diagnosis promised_on* owner_name reference description']
 ]);
 define('contratos','Registrar contrato','Guardar contrato',
 'Nombre del contrato|Contraparte|Representante|Administrador|Número de contrato|Fecha de seguimiento|Cláusulas especiales',[
  ['Acuerdo','title* party* contract_type* reference amount'],
  ['Vigencia y renovación','starts_on* ends_on* renewal due_on owner_name'],
  ['Compromisos','obligations contact description']
 ]);
 define('auditorias','Planear auditoría','Guardar auditoría',
 'Auditoría|Área auditada|Enlace del área|Auditor|Número de revisión|Fecha de control|Notas de auditoría',[
  ['Plan de revisión','title* party owner_name scope* criterion*'],
  ['Hallazgos','severity finding corrective'],
  ['Comprobación','verified_on due_on reference description']
 ]);
 define('capacitaciones','Programar capacitación','Guardar sesión',
 'Sesión|Área participante|Contacto del instructor|Coordinación|Clave de curso|Fecha de evaluación|Recursos necesarios',[
  ['Sesión de capacitación','topic* scheduled_on* instructor duration participants*'],
  ['Evaluación y evidencia','assessment evidence due_on reference description']
 ],[num('duration','Duración (h)')]);
 define('prospectos','Calificar prospecto','Guardar prospecto',
 'Oportunidad|Persona o empresa|Teléfono o correo|Asesor comercial|Clave de origen|Próximo contacto|Notas del primer contacto',[
  ['Origen de la oportunidad','party* contact* source* interest*'],
  ['Calificación y seguimiento','score owner_name next_step* due_on* description']
 ]);
 define('segmentos','Definir audiencia','Guardar segmento',
 'Nombre de audiencia|Mercado|Contacto interno|Responsable de campaña|Campaña|Fecha de envío|Exclusiones',[
  ['Selección de clientes','title* size* criteria* description'],
  ['Estrategia de contacto','channel* offer* due_on owner_name response_rate']
 ],[num('response_rate','Respuesta prevista (%)')]);
 define('cuentas_clave','Planificar cuenta','Guardar plan',
 'Plan de cuenta|Empresa|Contacto del decisor|Ejecutivo asignado|Número de cuenta|Revisión comercial|Condiciones negociadas',[
  ['Cuenta y decisión','party* tier* decision_maker* contact owner_name'],
  ['Desarrollo de la cuenta','potential current_sales growth_plan* due_on reference description']
 ],[num('current_sales','Ventas actuales (MXN)')]);
 define('renovaciones','Preparar renovación','Guardar propuesta',
 'Renovación|Cliente|Contacto de renovación|Ejecutivo|Folio de propuesta|Llamar antes del|Estrategia de retención',[
  ['Contrato vigente','contract* party* value* renewal_on*'],
  ['Propuesta de renovación','offer_amount risk* due_on owner_name contact description']
 ],[num('offer_amount','Nuevo importe (MXN)')]);
 define('referidos','Registrar recomendación','Guardar referido',
 'Recomendación|Empresa|Contacto autorizado|Asesor|Campaña de recomendación|Primer contacto|Constancia de autorización',[
  ['Origen y autorización','referrer* introduced_to* consent* description'],
  ['Acuerdo de contacto','contact owner_name due_on reward']
 ]);
 define('visitas','Agendar visita comercial','Guardar visita',
 'Visita|Cliente|Contacto en sitio|Representante|Folio de visita|Día de visita|Instrucciones de acceso',[
  ['Cita en campo','party* location* due_on* time owner_name* contact objective*'],
  ['Acuerdos al finalizar','outcome next_visit description']
 ],[extra('time','Hora de visita','time')]);
 define('objeciones','Atender objeción','Guardar respuesta',
 'Objeción del cliente|Cuenta|Contacto del cliente|Asesor|Cotización|Fecha de respuesta|Acuerdos',[
  ['Barrera de compra','party* topic* title* reference'],
  ['Respuesta comercial','argument* evidence outcome owner_name due_on']
 ]);
 define('encuestas','Capturar respuesta','Guardar respuesta',
 'Encuesta|Cliente (opcional)|Medio de respuesta|Encargado de seguimiento|Ticket de venta|Fecha de seguimiento|Notas internas',[
  ['Experiencia del cliente','question* rating* feedback'],
  ['Atención posterior','follow_up due_on owner_name party reference']
 ]);
 define('secuencias','Diseñar secuencia','Guardar secuencia',
 'Nombre de la secuencia|Audiencia|Contacto del segmento|Asesor|Campaña|Próximo envío manual|Condición para detenerse',[
  ['Cadencia de contacto','title* party channel* cadence* step* total_steps due_on*'],
  ['Guion del asesor','message* owner_name description']
 ],[num('total_steps','Pasos previstos')]);

 const names={
  pedidos_clientes:'party sku',reposicion:'sku warehouse',devoluciones_operativas:'sale_ref sku reason',
  rutas_reparto:'origin destination',lotes_calidad:'lot product',turnos_produccion:'line shift product',
  solicitudes:'department resource',compras_operativas:'supplier items',garantias:'product sale_ref',
  capacitaciones:'topic',prospectos:'party interest',cuentas_clave:'party',renovaciones:'party contract',
  referidos:'introduced_to referrer',visitas:'party objective',encuestas:'question'
 };
 const dates={pedidos_clientes:'delivery_on',reposicion:'promised_on',seguimiento_servicio:'response_on',
  procedimientos:'review_on',compras_operativas:'expected_on',garantias:'promised_on',contratos:'ends_on',
  auditorias:'verified_on',capacitaciones:'scheduled_on',renovaciones:'renewal_on'};
 const assigned={rutas_reparto:'driver',seguimiento_servicio:'agent',aprobaciones:'approver',activos:'custodian'};
 const limits={title:160,party:160,contact:160,owner_name:120,reference:120,description:6000};
 const maximum={score:100,progress:100,response_rate:100,rating:10};
 const integers=new Set(['packages','defects','sample_size','step','total_steps','size','rating']);
 const positive=new Set(['quantity','target_qty','step','total_steps','sample_size','duration']);
 const intervals=[7,15,30,60,90,180,365];
 const currency=new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'});
 const money=n=>currency.format(n);
 const fmt=n=>Number(n).toLocaleString('es-MX',{maximumFractionDigits:3});
 const pct=n=>fmt(Math.round(n*10)/10)+' %';
 const date=s=>s?s.split('-').reverse().join('/'):'';
 const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
 const delta=(a,b)=>Math.round((Number(a)-Number(b))*1000)/1000;
 const titleFor=(k,d)=>(names[k]||'').split(' ').map(f=>d[f]).filter(Boolean).join(k==='rutas_reparto'?' → ':' · ').slice(0,160);
 const scheduled=d=>{
  if(!d.performed_on||!/^\d{1,4}$/.test(d.frequency)||Number(d.frequency)<1)return '';
  const day=new Date(d.performed_on+'T00:00:00Z');
  day.setUTCDate(day.getUTCDate()+Number(d.frequency));
  return day.toISOString().slice(0,10);
 };
 // El resumen se calcula con los mismos valores en el alta y el expediente.
 function metrics(k,d){
  const rows=[];
  function add(label,value){if(value!=null&&value!=='')rows.push([label,value])}
  const has=(...keys)=>keys.every(key=>d[key]!==''&&d[key]!=null);
  switch(k){
   case 'mantenimiento':case 'ordenes_trabajo':{
    const labor=d.hours*d.rate;
    if(has('hours','rate')||has('parts'))add('Costo estimado',money((labor||0)+Number(d.parts||0)));
    if(has('hours','rate'))add('Mano de obra',money(labor));
    if(has('parts'))add(k==='mantenimiento'?'Refacciones':'Materiales',money(d.parts));
    if(has('downtime'))add('Paro previsto',fmt(d.downtime)+' h');
    add('Programación',date(d.due_on));break;
   }
   case 'pedidos_clientes':
    if(has('quantity','unit_price'))add('Subtotal',money(d.quantity*d.unit_price));
    if(has('quantity'))add('Por surtir',fmt(delta(d.quantity,d.picked_qty||0)));
    add('Entrega',date(d.delivery_on));break;
   case 'reposicion':
    if(has('suggested'))add('Unidades a reponer',fmt(d.suggested));
    if(has('unit_cost','suggested'))add('Compra estimada',money(d.unit_cost*d.suggested));
    add('Almacén',d.warehouse);break;
   case 'devoluciones_operativas':add('Dictamen',d.decision||'En revisión');add('Venta',d.sale_ref);add('Unidades',d.quantity);break;
   case 'rutas_reparto':
    if(has('distance'))add('Recorrido',fmt(d.distance)+' km');
    add('Bultos',d.packages);add('Unidad',d.vehicle);add('Conductor',d.driver);break;
   case 'lotes_calidad':
    if(has('defects')&&d.sample_size>0)add('Piezas con defecto',pct(100*d.defects/d.sample_size));
    add('Resultado',d.result);add('Destino del lote',d.disposition);break;
   case 'turnos_produccion':
    if(has('actual_qty','scrap_qty')){
     const good=delta(d.actual_qty,d.scrap_qty);add('Producción útil',fmt(good));
     if(d.target_qty>0)add('Cumplimiento',pct(100*good/d.target_qty));
     if(d.actual_qty>0)add('Merma',pct(100*d.scrap_qty/d.actual_qty));
    }else add('Meta',d.target_qty);break;
   case 'seguimiento_servicio':add('Urgencia',d.severity);add('Atiende',d.agent);add('Respuesta',date(d.response_on));break;
   case 'proyectos':
    if(has('budget','spent'))add('Saldo de presupuesto',money(delta(d.budget,d.spent)));
    if(has('progress'))add('Avance',pct(d.progress));add('Hito',d.milestone);break;
   case 'entregas':add('Situación',d.delivered_on?'Entregada':d.tracking?'Con guía':'Por enviar');add('Guía',d.tracking);break;
   case 'calidad':add('Resultado',d.result);add('Lote',d.batch);break;
   case 'solicitudes':if(has('quantity','unit_cost'))add('Costo solicitado',money(d.quantity*d.unit_cost));add('Área',d.department);break;
   case 'aprobaciones':add('Decisión',d.decision);add('Autoriza',d.approver);break;
   case 'incidencias':add('Gravedad',d.severity);add('Área',d.area);break;
   case 'procedimientos':add('Versión',d.version);add('Revisión',date(d.review_on));break;
   case 'compras_operativas':if(has('estimated_total'))add('Importe previsto',money(d.estimated_total));add('Autorización',d.approval);add('Entrega',date(d.expected_on));break;
   case 'recepciones':if(has('received_qty','expected_qty')){
    const diff=delta(d.received_qty,d.expected_qty);add(diff<0?'Faltante':diff>0?'Excedente':'Conteo correcto',fmt(Math.abs(diff)));
   }break;
   case 'activos':add('Serie',d.serial);add('Custodia',d.custodian);add('Fin de garantía',date(d.warranty_until));break;
   case 'garantias':add('Venta',d.sale_ref);add('Compromiso',date(d.promised_on));break;
   case 'contratos':if(has('starts_on','ends_on'))add('Vigencia inclusiva',fmt(days(d.starts_on,d.ends_on)+1)+' días');
    if(has('amount'))add('Importe',money(d.amount));add('Renovación',d.renewal);break;
   case 'auditorias':add('Gravedad',d.severity);add('Verificación',date(d.verified_on));break;
   case 'capacitaciones':add('Sesión',date(d.scheduled_on));if(has('duration'))add('Duración',fmt(d.duration)+' h');add('Instructor',d.instructor);break;
   case 'prospectos':if(has('score'))add('Puntuación',d.score+' / 100');add('Próximo paso',d.next_step);break;
   case 'segmentos':if(has('size','response_rate'))add('Respuestas estimadas',fmt(Math.round(d.size*d.response_rate/100)));add('Canal',d.channel);break;
   case 'cuentas_clave':if(has('potential','current_sales'))add('Potencial restante',money(delta(d.potential,d.current_sales)));add('Nivel',d.tier);break;
   case 'renovaciones':if(has('value','offer_amount'))add('Variación',money(delta(d.offer_amount,d.value)));add('Riesgo',d.risk);add('Renovación',date(d.renewal_on));break;
   case 'referidos':add('Permiso',d.consent==='Sí'?'Autorizado':'Sin autorización');add('Referente',d.referrer);break;
   case 'visitas':add('Cita',[date(d.due_on),d.time].filter(Boolean).join(' '));add('Lugar',d.location);break;
   case 'objeciones':add('Barrera',d.topic);add('Resultado',d.outcome);break;
   case 'encuestas':if(has('rating'))add('Calificación',d.rating+' / 10');add('Seguimiento',d.follow_up);break;
   case 'secuencias':if(has('step'))add('Paso',d.step+(d.total_steps?' de '+d.total_steps:''));add('Canal',d.channel);break;
  }
  return rows;
 }

 function validate(k,d,steps=[],old={}){
  const fail=(key,message)=>{throw Object.assign(Error(message),{key})};
  const need=(key)=>{if(!d[key])fail(key,'Completa el campo «'+profiles[k].fields[key].label+'».')};
  for(const group of profiles[k].groups)for(const f of group.fields){
   const key=f.key,val=d[key];
   if(f.required)need(key);
   if(!val)continue;
   if(f.type==='number'){
    if(!Number.isFinite(+val)||+val<0||(+val===0&&positive.has(key))||+val>(maximum[key]??999999999.999)||
     (integers.has(key)&&!Number.isInteger(+val))||!/^\d{1,9}(\.\d{1,3})?$/.test(val))
      fail(key,'Revisa «'+f.label+'». '+(maximum[key]?'Máximo '+maximum[key]+'.':integers.has(key)?'Usa unidades enteras.':'Usa hasta tres decimales.'));
   }
  }
  for(const [start,end] of [['starts_on','ends_on'],['performed_on','due_on'],['departure_on','arrival_on'],
   ['acquired_on','warranty_until'],['started_on','due_on'],['departure_on','due_on'],['due_on','next_visit']]){
   if(d[start]&&d[end]&&d[start]>d[end])fail(end,'«'+profiles[k].fields[end].label+'» no puede ser anterior a «'+profiles[k].fields[start].label+'».');
  }
  if(k==='mantenimiento'&&d.frequency&&d.frequency!==old.frequency&&(!/^\d{1,4}$/.test(d.frequency)||d.frequency<1))fail('frequency','Indica el intervalo en días, de 1 a 9999.');
  if(k==='referidos'&&d.consent!=='Sí'&&((d.contact&&d.contact!==old.contact)||(d.due_on&&d.due_on!==old.due_on)))fail('consent','Confirma la autorización antes de agregar el contacto o programar la llamada.');
  if(k==='recepciones'&&+d.received_qty!==+d.expected_qty)need('discrepancy');
  if(d.result==='No conforme'){need('corrective');if(d.disposition==='Liberación documental')fail('disposition','Revisa el dictamen antes de liberar un lote no conforme.')}
  if(d.decision==='Rechazada')need('reason');
  if(+d.defects>+d.sample_size)fail('defects','Los defectos superan la muestra.');
  if(+d.picked_qty>+d.quantity)fail('picked_qty','Revisa las unidades surtidas. Superan el pedido.');
  if(+d.scrap_qty>+d.actual_qty)fail('scrap_qty','La merma supera la producción bruta.');
  if(d.total_steps&&+d.step>+d.total_steps)fail('step','El paso actual supera el total de pasos.');
  steps.forEach((key,i)=>{
   if(old[key]&&!d[key])fail(key,'El historial requiere conservar este dato. Puedes corregir su valor.');
   if(i>=5&&d[key])steps.slice(0,i).forEach(need);
  });
 }
 const placeholders={equipment:'Nombre o número de serie',title:'',frequency:'Ej. 30',hours:'0',rate:'0.00',parts:'0.00',downtime:'0',sku:'Buscar por nombre o código',owner_name:'Nombre o equipo',score:'0 a 100',unit:'piezas, kg, m…',unit_cost:'0.00'};
 const people=['owner_name','agent','driver','picker','custodian','reviewer','approver','instructor'];
 const hintKey=key=>people.includes(key)?'people':['equipment','asset'].includes(key)?'assets':['product','sku','frequency'].includes(key)?key:null;
 const wide=['title','question','interest','address','objective','follow_up','next_step','offer','criterion','corrective'];
 function input(f,value,esc){
  const {key,type,required}=f;
  const list=hintKey(key);
  const attrs=`name="${key}" ${required?'required':''} maxlength="${limits[key]||2000}"${list?' list="cp-list-'+list+'"':''}`;
  let field;
  if(type==='select'){
   const options=[...f.options];
   if(value&&!options.includes(value))options.push(value);
   field=`<select ${attrs}><option value="">Selecciona…</option>${options.map(o=>`<option value="${esc(o)}" ${o===value?'selected':''}>${esc(o.charAt(0).toUpperCase()+o.slice(1))}</option>`).join('')}</select>`;
  }else if(type==='textarea')field=`<textarea ${attrs} rows="2">${esc(value)}</textarea>`;
  else {
   const number=type==='number'?`min="${positive.has(key)?(integers.has(key)?1:0.001):0}" max="${maximum[key]??999999999.999}" step="${integers.has(key)?1:0.001}"`:'';
   field=`<input type="${type}" ${attrs} ${number} ${key==='suggested'?'readonly':''} placeholder="${esc(placeholders[key])}" value="${esc(value)}">`;
  }
  const label=key==='frequency'?'Intervalo (días)':key==='score'?'Puntuación (0 a 100)':f.label;
  return `<label class="${type==='textarea'||wide.includes(key)?'cp-wide':''}"><span>${esc(label)}${required?' <b aria-hidden="true">*</b>':''}</span>${field}</label>`;
 }
 function render({form,m,record,copy,esc,label,steps,products=[],employees=[]}){
  const k=m.kind,p=profiles[k],editing=record&&!copy;
  const old={...record,...record?.details};
  if(copy){
   old.reference='';
   if(!names[k])old.title=(old.title+' (copia)').slice(0,160);
   for(const key of steps.slice(4))old[key]='';
  }
  const groups=p.groups.map(g=>({...g,fields:g.fields.slice()}));
  // Conservar y permitir corregir información de expedientes anteriores.
  const visible=new Set(groups.flatMap(g=>g.fields.map(f=>f.key)));
  const legacy=Object.keys(p.base).filter(key=>!visible.has(key)&&old[key]&&
   !(key==='priority'&&old[key]==='normal')&&!(key==='title'&&old.title===titleFor(k,old))&&
   !(key==='due_on'&&old.due_on===old[dates[k]])&&!(key==='owner_name'&&old.owner_name===old[assigned[k]]));
  if(legacy.length)groups.push({name:'Datos anteriores',fields:legacy.map(key=>p.fields[key])});
  const title=editing?'Editar · '+label:copy?'Duplicar · '+label:p.action;
  form.innerHTML=`<header class="cp-intro"><div><small>${esc(label)} · ${editing?'Revisión '+esc(record.revision):'Alta'}</small>
   <h2 id="cp-work-form-title">${esc(title)}</h2></div><button type="button" data-work-action="cancel" aria-label="Cerrar">×</button></header>
   <div class="cp-entry-body"><div id="cp-work-form-fields">${groups.map((g,i)=>`<section><h3><span>${String(i+1).padStart(2,'0')}</span>${esc(g.name)}</h3>
   <div class="cp-section-fields">${g.fields.map(f=>input(f,old[f.key]??(f.key==='priority'?'normal':''),esc)).join('')}</div></section>`).join('')}</div>
   <aside class="cp-preview"><small>Resumen</small><h3 id="cp-entry-name"></h3>
   <div id="cp-entry-metrics" aria-live="polite"></div>
   <p>${esc(p.hint||m.description)}</p>${steps.length?'<p>Los datos de cada paso quedan en el historial. El inventario y la caja se gestionan por separado.</p>':''}
   <div id="cp-progress"></div><progress aria-label="Campos obligatorios completos"></progress></aside></div>
   <footer class="cp-entry-foot"><span id="cp-form-error" role="alert"></span>
   <button type="button" class="btn-secondary" data-work-action="cancel">Cancelar</button>
   <button type="submit" class="btn-primary" id="cp-work-save">${editing?'Guardar cambios':esc(p.verb)}</button></footer>`;
  form.parentElement.setAttribute('aria-labelledby','cp-work-form-title');
  form.setAttribute('autocomplete','off');
  const fields=[...form.querySelectorAll('[name]')],required=fields.filter(el=>el.required);
  const el=key=>form.elements.namedItem(key);
  const read=()=>Object.fromEntries(fields.map(node=>[node.name,node.value.trim()]));
  const fillList=(name,items)=>{
   if(!form.querySelector('[list="cp-list-'+name+'"]'))return;
   const list=document.createElement('datalist');list.id='cp-list-'+name;
   for(const [value,text] of items)if(value)list.append(new Option(text||'',value));
   form.append(list);
  };
  fillList('frequency',intervals.map(n=>[String(n),n+' días']));
  fillList('people',employees.map(e=>[e.nombre]));
  fillList('sku',products.map(item=>[item.codigo||item.nombre,item.nombre]));
  fillList('product',products.map(item=>[item.nombre,item.codigo]));
  const assets=new Map(),suggested=new Map();
  const auto=(key,value)=>{
   const node=el(key);if(!node)return;
   if(!node.value||node.value===suggested.get(key)){
    node.value=value??'';suggested.set(key,node.value);
   }
  };
  function refresh(event){
   const key=event?.target.name;
   if(key==='due_on'&&el(key).value!==suggested.get(key))suggested.delete(key);
   if(key==='sku'){
    const item=products.find(item=>String(item.codigo||item.nombre)===el(key).value);
    auto('unit_price',item?.precio);auto('observed',item?.cantidad);auto('minimum',item?.stockMin);
   }
   if(key==='equipment')auto('location',assets.get(el(key).value));
   const d=read();
   if(k==='mantenimiento'&&['frequency','performed_on'].includes(key)){
    const next=scheduled(d);
    if(next&&(!el('due_on').value||el('due_on').value===suggested.get('due_on')||(editing&&el('due_on').value===scheduled(old))))autoDate(next);
    else if(!next&&suggested.has('due_on'))auto('due_on','');
    d.due_on=el('due_on').value;
   }
   function autoDate(next){el('due_on').value=next;suggested.set('due_on',next)}
   if(k==='reposicion')d.suggested=el('suggested').value=d.minimum&&d.observed?String(Math.max(0,delta(d.minimum,d.observed))):'';
   const n=required.filter(node=>node.value.trim()&&node.validity.valid).length;
   form.querySelector('#cp-entry-name').textContent=d.equipment||d.title||titleFor(k,d)||label;
   form.querySelector('#cp-entry-metrics').innerHTML=metrics(k,d).map(([name,v])=>`<div><span>${esc(name)}</span><strong>${esc(v)}</strong></div>`).join('');
   form.querySelector('#cp-progress').textContent=n+' de '+required.length+' obligatorios';
   const progress=form.querySelector('progress');progress.max=required.length;progress.value=n;
   if(event)form.querySelector('#cp-form-error').textContent='';
  }
  form.oninput=refresh;form.onchange=refresh;refresh();
  return {
   setAssets(rows){
    for(const r of rows)assets.set([r.title,r.details?.serial].filter(Boolean).join(' · '),r.details?.location);
    fillList('assets',[...assets]);
   },
   collect(){
    refresh();const d=read();
    validate(k,d,steps,editing?old:{});
    const data={kind:k,details:editing?{...record.details}:{}};
    for(const key of Object.keys(p.base))data[key]=d[key]??old[key]??'';
    if(!d.title)data.title=titleFor(k,d);
    if(!data.title)throw Error('Indica el nombre del expediente.');
    data.priority=data.priority||'normal';
    data.due_on=d.due_on||d[dates[k]]||(!el('due_on')&&!dates[k]?old.due_on:null)||null;
    if(!el('owner_name')&&assigned[k])data.owner_name=(d[assigned[k]]||'').slice(0,120);
    if(k==='seguimiento_servicio'&&!el('priority'))data.priority=({Normal:'normal',Alta:'alta','Crítica':'urgente'})[d.severity];
    if(steps.length)data.steps={};
    for(const {key} of m.fields){
     if(steps.includes(key))data.steps[key]=d[key];
     else if(key in d)data.details[key]=d[key];
    }
    return data;
   }
  };
 }
 root.CPWorkForms={profiles,render,metrics,validate};
})(globalThis);
