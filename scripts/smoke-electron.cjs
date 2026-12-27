const {app}=require('electron'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'..'),archive=fs.readFileSync(path.join(root,'packaged-app-path.txt'),'utf8').trim(),targetArch=process.env.COREPOINT_ARTIFACT_ARCH||process.arch;
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'corepoint-ci-')));app.disableHardwareAcceleration();
let ended=false;const errors=[];
function finish(code,info){if(ended)return;ended=true;try{fs.mkdirSync(path.join(root,'dist'),{recursive:true});fs.writeFileSync(path.join(root,'dist','smoke-result-'+process.platform+'-'+targetArch+'.json'),JSON.stringify({exitCode:code,targetArch,hostArch:process.arch,nativeLaunchTested:targetArch===process.arch,...info},null,2));}catch(_){}console.log(JSON.stringify(info));app.exit(code)}
setTimeout(()=>finish(1,{error:'Tiempo de arranque excedido'}),120000).unref();
app.on('browser-window-created',(_,win)=>{
 win.hide();
 win.webContents.on('render-process-gone',(_,details)=>finish(1,{error:'Renderer terminó',reason:details.reason}));
 win.webContents.on('console-message',(event,_level,message)=>{const text=event.message||message||'';if(/Uncaught|SyntaxError|ReferenceError|TypeError/.test(text))errors.push(text)});
 win.webContents.once('did-finish-load',async()=>{
  try{
   await new Promise(resolve=>setTimeout(resolve,1500));
   // La vista de acceso debe existir y quedar destapada sin depender de una CDN.
   await new Promise(resolve=>setTimeout(resolve,4200));
   win.showInactive();
   const loginSurface=await win.webContents.executeJavaScript(`(()=>{const e=document.getElementById('login-overlay'),r=e?.getBoundingClientRect(),hit=document.elementFromPoint(innerWidth/2,innerHeight/2);return {visible:!!e&&!e.classList.contains('hidden')&&getComputedStyle(e).display!=='none',width:r?.width||0,height:r?.height||0,uncovered:!!hit&&e.contains(hit),email:!!document.getElementById('login-email'),access:typeof window.doLogin==='function',supabase:typeof window.supabase?.createClient==='function',keyboard:!!document.getElementById('cp-keyboard-trigger'),remoteScripts:[...document.scripts].filter(s=>/^https?:/.test(s.src)).length}})()`);
   if(!loginSurface.visible||loginSurface.width<300||loginSurface.height<100||!loginSurface.uncovered||!loginSurface.email||!loginSurface.access||!loginSurface.supabase||!loginSurface.keyboard||loginSurface.remoteScripts){return finish(1,{error:'La pantalla de acceso no apareció al iniciar',loginSurface,errors});}
   fs.writeFileSync(path.join(root,'dist','login-visible.png'),(await win.webContents.capturePage()).toPNG());
   const state=await win.webContents.executeJavaScript(`({telegram:!!document.getElementById('cp-open-telegram'),crm:typeof window.cpLoadCRM==='function',sessionReset:typeof window.cpResetCRM==='function',auth:typeof window.sb?.auth?.signInWithPassword==='function',login:!!document.getElementById('login-overlay'),calls:!!document.getElementById('crm-call-form'),campaigns:!!document.getElementById('crm-campaign-form'),unauthenticated:!window._currentUserId,employeeDetails:!!document.getElementById('ops-emp-code'),quoteItems:!!document.getElementById('ops-cot-lines'),appointmentCalendar:!!document.getElementById('ops-calendar'),expensePayments:!!document.getElementById('ops-gasto-state'),reportFilters:!!document.getElementById('ops-report-from'),decisions:!!document.getElementById('cp-open-decisions')&&Object.keys(window.CPDecision?.definitions||{}).length===13,advanced:Object.keys(window.CPAdvanced?.definitions||{}).length>=15&&document.querySelectorAll('[data-advanced-open]').length===Object.keys(window.CPAdvanced.definitions).length,workSuite:window.CPWorkSuite?.modules.length>=25&&document.querySelectorAll('[data-work-kind]').length===window.CPWorkSuite.modules.length&&!!document.getElementById('view-work-suite'),inventorySeven:window.CPInventorySeven?.tabs.length===7&&document.querySelectorAll('[data-inv7-tab]').length===7&&!!document.getElementById('cp-inv7'),management:!!document.getElementById('view-gestion'),managementTabs:!!document.getElementById('mgmt-tabs'),managementForms:!!document.getElementById('mgmt-form'),managementRetry:typeof window.cpManagementRetry==='function',pdfBridge:typeof window.cpDocuments?.savePdf==='function'})`);
   if(errors.length||Object.values(state).some(v=>!v)){
    const diagnostics=await win.webContents.executeJavaScript(`({advancedModel:Object.keys(window.CPAdvanced?.definitions||{}).length,advancedButtons:document.querySelectorAll('[data-advanced-open]').length,workModels:window.CPWorkSuite?.modules.length||0,workButtons:document.querySelectorAll('[data-work-kind]').length,workView:!!document.getElementById('view-work-suite'),inventoryTabs:window.CPInventorySeven?.tabs.length||0,inventoryButtons:document.querySelectorAll('[data-inv7-tab]').length,inventoryPanel:!!document.getElementById('cp-inv7')})`);
    return finish(1,{error:'Falló el arranque del paquete',state,diagnostics,errors});
   }
   const {dialog}=require('electron'),saveOriginal=dialog.showSaveDialog,pdfPath=path.join(app.getPath('userData'),'documento-ci.pdf');
   let documentResult;
   try{dialog.showSaveDialog=async()=>({canceled:false,filePath:pdfPath});documentResult=await win.webContents.executeJavaScript(`window.cpDocuments.savePdf({kind:'quote',business:{name:'Prueba de empaquetado'},quote:{id:'QA',cliente:'Cliente de prueba',concepto:'Prueba local sin cobro',monto:116,details:{items:[{description:'Servicio',qty:1,price:100}],discount:0,tax:16}}})`);}
   finally{dialog.showSaveDialog=saveOriginal;}
   if(!documentResult?.saved)throw Error('Falló el puente de guardado del PDF: '+JSON.stringify(documentResult));
   const pdf=fs.readFileSync(pdfPath);fs.unlinkSync(pdfPath);
   if(!pdf.subarray(0,4).equals(Buffer.from('%PDF')))throw Error('El PDF empaquetado no es válido');
   const navigation=await require('./check-navigation.cjs').checkNavigation(win,path.join(root,'dist'));
   if(errors.length)throw Error('Errores al navegar: '+errors.join(' | '));
   const report={startupPassed:true,targetArch,hostArch:process.arch,nativeLaunchTested:targetArch===process.arch,state,pdfGenerated:true,pdfBytes:pdf.length,navigation,scope:targetArch===process.arch?'Arranque nativo, PDF y navegación visible del código empaquetado con datos sintéticos.':'Código empaquetado probado en host Intel, PDF y navegación visibles. No se inició el binario ARM de forma nativa.'};
   fs.writeFileSync(path.join(root,'dist','arranque-'+process.platform+'-'+targetArch+'.json'),JSON.stringify(report,null,2));finish(0,report);
  }catch(error){finish(1,{error:String(error),stack:error.stack,rendererErrors:errors})}
 });
});
require(path.join(archive,'main.js'));
