/* Seis consultas accionables para cada área nueva. Sin efectos sobre los registros. */
((root,factory)=>{const api=factory();root.CPWorkDomain=api;if(typeof module==='object'&&module.exports)module.exports=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 const date=x=>String(x||'').slice(0,10);
 const active=r=>!['terminado','cancelado'].includes(r.status);
 const within=(value,today,days=30)=>{const d=date(value),from=Date.parse(today+'T12:00:00Z'),to=Date.parse(d+'T12:00:00Z');return d&&Number.isFinite(to)&&to>=from&&to<=from+days*86400000};
 const rules={
  contratos:[
   ['vencen','Vencen en 30 días','Prioriza renovaciones antes de perder vigencia.',(r,t)=>active(r)&&within(r.details?.ends_on,t)],
   ['vigentes','Vigentes','Contratos dentro de su periodo acordado.',(r,t)=>date(r.details?.starts_on)<=t&&date(r.details?.ends_on)>=t],
   ['renovacion','Renovación automática','Comprueba condiciones antes de la prórroga.',r=>r.details?.renewal==='Automática'],
   ['sin_responsable','Sin responsable','Asigna una persona de seguimiento.',r=>!r.owner_name?.trim()],
   ['sin_importe','Sin importe','Completa el valor comercial del expediente.',r=>!Number(r.details?.amount)],
   ['obligaciones','Obligaciones abiertas','Revisa compromisos que siguen en curso.',r=>active(r)&&!!r.details?.obligations?.trim()]
  ],
  auditorias:[
   ['vencidas','Verificaciones vencidas','Reprograma o concluye la revisión.',(r,t)=>active(r)&&date(r.details?.verified_on)&&date(r.details.verified_on)<t],
   ['criticos','Hallazgos graves','Atiende severidades alta y crítica.',r=>['Alta','Crítica'].includes(r.details?.severity)],
   ['sin_accion','Sin acción correctiva','Hallazgos sin medida definida.',r=>!!r.details?.finding?.trim()&&!r.details?.corrective?.trim()],
   ['sin_hallazgo','Sin evidencia de revisión','Completa hallazgo o evidencia en el expediente.',r=>!r.details?.finding?.trim()],
   ['proximas','Verificación próxima','Fechas comprometidas dentro de 30 días.',(r,t)=>active(r)&&within(r.details?.verified_on,t)],
   ['cerradas','Auditorías cerradas','Consulta cierres y su historial.',r=>r.status==='terminado']
  ],
  capacitaciones:[
   ['proximas','Sesiones próximas','Coordina las sesiones de los próximos 30 días.',(r,t)=>active(r)&&within(r.details?.scheduled_on,t)],
   ['atrasadas','Sesiones atrasadas','Reprograma o confirma su realización.',(r,t)=>active(r)&&date(r.details?.scheduled_on)&&date(r.details.scheduled_on)<t],
   ['sin_instructor','Sin instructor','Asigna a quien impartirá la capacitación.',r=>!r.details?.instructor?.trim()],
   ['sin_evaluacion','Evaluación pendiente','Documenta el resultado de la sesión.',r=>!r.details?.assessment?.trim()],
   ['sin_constancia','Sin constancia','Completa evidencia de sesiones finalizadas.',r=>r.status==='terminado'&&!r.details?.evidence?.trim()],
   ['finalizadas','Sesiones finalizadas','Consulta resultados y constancias.',r=>r.status==='terminado']
  ]
 };
 const reports=(kind,records,today)=> (rules[kind]||[]).map(([key,title,description,matches])=>({key,title,description,ids:new Set(records.filter(r=>matches(r,today)).map(r=>r.id))}));
 return {rules,reports};
});
