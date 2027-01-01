'use strict';
function server(value){
 const u=new URL(value);
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error('Escribe la raíz HTTPS del servidor Traccar, sin rutas ni usuario.');
 return u.origin;
}
function deviceList(rows){
 return rows.filter(d=>Number.isSafeInteger(d.id)&&d.id>0&&!d.disabled).map(d=>({id:d.id,name:String(d.name||d.id).slice(0,100)}));
}
function location(rows,id){
 const row=rows.filter(p=>p.deviceId===id&&p.valid===true&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180&&Number.isFinite(Date.parse(p.fixTime))).sort((a,b)=>Date.parse(b.fixTime)-Date.parse(a.fixTime))[0];
 if(!row)throw Error('Sin posición GPS válida para esta unidad.');
 return {lat:row.latitude,lon:row.longitude,at:row.fixTime,kmh:Number.isFinite(row.speed)?Math.round(row.speed*1.852):null};
}
async function traccar({host,token,id},request=fetch){
 if(typeof token!=='string'||!/^[^\s]{8,4096}$/.test(token))throw Error('Revisa el token de Traccar.');
 const base=server(host);
 if(id!=null&&(!Number.isSafeInteger(id)||id<1))throw Error('Selecciona un dispositivo válido.');
 const url=base+(id==null?'/api/devices':'/api/positions');
 const response=await request(url,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error(response.status===401||response.status===403?'Traccar rechazó el token o los permisos.':'No se pudo consultar Traccar.');
 const rows=await response.json();
 if(!Array.isArray(rows))throw Error('Respuesta de Traccar no válida.');
 return id==null?deviceList(rows):location(rows,id);
}
function external(url){
 if(typeof url!=='string'||url.length>8000||/[\r\n]/.test(url))return false;
 return /^mailto:[^?&\s]+(\?.*)?$/i.test(url)||/^https:\/\/wa\.me\/\d{10,15}(\?text=.*)?$/.test(url)||
 /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&origin=/.test(url)||
 ['https://www.openstreetmap.org/copyright','https://www.geoapify.com/','https://myprojects.geoapify.com/','https://www.traccar.org/client/'].includes(url);
}
module.exports={traccar,external};
