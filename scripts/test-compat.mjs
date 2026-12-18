import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import worker from '../worker/index.js';
const source=fs.readFileSync('site/compat.js','utf8');
function browser({modern=false,basic=false,nativeDetails=false,primaryStyle=false}={}){
 class El{constructor(){this.attrs={};this.className='';this.handlers={};this.children=[];this.textContent=''}setAttribute(k,v){this.attrs[k]=v}getAttribute(k){return this.attrs[k]??null}removeAttribute(k){delete this.attrs[k]}addEventListener(k,fn){this.handlers[k]=fn}appendChild(el){this.children.push(el)}focus(){this.focused=true}}
 const root=new El(),head=new El(),details=new El(),summary=new El();summary.parentNode=details;
 const form=new El(),note=new El(),submit=new El(),status=new El(),menu=new El(),nav=new El(),primary=new El();primary.setAttribute('href',basic?'/legacy.css?v=15':'/style.css?v=14');
 form.elements={};for(const key of ['parent','email','service','privacy','child','age','phone','start','message','website']){const e=new El();e.value='';form.elements[key]=e}
 form.elements.start.type='text';
 const d={documentElement:root,head,readyState:'complete',createElement(tag){const el=new El();if(tag==='details'&&nativeDetails)el.open=false;return el},getElementsByTagName(tag){return tag==='summary'?[summary]:[]},getElementById(id){return {'enquiry-form':form,'preview-note':note,submit,'form-status':status,'menu-toggle':menu,'nav-links':nav,'site-css':primaryStyle?primary:null}[id]||null}};
 const w={location:{search:basic?'?view=basic':'',href:'/'},...(modern?{CSS:{supports:()=>true},Promise,fetch:()=>{},FormData:class{},Element:class{closest(){}},HTMLFormElement:class{reportValidity(){}},requestAnimationFrame:()=>{},matchMedia:()=>{}}:{})};
 vm.runInNewContext(source,{window:w,document:d,Object});
 return {w,root,head,form,note,submit,status,details,summary,menu,nav,primary};
}
const old=browser();assert.equal(old.root.attrs['data-compat'],'basic');assert.equal(old.head.children[0].href,'/legacy.css?v=15');assert.equal(old.submit.disabled,false);
assert.equal(old.summary.attrs['aria-expanded'],'false');assert(old.details.className.includes('legacy-closed'));old.summary.handlers.keydown({keyCode:13,preventDefault(){}});assert.equal(old.summary.attrs['aria-expanded'],'true');assert(!old.details.className.includes('legacy-closed'));
const event={preventDefault(){this.prevented=true}};old.form.handlers.submit(event);assert(event.prevented);assert(old.form.elements.parent.focused);assert.equal(old.w.location.href,'/');
old.form.elements.parent.value='Example Parent';old.form.elements.email.value='parent@example.test';old.form.elements.service.value='General enquiry';old.form.elements.privacy.checked=true;
old.form.handlers.submit(event);assert(old.w.location.href.startsWith('mailto:info@fun-learning.org.uk?'));assert(old.status.textContent.includes('Nothing has been sent'));
const current=browser({modern:true});assert.equal(current.head.children[0].src,'/app.js?v=14');assert.equal(current.root.attrs['data-compat'],undefined);
current.head.children[0].onerror();assert.equal(current.root.attrs['data-compat'],'basic');
const automatic=browser({primaryStyle:true});assert.equal(automatic.primary.getAttribute('href'),'/legacy.css?v=15');assert.equal(automatic.head.children.length,0);assert(automatic.root.className.includes('legacy-nav-ready'));automatic.menu.handlers.click();assert.equal(automatic.menu.getAttribute('aria-expanded'),'true');assert(automatic.nav.className.includes('open'));automatic.menu.handlers.click();assert.equal(automatic.menu.getAttribute('aria-expanded'),'false');assert(!automatic.nav.className.includes('open'));
const basic=browser({modern:true,basic:true,nativeDetails:true,primaryStyle:true});assert.equal(basic.head.children.length,0);assert.equal(basic.root.attrs['data-compat'],'basic');assert(!basic.summary.handlers.click);
const base='https://fun-learning.org.uk';
for(const [path,type] of [['/compat.js','text/javascript'],['/legacy.css','text/css'],['/assets/logo.png','image/png'],['/assets/playroom.jpg','image/jpeg']]){
 const response=await worker.fetch(new Request(base+path),{});assert.equal(response.status,200);assert(response.headers.get('content-type').startsWith(type));
}
for(const path of ['/','/privacy-policy','/cookie-policy','/accessibility','/terms-of-use','/safeguarding','/legal-notice','/sitemap']){
 const html=await(await worker.fetch(new Request(base+path),{})).text();
 const simple=await(await worker.fetch(new Request(base+path+'?view=basic'),{})).text();
 assert(simple.includes('id="site-css" href="/legacy.css?v=15"'));assert(!simple.includes('/style.css?v=14'));assert(!simple.includes('/app.js?v=14'));assert(html.includes('id="site-css" href="/style.css?v=14"'));assert(html.includes('/app.js?v=14'));
 assert(!html.includes('motion-toggle'));assert(html.includes('/compat.js?v=15'));assert(html.includes('<noscript><link rel="stylesheet" href="/legacy.css?v=15">'));assert(html.includes('<picture><source srcset="/assets/logo.webp" type="image/webp"><img class="logo-static" src="/assets/logo.png"'));
}
console.log('Compatibility checks: legacy engine, script-load error, simplified view, keyboard disclosure, local draft validation, alternate image formats, no-JS CSS and all page templates passed.');

const missing=await worker.fetch(new Request(base+'/qa-mobile?view=basic'),{});assert.equal(missing.status,404);assert((await missing.text()).includes('id="site-css" href="/legacy.css?v=15"'));assert.equal(missing.headers.get('x-frame-options'),'DENY');assert(missing.headers.get('content-security-policy').includes("frame-ancestors 'none'"));
