// Behavioural regression using minimal DOM stubs. Not a browser or visual benchmark.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
let reads=0, nextId=1, legacyThemeCleared=false,created=0,decorativeAnimations=0;
const listeners=new Map(),frames=new Map();
class Node {
  constructor(rect={left:0,top:0,width:500,height:500}){this._rect=rect;this.children=[];this.dataset={};this.attrs={};this.style={removeProperty:k=>delete this.style[k],setProperty:(k,v)=>this.style[k]=v};this.handlers={};this.classList={s:new Set(),add:k=>this.classList.s.add(k),remove:k=>this.classList.s.delete(k),contains:k=>this.classList.s.has(k),toggle:(k,v)=>v?this.classList.s.add(k):this.classList.s.delete(k)};}
  getBoundingClientRect(){reads++;return {...this._rect,bottom:this._rect.top+this._rect.height}}
  addEventListener(k,fn){this.handlers[k]=fn}
  setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}
  querySelector(){return null}querySelectorAll(){return []}
  dispatchEvent(e){this.dispatched=e.type}
  append(el){this.children.push(el)}
  animate(frames,options){decorativeAnimations++;return {frames,options,cancel(){this.cancelled=true}}}
}
const root=new Node();root.scrollHeight=3000;
const revealed=new Node({top:1100,width:400,height:250});
let revealIO;
class Observer{constructor(cb){this.cb=cb;this.targets=[];revealIO=this}observe(el){this.targets.push(el)}disconnect(){this.targets=[]}}
const menu=new Node(),links=new Node(),select=new Node(),progress=new Node(),hero=new Node({top:0,width:800,height:600}),layer=new Node(),care=new Node({top:1100,width:800,height:450}),careLink=new Node();
layer.dataset.parallax='0.12';hero.querySelectorAll=()=>[layer];care.id='care';careLink.hash='#care';careLink.textContent='Our childcare';links.querySelectorAll=()=>[careLink];
const body=new Node();
const doc={
  documentElement:root,body,createElement(){created++;return new Node()},
  getElementById:id=>({'menu-toggle':menu,'nav-links':links,'service':select,'care':care}[id]??null),
  querySelector:s=>s==='.reading-progress span'?progress:null,
  querySelectorAll:s=>s==='.motion-zone'?[hero]:s==='.reveal'?[revealed]:[],
  addEventListener:(k,fn)=>listeners.set('doc:'+k,fn)
};
const motion={matches:false,handlers:[],addEventListener(k,fn){this.handlers.push(fn)},change(){this.handlers.forEach(fn=>fn())}},mobile={matches:true,addEventListener(k,fn){this.change=fn}};
const fine={matches:false,addEventListener(k,fn){this.change=fn}},forced={matches:false,addEventListener(k,fn){this.change=fn}};
const ctx={Element:Node,IntersectionObserver:Observer,document:doc,innerHeight:800,innerWidth:390,scrollY:0,matchMedia:q=>q.includes('820')?mobile:q.includes('pointer: fine')?fine:q.includes('forced-colors')?forced:motion,localStorage:{getItem(){throw Error("Old theme must not be read")},removeItem(key){if(key==="fun-learning-theme")legacyThemeCleared=true},setItem(){throw Error("No theme preference should be stored")}},Event:class {constructor(type){this.type=type}},requestAnimationFrame:fn=>{const id=nextId++;frames.set(id,fn);return id},cancelAnimationFrame:id=>frames.delete(id),addEventListener:(k,fn)=>listeners.set(k,fn)};
ctx.window=ctx;
vm.runInNewContext(fs.readFileSync('site/app.js','utf8'),ctx);
assert.equal(legacyThemeCleared,true);
const flush=()=>{for(const [id,fn] of [...frames]){frames.delete(id);fn()}};
flush();
assert.equal(revealed.dataset.enter,'pending');
revealIO.cb([{target:revealed,isIntersecting:true,intersectionRatio:.5}]);assert.equal(revealed.dataset.enter,'shown');
revealIO.cb([{target:revealed,isIntersecting:false,intersectionRatio:0,boundingClientRect:{top:-200}}]);assert.equal(revealed.dataset.enter,'pending');
revealIO.cb([{target:revealed,isIntersecting:true,intersectionRatio:.5}]);assert.equal(revealed.dataset.enter,'shown');
assert.equal(revealIO.targets.length,1,'Observers must remain attached for replay');
assert.equal(links.inert,true);menu.handlers.click();assert.equal(menu.attrs['aria-expanded'],'true');assert.equal(links.inert,false);
menu.handlers.click();assert.equal(menu.attrs['aria-expanded'],'false');assert.equal(links.inert,true);
mobile.matches=false;mobile.change();assert.equal(links.inert,false);
const before=reads;ctx.scrollY=320;listeners.get('scroll')();flush();assert.equal(reads,before,'Scroll rendering must not read layout geometry');assert(progress.style.transform.startsWith('scaleX('));assert(layer.style.transform.startsWith('translate3d'));
let steps=0;while(frames.size&&steps++<100)flush();assert.equal(frames.size,0,'Parallax must stop scheduling when settled');assert.equal(reads,before);
ctx.scrollY=930;listeners.get('scroll')();flush();assert.equal(careLink.attrs['aria-current'],'location');
let tapAnimation;
const trigger=new Node();trigger.closest=s=>s.includes('.funding .link')?trigger:null;
trigger.animate=(frames,options)=>{tapAnimation={frames,options,cancel(){}};return tapAnimation};
listeners.get('doc:click')({target:trigger,clientX:100,clientY:200,detail:1});
assert.equal(tapAnimation.options.duration,290);
assert.equal(body.children.length,1,'One shared burst overlay');
assert.equal(body.children[0].children.length,21,'18 particles and 3 rings');
assert.equal(created,22,'Bounded DOM pool');
assert.equal(decorativeAnimations,9,'Eight stars and one ring');
listeners.get('doc:click')({target:trigger,clientX:140,clientY:230,detail:1});
assert.equal(created,22,'Repeated clicks reuse the pool');
assert.equal(decorativeAnimations,18);
listeners.get('doc:click')({target:trigger,detail:0});
assert.equal(decorativeAnimations,27,'Keyboard activation also emits a burst');
const cursorTarget=new Node();cursorTarget.closest=()=>null;
const mouse=(x,y,extra={})=>({target:cursorTarget,pointerType:'mouse',clientX:x,clientY:y,...extra});
listeners.get('doc:pointermove')(mouse(50,80));flush();
assert(!root.classList.contains('starlight-active'),'Coarse pointer keeps native cursor');
fine.matches=true;
listeners.get('doc:pointermove')(mouse(50,80));flush();
assert(root.classList.contains('starlight-active'),'Custom cursor only after first rendered mouse event');
const starLayer=body.children[1],starHead=starLayer.children[0];
assert.equal(starLayer.children.length,17,'16 fixed trail segments plus one head');
assert.equal(starHead.style.transform,'translate3d(50px,80px,0)','Exact cursor hotspot');
const beforeTrail=decorativeAnimations,allocated=created;
listeners.get('doc:pointermove')(mouse(240,120,{getCoalescedEvents:()=>[{clientX:90,clientY:95},{clientX:150,clientY:135},{clientX:240,clientY:120}]}));flush();
assert.equal(starHead.style.transform,'translate3d(240px,120px,0)');
assert(decorativeAnimations>beforeTrail+4,'Trail retraces the sampled movement');
assert(decorativeAnimations<=beforeTrail+12,'Work capped at 12 emissions per frame');
assert.equal(created,allocated,'No new DOM elements while moving');
assert(starLayer.children.slice(1).some(el=>el.style['--trail-length']),'Trail uses connected segment lengths');
assert.equal(frames.size,0,'No idle cursor animation frame loop');
const active=starLayer.children.slice(1).filter(el=>el.style['--tail-alpha']&&Number(el.style['--tail-alpha'])>0);
assert(active.length<=12,'Only short, recent particles remain');
assert(active.some(el=>Number(el.style['--tail-alpha'])<.3),'Tail fades toward its tip');
for(const el of active){const xy=el.style.transform.match(/translate3d\(([-\d.]+)px,([-\d.]+)px/);assert(Math.hypot(Number(xy[1])-240,Number(xy[2])-120)<=89,'Trail has a spatial length cap')}

const inputTarget=new Node();inputTarget.closest=()=>inputTarget;
listeners.get('doc:pointermove')(mouse(260,150,{target:inputTarget}));flush();
assert(!root.classList.contains('starlight-active'),'Text input restores native cursor');
assert.equal(starLayer.hidden,true);
listeners.get('doc:pointermove')(mouse(225,220));flush();
assert(root.classList.contains('starlight-active'));
forced.matches=true;forced.change();flush();
assert(!root.classList.contains('starlight-active'),'Forced colours restore native cursor');
forced.matches=false;
listeners.get('doc:pointermove')(mouse(200,160));flush();
assert(root.classList.contains('starlight-active'));
const decorativeBeforePause=decorativeAnimations;
motion.matches=true;motion.change();flush();flush();
assert.equal(layer.style.transform,undefined);assert.equal(revealed.dataset.enter,undefined);
listeners.get('doc:click')({target:trigger,detail:0});
assert.equal(decorativeAnimations,decorativeBeforePause,'Reduced motion disables the burst');
assert(!root.classList.contains('starlight-active'),'Reduced motion restores normal cursor');
console.log('Motion regression: menu, inert navigation, cached scroll geometry, progress, active section, button release feedback, bounded burst pool, precise starlight hotspot, bounded sampled trail, native control fallback, keyboard activation, reversible viewport entrances, idle parallax and reduced motion passed.');
