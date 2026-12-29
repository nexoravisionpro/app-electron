'use strict';
const assert=require('node:assert/strict');
let JSDOM;try{({JSDOM}=require('jsdom'))}catch(_){({JSDOM}=require(process.env.JSDOM_PATH||'/tmp/cp-ops-tests/node_modules/jsdom'))}
const model=require('../work-suite-config');
require('../work-suite-forms');
const {render,profiles}=global.CPWorkForms;
const dom=new JSDOM('<dialog><form></form></dialog>');
const {document,Event}=dom.window;
Object.assign(global,{document,Option:dom.window.Option});
const form=document.querySelector('form');
const el=key=>form.elements.namedItem(key);
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
function open(k,record){
 const m=model.byKind[k];
 const steps=model.modules.indexOf(m)>=25?m.fields.slice(0,8).map(f=>f.key):[];
 return render({form,m,record,esc,steps,label:m.title,products:[{codigo:'AA',nombre:'Prueba',precio:10,cantidad:5,stockMin:8}]});
}
function set(d){
 for(const [key,value] of Object.entries(d)){
  const node=el(key);assert(node,key);node.value=value;
  node.dispatchEvent(new Event('input',{bubbles:true}));
 }
}
function fill(){
 for(const node of form.querySelectorAll('[required]')){
  if(node.value)continue;
  node.value=node.tagName==='SELECT'?node.options[1].value:node.type==='number'?'2':node.type==='date'?'2027-01-01':'Prueba';
 }
}
const sequences=new Set();
for(const {kind,fields} of model.modules){
 const entry=open(kind);
 const keys=[...form.querySelectorAll('[name]')].map(f=>f.name);
 sequences.add(keys.join('/'));
 assert.equal(keys.length,new Set(keys).size,kind);
 for(const f of fields)assert(keys.includes(f.key),kind+' / '+f.key);
 assert.throws(()=>entry.collect(),/Completa/,kind);
 fill();
 assert(form.checkValidity(),kind);
 const data=entry.collect();assert(data.title&&data.kind===kind,kind);
 if(data.steps)assert.equal(Object.keys(data.steps).length,8);
 const details={...data.details,source_legacy:'Historial'};
 for(const [key,value] of Object.entries(data.steps||{}))if(value)details[key]=value;
 const edit=open(kind,{...data,details,revision:7,reference:'F-1'});
 const saved=edit.collect();
 assert.equal(saved.details.source_legacy,'Historial');
 assert.equal(saved.reference,'F-1');
 assert.equal(saved.title,data.title);
 assert.deepEqual(saved.steps,data.steps);
}
assert.equal(sequences.size,32);
assert.equal(Object.keys(profiles).length,32);
let entry=open('mantenimiento');
entry.setAssets([{title:'Telar',details:{serial:'T4',location:'Planta 1'}}]);
set({equipment:'Telar · T4',type:'Preventivo',performed_on:'2026-12-15',frequency:'30',hours:3,rate:250,parts:420});
assert.equal(el('due_on').value,'2027-01-14');
assert.equal(el('location').value,'Planta 1');
assert(document.getElementById('cp-entry-metrics').textContent.includes('1,170.00'));
set({due_on:'2027-02-20',frequency:45});assert.equal(el('due_on').value,'2027-02-20');
fill();set({due_on:'2026-12-10'});assert.throws(()=>entry.collect(),/anterior/);
entry=open('reposicion');set({sku:'AA',warehouse:'Norte'});assert.equal(entry.collect().steps.suggested,'3');
set({observed:9});assert.equal(entry.collect().steps.suggested,'0');
entry=open('pedidos_clientes');set({sku:'AA',quantity:3,picked_qty:4});fill();
assert.equal(el('unit_price').value,'10');assert.throws(()=>entry.collect(),/Superan/);
set({picked_qty:2});assert.throws(()=>entry.collect(),/surtido/);
entry=open('recepciones');fill();set({received_qty:1});assert.throws(()=>entry.collect(),/Completa/);
entry=open('encuestas');fill();set({rating:11});assert.throws(()=>entry.collect(),/Máximo/);
entry=open('lotes_calidad');fill();set({result:'No conforme'});assert.throws(()=>entry.collect(),/correctiva/);
entry=open('contratos');fill();set({ends_on:'2026-12-31'});assert.throws(()=>entry.collect(),/anterior/);
entry=open('turnos_produccion');fill();set({actual_qty:3,scrap_qty:4});assert.throws(()=>entry.collect(),/merma/);
entry=open('referidos');fill();set({consent:'No',contact:'x'});assert.throws(()=>entry.collect(),/autorización/);
console.log('32 CAPTURAS OK · creación, edición, historial, catálogos, cálculos y límites');
