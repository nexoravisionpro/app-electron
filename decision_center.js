/* Centro operativo: consultas de solo lectura, con filtros y exportación. */
(()=>{
 'use strict';
 const defs=window.CPDecision.definitions;
 const specs={
  products:['productos','id,nombre,precio'],stock:['producto_existencias','id,producto_id,almacen_id,cantidad'],
  sales:['cp_sales','id,created_at,customer_name,phone,total,refunded_total,status'],
  items:['cp_sale_items','id,sale_id,product_id,name,quantity,returned_quantity,unit_price,unit_cost,created_at'],
  returns:['cp_returns','id,created_at'],returnItems:['cp_return_items','id,return_id,product_id,name,quantity,line_refund,created_at'],
  deals:['cp_crm_deals','id,titulo,cliente,importe,etapa,responsable,proximo_contacto'],
  tasks:['cp_crm_tasks','id,titulo,responsable,fecha_limite,estado'],
  quotes:['cotizaciones','id,cliente,monto,estado,validez,created_at'],
  purchases:['cp_purchase_orders','id,supplier_name,status,expected_on,total'],
  cases:['cp_service_cases','id,priority,status,due_on']
 };
 const timed=new Set(['sales','items','returns','returnItems','quotes']);
 const host=document.getElementById('view-reportes'),reports=host.querySelector('.cp-insights');
 reports.querySelector('.page-header').insertAdjacentHTML('beforeend','<button class="btn-primary" type="button" id="cp-open-decisions">Abrir 13 herramientas</button>');
 host.insertAdjacentHTML('beforeend',`<div class="cp-decisions" id="cp-decisions" hidden>
 <header class="page-header"><div><div class="page-title">Centro de decisiones</div><div class="page-sub">13 herramientas para detectar pendientes y oportunidades con tus datos reales.</div></div><button type="button" class="btn-secondary" id="cp-back-reports">Volver a reportes</button></header>
 <div class="card cp-dec-card"><div class="cp-dec-controls">
 <label>Herramienta<select id="cp-dec-kind"></select></label><label>Desde<input id="cp-dec-from" type="date"></label><label>Hasta<input id="cp-dec-to" type="date"></label>
 <button class="btn-primary" type="button" id="cp-dec-generate">Analizar</button><button class="btn-secondary" type="button" id="cp-dec-refresh">Actualizar</button></div>
 <p class="cp-dec-note" id="cp-dec-description"></p><p id="cp-dec-status" role="status" aria-live="polite"></p>
 <div id="cp-dec-summary" class="cp-dec-summary" hidden></div>
 <div class="cp-dec-controls"><label>Buscar en resultados<input id="cp-dec-search" type="search" placeholder="Producto, cliente, estado…"></label>
 <button type="button" class="btn-secondary" id="cp-dec-csv" disabled>Descargar CSV</button>
 <button type="button" class="btn-secondary" id="cp-dec-pdf" disabled>Guardar PDF</button>
 <button type="button" class="btn-secondary" id="cp-dec-action" disabled>Abrir módulo</button></div>
 <div class="cp-dec-table" id="cp-dec-table"></div><p class="cp-dec-note" id="cp-dec-count"></p>
 </div></div>`);
 const $=id=>document.getElementById(id);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
 const state={user:null,version:0,result:null,loading:false,sort:-1,descending:false};
 const allowed=k=>!!window._currentUserId&&typeof cpHasPermission==='function'&&cpHasPermission('reports')&&cpHasPermission(defs[k].permission);
 function options(){
  const current=$('cp-dec-kind').value;
  $('cp-dec-kind').innerHTML=Object.entries(defs).filter(([k])=>allowed(k)).map(([k,d])=>`<option value="${k}">${esc(d.title)}</option>`).join('');
  if(current&&allowed(current))$('cp-dec-kind').value=current;
  $('cp-dec-description').textContent=defs[$('cp-dec-kind').value]?.description||'Tu puesto no tiene acceso a estas herramientas.';
 }
 function invalidate(){state.version++;state.result=null;state.sort=-1;state.descending=false;$('cp-dec-csv').disabled=true;$('cp-dec-pdf').disabled=true;$('cp-dec-action').disabled=true;$('cp-dec-summary').hidden=true;$('cp-dec-table').textContent='';$('cp-dec-count').textContent='';}
 async function page(key,user,from,to){
  const [table,fields]=specs[key],result=[];let last=null;
  for(;;){
   let q=window.sb.from(table).select(fields).eq('user_id',user).order('id',{ascending:true}).limit(500);
   if(last!==null)q=q.gt('id',last);
   if(timed.has(key)){q=q.gte('created_at',new Date(from+'T00:00:00').toISOString()).lt('created_at',new Date(new Date(to+'T00:00:00').getTime()+86400000).toISOString());}
   const {data,error}=await q;if(error)throw error;
   result.push(...(data||[]));if(result.length>10000)throw Error('La consulta supera 10,000 registros en '+table+'. Reduce el rango o depura registros.');
   if(!data||data.length<500)return result;
   const next=data.at(-1).id;if(next===last||next===null)throw Error('No se pudo paginar '+table);last=next;
  }
 }
 function current(){const r=state.result;return r&&state.user===window._currentUserId&&allowed(r.kind)?r:null;}
 function shown(){
  const r=current();if(!r)return [];
  const q=$('cp-dec-search').value.trim().toLocaleLowerCase('es');
  const filtered=r.rows.filter(row=>!q||row.some(v=>String(v??'').toLocaleLowerCase('es').includes(q)));
  if(state.sort>=0)filtered.sort((a,b)=>{const x=a[state.sort],y=b[state.sort],c=typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''),'es',{numeric:true});return state.descending?-c:c;});
  return filtered;
 }
 function render(){
  const r=current();if(!r)return;
  const matches=shown();$('cp-dec-count').textContent=`Mostrando ${Math.min(matches.length,100)} de ${matches.length} coincidencias; ${r.rows.length} filas en el análisis. CSV y PDF incluyen las coincidencias completas.`;
  $('cp-dec-table').innerHTML=`<table class="rpt-table"><thead><tr>${r.headers.map((h,i)=>`<th><button type="button" data-sort="${i}" title="Ordenar por ${esc(h)}">${esc(h)}${state.sort===i?(state.descending?' ↓':' ↑'):''}</button></th>`).join('')}</tr></thead><tbody>${matches.slice(0,100).map(row=>`<tr>${row.map(v=>`<td>${esc(v===null?'—':v)}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${r.headers.length}">Sin resultados con estos filtros.</td></tr>`}</tbody></table>`;
 }
 async function generate(){
  const kind=$('cp-dec-kind').value,from=$('cp-dec-from').value,to=$('cp-dec-to').value,user=window._currentUserId;
  if(!kind||!allowed(kind))return;
  if(!from||!to||from>to)return showToast('Revisa el rango de fechas','error');
  if(state.loading)return;
  invalidate();const version=state.version;state.user=user;state.loading=true;$('cp-dec-generate').disabled=true;$('cp-dec-status').textContent='Consultando fuentes confirmadas…';
  try{
   const sources=defs[kind].sources;
   const loaded=await Promise.all(sources.map(async k=>[k,await page(k,user,from,to)]));
   if(version!==state.version||user!==window._currentUserId||!allowed(kind))return;
   const data={from,to,...Object.fromEntries(loaded)};
   state.result=window.CPDecision.report(kind,data);
   $('cp-dec-status').textContent=`Análisis actualizado · ${from} a ${to}${sources.some(k=>!timed.has(k))?' · registros vigentes sin filtro de fecha donde corresponde':''}`;
   $('cp-dec-summary').textContent=state.result.summary;$('cp-dec-summary').hidden=false;
   for(const id of ['cp-dec-csv','cp-dec-pdf','cp-dec-action'])$(id).disabled=false;
   render();
  }catch(error){if(version!==state.version)return;console.error('Decisiones:',error);$('cp-dec-status').textContent=error.message||'No se pudo cargar el análisis';showToast('Revisa los datos y vuelve a intentar','error');}
  finally{state.loading=false;$('cp-dec-generate').disabled=false;}
 }
 function csvCell(value){let v=String(value??'');if(/^\s*[=+\-@]/.test(v))v="'"+v;return '"'+v.replaceAll('"','""')+'"';}
 function download(){
  const r=current();if(!r)return;
  const body='\ufeff'+[r.headers,...shown()].map(row=>row.map(csvCell).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([body],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='CorePoint_'+r.kind+'_'+$('cp-dec-from').value+'_'+$('cp-dec-to').value+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 async function pdf(){
  const r=current();if(!r)return;
  try{const cfg=cargarConfig()||{};if(!cfg.nombreNegocio)throw Error('Configura el nombre del negocio');
   const saved=await window.cpDocuments?.savePdf({kind:'report',business:{name:cfg.nombreNegocio,address:cfg.direccion||'',phone:cfg.whatsapp||''},title:r.title,subtitle:$('cp-dec-from').value+' a '+$('cp-dec-to').value,headers:r.headers,rows:shown(),note:r.description+' '+r.summary});
   if(saved?.error)throw Error(saved.error);if(saved?.saved)showToast('PDF guardado','success');
  }catch(error){showToast(error.message||'No se pudo guardar el PDF','error');}
 }
 $('cp-open-decisions').onclick=()=>{if(!window._currentUserId||typeof cpHasPermission!=='function'||!cpHasPermission('reports'))return;reports.hidden=true;$('cp-decisions').hidden=false;window.cpLoadDecisionCenter();};
 $('cp-back-reports').onclick=()=>{$('cp-decisions').hidden=true;reports.hidden=false;};
 $('cp-dec-kind').onchange=()=>{invalidate();$('cp-dec-description').textContent=defs[$('cp-dec-kind').value]?.description||'';$('cp-dec-status').textContent='Selecciona Analizar para consultar esta herramienta.';};
 for(const id of ['cp-dec-from','cp-dec-to'])$(id).onchange=()=>{invalidate();$('cp-dec-status').textContent='El periodo cambió. Vuelve a analizar.';};
 $('cp-dec-generate').onclick=generate;$('cp-dec-refresh').onclick=generate;$('cp-dec-search').oninput=render;$('cp-dec-csv').onclick=download;$('cp-dec-pdf').onclick=pdf;
 $('cp-dec-action').onclick=()=>{const r=current();if(r)switchView(r.view);};
 $('cp-dec-table').onclick=e=>{const button=e.target.closest('[data-sort]');if(!button||!current())return;const key=Number(button.dataset.sort);state.descending=state.sort===key?!state.descending:false;state.sort=key;render();};
 window.cpLoadDecisionCenter=function(){
  if(!window._currentUserId)return;
  if(state.user!==window._currentUserId){invalidate();state.user=window._currentUserId;$('cp-dec-status').textContent='Selecciona una herramienta y pulsa Analizar.';}
  options();const d=new Date(),start=new Date(d.getFullYear(),d.getMonth(),1);
  if(!$('cp-dec-to').value)$('cp-dec-to').value=window.CPDecision.day(d);
  if(!$('cp-dec-from').value)$('cp-dec-from').value=window.CPDecision.day(start);
 };
 const previous=window.cpResetCommercialEditors;
 window.cpResetCommercialEditors=function(){previous?.();invalidate();state.user=null;$('cp-dec-search').value='';$('cp-dec-status').textContent='';$('cp-decisions').hidden=true;reports.hidden=false;};
})();
