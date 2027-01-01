(() => {
  const host = document.getElementById('view-empleados');
  host.insertAdjacentHTML('afterend', `<div class="view" id="view-planning"><div class="cp-plan" id="cp-planning"><header class="cp-plan-header"><div><small>CORE POINT / OPERACIONES</small><h1>Planeación y activos</h1><p>Inventarios, producción y mantenimiento.</p></div><div class="cp-plan-actions"><button class="btn-secondary" id="cp-planning-pending" type="button">Revisar pendiente</button><button class="btn-secondary" id="cp-planning-refresh" type="button">Actualizar</button><button class="btn-primary" id="cp-planning-new" type="button">+ Nuevo registro</button></div></header><nav class="cp-plan-tabs" aria-label="Planeación"><button type="button" data-plan-tab="demand" class="active">Reabastecimiento</button><button type="button" data-plan-tab="recipes">Listas de materiales</button><button type="button" data-plan-tab="plans">Producción</button><button type="button" data-plan-tab="assets">Activos y mantenimiento</button><button type="button" data-plan-tab="counts">Conteos físicos</button></nav><label id="cp-lead-control">Plazo de suministro en días <input id="cp-lead-days" type="number" min="1" max="365" value="7"></label><p id="cp-planning-status" role="status" aria-live="polite"></p><form id="cp-planning-form" hidden></form><div id="cp-planning-list"></div></div></div>`);
  document.getElementById('sidebar-nav').insertAdjacentHTML('beforeend', `<button class="sidebar-btn" id="sb-planning" onclick="switchView('planning')" title="Inventario y producción"><svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 20h18M5 17V9h5v8m4 0V4h5v13M8 6h0m8 5h0"/></svg></button>`);
  document.querySelector('.mobile-tabs')?.insertAdjacentHTML('beforeend', '<button class="mobile-tab" data-view="planning" onclick="switchView(\'planning\')">Planeación</button>');
  const root = document.getElementById('cp-planning');
  const list = document.getElementById('cp-planning-list');
  const form = document.getElementById('cp-planning-form');
  const status = document.getElementById('cp-planning-status');
  const state = { tab: 'demand', assets: [], recipes: [], plans: [], counts: [], sales: [], items: [], user: null, loading: false, busy: false };
  const safe = value => cpEscapeHtml(String(value ?? ''));
  const iso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0,10);
  const input = (key, title, type='text', value='', options=[]) => `<label>${safe(title)}${type==='select'
    ? `<select name="${key}">${options.map(([v,t])=>`<option value="${safe(v)}" ${String(v)===String(value)?'selected':''}>${safe(t)}</option>`).join('')}</select>`
    : type==='textarea' ? `<textarea name="${key}" rows="2">${safe(value)}</textarea>`
    : `<input name="${key}" type="${type}" ${type==='number'?'step="any" min="0"':''} value="${safe(value)}">`}</label>`;
  function fail(message, detail) { if(detail) console.error(detail); status.textContent=message; showToast(message,'error'); }
  async function pages(table, selection='*', since=null) {
    const result=[];
    let last=null;
    for (;;) {
      let q=window.sb.from(table).select(selection).order('id',{ascending:true}).limit(500);
      if(last) q=q.gt('id',last);
      if(since) q=q.gte('created_at',since);
      const {data,error}=await q;
      if(error) throw error;
      result.push(...data);
      if(data.length<500) return result;
      const next=data.at(-1).id;
      if(!next || next===last) throw Error('Paginación interrumpida');
      last=next;
    }
  }
  async function load() {
    const user=window._currentUserId;
    if(!user || !window.sb || state.loading) return;
    if(state.user!==user) { state.assets=[];state.recipes=[];state.plans=[];state.counts=[];state.sales=[];state.items=[];list.textContent='';form.hidden=true; }
    state.user=user;state.loading=true;status.textContent='Actualizando…';
    try {
      const since=new Date(Date.now()-30*86400000).toISOString();
      const [assets,recipes,plans,counts,sales,items]=await Promise.all([
        cpHasPermission('settings')?pages('cp_fixed_assets'):Promise.resolve([]),pages('cp_production_recipes'),pages('cp_production_plans'),pages('cp_cycle_counts'),
        pages('cp_sales','id,status,created_at',since),pages('cp_sale_items','id,sale_id,product_id,quantity,returned_quantity,created_at',since)
      ]);
      if(user!==window._currentUserId) return;
      Object.assign(state,{assets,recipes,plans,counts,sales,items});
      await Promise.all([cargarProductos(),initAlmacenes(),initStockConfig()]);
      if(user!==window._currentUserId) return;
      status.textContent='Información actualizada';render();
    } catch(error) { fail('No se pudo cargar la planeación. Actualiza e intenta de nuevo.',error); }
    finally { state.loading=false; }
  }
  function command(action,id,data,button) {
    if(state.busy) return;
    if(!cpHasPermission(action.startsWith('asset.')?'settings':'inventory')) return fail('Este puesto no tiene permiso para registrar el movimiento.');
    const user=window._currentUserId;
    if(!user || user!==state.user) return fail('Actualiza tu sesión.');
    const key='cp_planning_pending_'+user;
    let pending;
    try {
      pending=JSON.parse(localStorage.getItem(key)||'null');
      if(pending && (pending.action!==action || pending.id!==id || JSON.stringify(pending.data)!==JSON.stringify(data))) return fail('Hay una operación pendiente. Revisa el pendiente antes de continuar.');
      if(!pending) {
        pending={request:crypto.randomUUID(),action,id,data};
        localStorage.setItem(key,JSON.stringify(pending));
        if(JSON.parse(localStorage.getItem(key)).request!==pending.request) throw Error('Referencia no conservada');
      }
    } catch(error) { return fail('No se pudo preparar la operación.',error); }
    send(pending,button);
  }
  async function send(pending,button) {
    if(state.busy) return;
    if(!cpHasPermission(pending.action.startsWith('asset.')?'settings':'inventory')) return fail('Este puesto no tiene permiso para reintentar el movimiento.');
    state.busy=true;if(button) button.disabled=true;
    try {
      const user=window._currentUserId;
      const args=pending.action==='production.finish'
        ? {p_request_id:pending.request,p_plan_id:pending.id,p_warehouse_id:pending.data.warehouse_id,p_adjustments:pending.data.adjustments,p_expected_user:user}
        : {p_request_id:pending.request,p_action:pending.action,p_entity_id:pending.id,p_data:{...pending.data,expected_user:user}};
      const countArgs={p_request_id:pending.request,p_product_id:pending.data.product_id,p_warehouse_id:pending.data.warehouse_id,p_expected_name:pending.data.expected_name,p_new_name:pending.data.new_name,p_expected_stock:pending.data.expected_stock,p_counted:pending.data.counted,p_reason:pending.data.reason};
      const routine=pending.action==='production.finish'?'cp_finish_production':pending.action==='count.write'?'cp_cycle_count_once':'cp_planning_manage';
      const {error}=await window.sb.rpc(routine,pending.action==='count.write'?countArgs:args);
      if(error) {
        if(error.status>=400 && error.status<500 && user===window._currentUserId) localStorage.removeItem('cp_planning_pending_'+user);
        throw error;
      }
      if(user!==window._currentUserId) return;
      localStorage.removeItem('cp_planning_pending_'+user);
      form.hidden=true;showToast('Cambios guardados','success');
      await load();
      if(['production.finish','count.write'].includes(pending.action)) renderInventarioFull();
    } catch(error) { fail('No se confirmó la operación. Revisa el pendiente y vuelve a intentar.',error); }
    finally {state.busy=false;if(button) button.disabled=false;}
  }
  document.getElementById('cp-planning-pending').onclick=()=>{
    const pending=JSON.parse(localStorage.getItem('cp_planning_pending_'+window._currentUserId)||'null');
    if(!pending) return showToast('Sin operaciones pendientes','success');
    send(pending,document.getElementById('cp-planning-pending'));
  };
  const stock = id => Object.values(existenciasAlmacen[id]||{}).reduce((sum,qty)=>sum+Number(qty||0),0);
  const product = id => catalogoProductos.find(p=>String(p.id)===String(id));
  const formatDate = value => value || 'Sin fecha';
  function demand() {
    if(!_catalogoCompleto || !_almacenesDatosListos || !_stockConfigListo) return '<p>Actualiza productos, almacenes y niveles de reorden.</p>';
    const valid=new Set(state.sales.filter(s=>['completed','partially_refunded'].includes(s.status)).map(s=>s.id));
    const sold=new Map();
    state.items.filter(i=>valid.has(i.sale_id)).forEach(i=>sold.set(String(i.product_id),(sold.get(String(i.product_id))||0)+Math.max(0,Number(i.quantity)-Number(i.returned_quantity||0))));
    const lead=Number(document.getElementById('cp-lead-days').value)||7;
    const results=catalogoProductos.map(p=>{
      const cfg=stockConfig[p.id]||{};
      const available=stock(p.id),sold30=sold.get(String(p.id))||0;
      const daily=sold30/30;
      const reorder=Math.max(Number(cfg.puntoReorden||0),Number(p.stockMin||0),Number(cfg.stockSeguridad||0));
      const target=Math.max(reorder,daily*lead+Number(cfg.stockSeguridad||0));
      const suggested=Math.max(0,Math.ceil((target-available)*1000)/1000);
      return {p,available,sold30,reorder,suggested};
    }).filter(r=>r.suggested>0).sort((a,b)=>b.suggested-a.suggested);
    return `<p>Ventas netas de los últimos 30 días. Proyección orientativa basada en ventas registradas. Plazo estimado de suministro: ${safe(lead)} días. Las sugerencias usan el punto de reorden y el stock de seguridad configurados.</p>` +
      (results.length?results.map(r=>`<article class="cp-plan-item"><strong>${safe(r.p.nombre)}</strong><span>Disponible ${safe(r.available)} · Vendido ${safe(r.sold30)} · Reorden ${safe(r.reorder)} · Sugerencia ${safe(r.suggested)} ${safe(r.p.unidad)}</span><button type="button" data-suggest="${safe(r.p.id)}" data-quantity="${safe(r.suggested)}">Preparar compra</button></article>`).join(''):'<p>No hay productos por debajo de su nivel objetivo.</p>');
  }
  function render() {
    root.querySelectorAll('[data-plan-tab]').forEach(b=>b.classList.toggle('active',b.dataset.planTab===state.tab));
    document.getElementById('cp-lead-control').hidden=state.tab!=='demand';
    document.getElementById('cp-planning-new').hidden=state.tab==='demand';
    if(state.tab==='demand') {list.innerHTML=demand();return;}
    if(state.tab==='counts') {
      list.innerHTML=state.counts.length?[...state.counts].reverse().map(c=>`<article class="cp-plan-item"><div><strong>${safe(product(c.product_id)?.nombre||c.product_id)}</strong><span>${safe(almacenes.find(a=>a.id===c.warehouse_id)?.nombre||c.warehouse_id)} · Sistema ${safe(c.expected_quantity)} · Contado ${safe(c.counted_quantity)} · Diferencia ${safe(c.variance)} · ${safe(c.reason)} · ${safe(c.created_at?.slice(0,10))}</span></div></article>`).join(''):'<p>Sin conteos registrados.</p>';return;
    }
    if(state.tab==='assets' && !cpHasPermission('settings')) {list.innerHTML='<p>Solo el propietario puede consultar activos.</p>';return;}
    if(state.tab==='assets') list.innerHTML=state.assets.length?[...state.assets].reverse().map(a=>{
      return `<article class="cp-plan-item"><div><strong>${safe(a.name)}</strong><span>${safe(a.category)} · ${safe(a.status)} · Ubicación ${safe(a.location||'Sin asignar')} · Próximo servicio ${safe(formatDate(a.service_due_on))}</span></div><div>${a.status==='activo'?`<button data-edit="${safe(a.id)}">Editar</button>`:''} ${a.status==='activo'?`<button data-retire="${safe(a.id)}">Retirar</button>`:''}</div></article>`;
    }).join(''):'<p>Aún no hay activos registrados.</p>';
    if(state.tab==='recipes') list.innerHTML=state.recipes.length?[...state.recipes].reverse().map(r=>`<article class="cp-plan-item"><div><strong>${safe(r.name)}</strong><span>Producto terminado: ${safe(product(r.product_id)?.nombre||r.product_id)} · ${(r.components||[]).map(c=>`${safe(product(c.product_id)?.nombre||c.product_id)} × ${safe(c.quantity)}`).join(', ')} · ${r.active?'Activa':'Inactiva'}</span></div><button data-edit="${safe(r.id)}">Editar</button></article>`).join(''):'<p>Crea una lista de materiales para planear producción.</p>';
    if(state.tab==='plans') list.innerHTML=state.plans.length?[...state.plans].reverse().map(plan=>{
      const recipe=state.recipes.find(r=>r.id===plan.recipe_id);
      const details=(recipe?.components||[]).map(c=>{
        const needed=Number(c.quantity)*Number(plan.quantity),available=stock(c.product_id);
        return `${safe(product(c.product_id)?.nombre||c.product_id)}: requiere ${safe(needed)}, disponible ${safe(available)}, faltan ${safe(Math.max(0,needed-available))}`;
      }).join(' · ');
      return `<article class="cp-plan-item"><div><strong>${safe(recipe?.name||'Receta')} × ${safe(plan.quantity)}</strong><span>${safe(plan.status)} · Fecha ${safe(formatDate(plan.due_on))} · ${details}</span></div>${plan.status==='planeada'?`<div class="cp-plan-actions"><select aria-label="Almacén de fabricación" data-warehouse="${safe(plan.id)}">${almacenes.filter(a=>a.activo).map(a=>`<option value="${safe(a.id)}">${safe(a.nombre)}</option>`).join('')}</select><button data-finish="${safe(plan.id)}">Terminar</button><button data-cancel="${safe(plan.id)}">Cancelar plan</button></div>`:''}</article>`;
    }).join(''):'<p>No hay planes de fabricación. Los planes muestran materiales necesarios y faltantes, sin modificar existencias.</p>';
  }
  function open(row=null) {
    if(state.tab==='assets' && !cpHasPermission('settings')) return fail('Esta sección requiere permisos del propietario.');
    let fields='';
    const products=catalogoProductos.map(p=>[p.id,p.nombre]);
    if(state.tab==='assets') fields=input('name','Activo','text',row?.name)+input('category','Categoría','text',row?.category||'Equipo')+input('acquired_on','Fecha de compra','date',row?.acquired_on||iso())+input('cost','Costo de adquisición $','number',row?.cost)+`<input type="hidden" name="salvage" value="${safe(row?.salvage||0)}">`+input('useful_months','Vida útil estimada en meses','number',row?.useful_months||60)+input('location','Ubicación','text',row?.location)+input('serial','Número de serie','text',row?.serial)+input('service_due_on','Próximo mantenimiento','date',row?.service_due_on)+input('service_notes','Notas de mantenimiento','textarea',row?.service_notes)+input('notes','Notas','textarea',row?.notes);
    if(state.tab==='recipes') {
      if(products.length<2) return fail('Agrega el producto terminado y al menos un material al catálogo.');
      fields=input('name','Nombre de la receta','text',row?.name)+input('product_id','Producto terminado','select',row?.product_id,products)+input('notes','Notas','textarea',row?.notes)+input('active','Estado','select',row?.active===false?'false':'true',[['true','Activa'],['false','Inactiva']])+`<div id="cp-material-lines"></div><button type="button" id="cp-add-material">+ Agregar material</button>`;
    }
    if(state.tab==='counts') {
      if(!_catalogoCompleto || !_almacenesDatosListos) return fail('Actualiza el catálogo y los almacenes antes de contar.');
      const warehouses=almacenes.filter(a=>a.activo).map(a=>[a.id,a.nombre]);
      if(!products.length || !warehouses.length) return fail('Agrega un producto y un almacén activo.');
      fields=input('product_id','Producto','select','',products)+input('warehouse_id','Almacén','select','',warehouses)+input('counted','Cantidad contada','number',0)+input('reason','Motivo o referencia','text')+'<p id="cp-count-difference"></p>';
    }
    if(state.tab==='plans') {
      const options=state.recipes.filter(r=>r.active).map(r=>[r.id,r.name]);
      if(!options.length) return fail('Crea primero una lista de materiales activa.');
      fields=input('recipe_id','Receta','select','',options)+input('quantity','Cantidad a fabricar','number',1)+input('due_on','Fecha objetivo','date',iso())+input('notes','Notas','textarea');
    }
    form.dataset.id=row?.id||'';
    form.dataset.revision=row?.revision??'';
    form.innerHTML=`<div class="cp-plan-grid">${fields}</div><div class="cp-plan-actions"><button type="submit" class="btn-primary">Guardar</button><button type="button" id="cp-plan-close">Cerrar</button></div>`;
    form.hidden=false;
    document.getElementById('cp-plan-close').onclick=()=>form.hidden=true;
    if(state.tab==='counts') {
      const update=()=>{const id=Number(form.querySelector('[name="product_id"]').value);const warehouse=form.querySelector('[name="warehouse_id"]').value;const old=Number(existenciasAlmacen[id]?.[warehouse]||0);const counted=Number(form.querySelector('[name="counted"]').value);document.getElementById('cp-count-difference').textContent=`En sistema: ${old}. Diferencia: ${Number.isFinite(counted)?Math.round((counted-old)*1000)/1000:'—'}.`;};
      form.querySelectorAll('select,input').forEach(el=>el.addEventListener('input',update));update();
    }
    if(state.tab==='recipes') {
      document.getElementById('cp-add-material').onclick=()=>addMaterial(null,products);
      for(const c of row?.components||[null]) addMaterial(c,products);
    }
    form.scrollIntoView({block:'nearest',behavior:'smooth'});
  }
  function addMaterial(item,options) {
    const line=document.createElement('div');line.className='cp-plan-line';
    line.innerHTML=input('product_id','Material','select',item?.product_id,options)+input('quantity','Unidades por producto','number',item?.quantity||1)+'<button type="button">Quitar</button>';
    line.querySelector('button').onclick=()=>line.remove();
    document.getElementById('cp-material-lines').appendChild(line);
  }
  form.onsubmit=event=>{
    event.preventDefault();
    const row=({assets:state.assets,recipes:state.recipes})[state.tab]?.find(r=>r.id===form.dataset.id);
    const id=row?.id||crypto.randomUUID();
    const data={...Object.fromEntries(new FormData(form)),actor:window._currentUserEmail||'Usuario'};
    if(row) data.revision=row.revision;
    if(state.tab==='recipes') {
      data.product_id=form.querySelector('.cp-plan-grid > label [name="product_id"]').value;
      data.active=data.active==='true';
      data.components=[...form.querySelectorAll('.cp-plan-line')].map(line=>({product_id:Number(line.querySelector('[name="product_id"]').value),quantity:Number(line.querySelector('[name="quantity"]').value)}));
      if(!data.components.length || new Set(data.components.map(c=>c.product_id)).size!==data.components.length || data.components.some(c=>!c.quantity || c.product_id===Number(data.product_id))) return fail('Revisa los materiales, evita duplicados y no uses el producto terminado como insumo.');
    }
    if(state.tab==='counts') {
      const p=product(data.product_id),warehouse_id=data.warehouse_id,counted=Number(data.counted),reason=String(data.reason||'').trim();
      if(!p || !p.unidad || p.pzModo==='i' || p.lotes?.length || !Number.isFinite(counted) || counted<0 || Math.abs(counted*1000-Math.round(counted*1000))>0.00001 || reason.length<3) return fail('Revisa producto, conteo y motivo. Los productos con serie o lote requieren control individual.');
      const expected_stock=existenciasAlmacen[p.id]||{};
      const old=Number(expected_stock[warehouse_id]||0);
      const total=Math.round((Object.values(expected_stock).reduce((sum,n)=>sum+Number(n),0)-old+counted)*1000)/1000;
      if(!confirm(`Sistema: ${old}. Conteo: ${counted}. Diferencia: ${Math.round((counted-old)*1000)/1000}. ¿Aplicar el ajuste?`)) return;
      return command('count.write',id,{product_id:p.id,warehouse_id,counted,reason,expected_name:p.nombreRaw,expected_stock,new_name:codificarNombre(p.codigo,p.nombre,String(total),p.unidad,p.costo,p.stockMin,p.pzModo,p.piezas,p.grupoId,p.atributos,p.lotes)},form.querySelector('[type="submit"]'));
    }
    if(state.tab==='assets' && (!data.name?.trim() || Number(data.cost)<=Number(data.salvage) || Number(data.useful_months)<1)) return fail('Revisa nombre, costo de adquisición y vida útil estimada.');
    command(({assets:'asset.save',recipes:'recipe.save',plans:'plan.create'})[state.tab],id,data,form.querySelector('[type="submit"]'));
  };
  list.onclick=async event=>{
    const suggest=event.target.closest('[data-suggest]');
    if(suggest) {if(typeof window.cpOpenManagement==='function') window.cpOpenManagement('stock');return;}
    const edit=event.target.closest('[data-edit]');
    if(edit) return open((state.tab==='assets'?state.assets:state.recipes).find(r=>r.id===edit.dataset.edit));
    const retire=event.target.closest('[data-retire]');
    if(retire) {
      const row=state.assets.find(r=>r.id===retire.dataset.retire);
      const reason=await cpAsk('Motivo del retiro del activo');
      if(reason?.trim()) command('asset.retire',row.id,{revision:row.revision,reason:reason.trim()},retire);
    }
    const finish=event.target.closest('[data-finish]');
    if(finish) return finishPlan(finish.dataset.finish,finish);
    const cancel=event.target.closest('[data-cancel]');
    if(cancel) {
      const row=state.plans.find(r=>r.id===cancel.dataset.cancel);
      if(confirm('¿Cancelar este plan?')) command('plan.cancel',row.id,{revision:row.revision},cancel);
    }
  };
  async function finishPlan(id,button) {
    if(state.busy) return;
    const plan=state.plans.find(p=>p.id===id);
    const recipe=state.recipes.find(r=>r.id===plan?.recipe_id);
    const warehouse_id=list.querySelector(`[data-warehouse="${id}"]`)?.value;
    if(!plan || !recipe || !warehouse_id) return fail('Plan, receta o almacén no disponibles.');
    if(!confirm('Se descontarán todos los insumos y se sumará el producto terminado en el almacén seleccionado. ¿Continuar?')) return;
    try {
      await Promise.all([cargarProductos(),initAlmacenes()]);
      if(!_catalogoCompleto || !_almacenesDatosListos) throw Error('Inventario incompleto');
      const adjustments=[];
      for(const entry of [{product_id:recipe.product_id,quantity:Number(plan.quantity)},...recipe.components.map(c=>({product_id:c.product_id,quantity:-Number(c.quantity)*Number(plan.quantity)}))]) {
        const p=product(entry.product_id);
        if(!p || !p.unidad || p.pzModo==='i' || p.lotes?.length) throw Error('Este producto requiere control individual de lote o serie');
        if(Math.abs(entry.quantity*1000-Math.round(entry.quantity*1000))>0.00001) throw Error('La cantidad requiere más de tres decimales');
        const current=existenciasAlmacen[p.id]||{};
        const oldTotal=Object.values(current).reduce((sum,n)=>sum+Number(n),0);
        const after=Math.round((oldTotal+entry.quantity)*1000)/1000;
        if(after<0 || Number(current[warehouse_id]||0)+entry.quantity<0) throw Error('Material insuficiente');
        adjustments.push({product_id:p.id,expected_name:p.nombreRaw,expected_stock:current,
          new_name:codificarNombre(p.codigo,p.nombre,String(after),p.unidad,p.costo,p.stockMin,p.pzModo,p.piezas,p.grupoId,p.atributos,p.lotes)});
      }
      command('production.finish',id,{warehouse_id,adjustments},button);
    } catch(error) {fail('No se puede terminar el plan. Revisa materiales, unidades y existencias del almacén.',error);}
  }
  root.querySelectorAll('[data-plan-tab]').forEach(button=>button.onclick=()=>{if(button.dataset.planTab==='assets'&&!cpHasPermission('settings'))return fail('Esta sección requiere permisos del propietario.');state.tab=button.dataset.planTab;form.hidden=true;render();});
  document.getElementById('cp-planning-new').onclick=()=>open();
  document.getElementById('cp-planning-refresh').onclick=load;
  document.getElementById('cp-lead-days').onchange=render;
  window.cpLoadPlanning=load;
  const previousReset=window.cpResetCommercialEditors;
  window.cpResetCommercialEditors=function(){previousReset?.();Object.assign(state,{assets:[],recipes:[],plans:[],counts:[],sales:[],items:[],user:null});list.textContent='';form.hidden=true;};
})();
