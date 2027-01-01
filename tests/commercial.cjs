'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
let JSDOM;try{({JSDOM}=require('jsdom'))}catch(_){({JSDOM}=require(process.env.JSDOM_PATH||'/tmp/cp-ops-tests/node_modules/jsdom'))}
const read=f=>fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8');
const html=read('Facture01.html'),main=read('main.js');
assert(!html.includes('|| PIN_ADMIN')&&!html.includes('const PIN_ADMIN'));
assert(main.includes('nodeIntegration: false')&&main.includes('contextIsolation: true')&&main.includes('sandbox: true'));
assert(html.includes('src="commercial.js"'));
for(const file of ['Facture01.html','work-suite.js','advanced-workspaces.js','planning.js'])assert(!/\bprompt\(/.test(read(file)),file);
const dom=new JSDOM('<body><div id="view-config"><div class="config-layout"></div></div><div id="cp-operator-overlay"></div></body>',{runScripts:'outside-only'});
const w=dom.window,$=id=>w.document.getElementById(id);
let role='owner',output=null,foreign=false;
Object.assign(w,{_currentUserId:'abc',_cfgNegocio:{pin:'secret',nombreNegocio:'Prueba'},cpEnterpriseStatus:()=>({actor:{role},operators:1}),confirm:()=>true,fechaHoy:()=>'',descargarArchivo:data=>output=JSON.parse(data)});
w.sb={rpc:async()=>({data:{today:'2027-01-01',plan:{business:'Prueba',paid_until:'2027-01-30',modality:'mensual'}}}),from:()=>({select(){return this},eq(k,v){assert.equal(k,'user_id');assert.equal(v,'abc');return this},order(){return this},limit(){return this},gt(){this.done=true;return this},then(fn){return fn({data:this.done?[]:[{id:1,user_id:foreign?'other':'abc',password:'secret'}]})}})};
w.eval(read('commercial.js'));
(async()=>{
 await w.cpRefreshService();
 assert($('cp-service-info').textContent.includes('30/01/2027'));
 assert(!('pin' in w.cpSafePreferences(w._cfgNegocio)));
 const btn=$('cp-start-export');
 await btn.onclick();
 assert(output.tablas.tickets.length===1&&Object.keys(output.tablas).length===42);
 assert(!JSON.stringify(output).includes('secret'));
 output=null;foreign=true;await btn.onclick();assert.equal(output,null);
 role='cashier';foreign=false;await btn.onclick();assert.equal(output,null);
 w.cpClearService();assert($('cp-launch').hidden);assert.equal($('cp-service-info').textContent,'');
 console.log('COMMERCIAL_OK · permisos, diagnóstico, vigencia y exportación aislada');
 dom.window.close();
})().catch(e=>{console.error(e);process.exitCode=1});
