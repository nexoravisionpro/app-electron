'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const model=require('../work-suite-config.js');
const entries=model.modules,domain=require('../work-suite-domain.js');
assert.equal(entries.length,32,'25 módulos existentes + 7 operativos');
assert.equal(new Set(entries.map(m=>m.kind)).size,32,'Claves únicas');
for(const kind of ['contratos','auditorias','capacitaciones']){
 const m=model.byKind[kind];assert(m&&m.group==='normal'&&m.permission,'Permiso por módulo');
 assert.equal(m.fields.length,6,`${kind}: seis datos operativos`);
 assert.equal(new Set(m.fields.map(f=>f.key)).size,6,`${kind}: campos sin duplicados`);
 assert.equal(domain.rules[kind].length,6,`${kind}: seis vistas accionables`);
}
const source=fs.readFileSync(path.join(__dirname,'..','work-suite.js'),'utf8');
for(const action of ['save-view','delete-view','select-visible','clear-selection','bulk-status','bulk-owner','dossier','events-csv'])assert(source.includes(`data-work-action="${action}"`),action+' debe ser visible');
const sql=fs.readFileSync(path.join(__dirname,'..','migrations','work_suite_25.sql'),'utf8');
for(const m of entries.slice(0,25))assert(sql.includes(`'${m.kind}'`),m.kind+' debe estar permitido en la base de datos');
const newSql=fs.readFileSync(path.join(__dirname,'..','migrations','work_suite_32.sql'),'utf8');
const seven=entries.slice(25);
assert.equal(seven.length,7);
for(const m of seven){
 assert.equal(m.group,'normal');
 assert.equal(m.fields.length,8,`${m.kind}: ocho operaciones`);
 assert.equal(new Set(m.fields.map(f=>f.key)).size,8);
 assert(newSql.includes(`when '${m.kind}'`),`${m.kind}: pasos controlados en servidor`);
 for(const f of m.fields)assert(newSql.includes(`'${f.key}'`),`${m.kind}: ${f.key}`);
}
assert(source.includes("sb.rpc('cp_work_step'"),'Cada paso debe guardarse en la base de datos');
const records=[{id:'a',status:'pendiente',owner_name:'',details:{starts_on:'2026-12-01',ends_on:'2026-12-30',renewal:'Automática',amount:'1000',obligations:'Entrega'}}];
const reports=domain.reports('contratos',records,'2026-12-24');
assert(reports.find(r=>r.key==='vencen').ids.has('a'));
assert(reports.find(r=>r.key==='sin_responsable').ids.has('a'));
assert(!reports.find(r=>r.key==='sin_importe').ids.has('a'));
console.log('WORK_SUITE_EXPANSION_OK');
