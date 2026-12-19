((root,factory)=>{const api=factory();root.CPInventorySeven=api;if(typeof module==='object'&&module.exports)module.exports=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const tabs=[
  {id:'locations',title:'Ubicaciones',kind:'location',fields:[['code','Pasillo / rack / nivel','text'],['capacity','Capacidad de la ubicación','number'],['notes','Notas','textarea']]},
  {id:'lots',title:'Lotes y caducidad',readOnly:true},
  {id:'serials',title:'Series individuales',readOnly:true},
  {id:'counts',title:'Conteos programados',kind:'count_plan',fields:[['assignee','Responsable','text'],['method','Tipo de conteo','select',['Cíclico','General','Sorpresa']],['instructions','Instrucciones','textarea']]},
  {id:'suppliers',title:'Proveedor por producto',kind:'supplier_profile',fields:[['lead_days','Plazo de entrega, días','number'],['minimum_order','Pedido mínimo','number'],['supplier_sku','Código del proveedor','text'],['terms','Condiciones','textarea']]},
  {id:'snapshots',title:'Cortes de inventario',kind:'snapshot',fields:[]},
  {id:'discrepancies',title:'Investigar diferencias',kind:'discrepancy',fields:[['expected','Cantidad en sistema','number'],['observed','Cantidad observada','number'],['reason','Motivo','textarea'],['resolution','Resolución','textarea']]}
 ];
 const byId=Object.fromEntries(tabs.map(t=>[t.id,t]));
 const round=n=>Math.round((Number(n)||0)*1000)/1000;
 function lots(products,stock,parse,today){const qty=new Map();for(const row of stock)qty.set(String(row.producto_id),round((qty.get(String(row.producto_id))||0)+Number(row.cantidad||0)));
  const rows=[];for(const p of products){const meta=parse(p.nombre);if(!meta.lotes?.length)continue;const total=round(meta.lotes.reduce((v,l)=>v+Number(l.cantidad||0),0)),onHand=qty.get(String(p.id))||0;
   for(const l of meta.lotes)rows.push({product_id:p.id,product:meta.nombre||p.nombre,code:meta.codigo,lot:l.lote,quantity:round(l.cantidad),expiry:l.caducidad||'',state:l.caducidad?(l.caducidad<today?'Caducado':l.caducidad<=new Date(Date.parse(today+'T00:00:00Z')+30*86400000).toISOString().slice(0,10)?'Próximo':'Vigente'):'Sin fecha',difference:round(total-onHand)});
  }return rows.sort((a,b)=>(a.expiry||'9999').localeCompare(b.expiry||'9999')||a.product.localeCompare(b.product,'es'));
 }
 function serials(products,parse){const rows=[],seen=new Map();for(const p of products){const m=parse(p.nombre);if(m.pzModo!=='i')continue;const codes=(m.piezas||[]).map(x=>String(x||'').trim()).filter(Boolean);for(const code of codes){const key=code.toUpperCase();rows.push({product_id:p.id,product:m.nombre||p.nombre,code,quantity:Number(m.cantidad)||0,assigned:codes.length,state:'Registrada'});seen.set(key,(seen.get(key)||0)+1);}if(!codes.length)rows.push({product_id:p.id,product:m.nombre||p.nombre,code:'',quantity:Number(m.cantidad)||0,assigned:0,state:'Sin códigos'});}
  for(const r of rows)if(r.code&&seen.get(r.code.toUpperCase())>1)r.state='Código duplicado';else if(r.quantity!==r.assigned)r.state='Cantidad distinta';return rows.sort((a,b)=>a.product.localeCompare(b.product,'es')||a.code.localeCompare(b.code,'es'));
 }
 function snapshotDiff(record,stock){const relevant=record.warehouse_id?stock.filter(s=>s.almacen_id===record.warehouse_id):stock,current=new Map(relevant.map(s=>[String(s.producto_id)+'|'+String(s.almacen_id),Number(s.cantidad||0)])),stored=record.details?.rows||[],seen=new Set();const output=stored.map(r=>{const key=String(r.product_id)+'|'+String(r.warehouse_id||record.warehouse_id);seen.add(key);const now=r.warehouse_id===null&&record.warehouse_id===null?relevant.filter(s=>String(s.producto_id)===String(r.product_id)).reduce((v,s)=>v+Number(s.cantidad||0),0):(current.get(key)||0);return {...r,current:round(now),difference:round(now-Number(r.quantity||0))};});for(const s of relevant){const key=String(s.producto_id)+'|'+String(s.almacen_id);if(!seen.has(key)&&!seen.has(String(s.producto_id)+'|null'))output.push({product_id:s.producto_id,warehouse_id:s.almacen_id,quantity:0,current:round(s.cantidad),difference:round(s.cantidad)});}return output;}
 return {tabs,byId,lots,serials,snapshotDiff};
});
