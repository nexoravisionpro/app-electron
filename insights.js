/* Reportes operativos de Core Point. Los datos son de la cuenta autenticada. */
(()=>{
 'use strict';
 const host=document.getElementById('view-cotizaciones');
 host.insertAdjacentHTML('afterend',`<div class="view" id="view-reportes"><div class="config-layout cp-insights"><header class="page-header"><div><div class="page-title">Reportes de toda la operación</div><div class="page-sub">Filtra, revisa y exporta datos reales de cada módulo.</div></div></header><div class="card cp-ops-panel"><div class="cp-ops-toolbar"><label>Módulo <select id="cp-report-kind"></select></label><label>Desde <input type="date" id="cp-report-from"></label><label>Hasta <input type="date" id="cp-report-to"></label><button type="button" class="btn-primary" id="cp-report-load">Generar reporte</button></div><p id="cp-report-status" role="status"></p><div id="cp-report-summary" class="cp-ops-metrics"></div><div id="cp-report-preview" class="cp-ops-table-wrap"></div><div class="cp-ops-toolbar"><button type="button" class="btn-secondary" id="cp-report-csv" disabled>Descargar CSV completo</button><button type="button" class="btn-secondary" id="cp-report-pdf" disabled>Guardar PDF completo</button></div><div class="cp-ops-toolbar"><input id="cp-report-email" type="email" placeholder="Correo destinatario" aria-label="Correo del destinatario"><button type="button" class="btn-secondary" id="cp-report-mail" disabled>Preparar correo</button><input id="cp-report-phone" type="tel" placeholder="WhatsApp con clave de país" aria-label="Número de WhatsApp"><button type="button" class="btn-secondary" id="cp-report-wa" disabled>Preparar WhatsApp</button></div><p class="cp-ops-note">El mensaje comparte el resumen. Para compartir el archivo completo, descárgalo y adjúntalo manualmente. El correo o WhatsApp se envía desde tu aplicación.</p></div></div></div>`);
 document.getElementById('sidebar-nav').insertAdjacentHTML('beforeend','<button class="sidebar-btn" id="sb-reportes" onclick="switchView(\'reportes\')" title="Reportes de todos los módulos">▤</button>');
 document.querySelector('.mobile-tabs')?.insertAdjacentHTML('beforeend','<button class="mobile-tab" data-view="reportes" onclick="switchView(\'reportes\')">Reportes</button>');
 const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=v=>'$'+Number(v||0).toLocaleString('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2});
 const defs={
  ventas:{title:'Ventas POS',table:'cp_sales',date:'created_at',fields:['id','created_at','customer_name','concept','total','status','refunded_total','payment_method'],labels:['Folio','Fecha','Cliente','Concepto','Total MXN','Estado','Devolución MXN','Pago'],amount:'total'},
  devoluciones:{title:'Devoluciones',table:'cp_returns',date:'created_at',fields:['id','created_at','sale_id','kind','reason','total','restocked'],labels:['Folio','Fecha','Venta','Tipo','Motivo','Total MXN','Reintegrado'],amount:'total'},
  inventario:{title:'Catálogo',table:'productos',date:'created_at',fields:['id','created_at','nombre','precio','grupo_id'],labels:['ID','Alta','Producto','Precio MXN','Grupo'],amount:'precio'},
  existencias:{title:'Existencias por almacén',table:'producto_existencias',date:'updated_at',fields:['id','updated_at','producto_id','almacen_id','cantidad'],labels:['ID','Actualizado','Producto ID','Almacén ID','Cantidad'],amount:'cantidad'},
  cotizaciones:{title:'Cotizaciones',table:'cotizaciones',date:'created_at',fields:['id','created_at','cliente','concepto','monto','estado','validez'],labels:['Folio','Fecha','Cliente','Concepto','Importe MXN','Estado','Vigencia'],amount:'monto'},
  contactos:{title:'Contactos CRM',table:'cp_crm_contacts',date:'created_at',fields:['id','created_at','nombre','empresa','correo','telefono','activo'],labels:['ID','Alta','Nombre','Empresa','Correo','Teléfono','Activo']},
  oportunidades:{title:'Oportunidades CRM',table:'cp_crm_deals',date:'created_at',fields:['id','created_at','titulo','cliente','importe','etapa','responsable','proximo_contacto'],labels:['ID','Alta','Oportunidad','Cliente','Estimado MXN','Etapa','Responsable','Seguimiento'],amount:'importe'},
  tareas:{title:'Tareas CRM',table:'cp_crm_tasks',date:'created_at',fields:['id','created_at','titulo','responsable','fecha_limite','estado'],labels:['ID','Alta','Tarea','Responsable','Vence','Estado']},
  atencion:{title:'Casos de atención',table:'cp_service_cases',date:'created_at',fields:['id','created_at','subject','customer','category','priority','status','owner_name','due_on'],labels:['ID','Alta','Asunto','Cliente','Categoría','Prioridad','Estado','Responsable','Vence']},
  mensajes:{title:'Contactos de atención',table:'cp_service_messages',date:'created_at',fields:['id','created_at','case_id','channel','direction','recipient','body','state'],labels:['ID','Fecha','Caso','Canal','Tipo','Destinatario','Mensaje','Estado']},
  llamadas:{title:'Llamadas CRM',table:'cp_crm_calls',date:'fecha',fields:['id','fecha','hora','titulo','cliente','responsable','estado','duracion'],labels:['ID','Fecha','Hora','Asunto','Cliente','Responsable','Estado','Minutos']},
  campanas:{title:'Campañas CRM',table:'cp_crm_campaigns',date:'created_at',fields:['id','created_at','nombre','canal','estado','inicio','fin'],labels:['ID','Alta','Campaña','Canal','Estado','Inicio','Fin']},
  compras:{title:'Órdenes de compra',table:'cp_purchase_orders',date:'created_at',fields:['id','created_at','supplier_name','reference','total','status','expected_on'],labels:['ID','Alta','Proveedor','Referencia','Total MXN','Estado','Prevista'],amount:'total'},
  proveedores:{title:'Proveedores',table:'cp_business_suppliers',date:'created_at',fields:['id','created_at','name','contact','phone','email','active'],labels:['ID','Alta','Proveedor','Contacto','Teléfono','Correo','Activo']},
  cuentas:{title:'Compromisos por cobrar y pagar',table:'cp_finance_accounts',date:'created_at',fields:['id','created_at','kind','party','concept','amount','due_on','status'],labels:['ID','Alta','Tipo','Parte','Concepto','Monto MXN','Vence','Estado'],amount:'amount'},
  abonos:{title:'Abonos administrativos',table:'cp_finance_payments',date:'created_at',fields:['id','created_at','account_id','amount','paid_on','method','voided'],labels:['ID','Alta','Cuenta','Monto MXN','Fecha','Método','Anulado'],amount:'amount'},
  gastos:{title:'Gastos operativos',table:'gastos',date:'fecha',fields:['id','fecha','descripcion','categoria','proveedor','monto'],labels:['ID','Fecha','Descripción','Categoría','Proveedor','Monto MXN'],amount:'monto'},
  agenda:{title:'Citas y agenda',table:'citas',date:'fecha',fields:['id','fecha','hora','titulo','cliente','hecho'],labels:['ID','Fecha','Hora','Título','Cliente','Realizada']},
  conteos:{title:'Conteos físicos',table:'cp_cycle_counts',date:'created_at',fields:['id','created_at','product_id','warehouse_id','expected_quantity','counted_quantity','variance','reason'],labels:['ID','Fecha','Producto','Almacén','Sistema','Contado','Diferencia','Motivo'],amount:'variance'},
  activos:{title:'Activos y mantenimiento',table:'cp_fixed_assets',date:'created_at',fields:['id','created_at','name','category','location','service_due_on','status'],labels:['ID','Alta','Activo','Categoría','Ubicación','Próximo servicio','Estado']},
  produccion:{title:'Planes de producción',table:'cp_production_plans',date:'created_at',fields:['id','created_at','recipe_id','quantity','due_on','status'],labels:['ID','Alta','Receta','Cantidad','Objetivo','Estado'],amount:'quantity'}
 };
 const permission=k=>k==='activos'?'settings':k==='contactos'||k==='oportunidades'||k==='tareas'||k==='cotizaciones'||k==='llamadas'||k==='campanas'?'quotes':k==='atencion'||k==='mensajes'?'customers':k==='gastos'||k==='cuentas'||k==='abonos'?'expenses':k==='agenda'?'schedule':k==='compras'||k==='proveedores'||k==='inventario'||k==='existencias'||k==='conteos'||k==='produccion'?'inventory':'reports';
 let user=null,generation=0,result=null;
 function permitted(k){return typeof cpHasPermission==='function'&&cpHasPermission(permission(k));}
 function options(){const current=$('cp-report-kind').value;$('cp-report-kind').innerHTML=Object.entries(defs).filter(([key])=>permitted(key)).map(([key,d])=>`<option value="${key}">${esc(d.title)}</option>`).join('');if(permitted(current))$('cp-report-kind').value=current;}
 function setReady(on){for(const id of ['cp-report-csv','cp-report-pdf','cp-report-mail','cp-report-wa'])$(id).disabled=!on;}
 function reset(){generation++;user=null;result=null;setReady(false);$('cp-report-status').textContent='';$('cp-report-summary').textContent='';$('cp-report-preview').textContent='';}
 function bounds(def,from,to){if(def.date==='created_at'||def.date==='updated_at'){return {from:new Date(from+'T00:00:00').toISOString(),to:new Date(new Date(to+'T00:00:00').getTime()+86400000).toISOString(),exclusive:true};}return{from,to,exclusive:false};}
 async function load(){const k=$('cp-report-kind').value,def=defs[k],from=$('cp-report-from').value,to=$('cp-report-to').value,u=window._currentUserId;
  if(!u||!def||!permitted(k))return;if(!from||!to||from>to){showToast('Revisa el rango de fechas','error');return;}
  const g=++generation;user=u;result=null;setReady(false);$('cp-report-status').textContent='Consultando '+def.title+'…';$('cp-report-summary').textContent='';$('cp-report-preview').textContent='';
  try{const rows=[],b=bounds(def,from,to);let last=null;
   while(true){let q=window.sb.from(def.table).select(def.fields.join(',')).eq('user_id',u).order('id',{ascending:true}).limit(500).gte(def.date,b.from);q=b.exclusive?q.lt(def.date,b.to):q.lte(def.date,b.to);if(last!==null)q=q.gt('id',last);
    const {data,error}=await q;if(error)throw error;if(g!==generation||u!==window._currentUserId)return;rows.push(...(data||[]));if(rows.length>10000)throw Error('El rango supera 10,000 registros; reduce las fechas');if(!data||data.length<500)break;const next=data.at(-1).id;if(next===last)throw Error('Paginación detenida');last=next;
   }
   if(g!==generation||u!==window._currentUserId)return;result={k,def,rows,from,to,user:u};
   const sum=def.amount?rows.reduce((v,r)=>v+Number(r[def.amount]||0),0):null;
   $('cp-report-status').textContent=`${rows.length} registros confirmados · ${from} a ${to}`;
   $('cp-report-summary').innerHTML=`<div class="cp-ops-metric"><span>Registros</span><strong>${rows.length}</strong></div>${sum===null?'':`<div class="cp-ops-metric"><span>Suma de ${esc(def.labels[def.fields.indexOf(def.amount)])}</span><strong>${def.labels[def.fields.indexOf(def.amount)].includes('MXN')?money(sum):sum.toLocaleString('es-MX',{maximumFractionDigits:3})}</strong></div>`}`;
   const shown=rows.slice(0,100);$('cp-report-preview').innerHTML=`<table class="rpt-table"><thead><tr>${def.labels.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${shown.map(r=>`<tr>${def.fields.map(f=>`<td>${esc(r[f]??'')}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${def.labels.length}">Sin registros para el rango.</td></tr>`}</tbody></table><p class="cp-ops-note">Vista previa de hasta 100 filas. Las descargas incluyen todas las filas del rango.</p>`;setReady(true);
  }catch(error){if(g!==generation)return;console.error('Reporte:',error);$('cp-report-status').textContent=error.message||'No se pudo generar el reporte';showToast('Revisa el módulo y el rango de fechas','error');}
 }
 function current(){return result&&result.user===window._currentUserId&&permitted(result.k)?result:null;}
 function cells(r){return result.def.fields.map(f=>r[f]??'');}
 function safeCsv(v){let s=String(v??'');if(/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
 function csv(){const d=current();if(!d)return;const body='\ufeff'+[d.def.labels,...d.rows.map(cells)].map(row=>row.map(safeCsv).join(',')).join('\r\n'),blob=new Blob([body],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='CorePoint_'+d.k+'_'+d.from+'_'+d.to+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function pdf(){const d=current();if(!d)return;try{const cfg=cargarConfig()||{};if(!cfg.nombreNegocio)throw Error('Configura el nombre del negocio');const r=await window.cpDocuments?.savePdf({kind:'report',business:{name:cfg.nombreNegocio,address:cfg.direccion||'',city:cfg.ciudad||'',phone:cfg.whatsapp||''},title:d.def.title,subtitle:d.from+' a '+d.to,headers:d.def.labels,rows:d.rows.map(cells),note:'Reporte operativo. Los totales de propuestas, órdenes y compromisos no representan ingresos cobrados ni contabilidad.'});if(r?.saved)showToast('PDF guardado','success');else if(r?.error)throw Error(r.error);}catch(e){showToast(e.message||'No se pudo guardar el PDF','error');}}
 function summary(){const d=current();if(!d)return '';const label=d.def.labels[d.def.fields.indexOf(d.def.amount)],total=d.def.amount?d.rows.reduce((n,r)=>n+Number(r[d.def.amount]||0),0):0;return `Reporte Core Point: ${d.def.title}\nPeriodo: ${d.from} a ${d.to}\nRegistros: ${d.rows.length}${d.def.amount?'\nSuma de '+label+': '+(label.includes('MXN')?money(total):total.toLocaleString('es-MX',{maximumFractionDigits:3})):''}\n\nPara el detalle completo, adjunta el CSV o PDF descargado desde Core Point.`;}
 function mail(){const d=current(),email=$('cp-report-email');if(!d)return;if(!email.value||!email.checkValidity())return showToast('Ingresa un correo destinatario válido','error');window.open('mailto:'+encodeURIComponent(email.value.trim())+'?subject='+encodeURIComponent('Reporte Core Point · '+d.def.title)+'&body='+encodeURIComponent(summary()),'_blank');}
 function whatsapp(){if(!current())return;const phone=$('cp-report-phone').value.replace(/\D/g,'');if(phone.length<10||phone.length>15)return showToast('Ingresa WhatsApp con clave de país','error');window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(summary()),'_blank','noopener');}
 $('cp-report-kind').onchange=()=>{result=null;setReady(false);$('cp-report-status').textContent='Genera el reporte para el módulo seleccionado';$('cp-report-preview').textContent='';$('cp-report-summary').textContent='';};
 $('cp-report-load').onclick=load;$('cp-report-csv').onclick=csv;$('cp-report-pdf').onclick=pdf;$('cp-report-mail').onclick=mail;$('cp-report-wa').onclick=whatsapp;
 window.cpLoadInsights=function(){if(!window._currentUserId||typeof cpHasPermission!=='function'||!cpHasPermission('reports'))return;if(user!==window._currentUserId)reset();options();const now=new Date();if(!$('cp-report-to').value)$('cp-report-to').value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');if(!$('cp-report-from').value){const start=new Date(now.getFullYear(),now.getMonth(),1);$('cp-report-from').value=[start.getFullYear(),String(start.getMonth()+1).padStart(2,'0'),'01'].join('-');}};
 const oldReset=window.cpResetCommercialEditors;window.cpResetCommercialEditors=function(){oldReset?.();reset();};
})();
// Las herramientas avanzadas se cargan desde archivos locales del instalador.
(()=>{
 const css=document.createElement('link');css.rel='stylesheet';css.href='decision.css';document.head.append(css);
 const engine=document.createElement('script');engine.src='decision-engine.js';
 engine.onload=()=>{const center=document.createElement('script');center.src='decision_center.js';document.body.append(center);};
 document.body.append(engine);
})();
(()=>{
 const css=document.createElement('link');css.rel='stylesheet';css.href='advanced.css';document.head.append(css);
 const engine=document.createElement('script');engine.src='advanced-engine.js';
 engine.onload=()=>{const ui=document.createElement('script');ui.src='advanced-workspaces.js';document.body.append(ui);};
 document.body.append(engine);
})();

// Flujos CRM y empresariales incluidos en el instalador.
(()=>{
 const css=document.createElement('link');css.rel='stylesheet';css.href='work-suite.css';document.head.append(css);
 const config=document.createElement('script');config.src='work-suite-config.js';
 config.onload=()=>{const domain=document.createElement('script');domain.src='work-suite-domain.js';domain.onload=()=>{const forms=document.createElement('script');forms.src='work-suite-forms.js';forms.onload=()=>{const routes=document.createElement('script');routes.src='routes.js';routes.onload=()=>{const ui=document.createElement('script');ui.src='work-suite.js';document.body.append(ui)};document.body.append(routes)};document.body.append(forms)};document.body.append(domain)};
 document.body.append(config);
})();

// Siete flujos de inventario, cargados desde los archivos del instalador.
(()=>{
 const css=document.createElement('link');css.rel='stylesheet';css.href='inventory-suite.css';document.head.append(css);
 const model=document.createElement('script');model.src='inventory-suite-model.js';
 model.onload=()=>{const ui=document.createElement('script');ui.src='inventory-suite.js';document.body.append(ui)};
 document.body.append(model);
})();
