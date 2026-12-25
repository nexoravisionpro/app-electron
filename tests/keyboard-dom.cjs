'use strict';
let JSDOM;try{({JSDOM}=require('jsdom'))}catch(_){({JSDOM}=require(process.env.JSDOM_PATH||'/tmp/cp-ops-tests/node_modules/jsdom'))}
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dom=new JSDOM(`<!doctype html><html><body>
<div id="login-overlay" class="hidden"><input id="login-email"><input id="login-password"><button id="login-btn">Entrar</button></div>
<div id="cp-operator-overlay"></div><div id="section-pass-overlay" style="display:none"></div>
<nav id="sidebar-nav"><button id="sb-operacion" class="sidebar-btn active" title="Nueva operación">Inicio</button><button id="sb-inventario" class="sidebar-btn" title="Inventario">Inventario</button></nav>
<main class="app-content"><section id="view-operacion" class="view active"><h1>Inicio</h1><input type="search" id="pos-search"><button id="new-sale">Nueva venta</button></section><section id="view-inventario" class="view"><h1>Inventario</h1><button id="stock-new">Nuevo lote</button></section></main>
</body></html>`,{url:'https://corepoint.test',runScripts:'outside-only',pretendToBeVisual:true});
const {window}=dom;window.HTMLElement.prototype.getClientRects=function(){return this.closest('[hidden]')?[]:[{width:100,height:20}]};
window.HTMLElement.prototype.scrollIntoView=function(){};
window.document.getElementById('sb-inventario').onclick=()=>{window.document.querySelector('.view.active').classList.remove('active');window.document.getElementById('view-inventario').classList.add('active');window.document.querySelector('.sidebar-btn.active').classList.remove('active');window.document.getElementById('sb-inventario').classList.add('active')};
window.document.getElementById('sb-operacion').onclick=()=>{window.document.querySelector('.view.active').classList.remove('active');window.document.getElementById('view-operacion').classList.add('active');window.document.querySelector('.sidebar-btn.active').classList.remove('active');window.document.getElementById('sb-operacion').classList.add('active')};
window.eval(fs.readFileSync(path.join(__dirname,'../keyboard.js'),'utf8'));
window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
const $=id=>window.document.getElementById(id),key=(target,value,options={})=>target.dispatchEvent(new window.KeyboardEvent('keydown',{key:value,bubbles:true,cancelable:true,...options}));
assert($('cp-keyboard-trigger'),'El acceso de teclado debe aparecer');
key(window.document,'k',{ctrlKey:true});assert.equal($('cp-keyboard-palette').hidden,false);
$('cp-keyboard-search').value='inventario';$('cp-keyboard-search').dispatchEvent(new window.Event('input',{bubbles:true}));
assert($('cp-keyboard-results').textContent.includes('Inventario'));
key($('cp-keyboard-search'),'Enter');assert.equal($('cp-keyboard-palette').hidden,true);assert($('view-inventario').classList.contains('active'));
key(window.document,'f',{ctrlKey:true,shiftKey:true});assert(JSON.parse(window.localStorage.getItem('cp_keyboard_favorites:local')).includes('sb-inventario'));
key(window.document,'b',{ctrlKey:true,shiftKey:true});assert.equal(window.document.activeElement,$('cp-keyboard-search'),'Sin buscador se abre la paleta');
key(window.document,'Escape');assert.equal($('cp-keyboard-palette').hidden,true);
$('login-overlay').classList.remove('hidden');$('login-btn').focus();key($('login-btn'),'Tab');assert.equal(window.document.activeElement,$('login-email'),'El diálogo de acceso retiene Tab');
key(window.document,'k',{ctrlKey:true});assert.equal($('cp-keyboard-palette').hidden,true,'No se abre la paleta encima del acceso');
$('login-overlay').classList.add('hidden');$('sb-inventario').focus();key(window.document,'?');assert.equal($('cp-keyboard-help').hidden,false);key(window.document,'Escape');assert.equal($('cp-keyboard-help').hidden,true);
console.log('KEYBOARD_DOM_OK');
