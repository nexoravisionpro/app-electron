const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),pkg=require('../package.json');
assert.equal(pkg.main,'main.js');
assert.equal(pkg.build.appId,'com.nexoravisionpro.corepoint');
const html=fs.readFileSync(path.join(root,'Facture01.html'),'utf8');
for(const marker of ['window.cpLoadCRM','cp_crm_contacts','cp_crm_calls','cp_crm_campaigns','id="login-overlay"','id="view-crm"'])assert(html.includes(marker),marker);
assert(!html.includes('window.cpDesignPreview=true'),'No empaquetar vista ficticia');
let scripts=0;
for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
 if(/\bsrc\s*=|\btype\s*=\s*["'](?:application\/ld\+json|application\/json)/i.test(match[1]))continue;
 new vm.Script(match[2],{filename:'Facture01-inline-'+(++scripts)});
}
new vm.Script(fs.readFileSync(path.join(root,'main.js'),'utf8'),{filename:'main.js'});
for(const file of ['preload.cjs','operations.js','business-math.js','business-pdf.cjs','management.js','planning.js','insights.js','service_center.js','decision-engine.js','decision_center.js','advanced-engine.js','advanced-workspaces.js','work-suite-config.js','work-suite-domain.js','work-suite-forms.js','work-suite.js','inventory-suite-model.js','inventory-suite.js','commercial.js','routes.js','route-service.cjs','portal-sync.js','keyboard.js'])new vm.Script(fs.readFileSync(path.join(root,file),'utf8'),{filename:file});
for(const file of ['preload.cjs','operations.js','operations.css','business-math.js','business-pdf.cjs','management.js','management.css','planning.js','planning.css','insights.js','service_center.js','insights_service.css','decision-engine.js','decision_center.js','decision.css','advanced-engine.js','advanced-workspaces.js','advanced.css','work-suite-config.js','work-suite-domain.js','work-suite-forms.js','work-suite.js','work-suite.css','inventory-suite-model.js','inventory-suite.js','inventory-suite.css','commercial.js','routes.js','route-service.cjs','portal-sync.js'])assert(pkg.build.files.includes(file),'Incluir '+file+' en el instalador');
for(const file of ['decision-engine.js','decision_center.js','advanced-engine.js','advanced-workspaces.js','work-suite-config.js','work-suite-domain.js','work-suite-forms.js','work-suite.js','inventory-suite-model.js','inventory-suite.js'])assert(fs.readFileSync(path.join(root,'insights.js'),'utf8').includes(file),'Cargar '+file+' mediante insights.js');
assert(html.includes('src="portal-sync.js"'),'Cargar la conexión de la consola');
for(const file of ['xlsx.full.min.js','JsBarcode.all.min.js','html2canvas.min.js','chart.umd.js','supabase.js'])assert(fs.existsSync(path.join(root,'vendor',file))&&pkg.build.files.includes('vendor/*'),'Empaquetar '+file);
assert(!/<script\b[^>]*src=["']https?:/i.test(html),'El arranque no debe depender de scripts remotos');
assert(html.includes('src="vendor/supabase.js"')&&html.includes('src="keyboard.js"')&&pkg.build.files.includes('keyboard.js')&&pkg.build.files.includes('keyboard.css'),'Acceso y navegación local en el instalador');
assert(html.includes('src="planning.js"')&&html.includes('href="planning.css"'),'Cargar planeación en la interfaz');
assert(scripts>0);console.log('SOURCE_OK '+JSON.stringify({version:pkg.version,scripts}));
