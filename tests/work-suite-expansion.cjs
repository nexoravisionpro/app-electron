'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const model=require('../work-suite-config.js');
const entries=model.modules,domain=require('../work-suite-domain.js');
assert.equal(entries.length,25,'22 módulos existentes + 3 nuevos');
assert.equal(new Set(entries.map(m=>m.kind)).size,25,'Claves únicas');
for(const kind of ['contratos','auditorias','capacitaciones']){
 const m=model.byKind[kind];assert(m&&m.group==='normal'&&m.permission,'Permiso por módulo');
 assert.equal(m.fields.length,6,`${kind}: seis datos operativos`);
 assert.equal(new Set(m.fields.map(f=>f.key)).size,6,`${kind}: campos sin duplicados`);
 assert.equal(domain.rules[kind].length,6,`${kind}: seis vistas accionables`);
}
const source=fs.readFileSync(path.join(__dirname,'..','work-suite.js'),'utf8');
for(const action of ['save-view','delete-view','select-visible','clear-selection','bulk-status','bulk-owner','dossier','events-csv'])assert(source.includes(`data-work-action="${action}"`),action+' debe ser visible');
const sql=fs.readFileSync(path.join(__dirname,'..','migrations','work_suite_25.sql'),'utf8');
for(const m of entries)assert(sql.includes(`'${m.kind}'`),m.kind+' debe estar permitido en la base de datos');
const records=[{id:'a',status:'pendiente',owner_name:'',details:{starts_on:'2026-12-01',ends_on:'2026-12-30',renewal:'Automática',amount:'1000',obligations:'Entrega'}}];
const reports=domain.reports('contratos',records,'2026-12-24');
assert(reports.find(r=>r.key==='vencen').ids.has('a'));
assert(reports.find(r=>r.key==='sin_responsable').ids.has('a'));
assert(!reports.find(r=>r.key==='sin_importe').ids.has('a'));
console.log('WORK_SUITE_EXPANSION_OK');
