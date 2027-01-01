'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),service=require('../route-service.cjs');
let JSDOM;try{({JSDOM}=require('jsdom'))}catch(_){({JSDOM}=require(process.env.JSDOM_PATH||'/tmp/cp-ops-tests/node_modules/jsdom'))}
const dom=new JSDOM('<div id="view-config"><div class="config-layout"></div></div><div id="view-gestion"></div><div id="cp-operator-overlay"></div><nav id="sidebar-nav"><button id="sb-inventario"></button></nav><div id="view-crm"><div class="crm-sidebar"><nav></nav></div><div class="crm-main"></div></div>',{url:'https://corepoint.test',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,q=s=>w.document.querySelector(s),tick=()=>new Promise(resolve=>setImmediate(resolve));
w.HTMLElement.prototype.scrollIntoView=()=>{};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
w.HTMLDialogElement.prototype.close=function(value){this.returnValue=value;this.open=false;this.dispatchEvent(new w.Event('close'))};
let row={id:'r',user_id:'qa',kind:'rutas_reparto',title:'A a B',owner_name:'Luis',details:{vehicle:'Unidad 1',origin:'A',destination:'B'},revision:1,status:'pendiente',priority:'normal'};
const links=[],host='https://gps.example.test',token='test-only-token';
const fake=async(url,o)=>{
 assert.equal(o.headers.Authorization,'Bearer '+token);assert.equal(o.redirect,'error');
 return {ok:true,json:async()=>url.endsWith('/api/devices')?[{id:2,name:'Unidad 1'}]:[{valid:true,deviceId:9,latitude:30,longitude:20,fixTime:new Date().toISOString()},{valid:true,deviceId:2,speed:10,latitude:21.1,longitude:-101.4,fixTime:'2026-01-01T10:00:00Z'}]};
};
Object.assign(w,{cpHasPermission:()=>true,cpEnterpriseStatus:()=>({actor:{id:'qa',role:'owner'}}),_currentUserId:'qa',seccionesDesbloqueadas:new Set(),switchView:()=>{},cpRoutes:{gps:async data=>({data:await service.traccar(data,fake)}),open:async url=>{assert(service.external(url));links.push(url);return true}},
 sb:{from:table=>({select(){return this},eq(){return this},order(){return this},limit(){return this},then(fn){return fn({data:table==='cp_work_records'?[row]:[]})}}),rpc:async(name,p)=>{
  assert.equal(p.p_expected_revision,row.revision);row={...row,...p.p_data,revision:row.revision+1};return {data:row}
 }},
 fetch:async()=>({ok:true,json:async()=>({features:[{geometry:{type:'MultiLineString',coordinates:[[[-101.4,21.1],[-101.45,21.11],[-101.5,21.12]]]},properties:{time:600,distance:10200}}]})})
});
for(const file of ['commercial.js','work-suite-config.js','work-suite-domain.js','work-suite-forms.js','routes.js','work-suite.js'])w.eval(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
const act=async(name,value)=>{
 q('[data-work-action="'+name+'"]').click();
 if(value){
  const field=q('dialog[open] form label input,dialog[open] form label select');
  assert(field,name);field.value=value;field.form.dispatchEvent(new w.Event('submit',{cancelable:true}));
 }
 await tick();await tick();
};
(async()=>{
 await assert.rejects(()=>service.traccar({host:'http://example.test',token},fake));
 assert(!service.external('file:///test'));
 q('#sb-rutas_reparto').click();await tick();
 q('[data-work-record]').click();await tick();
 q('#cp-work-next-status').value='en_proceso';await act('transition');assert.equal(row.status,'en_proceso');
 await act('reassign','Ana');assert.equal(row.owner_name,'Ana');
 await act('reprioritize','alta');assert.equal(row.priority,'alta');
 await act('reschedule','2027-01-08');assert.equal(row.due_on,'2027-01-08');
 await act('mail','qa@example.com');await act('wa','4770001234');
 assert(links[0].startsWith('mailto:qa@example.com?')&&links[1].startsWith('https://wa.me/524770001234?'));
 await act('new');
 for(const [k,v] of Object.entries({origin:'21.1,-101.4',destination:'21.12,-101.5',driver:'Ana',departure_on:'2027-01-01'}))q('#cp-work-form').elements.namedItem(k).value=v;
 q('.rt-provider input').value='test-key';q('[data-calc]').click();await tick();
 assert.equal(q('[name=distance]').value,'10.2');
 q('.rt-host').value=host;q('.rt-connect .rt-secret').value=token;
 q('.rt-connect button').click();await tick();
 const select=q('.rt-device');select.selectedIndex=1;select.onchange();
 let data;
 w.sb.rpc=async(name,p)=>{assert.equal(name,'cp_work_intake');data=p.p_data;return {data:row}};
 q('#cp-work-form').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();
 assert.equal(data.details.tracker.id,2);assert.equal(data.details.itinerary.minutes,10);assert(!JSON.stringify(data).includes(token));
 row.details=data.details;w.CPFleet.follow([row],row);
 q('[data-update]').click();await tick();assert(q('.rt-live').textContent.includes('19 km/h'));assert(q('.rt-live').textContent.includes('Señal antigua'));
 w.CPFleet.reset();dom.window.close();console.log('ROUTES_OK · seis acciones, ruta, Traccar simulado y cierre de sesión');
})().catch(error=>{console.error(error);dom.window.close();process.exitCode=1});
