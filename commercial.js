/* Puesta en marcha. Se abre dentro de Configuración y no modifica el POS. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const version='1.0.3-crm.20';
 const owner=()=>!!window._currentUserId&&!window._cpOperatorRequired&&window.cpEnterpriseStatus?.().actor?.role==='owner';
 window.cpOwnerAccess=owner;
 window.cpSafePreferences=raw=>{
  const prefs={};
  for(const key of ['nombreNegocio','ciudad','direccion','whatsapp','rfc','footerTicket','logoDataUrl','accentColor','accentHover','accentLight','colorMode']){
   const v=raw?.[key];
   if(typeof v!=='string'||v.length>(key==='logoDataUrl'?3000000:1000))continue;
   if(key==='logoDataUrl'&&v&&!/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(v))continue;
   if(key.startsWith('accent')&&!/^#[a-f0-9]{6}$/i.test(v))continue;
   prefs[key]=v;
  }
  return prefs;
 };
 // Electron no implementa window.prompt. Mantener foco, Escape, Enter y cancelación.
 let modal;
 window.cpAsk=(message,initial='',type='text',choices=[])=>new Promise(resolve=>{
  if(modal)return resolve(null);
  const account=window._currentUserId;
  const dlg=modal=document.createElement('dialog');
  dlg.className='cp-work-dialog';
  dlg.style.cssText='margin:auto;max-width:min(430px,94vw);padding:24px;color:var(--text-primary);background:var(--surface);border-radius:14px;border:1px solid var(--border)';
  dlg.innerHTML='<form><label style="display:grid;gap:12px;font-weight:650"><span></span><input required autocomplete="off" maxlength="2000" style="width:100%;padding:11px;border:1px solid var(--border);border-radius:8px"></label><div style="display:flex;gap:10px;margin-top:20px;justify-content:flex-end"><button type="button" class="btn-secondary">Cancelar</button><button class="btn-primary">Continuar</button></div></form>';
  document.body.append(dlg);
  dlg.querySelector('span').textContent=message;
  let field=dlg.querySelector('input');
  if(type==='select'){
   const select=document.createElement('select');select.required=true;select.style.cssText=field.style.cssText;
   for(const [value,label] of choices)select.add(new Option(label,value));
   field.replaceWith(select);field=select;
  }else field.type=type;
  field.value=initial;
  if(type==='password'){field.maxLength=6;field.inputMode='numeric';field.pattern='[0-9]{4,6}'}
  dlg.querySelector('form').onsubmit=e=>{e.preventDefault();dlg.close('ok')};
  dlg.querySelector('button').onclick=()=>dlg.close();
  dlg.onclose=()=>{
   const value=dlg.returnValue==='ok'&&account===window._currentUserId?field.value:null;
   field.value='';dlg.remove();modal=null;resolve(value);
  };
  dlg.showModal();field.focus();field.select?.();
 });
 const host=document.querySelector('#view-config .config-layout');
 if(!host)return;
 const card=document.createElement('section');
 card.className='config-section';card.id='cp-launch';card.hidden=true;
 card.style.cssText='padding:20px;overflow:visible;flex-shrink:0';
 card.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><small style="color:var(--accent);font-weight:700">CORE POINT · ${version}</small>
 <h2 style="font-size:21px;margin:5px 0">Puesta en marcha</h2></div>
 <button id="cp-plan-refresh" class="btn-secondary">Verificar conexión</button></div>
 <p id="cp-service-info" style="font-size:13px;line-height:1.6;margin:10px 0" role="status"></p>
 <div id="cp-start-checks" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:10px"></div>
 <div style="display:flex;flex-wrap:wrap;gap:10px;margin:18px 0 8px"><button class="btn-primary" id="cp-start-export">Exportar datos de la nube</button>
 <button class="btn-secondary" id="cp-start-diagnostics">Descargar diagnóstico</button></div>
 <p style="font-size:12px;line-height:1.6;color:var(--text-secondary)">La exportación incluye clientes, ventas, inventario, CRM y operación. Guarda el JSON en un lugar privado. Es una copia de consulta sin PIN, no una restauración automática. El diagnóstico omite nombres, importes y datos de clientes.</p>
 <p id="cp-start-result" style="font-size:13px;margin-top:8px" role="status"></p>`;
 host.querySelector('.page-header')?.after(card);
 if(!card.isConnected)host.prepend(card);
 let generation=0,ready=false,planUser=null,checking=false;
 const result=t=>$('cp-start-result').textContent=t;
 function status(){
  return {
   version,conexion:ready&&planUser===window._currentUserId,
   negocio:!!window._cfgNegocio?.nombreNegocio?.trim(),
   pin:!!window._PIN_ADMIN, catalogo:typeof _catalogoCompleto!=='undefined'&&!!_catalogoCompleto,
   productos:typeof catalogoProductos!=='undefined'&&catalogoProductos.length>0,
   operador:(window.cpEnterpriseStatus?.().operators||0)>0,
   documentos:typeof window.cpDocuments?.savePdf==='function'
  };
 }
 function paint(){
  card.hidden=!owner();if(card.hidden)return;
  const s=status();
  $('cp-start-checks').replaceChildren(...[
   ['conexion','Servidor',checking?'Consultando…':'Revisar conexión'],
   ['negocio','Nombre comercial','Completar datos'],
   ['pin','PIN de propietario','Crear PIN'],
   ['catalogo','Lectura de inventario','Verificar catálogo'],
   ['productos','Productos','Sin productos cargados'],
   ['operador','Equipo adicional','Opcional para un solo operador'],
   ['documentos','Generador de PDF','Revisar instalación']
  ].map(([key,name,help])=>{
    const node=document.createElement('div');node.style.cssText='padding:12px;background:var(--bg);border-radius:9px;font-size:13px';
    const answer=document.createElement('span');
    answer.textContent=s[key]?'Listo':help;answer.style.cssText='display:block;margin-top:4px;font-weight:650;color:'+(s[key]?'var(--accent)':'var(--text-secondary)');
    node.append(name,answer);return node;
  }));
 }
 function clear(){
  window.CPFleet?.reset();
  ++generation;planUser=null;checking=ready=false;modal?.close();card.hidden=true;
  $('cp-service-info').textContent='';result('');
 }
 window.cpClearService=clear;
 window.cpRefreshService=async()=>{
  const id=window._currentUserId;if(!id||!window.sb)return;
  const g=++generation;planUser=id;ready=false;checking=true;paint();
  const info=$('cp-service-info');info.textContent='Verificando la cuenta…';
  try{
   const {data,error}=await window.sb.rpc('cp_service_plan');
   if(g!==generation||id!==window._currentUserId)return;
   if(error||!data?.today)throw Error();
   const p=data.plan;
   ready=true;
   info.textContent=p?[p.business,p.modality==='mensual'?'Mensual':'Pago único',p.paid_once?'Pagado':!p.paid_until?'Pago pendiente':(p.paid_until<data.today?'Venció el ':'Cubierto hasta el ')+p.paid_until.split('-').reverse().join('/')].join(' · '):'Cuenta conectada. Sin plan comercial asignado.';
  }catch{
   if(g===generation)info.textContent='No se pudo consultar el plan. Revisa tu conexión y vuelve a verificar.';
  }finally{if(g===generation){checking=false;paint()}}
 };
 $('cp-plan-refresh').onclick=window.cpRefreshService;
 $('cp-start-diagnostics').onclick=()=>{
  if(!owner())return;
  descargarArchivo(JSON.stringify({fecha:new Date().toISOString(),...status()},null,2),'CorePoint_diagnostico.json','application/json');
 };
 const tables='tickets productos promociones almacenes producto_existencias producto_stock_config kardex transferencias citas cotizaciones gastos cp_sales cp_sale_items cp_returns cp_return_items cp_cash_movements cp_cash_sessions cp_crm_contacts cp_crm_deals cp_crm_tasks cp_crm_activities cp_crm_calls cp_crm_campaigns cp_crm_automation_rules cp_purchase_orders cp_business_suppliers cp_business_goals cp_service_cases cp_service_messages cp_case_events cp_inventory_records cp_inventory_events cp_work_records cp_work_events cp_production_plans cp_production_recipes cp_fixed_assets cp_stock_adjustments cp_stock_transfers cp_cycle_counts cp_finance_accounts cp_finance_payments'.split(' ');
 $('cp-start-export').onclick=async function(){
  if(!owner()||this.disabled||!confirm('Se incluirán datos personales y comerciales en un archivo sin cifrar. ¿Exportar para uso privado?'))return;
  const user=window._currentUserId;
  const current=()=>owner()&&user===window._currentUserId;
  this.disabled=true;
  const snapshot={version,fecha:new Date().toISOString(),config:cpSafePreferences(window._cfgNegocio),tablas:{}};
  let count=0;
  try{
   for(const [index,table] of tables.entries()){
    if(!current())return;
    result('Leyendo '+(index+1)+' de '+tables.length+' · '+table);
    const list=snapshot.tablas[table]=[];
    let last=null;
    for(;;){
     let q=window.sb.from(table).select('*').eq('user_id',user).order('id',{ascending:true}).limit(500);
     if(last!=null)q=q.gt('id',last);
     const {data,error}=await q;
     if(!current())return;
     if(error||!Array.isArray(data)||data.some(row=>row.user_id!==user||row.id==null))throw Error(table);
     if(!data.length)break;
     if(last===data.at(-1).id)throw Error(table);
     last=data.at(-1).id;count+=data.length;
     if(count>100000)throw Error('más de 100 000 filas. Solicita una extracción por periodo');
     list.push(...data);
    }
   }
   if(!current())return;
   const file=JSON.stringify(snapshot,(k,v)=>/^(pin|pin_hash|pinhash|password|token|access_token|refresh_token)$/i.test(k)?undefined:v);
   descargarArchivo(file,'CorePoint_operacion_'+fechaHoy()+'.json','application/json');
   result('Exportación preparada · '+tables.length+' tablas · '+count+' registros.');
  }catch(e){if(current())result('No se generó una copia parcial. Revisa la conexión y los permisos de lectura. '+e.message)}
  finally{this.disabled=false}
 };
 new MutationObserver(paint).observe($('view-config'),{attributes:true,attributeFilter:['class']});
 new MutationObserver(paint).observe($('cp-operator-overlay'),{attributes:true,attributeFilter:['class']});
 paint();
})();
