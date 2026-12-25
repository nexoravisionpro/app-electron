/* Core Point · navegación accesible sin mouse. No altera permisos ni datos. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const storageKey = () => 'cp_keyboard_favorites:' + (window._currentUserId || 'local');
  const state = {items:[], filtered:[], index:0, previous:null, history:[], position:-1};
  const visible = el => !!el && !el.hidden && !el.closest('[hidden], .cp-role-hidden') && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && !!el.getClientRects().length;
  const label = el => (el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText || el.textContent || '').replace(/\s+/g,' ').trim().slice(0,100);
  const readFavorites = () => { try {const x=JSON.parse(localStorage.getItem(storageKey())||'[]');return Array.isArray(x)?x.filter(v=>typeof v==='string').slice(0,20):[]} catch (_) {return []} };
  const writeFavorites = items => { try {localStorage.setItem(storageKey(),JSON.stringify(items))} catch (_) {} };
  const activeView = () => document.querySelector('.view.active[id^="view-"]');
  const locked = () => {const login=$('login-overlay');return !!login&&!login.classList.contains('hidden')&&getComputedStyle(login).display!=='none' || !!$('cp-operator-overlay')?.classList.contains('open') || $('section-pass-overlay')?.style.display === 'flex'};
  const palette = () => $('cp-keyboard-palette');
  const help = () => $('cp-keyboard-help');
  function navItems() {
    const favorites=readFavorites();
    const buttons=[...document.querySelectorAll('#sidebar-nav button[id^="sb-"]')].filter(visible);
    const items=buttons.map(el=>({key:el.id, title:label(el), group:favorites.includes(el.id)?'Favoritos':'Secciones',run:()=>el.click(),nav:true}));
    const seen=new Set(items.map(item=>item.key));
    for (const el of document.querySelectorAll('[data-work-kind], [data-inv7-tab]')) {
      if (!visible(el) || el.disabled) continue;
      const key=el.dataset.workKind?'work:'+el.dataset.workKind:'inventory:'+el.dataset.inv7Tab;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({key,title:label(el),group:el.dataset.workKind?'Módulos CRM y ERP':'Inventario',run:()=>el.click(),nav:true});
    }
    return items;
  }
  function actionItems() {
    const view=activeView();
    if (!view) return [];
    const seen=new Set();
    return [...view.querySelectorAll('button, a[href], input[type=search], [role=button]')].filter(el=>visible(el)&&!el.disabled).map(el=>{
      const title=label(el);if(!title || seen.has(title)) return null;seen.add(title);
      return {key:'action:'+title,title,group:'En '+(view.id.replace('view-','')),run:()=>{el.scrollIntoView({block:'center'});el.focus();},nav:false};
    }).filter(Boolean).slice(0,150);
  }
  function render() {
    const query=$('cp-keyboard-search').value.toLocaleLowerCase('es-MX').trim();
    state.filtered=state.items.filter(item=>(item.title+' '+item.group).toLocaleLowerCase('es-MX').includes(query)).slice(0,80);
    state.index=Math.min(state.index,Math.max(0,state.filtered.length-1));
    const root=$('cp-keyboard-results');root.replaceChildren();
    if (!state.filtered.length) {const empty=document.createElement('p');empty.className='cp-keyboard-empty';empty.textContent='Sin resultados. Prueba otro nombre de módulo o acción.';root.append(empty);return;}
    state.filtered.forEach((item,i)=>{
      const button=document.createElement('button');button.type='button';button.className='cp-keyboard-result';button.setAttribute('role','option');button.setAttribute('aria-selected',String(i===state.index));button.id='cp-keyboard-result-'+i;
      const strong=document.createElement('strong');strong.textContent=item.title;const small=document.createElement('small');small.textContent=item.group+(item.nav?' · abrir':' · enfocar');button.append(strong,small);
      button.addEventListener('click',()=>execute(i));root.append(button);
    });
    $('cp-keyboard-search').setAttribute('aria-activedescendant','cp-keyboard-result-'+state.index);
    root.children[state.index]?.scrollIntoView({block:'nearest'});
  }
  function close() {if(palette().hidden)return;palette().hidden=true;$('cp-keyboard-search').value='';state.previous?.focus?.();}
  function execute(index) {const item=state.filtered[index];if(!item)return;palette().hidden=true;$('cp-keyboard-search').value='';item.run();if(item.nav)requestAnimationFrame(()=>{const view=activeView();view?.querySelector('h1,h2,button,input')?.focus?.({preventScroll:true});});}
  function open() {if(locked())return;help().hidden=true;state.previous=document.activeElement;state.items=[...navItems(),...actionItems()];state.index=0;palette().hidden=false;$('cp-keyboard-search').value='';render();$('cp-keyboard-search').focus();}
  function toggleFavorite() {if(locked())return;const active=document.querySelector('#sidebar-nav .sidebar-btn.active');if(!active)return;let values=readFavorites();values=values.includes(active.id)?values.filter(x=>x!==active.id):[active.id,...values].slice(0,20);writeFavorites(values);const status=$('cp-keyboard-status');status.textContent=values.includes(active.id)?'Módulo agregado a favoritos':'Módulo retirado de favoritos';if(!palette().hidden){state.items=[...navItems(),...actionItems()];render();}}
  function recordHistory() {const id=activeView()?.id;if(!id || state.history[state.position]===id)return;state.history=state.history.slice(0,state.position+1);state.history.push(id);state.position=state.history.length-1;}
  function navigateHistory(delta) {if(locked())return;const target=state.history[state.position+delta];const button=target&&$('sb-'+target.replace('view-',''));if(!button || !visible(button))return;state.position+=delta;button.click();}
  function focusSearch() {if(locked())return;const view=activeView();const input=[...view?.querySelectorAll('input[type=search], input[id*=search], input[placeholder*=Buscar]')||[]].find(visible);if(input){input.focus();input.select?.();}else open();}
  function focusable(container) {return [...container.querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(el=>visible(el)&&!el.disabled&&el.tabIndex!==-1);}
  function activeDialog() {if(!palette().hidden)return palette();if(!help().hidden)return help();if(locked()&&!$('login-overlay').classList.contains('hidden')&&getComputedStyle($('login-overlay')).display!=='none')return $('login-overlay');if($('cp-operator-overlay')?.classList.contains('open'))return $('cp-operator-overlay');if($('section-pass-overlay')?.style.display==='flex')return $('section-pass-overlay');return document.querySelector('dialog[open], .modulo-modal-overlay.open, .crm-modal.open, .modal-overlay.open');}
  function trapTab(event) {const root=activeDialog();if(!root)return;const nodes=focusable(root);if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(!root.contains(document.activeElement)){event.preventDefault();first.focus();return}if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}
  function enhanceClicks(root=document) {for(const el of root.querySelectorAll('[onclick]:not(button):not(a):not(input):not(select):not(textarea)')) {if(el.getAttribute('tabindex')===null)el.tabIndex=0;if(!el.hasAttribute('role'))el.setAttribute('role','button');}}
  function init() {
    const node=document.createElement('div');node.innerHTML='<button type="button" id="cp-keyboard-trigger" aria-label="Abrir comandos de teclado" title="Comandos de teclado · Ctrl+K">⌨ <span>Ctrl+K</span></button><div id="cp-keyboard-palette" class="cp-keyboard-shade" hidden><section class="cp-keyboard-dialog" role="dialog" aria-modal="true" aria-label="Comandos de Core Point"><label for="cp-keyboard-search">Ir a un módulo o encontrar una acción</label><input id="cp-keyboard-search" type="search" autocomplete="off" placeholder="Escribe inventario, cotización, reporte…" role="combobox" aria-controls="cp-keyboard-results" aria-expanded="true" aria-autocomplete="list"><div id="cp-keyboard-results" role="listbox"></div><p>↑↓ Seleccionar · Enter Abrir/enfocar · Esc Cerrar</p><button type="button" id="cp-keyboard-close">Cerrar</button></section></div><div id="cp-keyboard-help" class="cp-keyboard-shade" hidden><section class="cp-keyboard-dialog" role="dialog" aria-modal="true" aria-label="Ayuda de teclado"><h2>Usar Core Point con teclado</h2><p><kbd>Tab</kbd> y <kbd>Shift+Tab</kbd> recorren controles; <kbd>Enter</kbd> activa botones.</p><p><kbd>Ctrl+K</kbd> abre módulos y busca acciones. <kbd>Ctrl+Shift+F</kbd> guarda el módulo favorito.</p><p><kbd>Ctrl+Shift+B</kbd> enfoca el buscador del módulo. <kbd>Alt+←</kbd> y <kbd>Alt+→</kbd> recorren el historial. <kbd>?</kbd> abre esta ayuda.</p><p><kbd>Esc</kbd> cierra esta ayuda o la paleta. Los formularios funcionan con Tab y Enter.</p><button type="button" id="cp-keyboard-help-close">Entendido</button></section></div><span id="cp-keyboard-status" class="cp-sr-only" role="status" aria-live="polite"></span>';
    while(node.firstChild)document.body.append(node.firstChild);
    $('cp-keyboard-trigger').addEventListener('click',open);$('cp-keyboard-close').addEventListener('click',close);$('cp-keyboard-help-close').addEventListener('click',()=>{help().hidden=true;state.previous?.focus?.()});
    palette().addEventListener('click',event=>{if(event.target===palette())close()});
    $('cp-keyboard-search').addEventListener('input',()=>{state.index=0;render()});
    $('cp-keyboard-search').addEventListener('keydown',event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();state.index=(state.index+(event.key==='ArrowDown'?1:-1)+state.filtered.length)%Math.max(1,state.filtered.length);render();}if(event.key==='Enter'){event.preventDefault();execute(state.index)}});
    document.addEventListener('keydown',event=>{
      if(event.key==='Tab'){trapTab(event);return}
      if(event.key==='Escape'){if(!palette().hidden){event.preventDefault();close()}else if(!help().hidden){event.preventDefault();help().hidden=true;state.previous?.focus?.()}return}
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();palette().hidden?open():close();return}
      if(locked() || !palette().hidden || !help().hidden)return;
      if((event.ctrlKey||event.metaKey)&&event.shiftKey&&event.key.toLowerCase()==='f'){event.preventDefault();toggleFavorite();return}
      if((event.ctrlKey||event.metaKey)&&event.shiftKey&&event.key.toLowerCase()==='b'){event.preventDefault();focusSearch();return}
      if(event.altKey&&event.key==='ArrowLeft'){event.preventDefault();navigateHistory(-1);return}
      if(event.altKey&&event.key==='ArrowRight'){event.preventDefault();navigateHistory(1);return}
      const typing=/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'') || document.activeElement?.isContentEditable;
      if(event.key==='?'&&!typing){event.preventDefault();state.previous=document.activeElement;help().hidden=false;$('cp-keyboard-help-close').focus();return}
      if((event.key==='Enter'||event.key===' ')&&document.activeElement?.getAttribute('role')==='button'&&!['BUTTON','A'].includes(document.activeElement.tagName)){event.preventDefault();document.activeElement.click()}
    },true);
    enhanceClicks();const observer=new MutationObserver(records=>{for(const record of records){for(const node of record.addedNodes)if(node.nodeType===1){if(node.matches?.('[onclick]:not(button):not(a):not(input):not(select):not(textarea)'))enhanceClicks(node.parentElement||document);else enhanceClicks(node)}}});observer.observe(document.body,{childList:true,subtree:true});
    const viewObserver=new MutationObserver(recordHistory);viewObserver.observe(document.querySelector('.app-content')||document.body,{attributes:true,attributeFilter:['class'],subtree:true});recordHistory();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
  window.CPKeyboard={open,close,navItems,actionItems,focusSearch};
})();
