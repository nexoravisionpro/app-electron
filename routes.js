/* Rutas de reparto. Las credenciales viven solo hasta desconectar, cambiar de operador o salir. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const allowed=()=>window._currentUserId&&!window._cpOperatorRequired&&window.cpHasPermission?.('inventory')&&window.cpPortalConfig?.workspace?.rutas_reparto?.enabled!==false;
 const who=()=>window._currentUserId+'|'+window.cpEnterpriseStatus?.().actor?.id;
 const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const external=url=>window.cpRoutes?.open(url);
 const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=85.0511&&Math.abs(p[1])<=180;
 const geo=s=>{const a=s.split(',').map(v=>v.trim());if(a.some(x=>!x))return null;const p=a.map(Number);return valid(p)?p:null};
 const readable=p=>p.map(x=>x.toFixed(5)).join(', ');
 let session=null,mapKey='',identity='',timer,watcher,epoch=0;
 function reset(){
  ++epoch;session=null;mapKey='';identity='';clearInterval(timer);watcher?.close();
  document.querySelectorAll('.rt-secret').forEach(n=>n.value='');
 }
 function init(){if(identity!==who()){reset();identity=who()}}
 const overlay=$('cp-operator-overlay');
 if(overlay)new MutationObserver(()=>{if(overlay.classList.contains('open'))reset()}).observe(overlay,{attributes:true,attributeFilter:['class']});
 async function maps(path,params,key){
  const r=await fetch('https://api.geoapify.com/v1/'+path+'?'+new URLSearchParams({...params,apiKey:key}),{signal:AbortSignal.timeout(16000),referrerPolicy:'no-referrer',credentials:'omit',redirect:'error'});
  if(!r.ok)throw Error('Geoapify no pudo calcular el recorrido. Revisa la clave y la cuota.');
  return r.json();
 }
 async function locate(s,key){
  const point=geo(s);if(point)return {point,label:readable(point)};
  const row=(await maps('geocode/search',{text:s,limit:1,lang:'es',format:'json'},key)).results?.[0];
  if(!row||!valid([row.lat,row.lon]))throw Error('No se ubicó «'+s+'». Añade municipio y estado o usa coordenadas.');
  return {point:[row.lat,row.lon],label:row.formatted};
 }
 async function route(a,b,key){
  if(!a||!b)throw Error('Completa origen y destino.');
  if(!key)throw Error('Indica tu clave Geoapify o marca el recorrido manualmente.');
  const [start,end]=await Promise.all([locate(a,key),locate(b,key)]);
  const data=await maps('routing',{waypoints:[start.point,end.point].map(p=>p.join(',')).join('|'),mode:'drive',lang:'es'},key);
  const f=data.features?.[0],props=f?.properties;
  const line=f?.geometry?.type==='MultiLineString'?f.geometry.coordinates.flat():f?.geometry?.coordinates;
  if(!Array.isArray(line)||line.length<2||!Number.isFinite(props?.distance)||!Number.isFinite(props?.time))throw Error('No se encontró una ruta por carretera.');
  const points=line.filter((_,i)=>i%Math.ceil(line.length/220)===0||i===line.length-1).map(([x,y])=>[+y.toFixed(6),+x.toFixed(6)]);
  if(!points.every(valid))throw Error('Coordenadas inválidas.');
  return {points,minutes:Math.ceil(props.time/60),km:Math.round(props.distance)/1000,labels:[start.label,end.label].join(' → ').slice(0,450),source:'Geoapify'};
 }
 function direction(origin,destination){
  return 'https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(origin)+'&destination='+encodeURIComponent(destination)+'&travelmode=driving';
 }
 // Proyección Web Mercator. Solo se cargan los mosaicos visibles.
 function map(host,draw){
  let zoom=5,center=[22,-101],path=[],gps=null;
  const rad=Math.PI/180;
  function xy([lat,lon]){const n=256*2**zoom;return [(lon+180)*n/360,(1-Math.asinh(Math.tan(lat*rad))/Math.PI)*n/2]}
  function ll(x,y){const n=256*2**zoom;return [Math.atan(Math.sinh(Math.PI*(1-2*y/n)))/rad,x*360/n-180]}
  host.innerHTML=`<div class="rt-map" tabindex="0" aria-label="Mapa del recorrido. Usa las flechas para desplazar y más o menos para acercar."><div class="rt-layer"></div>
   <div class="rt-nav"><button type="button" aria-label="Acercar">+</button><button type="button" aria-label="Alejar">−</button><button type="button">Ajustar</button></div>
   <div class="rt-credit"><button type="button">© OpenStreetMap contributors</button> · <button type="button">Powered by Geoapify</button></div></div>`;
  const view=host.firstElementChild,layer=view.firstElementChild;
  function render(fit=false){
   delete view.dataset.error;
   const w=view.clientWidth||520,h=view.clientHeight||260;
   if(fit){
    const points=gps?[...path,gps]:path;
    if(points.length)for(zoom=16;zoom>=1;zoom--){
     const screen=points.map(xy),xs=screen.map(p=>p[0]),ys=screen.map(p=>p[1]),lo=Math.min(...xs),hi=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
     if(zoom===1||hi-lo<w-100&&bottom-top<h-90){center=ll((lo+hi)/2,(top+bottom)/2);break}
    }
   }
   const [cx,cy]=xy(center),left=cx-w/2,top=cy-h/2;
   const offset=p=>{const [x,y]=xy(p);return [Math.round(x-left),Math.round(y-top)]};
   let html='';
   for(let i=Math.max(0,Math.floor(left/256));i<Math.min(2**zoom,Math.ceil((left+w)/256));i++)
    for(let j=Math.max(0,Math.floor(top/256));j<Math.min(2**zoom,Math.ceil((top+h)/256));j++)
     html+=`<img alt="" draggable="false" style="left:${Math.round(i*256-left)}px;top:${Math.round(j*256-top)}px" src="https://tile.openstreetmap.org/${zoom}/${i}/${j}.png">`;
   const marker=(p,label,color)=>{const [x,y]=offset(p);return `<circle cx="${x}" cy="${y}" r="13" stroke="white" stroke-width="2" fill="${color}"/><text x="${x}" y="${y+4}" font-size="11" fill="white" text-anchor="middle" font-weight="bold">${label}</text>`};
   const track=path.map(p=>offset(p).join(',')).join(' ');
   layer.innerHTML=html+`<svg width="100%" height="100%" style="position:absolute;inset:0"><polyline points="${track}" fill="none" stroke="white" stroke-width="7"/><polyline points="${track}" fill="none" stroke="#2251d4" stroke-width="4" stroke-linejoin="round"/>${path.length?marker(path[0],'A','#18346b'):''}${path.length>1?marker(path.at(-1),'B','#193ab6'):''}${gps?marker(gps,'GPS','#00674d'):''}</svg>`;
   layer.querySelectorAll('img').forEach(img=>img.onerror=()=>{img.remove();view.dataset.error='Sin mapa base. Comprueba Internet.'});
  }
  const [plus,minus,fit,osm,api]=view.querySelectorAll('button');
  plus.onclick=()=>{zoom=Math.min(18,zoom+1);render()};minus.onclick=()=>{zoom=Math.max(1,zoom-1);render()};fit.onclick=()=>render(true);
  osm.onclick=()=>external('https://www.openstreetmap.org/copyright');api.onclick=()=>external('https://www.geoapify.com/');
  function move(dx,dy){const [x,y]=xy(center);const p=ll(x+dx,y+dy);if(valid(p)){center=p;render()}}
  view.onkeydown=e=>{if(e.target!==view)return;const d={ArrowLeft:[-90,0],ArrowRight:[90,0],ArrowUp:[0,-90],ArrowDown:[0,90]}[e.key];if(d){e.preventDefault();move(...d)}if(e.key==='+')plus.click();if(e.key==='-')minus.click()};
  let start;
  view.onpointerdown=e=>{start=null;if(e.target.closest('button'))return;start=[e.clientX,e.clientY];if(e.pointerId>=0)view.setPointerCapture?.(e.pointerId)};
  view.onpointerup=e=>{
   if(!start)return;
   const dx=start[0]-e.clientX,dy=start[1]-e.clientY;start=null;
   if(Math.hypot(dx,dy)>5)return move(dx,dy);
   const r=view.getBoundingClientRect(),[x,y]=xy(center);
   const p=ll(x+e.clientX-r.left-r.width/2,y+e.clientY-r.top-r.height/2);
   if(valid(p))draw?.(p.map(n=>+n.toFixed(6)));
  };
  return (line,fix=null,fit=true)=>{path=Array.isArray(line)?line.filter(valid).slice(0,225):[];gps=valid(fix)?fix:null;render(fit)};
 }
 function credentials(box,onReady){
  box.innerHTML=`<details><summary>Conectar servidor Traccar</summary><p>Usa una cuenta de solo lectura, con permiso para las unidades de este negocio. La conexión se elimina al cambiar de operador.</p>
   <label>Servidor HTTPS<input type="url" placeholder="https://gps.tuempresa.mx" autocomplete="off" class="rt-host"></label>
   <label>Token de acceso<input type="password" class="rt-secret" autocomplete="off"></label>
   <button type="button" class="btn-secondary">Consultar dispositivos</button> <button type="button" class="btn-secondary">Desconectar</button>
   <div role="status"></div></details>`;
  const [connect,disconnect]=box.querySelectorAll('button'),[host,token]=box.querySelectorAll('input'),info=box.querySelector('[role]');
  const describe=()=>{info.textContent=session?'Conectado · '+session.host+' · '+session.devices.length+' unidades':'Sin conexión a Traccar.'};
  if(session)host.value=session.host;describe();
  connect.onclick=async()=>{
   const g=epoch;
   if(!allowed()||who()!==identity)return;
   connect.disabled=true;info.textContent='Consultando dispositivos…';
   try{
    const address=new URL(host.value.trim());
    if(address.protocol!=='https:'||address.username||address.password||address.pathname!=='/'||address.search||address.hash)throw Error('Usa la dirección raíz HTTPS de Traccar.');
    const key=token.value.trim();token.value='';
    const {data,error}=await window.cpRoutes.gps({host:address.origin,token:key});
    if(g!==epoch||identity!==who()||!box.isConnected||!box.closest('dialog')?.open)return;
    if(error)throw Error(error);
    session={host:address.origin,token:key,devices:data};describe();onReady();
   }catch(e){info.textContent=e.message||'No se pudo conectar.'}finally{connect.disabled=false}
  };
  disconnect.onclick=()=>{++epoch;session=null;clearInterval(timer);token.value='';describe();onReady()};
 }
 function edit(form,record,copy){
  init();
  const node=document.createElement('div');node.className='rt-editor';
  form.querySelector('#cp-work-form-fields section').append(node);
  node.innerHTML=`<div class="rt-tools"><button type="button" class="btn-primary" data-calc>Calcular recorrido</button><button type="button" class="btn-secondary" data-open>Abrir Google Maps</button>
  <button type="button" class="btn-secondary" data-draw>Trazar manualmente</button><button type="button" class="btn-secondary" data-back>Deshacer</button></div>
  <div class="rt-canvas"></div><p role="status">Marca el recorrido manualmente o usa Geoapify para obtener la ruta por calles.</p>
  <details class="rt-provider"><summary>Configurar mapa y direcciones</summary><p>Al calcular se envían origen y destino a Geoapify. La clave se conserva solo durante la sesión. Al abrir Google Maps, Google recibe ambas direcciones.</p>
  <label>Clave de Geoapify<input class="rt-secret" type="password" autocomplete="off" placeholder="Clave del proyecto"></label><button type="button" class="btn-secondary">Obtener clave</button></details>
  <div class="rt-connect"></div><label>Rastreador de la unidad<select class="rt-device"></select></label>`;
  const val=k=>form.elements.namedItem(k),inputs=()=>[val('origin').value.trim(),val('destination').value.trim()];
  const select=node.querySelector('.rt-device'),info=node.querySelector('[role]'),key=node.querySelector('.rt-secret');
  let saved=copy?null:record?.details?.tracker,plan=record?.details?.itinerary||null,drawing=false,seq=0;
  const device=o=>JSON.stringify({id:o.id,name:o.name,host:o.host});
  function devices(){
   select.replaceChildren(new Option('Sin rastreador',''));
   if(saved)select.add(new Option(saved.name+' · vinculado',device(saved)));
   if(session)for(const d of session.devices)if(saved?.host!==session.host||saved?.id!==d.id)select.add(new Option(d.name,device({...d,host:session.host})));
   select.selectedIndex=saved?1:0;
  }
  if(record?.details?.vehicle)val('vehicle').addEventListener('input',()=>{if(val('vehicle').value!==record.details.vehicle&&saved){saved=null;select.value='';info.textContent='Cambió la unidad. Vuelve a elegir el rastreador.'}});
  devices();credentials(node.querySelector('.rt-connect'),devices);
  select.onchange=()=>{saved=select.value?JSON.parse(select.value):null;if(saved&&!val('vehicle').value)val('vehicle').value=saved.name;val('vehicle').dispatchEvent(new Event('input',{bubbles:true}))};
  const calc=node.querySelector('[data-calc]'),draw=node.querySelector('[data-draw]');
  const show=map(node.querySelector('.rt-canvas'),p=>{
   if(!drawing)return;
   if(plan.points.length>=220){info.textContent='Límite de 220 puntos.';return}
   plan.points.push(p);render(false);
  });
  function render(fit=true){
   show(plan?.points,null,fit);
   if(plan)info.textContent=plan.source==='manual'?'Trazo manual · '+plan.points.length+' puntos. Marca el recorrido en orden de salida a llegada. No calcula calles.':plan.km+' km · '+plan.minutes+' min estimados · '+plan.labels;
  }
  requestAnimationFrame(()=>{if(node.isConnected)render()});
  function invalidate(){
   ++seq;
   if(plan&&plan.source!=='manual'){plan=null;val('distance').value='';info.textContent='Las direcciones cambiaron. Vuelve a calcular.';render()}
  }
  for(const k of ['origin','destination'])val(k).addEventListener('input',invalidate);
  draw.onclick=()=>{
   if(drawing){drawing=false;draw.textContent='Continuar trazo';return}
   if(plan&&plan.source!=='manual'&&!confirm('¿Reemplazar la ruta calculada por un trazo manual?'))return;
   ++seq;drawing=true;draw.textContent='Terminar trazo';
   if(plan?.source!=='manual'){plan={source:'manual',points:[]};val('distance').value=''}
   render(false);
  };
  node.querySelector('[data-back]').onclick=()=>{if(plan?.source==='manual'){plan.points.pop();render(false)}else info.textContent='Deshacer está disponible en el trazo manual.'};
  node.querySelector('[data-open]').onclick=async()=>{const [a,b]=inputs();if(!a||!b){info.textContent='Indica origen y destino.';return}if(!await external(direction(a,b)))info.textContent='No se pudo abrir el navegador.'};
  node.querySelector('.rt-provider button').onclick=()=>external('https://myprojects.geoapify.com/');
  calc.onclick=async()=>{
   if(!allowed()||identity!==who())return;
   const job=++seq,g=epoch;
   if(key.value.trim())mapKey=key.value.trim();key.value='';
   if(!mapKey){node.querySelector('.rt-provider').open=true;info.textContent='Ingresa la clave de Geoapify una vez por sesión.';key.focus();return}
   calc.disabled=true;info.textContent='Buscando ruta por carretera…';
   try{
    const response=await route(...inputs(),mapKey);
    if(job!==seq||epoch!==g||identity!==who()||!node.isConnected||!form.closest('dialog').open)return;
    plan=response;drawing=false;draw.textContent='Trazar manualmente';
    val('distance').value=String(plan.km);val('distance').dispatchEvent(new Event('input',{bubbles:true}));render();
   }catch(e){if(job===seq)info.textContent=e.message||'No se pudo calcular la ruta.'}finally{calc.disabled=false}
  };
  return data=>{
   if(calc.disabled)throw Error('Espera a que termine el cálculo de ruta.');
   if(plan?.points?.length===1)throw Error('Completa el recorrido con al menos dos puntos o deshaz el primero.');
   if(plan?.points?.length>1)data.details.itinerary=plan;else delete data.details.itinerary;
   if(saved)data.details.tracker=JSON.parse(device(saved));else delete data.details.tracker;
  };
 }


 function follow(rows,selected){
  if(!allowed())return;
  init();watcher?.close();
  const dlg=watcher=document.createElement('dialog');
  dlg.className='cp-work-dialog rt-follow';
  dlg.innerHTML=`<div class="rt-tools"><h2>Seguimiento de unidades</h2><button type="button" class="btn-secondary" data-stop>Cerrar</button></div>
   <label>Ruta y unidad<select class="rt-choice"></select></label><div class="rt-connection"></div>
   <div class="rt-tools"><button class="btn-primary" data-update>Consultar posición</button><label><input type="checkbox"> Cada minuto</label>
   <button class="btn-secondary" data-go>Google Maps</button></div>
   <div class="rt-map-wrap"></div><p class="rt-plan"></p><div role="status" class="rt-live"></div>`;
  document.body.append(dlg);
  const pick=dlg.querySelector('select'),update=dlg.querySelector('[data-update]'),check=dlg.querySelector('input'),info=dlg.querySelector('.rt-live');
  const line=()=>rows[pick.selectedIndex],show=map(dlg.querySelector('.rt-map-wrap'));
  for(const r of rows)pick.add(new Option([r.details?.vehicle||'Sin unidad',r.title,r.details?.tracker?.name||'Sin GPS'].join(' · '),r.id));
  if(selected&&rows.some(r=>r.id===selected.id))pick.value=selected.id;
  let request=0;
  function change(){
   ++request;clearInterval(timer);check.checked=false;update.disabled=false;
   const d=line()?.details||{},gps=d.tracker;
   show(d.itinerary?.points);
   dlg.querySelector('.rt-plan').textContent=d.itinerary?'Azul · '+(d.itinerary.source==='manual'?'trazo manual':d.itinerary.km+' km · '+d.itinerary.minutes+' min'):'Sin recorrido guardado. Edita la ruta para trazarla.';
   info.textContent=!rows.length?'Primero guarda una ruta.':!gps?'Edita esta ruta para vincular un dispositivo.':session?.host!==gps.host?'Conecta Traccar en '+gps.host+' para consultar '+gps.name+'.':'Consulta la última posición de '+gps.name+'.';
  }
  credentials(dlg.querySelector('.rt-connection'),change);
  const refresh=async()=>{
   if(!dlg.open||!allowed()||identity!==who()){dlg.close();return}
   const d=line()?.details||{},gps=d.tracker;
   if(!gps||!session||session.host!==gps.host||!session.devices.some(r=>r.id===gps.id)){
    change();dlg.querySelector('details').open=true;if(gps)info.textContent='Conecta el servidor '+gps.host+' con acceso a '+gps.name+'.';return;
   }
   const job=++request;update.disabled=true;info.textContent='Consultando Traccar…';
   try{
    const {data,error}=await window.cpRoutes.gps({host:session.host,token:session.token,id:gps.id});
    if(job!==request||!dlg.open||!allowed()||identity!==who())return;
    if(error)throw Error(error);
    const age=Math.floor((Date.now()-Date.parse(data.at))/60000);
    const point=[data.lat,data.lon];
    show(d.itinerary?.points,point);
    info.textContent=[age<0?'Comprueba la hora del GPS':age>=5?'Señal antigua · hace '+age+' min':'Última señal · hace '+age+' min',new Date(data.at).toLocaleString('es-MX'),gps.name,readable(point),data.kmh===null?'Sin velocidad':data.kmh+' km/h'].join(' · ');
   }catch(e){if(request===job){show(d.itinerary?.points);info.textContent=e.message||'GPS no disponible.'}}
   finally{if(request===job)update.disabled=false}
  };
  pick.onchange=change;update.onclick=refresh;
  check.onchange=()=>{clearInterval(timer);if(check.checked){timer=setInterval(()=>{if(!document.hidden&&!update.disabled)refresh()},60000);refresh()}};
  dlg.querySelector('[data-stop]').onclick=()=>dlg.close();
  dlg.querySelector('[data-go]').onclick=()=>{const d=line()?.details;if(d?.origin&&d.destination)external(direction(d.origin,d.destination));else info.textContent='Faltan origen o destino.'};
  dlg.onclose=()=>{++request;if(watcher===dlg){clearInterval(timer);watcher=null}dlg.remove()};
  dlg.showModal();change();
 }
 window.CPFleet={edit,follow,reset,route,geo,direction};
})();
