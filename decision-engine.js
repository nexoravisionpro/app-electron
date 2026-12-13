/* Trece análisis operativos basados en registros confirmados de CorePoint. */
((root,factory)=>{
  const api=factory();
  root.CPDecision=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const n=v=>Number.isFinite(Number(v))?Number(v):0;
  const round=v=>Math.round((v+Number.EPSILON)*100)/100;
  const qty=v=>Math.round((v+Number.EPSILON)*1000)/1000;
  const date=v=>String(v||'').slice(0,10);
  const day=(now=new Date())=>[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  const name=v=>String(v||'Sin nombre').replace(/^\[[^\]]*\]\s*/,'').replace(/\s*\{[^}]*\}/g,'').trim();
  const activeSale=s=>['completed','partially_refunded'].includes(s.status);
  const by=(rows,key)=>new Map(rows.map(r=>[String(r[key]),r]));
  const group=(rows,key,reduce,initial)=>{const out=new Map();for(const row of rows){const k=key(row);out.set(k,reduce(out.has(k)?out.get(k):initial(),row));}return [...out.entries()];};
  const labels={
    abc:['ABC por ingreso estimado','Clasifica productos A (80 %), B (15 %) y C (5 %) según partidas vendidas netas. El importe usa precio de partida y no reparte descuentos del ticket.','inventory',['products','sales','items'],'inventario'],
    coverage:['Cobertura de inventario','Días estimados de cobertura por producto con las ventas netas del periodo. Se usa la existencia actual de todos los almacenes.','inventory',['products','stock','sales','items'],'planning'],
    dormant:['Inventario sin movimiento','Productos con existencia actual y ninguna unidad vendida durante el periodo seleccionado. No equivale a antigüedad de lote.','inventory',['products','stock','sales','items'],'inventario'],
    margin:['Margen de partidas POS','Margen bruto estimado de partidas netas usando costo capturado al vender. No incluye gastos, impuestos ni descuentos generales.','reports',['sales','items'],'historial'],
    hours:['Horas de mayor venta','Tickets y ventas netas por hora de creación del POS en el periodo. La hora se muestra en la zona local del equipo.','reports',['sales'],'historial'],
    baskets:['Productos comprados juntos','Pares de productos presentes en un mismo ticket, con frecuencia y apoyo sobre tickets válidos. Solo artículos identificados en el catálogo.','reports',['sales','items'],'historial'],
    returns:['Devoluciones por producto','Unidades e importe devuelto por producto, comparados con las unidades netas y devueltas de partidas del periodo.','reports',['sales','items','returns','returnItems'],'historial'],
    repeat:['Clientes recurrentes','Frecuencia e importe neto de ventas POS por nombre y teléfono durante el periodo; variantes de nombre pueden separar al mismo cliente.','customers',['sales'],'crm'],
    pipeline:['Embudo de oportunidades','Oportunidades por etapa, valor estimado y seguimiento vencido. Los importes no son ventas realizadas.','quotes',['deals'],'crm'],
    followups:['Seguimientos pendientes','Tareas CRM sin realizar y oportunidades con fecha de contacto vencida o próxima.','quotes',['deals','tasks'],'crm'],
    quotes:['Salud de cotizaciones','Cotizaciones por estado y vigencia durante el periodo. Una propuesta aceptada no confirma una venta.','quotes',['quotes'],'cotizaciones'],
    purchases:['Compras y entregas','Órdenes por proveedor, pendientes vencidas y recibidas. El total de órdenes no representa pagos.','inventory',['purchases'],'gestion'],
    sla:['Atención y plazos','Casos abiertos vencidos, próximos a vencer y resueltos según fecha objetivo; no mide tiempos de respuesta sin eventos.','customers',['cases'],'atencion']
  };
  const definitions=Object.fromEntries(Object.entries(labels).map(([k,[title,description,permission,sources,view]])=>[k,{title,description,permission,sources,view}]));
  function report(kind,data={},now=new Date()){
    if(!definitions[kind])throw Error('Herramienta desconocida');
    const rows=(key)=>data[key]||[];
    const valid=rows('sales').filter(activeSale);
    const validIds=new Set(valid.map(s=>String(s.id)));
    const items=rows('items').filter(i=>validIds.has(String(i.sale_id)));
    const productNames=by(rows('products'),'id');
    const title=id=>name(productNames.get(String(id))?.nombre||id||'Producto sin catálogo');
    const net=i=>Math.max(0,n(i.quantity)-n(i.returned_quantity));
    const today=day(now);
    let headers=[],out=[],summary='';
    if(kind==='abc'){
      const grouped=group(items.filter(i=>i.product_id),i=>String(i.product_id),(a,i)=>({id:a.id,units:qty(a.units+net(i)),amount:round(a.amount+net(i)*n(i.unit_price))}),()=>({id:'',units:0,amount:0}));
      const total=grouped.reduce((s,[,r])=>s+r.amount,0);let accumulated=0;
      headers=['Clase','Producto','Unidades netas','Ingreso estimado MXN','Participación %','Acumulado %'];
      out=grouped.map(([id,r])=>({...r,id,product:title(id)})).sort((a,b)=>b.amount-a.amount).map(r=>{const before=accumulated;accumulated+=r.amount;return [before/total<.8?'A':before/total<.95?'B':'C',r.product,r.units,r.amount,total?round(100*r.amount/total):0,total?round(100*accumulated/total):0]});
      summary=`${out.length} productos con ventas · estimado ${round(total)} MXN`;
    }
    if(kind==='coverage'||kind==='dormant'){
      const stock=new Map();for(const s of rows('stock'))stock.set(String(s.producto_id),qty((stock.get(String(s.producto_id))||0)+n(s.cantidad)));
      const sold=new Map();for(const i of items)if(i.product_id)sold.set(String(i.product_id),qty((sold.get(String(i.product_id))||0)+net(i)));
      const end=data.to&&data.to<today?data.to:today;
      const days=Math.max(1,Math.round((Date.parse(end+'T00:00:00Z')-Date.parse(data.from+'T00:00:00Z'))/86400000)+1);
      if(kind==='coverage'){
        headers=['Producto','Existencia','Unidades netas','Venta diaria','Cobertura días','Estado'];
        out=rows('products').map(p=>{const id=String(p.id),stockNow=stock.get(id)||0,units=sold.get(id)||0,daily=units/days,cover=daily?qty(stockNow/daily):'Sin demanda';return [title(id),stockNow,units,qty(daily),cover,stockNow<=0?'Agotado':daily&&stockNow/daily<=7?'Crítico':daily&&stockNow/daily<=30?'Vigilar':'Estable']}).sort((a,b)=>(a[1]===0?-1:0)-(b[1]===0?-1:0)||n(a[4])-n(b[4]));
        summary=`${out.filter(r=>r[5]==='Agotado'||r[5]==='Crítico').length} productos agotados o críticos de ${out.length}`;
      }else{
        headers=['Producto','Existencia','Precio de lista MXN','Valor de lista estimado MXN','Unidades vendidas'];
        out=rows('products').filter(p=>(stock.get(String(p.id))||0)>0&&!(sold.get(String(p.id))>0)).map(p=>{const q=stock.get(String(p.id));return [title(p.id),q,n(p.precio),round(q*n(p.precio)),0]}).sort((a,b)=>b[3]-a[3]);
        summary=`${out.length} productos sin ventas en el periodo · valor de lista ${round(out.reduce((a,r)=>a+r[3],0))} MXN`;
      }
    }
    if(kind==='margin'){
      headers=['Producto','Unidades netas','Ingreso estimado MXN','Costo registrado MXN','Margen bruto MXN','Margen %'];
      out=group(items,i=>String(i.product_id||i.name),(a,i)=>({units:qty(a.units+net(i)),amount:round(a.amount+net(i)*n(i.unit_price)),cost:round(a.cost+net(i)*n(i.unit_cost)),name:i.product_id?title(i.product_id):i.name}),()=>({units:0,amount:0,cost:0,name:''})).map(([,r])=>[r.name,r.units,r.amount,r.cost,round(r.amount-r.cost),r.amount?round(100*(r.amount-r.cost)/r.amount):0]).sort((a,b)=>b[4]-a[4]);
      summary=`Margen bruto estimado ${round(out.reduce((a,r)=>a+r[4],0))} MXN en ${out.length} productos`;
    }
    if(kind==='hours'){
      headers=['Hora local','Tickets','Venta neta MXN','Ticket promedio MXN'];
      out=Array.from({length:24},(_,h)=>{const matches=valid.filter(s=>new Date(s.created_at).getHours()===h),total=round(matches.reduce((a,s)=>a+n(s.total)-n(s.refunded_total),0));return [String(h).padStart(2,'0')+':00',matches.length,total,matches.length?round(total/matches.length):0]}).filter(r=>r[1]).sort((a,b)=>b[2]-a[2]);
      summary=`${valid.length} tickets · hora con mayor venta: ${out[0]?.[0]||'sin datos'}`;
    }
    if(kind==='baskets'){
      const saleProducts=new Map();for(const i of items)if(i.product_id&&net(i)>0){const id=String(i.sale_id);if(!saleProducts.has(id))saleProducts.set(id,new Set());saleProducts.get(id).add(String(i.product_id));}
      const pair=new Map();for(const ids of saleProducts.values()){const list=[...ids].sort();for(let x=0;x<list.length;x++)for(let y=x+1;y<list.length;y++){const key=JSON.stringify([list[x],list[y]]);pair.set(key,(pair.get(key)||0)+1);}}
      headers=['Producto 1','Producto 2','Tickets juntos','Apoyo % tickets'];
      out=[...pair].map(([k,count])=>{const [a,b]=JSON.parse(k);return [title(a),title(b),count,valid.length?round(100*count/valid.length):0]}).sort((a,b)=>b[2]-a[2]);
      summary=`${out.length} combinaciones observadas en ${valid.length} tickets`;
    }
    if(kind==='returns'){
      const returns=new Set(rows('returns').map(r=>String(r.id))),sold=new Map(),ret=new Map();
      for(const i of items)if(i.product_id)sold.set(String(i.product_id),(sold.get(String(i.product_id))||0)+n(i.quantity));
      for(const i of rows('returnItems'))if(returns.has(String(i.return_id))){const id=String(i.product_id||i.name),r=ret.get(id)||{units:0,amount:0};r.units+=n(i.quantity);r.amount+=n(i.line_refund);ret.set(id,r);}
      headers=['Producto','Unidades devueltas','Importe devuelto MXN','Unidades vendidas','Tasa %'];
      out=[...ret].map(([id,r])=>[productNames.has(id)?title(id):id,qty(r.units),round(r.amount),qty(sold.get(id)||0),sold.get(id)?round(100*r.units/sold.get(id)):null]).sort((a,b)=>b[2]-a[2]);
      summary=`${out.length} productos devueltos · ${round(out.reduce((a,r)=>a+r[2],0))} MXN`;
    }
    if(kind==='repeat'){
      const key=s=>String(s.phone||'').replace(/\D/g,'').slice(-10)||String(s.customer_name||'').trim().toLocaleLowerCase('es');
      headers=['Cliente','Teléfono','Compras','Venta neta MXN','Última compra'];
      out=group(valid.filter(s=>s.phone||s.customer_name),key,(a,s)=>({name:s.customer_name||a.name,phone:s.phone||a.phone,count:a.count+1,amount:round(a.amount+n(s.total)-n(s.refunded_total)),last:date(s.created_at)>a.last?date(s.created_at):a.last}),()=>({name:'',phone:'',count:0,amount:0,last:''})).map(([,r])=>[r.name,r.phone,r.count,r.amount,r.last]).filter(r=>r[2]>1).sort((a,b)=>b[3]-a[3]);
      summary=`${out.length} clientes con más de una compra en el periodo`;
    }
    if(kind==='pipeline'){
      headers=['Etapa','Oportunidades','Valor estimado MXN','Seguimientos vencidos'];
      out=group(rows('deals'),d=>d.etapa||'Sin etapa',(a,d)=>({count:a.count+1,amount:round(a.amount+n(d.importe)),overdue:a.overdue+(d.proximo_contacto&&date(d.proximo_contacto)<today?1:0)}),()=>({count:0,amount:0,overdue:0})).map(([stage,r])=>[stage,r.count,r.amount,r.overdue]).sort((a,b)=>b[2]-a[2]);
      summary=`${rows('deals').length} oportunidades · valor estimado ${round(out.reduce((a,r)=>a+r[2],0))} MXN`;
    }
    if(kind==='followups'){
      headers=['Origen','Asunto','Responsable','Fecha objetivo','Estado'];
      const tasks=rows('tasks').filter(t=>t.estado!=='realizada'&&t.fecha_limite&&date(t.fecha_limite)<=today).map(t=>['Tarea',t.titulo,t.responsable||'',date(t.fecha_limite),date(t.fecha_limite)<today?'Vencida':'Hoy']);
      const deals=rows('deals').filter(d=>d.proximo_contacto&&date(d.proximo_contacto)<=today&&!['ganada','perdida'].includes(String(d.etapa||'').toLowerCase())).map(d=>['Oportunidad',d.titulo||d.cliente,d.responsable||'',date(d.proximo_contacto),date(d.proximo_contacto)<today?'Vencida':'Hoy']);
      out=[...tasks,...deals].sort((a,b)=>a[3].localeCompare(b[3]));
      summary=`${out.length} seguimientos para hoy o vencidos`;
    }
    if(kind==='quotes'){
      headers=['Estado','Propuestas','Importe propuesto MXN','Vencidas'];
      out=group(rows('quotes'),q=>q.estado||'Sin estado',(a,q)=>({count:a.count+1,amount:round(a.amount+n(q.monto)),expired:a.expired+(q.validez&&date(q.validez)<today&&q.estado==='pendiente'?1:0)}),()=>({count:0,amount:0,expired:0})).map(([state,r])=>[state,r.count,r.amount,r.expired]).sort((a,b)=>b[1]-a[1]);
      const accepted=rows('quotes').filter(q=>q.estado==='aceptada').length;
      summary=`${rows('quotes').length} propuestas · ${accepted} aceptadas (${rows('quotes').length?round(100*accepted/rows('quotes').length):0} % del periodo)`;
    }
    if(kind==='purchases'){
      headers=['Proveedor','Órdenes','Recibidas','Pendientes vencidas','Total ordenado MXN'];
      out=group(rows('purchases'),p=>p.supplier_name||'Sin proveedor',(a,p)=>({count:a.count+1,received:a.received+(p.status==='recibida'?1:0),overdue:a.overdue+(p.status==='ordenada'&&p.expected_on&&date(p.expected_on)<today?1:0),amount:round(a.amount+(p.status==='cancelada'?0:n(p.total)))}),()=>({count:0,received:0,overdue:0,amount:0})).map(([supplier,r])=>[supplier,r.count,r.received,r.overdue,r.amount]).sort((a,b)=>b[3]-a[3]||b[4]-a[4]);
      summary=`${out.reduce((a,r)=>a+r[3],0)} órdenes vencidas · ${out.length} proveedores`;
    }
    if(kind==='sla'){
      headers=['Prioridad','Abiertos','Vencidos','Vencen hoy','Resueltos','Sin fecha objetivo'];
      out=group(rows('cases'),c=>c.priority||'normal',(a,c)=>({open:a.open+(c.status!=='resuelto'?1:0),late:a.late+(c.status!=='resuelto'&&c.due_on&&date(c.due_on)<today?1:0),today:a.today+(c.status!=='resuelto'&&date(c.due_on)===today?1:0),done:a.done+(c.status==='resuelto'?1:0),undated:a.undated+(c.status!=='resuelto'&&!c.due_on?1:0)}),()=>({open:0,late:0,today:0,done:0,undated:0})).map(([priority,r])=>[priority,r.open,r.late,r.today,r.done,r.undated]).sort((a,b)=>b[2]-a[2]);
      summary=`${out.reduce((a,r)=>a+r[2],0)} casos abiertos vencidos · ${out.reduce((a,r)=>a+r[4],0)} resueltos`;
    }
    return {kind,title:definitions[kind].title,description:definitions[kind].description,headers,rows:out,summary,view:definitions[kind].view};
  }
  return {definitions,report,day};
});
