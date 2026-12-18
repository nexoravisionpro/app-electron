/* Herramientas contextuales en módulos operativos. No hacen escrituras directas. */
(()=>{
 'use strict';
 const model=window.CPAdvanced;if(!model)return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
 const day=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
 const panels=new Map();
 const permitted=view=>!!window._currentUserId&&typeof cpHasPermission==='function'&&cpHasPermission(model.definitions[view].permission);
 function build(view){
  const host=document.getElementById('view-'+view);if(!host)return;
  const modeOptions=Object.entries(model.definitions[view].modes).map(([key,[title]])=>`<option value="${key}">${esc(title)}</option>`).join('');
  const launch=document.createElement('div');launch.className='cp-advanced-launch';
  launch.innerHTML=`<button type="button" class="btn-secondary" data-advanced-open="${view}" aria-expanded="false">Opciones avanzadas · ${modeOptions.match(/<option/g)?.length||0} herramientas</button>`;
  const panel=document.createElement('section');panel.className='cp-advanced-panel';panel.hidden=true;panel.setAttribute('aria-label','Opciones avanzadas de '+view);
  panel.innerHTML=`<header class="cp-advanced-head"><div><small>CORE POINT / ${esc(view.toUpperCase())}</small><h2>Centro operativo avanzado</h2><p>Explora datos confirmados y abre cada registro en su módulo.</p></div><button type="button" class="btn-secondary" data-advanced-close>Cerrar opciones</button></header>
  <div class="cp-advanced-controls"><label>Herramienta<select data-advanced-mode>${modeOptions}</select></label><label>Horizonte, días<input data-advanced-days type="number" min="1" max="365" value="7"></label>
  <button type="button" class="btn-primary" data-advanced-load>Actualizar datos</button><label>Buscar<input type="search" data-advanced-search placeholder="Filtra cualquier columna"></label>
  <label>Estado / categoría<select data-advanced-filter><option value="">Todos</option></select></label>
  <button type="button" class="btn-secondary" data-advanced-csv disabled>CSV completo</button><button type="button" class="btn-secondary" data-advanced-pdf disabled>PDF completo</button></div>
  <p data-advanced-status role="status" aria-live="polite"></p><p data-advanced-note class="cp-advanced-note"></p><div data-advanced-table class="cp-advanced-table"></div><p data-advanced-count class="cp-advanced-note"></p>`;
  host.insertBefore(launch,host.firstChild);host.insertBefore(panel,launch.nextSibling);
  const state={view,host,launch,panel,user:null,version:0,busy:false,result:null,sort:-1,descending:false,filterIndex:-1};
  panels.set(view,state);
  launch.querySelector('button').onclick=()=>{if(!permitted(view))return;panel.hidden=!panel.hidden;launch.querySelector('button').setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden)load(state);};
  panel.querySelector('[data-advanced-close]').onclick=()=>{panel.hidden=true;launch.querySelector('button').setAttribute('aria-expanded','false');};
  panel.querySelector('[data-advanced-mode]').onchange=()=>load(state);
  panel.querySelector('[data-advanced-days]').onchange=()=>load(state);
  panel.querySelector('[data-advanced-load]').onclick=()=>load(state);
  panel.querySelector('[data-advanced-search]').oninput=()=>render(state);
  panel.querySelector('[data-advanced-filter]').onchange=()=>render(state);
  panel.querySelector('[data-advanced-csv]').onclick=()=>csv(state);
  panel.querySelector('[data-advanced-pdf]').onclick=()=>pdf(state);
  panel.querySelector('[data-advanced-table]').onclick=e=>{const sort=e.target.closest('[data-advanced-sort]'),action=e.target.closest('[data-advanced-action]');
   if(sort){const index=Number(sort.dataset.advancedSort);state.descending=state.sort===index?!state.descending:false;state.sort=index;render(state);}
   if(action){const r=state.result?.rows[Number(action.dataset.advancedAction)];if(r)open(state,r.action);}
  };
 }
 function value(s,selector){return s.panel.querySelector(selector)}
 function clear(s){
  s.version++;s.result=null;s.sort=-1;s.descending=false;s.filterIndex=-1;value(s,'[data-advanced-table]').textContent='';value(s,'[data-advanced-note]').textContent='';value(s,'[data-advanced-count]').textContent='';
  for(const key of ['csv','pdf'])value(s,'[data-advanced-'+key+']').disabled=true;
 }
 async function fetchPage(key,user){
  const [table,columns]=model.sources[key],all=[];let cursor=null;
  for(;;){let query=window.sb.from(table).select(columns).eq('user_id',user).order('id',{ascending:true}).limit(500);
   if(cursor!==null)query=query.gt('id',cursor);
   const {data,error}=await query;if(error)throw error;
   all.push(...(data||[]));if(all.length>10000)throw Error('Hay más de 10,000 registros en '+table+'. Filtra desde el módulo principal.');
   if(!data||data.length<500)return all;
   const next=data.at(-1).id;if(next===cursor||next==null)throw Error('No se pudo continuar la consulta de '+table);cursor=next;
  }
 }
 async function load(s){
  if(!permitted(s.view)||!window.sb)return;
  const mode=value(s,'[data-advanced-mode]').value,required=model.definitions[s.view].modes[mode]?.[1],u=window._currentUserId;
  if(!required)return;
  clear(s);const v=s.version;s.user=u;s.busy=true;
  value(s,'[data-advanced-status]').textContent='Consultando '+required.length+' fuentes…';
  value(s,'[data-advanced-load]').disabled=true;
  try{
   const data=Object.fromEntries(await Promise.all(required.map(async key=>[key,await fetchPage(key,u)])));
   if(v!==s.version||u!==window._currentUserId||!permitted(s.view))return;
   const days=Math.min(365,Math.max(1,Number(value(s,'[data-advanced-days]').value)||7));
   s.result=model.compute(s.view,mode,data,{today:day(),days});s.result.user=u;
   value(s,'[data-advanced-status]').textContent=`${s.result.rows.length} registros o grupos · fuentes actualizadas`;
   value(s,'[data-advanced-note]').textContent=s.result.note||'Datos vigentes de la cuenta. Actualiza para consultar cambios de otros dispositivos.';
   const filter=value(s,'[data-advanced-filter]');s.filterIndex=s.result.headers.findIndex(h=>/^(Estado|Canal|Prioridad|Turno|Tipo|Método|Categoría|Etapa)$/i.test(h));
   const categories=s.filterIndex<0?[]:[...new Set(s.result.rows.map(r=>String(r.cells[s.filterIndex]??'')).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
   filter.innerHTML='<option value="">Todos</option>'+categories.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');filter.disabled=!categories.length;
   for(const key of ['csv','pdf'])value(s,'[data-advanced-'+key+']').disabled=false;
   render(s);
  }catch(error){if(v!==s.version)return;console.error('Opciones avanzadas:',error);value(s,'[data-advanced-status]').textContent=error.message||'No se pudo consultar esta herramienta';}
  finally{s.busy=false;value(s,'[data-advanced-load]').disabled=false;}
 }
 function current(s){return s.result&&s.result.user===window._currentUserId&&permitted(s.view)?s.result:null}
 function selected(s){
  const r=current(s);if(!r)return [];
  const q=value(s,'[data-advanced-search]').value.trim().toLocaleLowerCase('es'),f=value(s,'[data-advanced-filter]').value;
  const rows=r.rows.map((row,index)=>({...row,index})).filter(({cells})=>(!q||cells.some(c=>String(c??'').toLocaleLowerCase('es').includes(q)))&&(!f||String(cells[s.filterIndex])===f));
  if(s.sort>=0)rows.sort((a,b)=>{const x=a.cells[s.sort],y=b.cells[s.sort],diff=typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''),'es',{numeric:true});return s.descending?-diff:diff;});
  return rows;
 }
 function render(s){
  const r=current(s);if(!r)return;const rows=selected(s);
  value(s,'[data-advanced-count]').textContent=`Mostrando ${Math.min(rows.length,100)} de ${rows.length} coincidencias; ${r.rows.length} filas en total. Las descargas incluyen todas las coincidencias.`;
  value(s,'[data-advanced-table]').innerHTML=`<table class="rpt-table"><thead><tr>${r.headers.map((h,i)=>`<th><button type="button" data-advanced-sort="${i}" title="Ordenar por ${esc(h)}">${esc(h)}${s.sort===i?(s.descending?' ↓':' ↑'):''}</button></th>`).join('')}<th>Acción</th></tr></thead><tbody>${rows.slice(0,100).map(row=>`<tr>${row.cells.map(c=>`<td>${esc(c??'—')}</td>`).join('')}<td>${row.action?`<button type="button" class="btn-secondary" data-advanced-action="${row.index}">Abrir registro</button>`:''}</td></tr>`).join('')||`<tr><td colspan="${r.headers.length+1}">Sin registros con estos criterios.</td></tr>`}</tbody></table>`;
 }
 function open(s,action){
  if(!action||!current(s))return;
  if(action.kind==='product')return window.cpManagementInventory?.(action.id);
  if(action.kind==='quote'){if(typeof cotizacionesDB==='undefined'||!cotizacionesDB.some(r=>String(r.id)===String(action.id)))return showToast('Actualiza cotizaciones antes de abrir este registro','error');return abrirNuevaCotizacion(action.id);}
  if(action.kind==='employee'){if(typeof empleadosDB==='undefined'||!empleadosDB.some(r=>String(r.id)===String(action.id)))return showToast('Actualiza personal antes de abrir este registro','error');return abrirNuevoEmpleado(action.id);}
  if(action.kind==='appointment'){if(typeof citasDB==='undefined'||!citasDB.some(r=>String(r.id)===String(action.id)))return showToast('Actualiza agenda antes de abrir este registro','error');return abrirNuevaCita(action.id);}
  if(action.kind==='expense'){if(typeof gastosDB==='undefined'||!gastosDB.some(r=>String(r.id)===String(action.id)))return showToast('Actualiza gastos antes de abrir este registro','error');return abrirNuevoGasto(action.id);}
  if(action.kind==='management')return window.cpOpenManagement?.(action.page);
  if(action.kind==='crm'){s.panel.hidden=true;s.launch.querySelector('button').setAttribute('aria-expanded','false');s.host.querySelector('[data-crm-page="'+action.page+'"]')?.click();return;}
  if(action.kind==='planning'){s.panel.hidden=true;s.launch.querySelector('button').setAttribute('aria-expanded','false');s.host.querySelector('[data-plan-tab="'+action.tab+'"]')?.click();return;}
  if(action.kind==='case'){value(s,'[data-advanced-close]').click();const search=document.getElementById('cp-service-search'),filter=document.getElementById('cp-service-filter');if(search&&filter){filter.value='todos';filter.dispatchEvent(new Event('change'));search.value='';search.dispatchEvent(new Event('input'));const row=[...document.querySelectorAll('#cp-service-cases [data-case]')].find(b=>b.dataset.case===String(action.id));row?.click();}return;}
  s.panel.hidden=true;s.launch.querySelector('button').setAttribute('aria-expanded','false');
 }
 const safeCsv=v=>{let t=String(v??'');if(/^\s*[=+\-@]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"'};
 function csv(s){const r=current(s);if(!r)return;const body='\ufeff'+[r.headers,...selected(s).map(row=>row.cells)].map(row=>row.map(safeCsv).join(',')).join('\r\n'),url=URL.createObjectURL(new Blob([body],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='CorePoint_'+s.view+'_'+r.mode+'_'+day()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function pdf(s){const r=current(s);if(!r)return;try{const cfg=cargarConfig()||{};if(!cfg.nombreNegocio)throw Error('Configura el nombre del negocio');if(!window.cpDocuments?.savePdf)throw Error('Guardar PDF requiere la aplicación de escritorio actualizada');const result=await window.cpDocuments.savePdf({kind:'report',business:{name:cfg.nombreNegocio,address:cfg.direccion||'',phone:cfg.whatsapp||''},title:r.title,subtitle:'Corte '+day(),headers:r.headers,rows:selected(s).map(row=>row.cells),note:r.note||'Consulta operativa de la cuenta actual.'});if(result?.error)throw Error(result.error);if(result?.saved)showToast('PDF guardado','success');}catch(error){showToast(error.message||'No se pudo guardar el PDF','error');}}
 for(const view of Object.keys(model.definitions))build(view);
 const reset=window.cpResetCommercialEditors;window.cpResetCommercialEditors=function(){reset?.();for(const s of panels.values()){clear(s);s.user=null;s.panel.hidden=true;s.launch.querySelector('button').setAttribute('aria-expanded','false');value(s,'[data-advanced-status]').textContent='';}};
})();
