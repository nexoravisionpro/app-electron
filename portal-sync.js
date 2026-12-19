/* Conexión de Core Point con la consola independiente: solo configuración tipada. */
(()=>{
 'use strict';
 let generation=0,user=null,lastAt=0,inflight=null;
 const $=id=>document.getElementById(id);
 const safe=c=>c&&typeof c==='object'&&c.notice&&typeof c.notice.enabled==='boolean'&&typeof c.notice.text==='string'&&c.modules&&typeof c.modules==='object'&&c.roles&&['manager','cashier','inventory'].every(r=>Array.isArray(c.roles[r]));
 function ui(message,bad=false){const target=$('cp-portal-sync-status');if(target){target.textContent=message;target.style.color=bad?'#b83232':''}}
 const section=$('view-config');if(section){const box=document.createElement('section');box.className='card';box.style.cssText='margin:18px 0;padding:18px';box.innerHTML='<h3>Core Point Control</h3><p>Sincroniza permisos, menús y diseño aprobados desde la plataforma de gestión.</p><button type="button" class="btn-secondary" id="cp-portal-sync-now">Sincronizar ahora</button><p id="cp-portal-sync-status" role="status" aria-live="polite">Inicia sesión para conectar.</p>';section.append(box);$('cp-portal-sync-now').onclick=()=>sync(true)}
 const key=id=>'cp_portal_snapshot_v2:'+id;
 function apply(record,id,source){if(id!==window._currentUserId||!record||!safe(record.config)||!Number.isInteger(record.version))return false;
   if(window.cpApplyPortalConfig?.(record.config)){ui(`Versión ${record.version} · ${source}`);return true}return false}
 async function sync(force=false){const id=window._currentUserId;if(!id||!window.sb)return;if(id!==user){user=id;generation++;lastAt=0;window.cpApplyPortalConfig?.(null);try{const cached=JSON.parse(localStorage.getItem(key(id))||'null');if(cached&&Date.now()-cached.savedAt<86400000)apply(cached,id,'copia local');}catch(_){}}
   if(inflight||!force&&Date.now()-lastAt<30000)return inflight;const g=generation;lastAt=Date.now();ui('Consultando configuración aprobada…');
   inflight=(async()=>{try{const {data,error}=await window.sb.rpc('cp_portal_desktop_config');if(error)throw error;if(g!==generation||id!==window._currentUserId)return;
     if(!data){window.cpApplyPortalConfig?.(null);ui('Esta cuenta aún no tiene espacio de gestión.');return}
     if(!apply(data,id,'sincronizada'))throw Error('La configuración recibida no es válida');
     localStorage.setItem(key(id),JSON.stringify({...data,savedAt:Date.now()}));
   }catch(e){if(g===generation&&id===window._currentUserId)ui('Sin conexión con Control. Se conserva la última configuración válida: '+(e.message||'intenta nuevamente'),true)}finally{if(g===generation)inflight=null}})();return inflight;}
 function reset(){generation++;user=null;lastAt=0;inflight=null;window.cpApplyPortalConfig?.(null);ui('Inicia sesión para conectar.')}
 window.cpPortalSync=sync;window.cpPortalReset=reset;
 window.addEventListener('focus',()=>sync());window.addEventListener('online',()=>sync(true));setInterval(()=>{if(document.visibilityState==='visible')sync()},60000);
 if(window._currentUserId)sync(true);
})();
