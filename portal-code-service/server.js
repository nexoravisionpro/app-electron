'use strict';
const http=require('node:http');
const {randomUUID}=require('node:crypto');
const repo=process.env.GITHUB_REPO||'nexoravisionpro/app-electron';
const branch=process.env.GITHUB_BASE_BRANCH||'main';
const supabase=process.env.SUPABASE_URL||'https://ydenhtnlsqhgpludesrr.supabase.co';
const anon=process.env.SUPABASE_ANON_KEY||'';
const token=process.env.GITHUB_TOKEN||'';
const files=new Set(['Facture01.html','main.js','preload.cjs','operations.js','operations.css','management.js','management.css','planning.js','planning.css','insights.js','insights_service.css','service_center.js','decision-engine.js','decision_center.js','decision.css','advanced-engine.js','advanced-workspaces.js','advanced.css','work-suite-config.js','work-suite.js','work-suite.css','inventory-suite-model.js','inventory-suite.js','inventory-suite.css','portal-sync.js','business-math.js','business-pdf.cjs']);
const origins=new Set((process.env.ALLOWED_ORIGINS||'null,http://localhost:8000,http://127.0.0.1:8000').split(',').map(s=>s.trim()).filter(Boolean));
function fail(message,status=400){const e=new Error(message);e.status=status;throw e}
async function json(res,status,body){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(body))}
async function fetchJSON(url,options={}){const r=await fetch(url,options);const text=await r.text();let data;try{data=JSON.parse(text)}catch{data={message:'Respuesta externa inválida'}}if(!r.ok)fail(data.message||`Servicio externo: ${r.status}`,r.status===401?401:502);return data}
async function authorize(req,org){const bearer=req.headers.authorization||'';if(!/^Bearer [A-Za-z0-9._-]+$/.test(bearer)||!anon)fail('Inicia sesión en Core Point Control',401);
 const headers={apikey:anon,authorization:bearer};const user=await fetchJSON(supabase+'/auth/v1/user',{headers});if(!user?.id)fail('Sesión no válida',401);
 const id=String(org||'');if(!/^[0-9a-f-]{36}$/i.test(id))fail('Selecciona un negocio');
 const rows=await fetchJSON(supabase+'/rest/v1/cp_portal_orgs?id=eq.'+encodeURIComponent(id)+'&owner_user_id=eq.'+encodeURIComponent(user.id)+'&select=id',{headers});
 if(!Array.isArray(rows)||!rows.length)fail('Solo el propietario puede proponer cambios de código',403);return user}
function gh(path,method='GET',body){if(!token&&method!=='GET')fail('Configura GITHUB_TOKEN en el servidor de propuestas',503);return fetchJSON('https://api.github.com/repos/'+repo+'/'+path,{method,headers:{...(token?{authorization:'Bearer '+token}:{}),accept:'application/vnd.github+json','x-github-api-version':'2022-11-28','user-agent':'corepoint-control','content-type':'application/json'},body:body?JSON.stringify(body):undefined})}
async function source(path){if(!files.has(path))fail('Archivo fuera de la lista permitida');const metadata=await gh('contents/'+encodeURIComponent(path)+'?ref='+encodeURIComponent(branch));if(!metadata?.sha)fail('Archivo no disponible',404);
 const blob=metadata.content&&metadata.encoding==='base64'?metadata:await gh('git/blobs/'+metadata.sha);if(blob.encoding!=='base64')fail('Formato de archivo no disponible',502);
 const content=Buffer.from(blob.content.replace(/\s/g,''),'base64').toString('utf8');if(content.length>2500000)fail('Archivo demasiado grande',413);return {path,sha:metadata.sha,content}}
async function propose(body,user){const {path,content,sha,reason}=body;if(!files.has(path)||typeof content!=='string'||content.length>2500000||content.length<2||!/^[a-f0-9]{40}$/.test(sha||'')||typeof reason!=='string'||reason.trim().length<10||reason.length>160)fail('Completa el archivo y el motivo');
 const current=await source(path);if(current.sha!==sha)fail('El archivo cambió en GitHub. Vuelve a cargarlo antes de proponer.',409);if(current.content===content)fail('No hay cambios que proponer');
 const ref=await gh('git/ref/heads/'+encodeURIComponent(branch));const name='corepoint-control/'+randomUUID();await gh('git/refs','POST',{ref:'refs/heads/'+name,sha:ref.object.sha});
 await gh('contents/'+encodeURIComponent(path),'PUT',{message:'Propuesta Control: '+reason.trim(),content:Buffer.from(content,'utf8').toString('base64'),sha,branch:name});
 const pr=await gh('pulls','POST',{title:'Core Point Control: '+reason.trim(),head:name,base:branch,body:`Propuesta creada desde Core Point Control.\n\nArchivo: ${path}\nSolicitante: ${user.email||user.id}\nMotivo: ${reason.trim()}\n\nRevisar código, pruebas y seguridad antes de fusionar. No desplegar automáticamente a equipos de clientes.`});return {url:pr.html_url,number:pr.number,branch:name}}
const server=http.createServer(async(req,res)=>{try{const origin=req.headers.origin;if(origin){if(!origins.has(origin))return json(res,403,{error:'Origen no autorizado'});res.setHeader('access-control-allow-origin',origin);res.setHeader('vary','Origin');res.setHeader('access-control-allow-headers','authorization,content-type');res.setHeader('access-control-allow-methods','GET,POST,OPTIONS')}
 if(req.method==='OPTIONS')return json(res,204,{});if(req.url==='/healthz')return json(res,200,{ok:true,codeProposalsConfigured:!!token});const url=new URL(req.url,'http://localhost');if(url.pathname!=='/source'&&url.pathname!=='/proposals')return json(res,404,{error:'Ruta no disponible'});
 let body={};if(req.method==='POST'){let chunks=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>3500000)fail('Solicitud demasiado grande',413);chunks.push(chunk)}try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{fail('JSON inválido')}}
 const org=req.method==='GET'?url.searchParams.get('org'):body.org;const user=await authorize(req,org);
 if(req.method==='GET'&&url.pathname==='/source')return json(res,200,await source(url.searchParams.get('path')));
 if(req.method==='POST'&&url.pathname==='/proposals')return json(res,201,await propose(body,user));return json(res,405,{error:'Método no permitido'});
 }catch(e){console.error('Core Point Control:',e.status||500,e.message);json(res,e.status||500,{error:e.message||'Error interno'})}});
if(require.main===module)server.listen(Number(process.env.PORT)||10000,'0.0.0.0');
module.exports={server,files};
