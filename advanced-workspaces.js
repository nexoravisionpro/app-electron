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
  <div class="cp-advanced-extras"><label>Consulta guardada<select data-advanced-preset><option value="">Elegir consulta</option></select></label><button type="button" class="btn-secondary" data-advanced-save>Guardar consulta</button><button type="button" class="btn-secondary" data-advanced-delete>Eliminar consulta</button><details data-advanced-columns><summary>Elegir columnas</summary><div data-advanced-column-list></div></details><label>Agrupar por<select data-advanced-group><option value="-1">Sin agrupar</option></select></label><button type="button" class="btn-secondary" data-advanced-copy>Copiar resumen</button><button type="button" class="btn-secondary" data-advanced-email>Preparar correo</button></div>
  <div data-advanced-group-result class="cp-advanced-group-result" aria-live="polite"></div><p data-advanced-status role="status" aria-live="polite"></p><p data-advanced-note class="cp-advanced-note"></p><div data-advanced-table class="cp-advanced-table"></div><p data-advanced-count class="cp-advanced-note"></p>`;
  host.insertBefore(launch,host.firstChild);host.insertBefore(panel,launch.nextSibling);
  const state={view,host,launch,panel,user:null,version:0,busy:false,result:null,sort:-1,descending:false,filterIndex:-1,columns:null};
  panels.set(view,state);
  launch.querySelector('button').onclick=()=>{if(!permitted(view))return;presets(state);panel.hidden=!panel.hidden;launch.querySelector('button').setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden)load(state);};
  panel.querySelector('[data-advanced-close]').onclick=()=>{panel.hidden=true;launch.querySelector('button').setAttribute('aria-expanded','false');};
  panel.querySelector('[data-advanced-mode]').onchange=()=>load(state);
  panel.querySelector('[data-advanced-days]').onchange=()=>load(state);
  panel.querySelector('[data-advanced-load]').onclick=()=>load(state);
  panel.querySelector('[data-advanced-search]').oninput=()=>render(state);
  panel.querySelector('[data-advanced-filter]').onchange=()=>render(state);
  panel.querySelector('[data-advanced-csv]').onclick=()=>csv(state);
  panel.querySelector('[data-advanced-pdf]').onclick=()=>pdf(state);
  panel.querySelector('[data-advanced-save]').onclick=()=>savePreset(state);
  panel.querySelector('[data-advanced-delete]').onclick=()=>deletePreset(state);
  panel.querySelector('[data-advanced-preset]').onchange=()=>applyPreset(state);
  panel.querySelector('[data-advanced-group]').onchange=()=>render(state);
  panel.querySelector('[data-advanced-copy]').onclick=()=>copySummary(state);
  panel.querySelector('[data-advanced-email]').onclick=()=>emailSummary(state);
  panel.querySelector('[data-advanced-column-list]').onchange=e=>{const box=e.target.closest('[data-advanced-column]');if(!box||!current(state))return;const i=Number(box.dataset.advancedColumn);if(box.checked)state.columns.add(i);else if(state.columns.size>1)state.columns.delete(i);else box.checked=true;render(state)};
  panel.querySelector('[data-advanced-table]').onclick=e=>{const sort=e.target.closest('[data-advanced-sort]'),action=e.target.closest('[data-advanced-action]');
   if(sort){const index=Number(sort.dataset.advancedSort);state.descending=state.sort===index?!state.descending:false;state.sort=index;render(state);}
   if(action){const r=state.result?.rows[Number(action.dataset.advancedAction)];if(r)open(state,r.action);}
  };
 }
 function value(s,selector){return s.panel.querySelector(selector)}
 function clear(s){
  s.version++;s.result=null;s.sort=-1;s.descending=false;s.filterIndex=-1;s.columns=null;value(s,'[data-advanced-table]').textContent='';value(s,'[data-advanced-note]').textContent='';value(s,'[data-advanced-count]').textContent='';value(s,'[data-advanced-column-list]').textContent='';value(s,'[data-advanced-group-result]').textContent='';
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
   s.columns=new Set(s.result.headers.map((_,i)=>i));
   value(s,'[data-advanced-column-list]').innerHTML=s.result.headers.map((h,i)=>`<label><input type="checkbox" data-advanced-column="${i}" checked>${esc(h)}</label>`).join('');
   value(s,'[data-advanced-group]').innerHTML='<option value="-1">Sin agrupar</option>'+s.result.headers.map((h,i)=>`<option value="${i}">${esc(h)}</option>`).join('');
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
 function visible(s){const r=current(s);return r?r.headers.map((_,i)=>i).filter(i=>s.columns?.has(i)):[]}
 function render(s){
  const r=current(s);if(!r)return;const rows=selected(s),indices=visible(s);
  value(s,'[data-advanced-count]').textContent=`Mostrando ${Math.min(rows.length,100)} de ${rows.length} coincidencias; ${r.rows.length} filas en total. Las descargas incluyen todas las coincidencias.`;
  value(s,'[data-advanced-table]').innerHTML=`<table class="rpt-table"><thead><tr>${indices.map(i=>`<th><button type="button" data-advanced-sort="${i}" title="Ordenar por ${esc(r.headers[i])}">${esc(r.headers[i])}${s.sort===i?(s.descending?' ↓':' ↑'):''}</button></th>`).join('')}<th>Acción</th></tr></thead><tbody>${rows.slice(0,100).map(row=>`<tr>${indices.map(i=>`<td>${esc(row.cells[i]??'—')}</td>`).join('')}<td>${row.action?`<button type="button" class="btn-secondary" data-advanced-action="${row.index}">Abrir registro</button>`:''}</td></tr>`).join('')||`<tr><td colspan="${indices.length+1}">Sin registros con estos criterios.</td></tr>`}</tbody></table>`;
  const group=Number(value(s,'[data-advanced-group]').value),target=value(s,'[data-advanced-group-result]');
  if(group<0||!Number.isInteger(group)){target.textContent='';return}
  const counts=new Map();for(const row of rows){const key=String(row.cells[group]??'Sin dato');counts.set(key,(counts.get(key)||0)+1)}
  const ordered=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'es'));
  target.innerHTML=`<strong>${esc(r.headers[group])} · ${ordered.length} grupos · ${rows.length} registros</strong><div>${ordered.slice(0,30).map(([name,n])=>`<span>${esc(name)} <b>${n}</b></span>`).join('')||'<span>Sin resultados</span>'}</div>${ordered.length>30?'<small>Mostrando los 30 grupos principales; las descargas conservan todas las filas.</small>':''}`;
 }
 function open(s,action){
  if(!action||!current(s))return;
  if(action.kind==='product')return window.cpManagementInventory?.(action.id);
  if(action.kind==='quote'){if(typeof cotizacionesDB==='undefined'||!cotizacionesDB.some(r=>String(r.id)===String(action.id)))return showToast('Actualiza cotizaciones antes de abrir este registro','error');return abrirNuevaCotizacion(action.id);}
  if(action.kind==='employee'){if(typeof empleadosDB==='undefined'||!empleadosDB.some(r=>String(r.id)===String(action.id)))return showToast('Actualiza personal antes de abrir este registro','error');return abrirNuevoEmpleado(action.id);}
  if(action.kind==='appointment'){if(typeof citasDB==='undefined'||!citasDB.some(r=>String(r.id)===String(action.id)))return showToast('Actualiza agenda antes de abrir este registro','error');return abrirNuevaCita(action.id);}
  if(action.kind==='expense'){if(typeof gastosDB==='undefined'||!gastosDB.some(r=>String(r.id)===String(action.id)))return showToast('Actualiza gastos antes de abrir este registro','error');return abrirNuevoGasto(action.id);}
  if(action.kind==='history'){value(s,'[data-advanced-close]').click();return switchView('historial');}
  if(action.kind==='management')return window.cpOpenManagement?.(action.page);
  if(action.kind==='crm'){s.panel.hidden=true;s.launch.querySelector('button').setAttribute('aria-expanded','false');s.host.querySelector('[data-crm-page="'+action.page+'"]')?.click();return;}
  if(action.kind==='planning'){s.panel.hidden=true;s.launch.querySelector('button').setAttribute('aria-expanded','false');s.host.querySelector('[data-plan-tab="'+action.tab+'"]')?.click();return;}
  if(action.kind==='case'){value(s,'[data-advanced-close]').click();const search=document.getElementById('cp-service-search'),filter=document.getElementById('cp-service-filter');if(search&&filter){filter.value='todos';filter.dispatchEvent(new Event('change'));search.value='';search.dispatchEvent(new Event('input'));const row=[...document.querySelectorAll('#cp-service-cases [data-case]')].find(b=>b.dataset.case===String(action.id));row?.click();}return;}
  s.panel.hidden=true;s.launch.querySelector('button').setAttribute('aria-expanded','false');
 }
 const safeCsv=v=>{let t=String(v??'');if(/^\s*[=+\-@]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"'};
 function csv(s){const r=current(s);if(!r)return;const body='\ufeff'+[visible(s).map(i=>r.headers[i]),...selected(s).map(row=>visible(s).map(i=>row.cells[i]))].map(row=>row.map(safeCsv).join(',')).join('\r\n'),url=URL.createObjectURL(new Blob([body],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='CorePoint_'+s.view+'_'+r.mode+'_'+day()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function pdf(s){const r=current(s);if(!r)return;try{const cfg=cargarConfig()||{};if(!cfg.nombreNegocio)throw Error('Configura el nombre del negocio');if(!window.cpDocuments?.savePdf)throw Error('Guardar PDF requiere la aplicación de escritorio actualizada');const result=await window.cpDocuments.savePdf({kind:'report',business:{name:cfg.nombreNegocio,address:cfg.direccion||'',phone:cfg.whatsapp||''},title:r.title,subtitle:'Corte '+day(),headers:visible(s).map(i=>r.headers[i]),rows:selected(s).map(row=>visible(s).map(i=>row.cells[i])),note:r.note||'Consulta operativa de la cuenta actual.'});if(result?.error)throw Error(result.error);if(result?.saved)showToast('PDF guardado','success');}catch(error){showToast(error.message||'No se pudo guardar el PDF','error');}}
 const presetKey=s=>`cp_advanced_presets_v1:${window._currentUserId}:${s.view}`;
 function getPresets(s){try{const a=JSON.parse(localStorage.getItem(presetKey(s))||'[]');return Array.isArray(a)?a.filter(p=>p&&typeof p.name==='string'&&p.settings).slice(0,15):[]}catch(_){return []}}
 function presets(s,selected=''){const e=value(s,'[data-advanced-preset]');e.innerHTML='<option value="">Elegir consulta</option>'+getPresets(s).map(p=>`<option value="${esc(p.name)}">${esc(p.name)}</option>`).join('');e.value=selected}
 async function savePreset(s){const r=current(s);if(!r)return showToast('Actualiza los datos antes de guardar una consulta','error');const name=await cpAsk('Nombre de la consulta (se guarda en este dispositivo)');if(name===null)return;const clean=name.trim().slice(0,50);if(clean.length<2)return showToast('Nombre demasiado corto','error');const all=getPresets(s).filter(p=>p.name!==clean);if(all.length>=15)return showToast('Límite de 15 consultas por módulo','error');
  all.push({name:clean,settings:{mode:value(s,'[data-advanced-mode]').value,days:value(s,'[data-advanced-days]').value,search:value(s,'[data-advanced-search]').value,filter:value(s,'[data-advanced-filter]').value,group:value(s,'[data-advanced-group]').value,sort:s.sort,descending:s.descending,columns:[...s.columns]}});
  try{localStorage.setItem(presetKey(s),JSON.stringify(all));presets(s,clean);showToast('Consulta guardada en este dispositivo','success')}catch(_){showToast('No se pudo guardar la consulta','error')}
 }
 async function applyPreset(s){const p=getPresets(s).find(p=>p.name===value(s,'[data-advanced-preset]').value);if(!p)return;if(!model.definitions[s.view].modes[p.settings.mode])return showToast('Consulta incompatible con este módulo','error');
  const u=window._currentUserId;value(s,'[data-advanced-mode]').value=p.settings.mode;value(s,'[data-advanced-days]').value=p.settings.days;await load(s);if(u!==window._currentUserId||!current(s)||current(s).mode!==p.settings.mode)return;
  value(s,'[data-advanced-search]').value=p.settings.search||'';const filter=value(s,'[data-advanced-filter]');if([...filter.options].some(o=>o.value===p.settings.filter))filter.value=p.settings.filter;
  const group=value(s,'[data-advanced-group]');if([...group.options].some(o=>o.value===p.settings.group))group.value=p.settings.group;
  s.sort=Number.isInteger(p.settings.sort)?p.settings.sort:-1;s.descending=!!p.settings.descending;s.columns=new Set((p.settings.columns||[]).filter(i=>Number.isInteger(i)&&i>=0&&i<current(s).headers.length));if(!s.columns.size)s.columns=new Set(current(s).headers.map((_,i)=>i));
  value(s,'[data-advanced-column-list]').querySelectorAll('[data-advanced-column]').forEach(box=>box.checked=s.columns.has(Number(box.dataset.advancedColumn)));render(s)
 }
 function deletePreset(s){if(!window._currentUserId)return;const name=value(s,'[data-advanced-preset]').value;if(!name)return showToast('Selecciona una consulta','error');if(!confirm('¿Eliminar consulta '+name+' de este dispositivo?'))return;try{localStorage.setItem(presetKey(s),JSON.stringify(getPresets(s).filter(p=>p.name!==name)));presets(s);showToast('Consulta eliminada','success')}catch(_){showToast('No se pudo eliminar','error')}}
 function summaryText(s,limit){const r=current(s);if(!r)return '';const rows=selected(s),indices=visible(s),lines=[`Core Point · ${r.title}`,`Corte: ${day()} · ${rows.length} coincidencias`,indices.map(i=>r.headers[i]).join(' | '),...rows.slice(0,limit).map(row=>indices.map(i=>String(row.cells[i]??'—').replace(/\s+/g,' ')).join(' | '))];if(rows.length>limit)lines.push(`Se muestran ${limit} filas; descarga CSV o PDF para ver el resto.`);return lines.join('\n')}
 async function copySummary(s){if(!current(s))return;try{const content=summaryText(s,100);if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(content);else{const input=document.createElement('textarea');input.value=content;document.body.append(input);input.select();if(!document.execCommand('copy'))throw Error('Copia no disponible');input.remove()}showToast('Resumen copiado','success')}catch(_){showToast('No se pudo copiar','error')}}
 async function emailSummary(s){if(!current(s))return;const email=await cpAsk('Correo destinatario');if(email===null)return;if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))return showToast('Correo inválido','error');const r=current(s),body=summaryText(s,20).slice(0,5000);window.open('mailto:'+encodeURIComponent(email.trim())+'?subject='+encodeURIComponent('Core Point · '+r.title)+'&body='+encodeURIComponent(body),'_blank')}
 for(const view of Object.keys(model.definitions))build(view);
 const reset=window.cpResetCommercialEditors;window.cpResetCommercialEditors=function(){reset?.();for(const s of panels.values()){clear(s);s.user=null;s.panel.hidden=true;s.launch.querySelector('button').setAttribute('aria-expanded','false');value(s,'[data-advanced-status]').textContent='';}};
})();
