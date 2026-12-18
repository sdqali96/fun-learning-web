(()=>{
const root=document.documentElement;
const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
const motionDisabled=()=>motionQuery.matches;
function listenMedia(query,fn){
  if(query.addEventListener)query.addEventListener('change',fn);
  else if(query.addListener)query.addListener(fn);
}
function onMotionChange(fn){listenMedia(motionQuery,fn)}
const mobileQuery=matchMedia('(max-width:820px)');
// Light is declared in the HTML before the stylesheet loads. Remove legacy stored
// theme preferences so returning visitors are never switched to dark by the website.
try{localStorage.removeItem('fun-learning-theme')}catch{}
const menu=document.getElementById('menu-toggle'),links=document.getElementById('nav-links');
function closeMenu(){
  links.classList.remove('open');menu.setAttribute('aria-expanded','false');
  menu.setAttribute('aria-label','Open navigation');menu.textContent='☰';
  links.inert=mobileQuery.matches;
}
function openMenu(){
  links.inert=false;links.classList.add('open');menu.setAttribute('aria-expanded','true');
  menu.setAttribute('aria-label','Close navigation');menu.textContent='×';
}
root.classList.add('ui-enhanced');closeMenu();
menu.addEventListener('click',()=>links.classList.contains('open')?closeMenu():openMenu());
links.addEventListener('click',e=>{if(mobileQuery.matches&&e.target.closest('a'))closeMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&links.classList.contains('open')){closeMenu();menu.focus()}});
document.addEventListener('pointerdown',e=>{if(links.classList.contains('open')&&!e.target.closest('.nav-wrap'))closeMenu()});
listenMedia(mobileQuery,closeMenu);

// Reversible viewport entrances. Initially visible content is never hidden.
const reveals=[...document.querySelectorAll('.reveal')];
let revealObserver;
function revealState(el,shown,above=false){
  el.dataset.enter=shown?'shown':'pending';el.dataset.exit=above?'above':'below';el.classList.toggle('visible',shown);
}
function setupReveals(){
  if(revealObserver)revealObserver.disconnect();
  if(motionDisabled()||!('IntersectionObserver' in window)){
    root.classList.remove('motion-ready');reveals.forEach(el=>{delete el.dataset.enter;delete el.dataset.exit;el.classList.add('visible')});return;
  }
  root.classList.add('motion-ready');
  revealObserver=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const ratio=entry.intersectionRatio;
      if(entry.isIntersecting&&ratio>=.13)revealState(entry.target,true);
      else if(!entry.isIntersecting||ratio<=.055)revealState(entry.target,false,entry.boundingClientRect.top<0);
    }
  },{threshold:[0,.055,.13]});
  for(const el of reveals){
    const r=el.getBoundingClientRect();
    revealState(el,r.bottom>=0&&r.top<=innerHeight,r.top<0);
    revealObserver.observe(el);
  }
}
setupReveals();

// Mobile card deck. Native sticky positioning tracks scrolling in both
// directions without JS animation frames. Only enable when every card fits.
const navBar=document.querySelector('.nav-wrap'),navRow=document.querySelector('.nav-wrap .nav');
const careStack=document.querySelector('.care-stack');
const stackCards=careStack?[...careStack.querySelectorAll('.card')]:[];
const stackDisclosures=careStack?[...careStack.querySelectorAll('details')]:[];
let savedNavHeight=0,stackReading=false;
const stickySupported=!!(window.CSS&&CSS.supports('overflow','clip')&&CSS.supports('position','sticky'));
function refreshStack(){
  if(!careStack)return;
  const headerHeight=navBar?.offsetHeight||0;
  const available=innerHeight-headerHeight-44;
  const fits=stackCards.length===3&&stackCards.every(card=>card.offsetHeight<=available);
  const shouldStack=mobileQuery.matches&&stickySupported&&!motionDisabled()&&!stackReading&&
    !stackDisclosures.some(item=>item.open)&&available>=290&&fits;
  careStack.classList.toggle('stack-enabled',shouldStack);
}
// Unpin before exploring a card. Keep its screen position if it was already
// stuck behind the header, rather than jumping back to its original location.
function keyboardFocus(target){
  try{return !!target&&target.matches(':focus-visible')}catch{return !!target}
}
function unstackForReading(target){
  if(!careStack||!careStack.classList.contains('stack-enabled'))return;
  const card=target.closest('.card');
  if(!card)return;
  const before=card.getBoundingClientRect().top;
  stackReading=true;refreshStack();
  const delta=card.getBoundingClientRect().top-before;
  if(Math.abs(delta)>1){
    const original=root.style.scrollBehavior;root.style.scrollBehavior='auto';
    window.scrollBy(0,delta);root.style.scrollBehavior=original;
  }
  scheduleGeometry();
}
if(careStack){
  careStack.addEventListener('click',e=>{
    const summary=e.target.closest('summary');
    if(summary)unstackForReading(summary);
  },true);
  careStack.addEventListener('focusin',e=>{
    // Touch/mouse exploration is handled by click. Keyboard users must
    // never tab to a control obscured by another stacked card.
    if(keyboardFocus(e.target))unstackForReading(e.target);
  });
  careStack.addEventListener('focusout',e=>{
    if(!careStack.contains(e.relatedTarget)){stackReading=false;scheduleGeometry()}
  });
  for(const item of stackDisclosures)item.addEventListener('toggle',()=>{
    if(!item.open&&!stackDisclosures.some(other=>other.open)){
      stackReading=careStack.contains(document.activeElement)&&keyboardFocus(document.activeElement);
    }
    scheduleGeometry();
  });
}
if(navRow&&'ResizeObserver' in window)new ResizeObserver(()=>scheduleGeometry()).observe(navRow);

// Cache layout measurements on initialization, resize, font/image load and disclosure completion.
// The scroll handler uses cached geometry and transforms, not per-frame DOM layout reads.
const zones=[...document.querySelectorAll('.motion-zone')].map(zone=>({
  zone,top:0,height:0,active:false,
  layers:[...zone.querySelectorAll('[data-parallax]')].map(el=>({el,photo:el.classList.contains('photo-drift'),rate:Number(el.dataset.parallax)||0,last:null})),
  spark:zone.querySelector('.journey-spark'),track:zone.querySelector('.journey-track'),trackTop:0,trackWidth:0,trackHeight:0
}));
const navSections=[...links.querySelectorAll('a[href^="/#"]')].map(a=>({a,section:document.getElementById(a.hash.slice(1)),top:0})).filter(item=>item.section);
const progress=document.querySelector('.reading-progress span');
let viewportHeight=innerHeight, scrollMax=1, compact=innerWidth<=580, frame=0, geometryFrame=0, currentSection='',previousFrame=0,lastScroll=-1,lastProgress='',geometryDirty=true;
const limit=(n,min,max)=>Math.min(max,Math.max(min,n));
function measureGeometry(){
  geometryFrame=0;geometryDirty=true;
  // Measure intrinsic navigation height; CSS adds the live safe-area inset
  // independently, including when iOS moves its native toolbar.
  if(navRow&&navRow.offsetHeight!==savedNavHeight){
    savedNavHeight=navRow.offsetHeight;
    root.style.setProperty('--nav-height',savedNavHeight+'px');
  }
  refreshStack();
  const y=window.scrollY;viewportHeight=innerHeight;compact=innerWidth<=580;
  scrollMax=Math.max(1,document.documentElement.scrollHeight-viewportHeight);
  // Read all geometry first, then schedule transform updates.
  for(const item of zones){
    const r=item.zone.getBoundingClientRect();item.top=r.top+y;item.height=r.height;
    if(item.track){const q=item.track.getBoundingClientRect();item.trackTop=q.top+y;item.trackWidth=q.width;item.trackHeight=q.height}
  }
  for(const item of navSections)item.top=item.section.getBoundingClientRect().top+y;
  scheduleMotion();
}
function scheduleGeometry(){if(!geometryFrame)geometryFrame=requestAnimationFrame(measureGeometry)}
function scheduleMotion(){if(!document.hidden&&!frame)frame=requestAnimationFrame(drawMotion)}
function drawMotion(now){
  frame=0;if(document.hidden)return;const y=window.scrollY;
  const dt=typeof now==='number'&&previousFrame?limit(now-previousFrame,8,48):16.67;
  previousFrame=typeof now==='number'?now:0;
  const blend=1-Math.exp(-dt/115);
  let settling=false;
  if(y!==lastScroll||geometryDirty){
    if(progress){
      const value=limit(y/scrollMax,0,1).toFixed(4);
      if(value!==lastProgress){progress.style.transform='scaleX('+value+')';lastProgress=value}
    }
    let section='';
    for(const item of navSections){if(y+viewportHeight*.29>=item.top)section=item.section.id}
    if(section!==currentSection){currentSection=section;for(const item of navSections){if(item.section.id===section&&item.a.textContent!=='Enquire now')item.a.setAttribute('aria-current','location');else item.a.removeAttribute('aria-current')}}
    lastScroll=y;geometryDirty=false;
  }
  if(motionDisabled())return;
  for(const item of zones){
    const inView=item.top+item.height>=y-24&&item.top<=y+viewportHeight+24;
    if(inView!==item.active){
      item.active=inView;item.zone.classList.toggle('in-view',inView);
      if(!inView)for(const layer of item.layers)layer.last=null;
    }
    if(!inView)continue;
    const displacement=limit(y+viewportHeight*.5-item.top-item.height*.5,-550,550);
    for(const layer of item.layers){
      const max=layer.photo?(compact?7:20):(compact?36:92);
      const factor=compact?(layer.photo?.65:1.04):1.62;
      const target=limit(displacement*layer.rate*factor,-max,max);
      const prior=layer.last;
      const value=prior===null||Math.abs(target-prior)<.35?target:prior+(target-prior)*blend;
      if(prior!==null&&Math.abs(value-target)>.35)settling=true;
      if(prior!==null&&Math.abs(value-prior)<.01)continue;
      layer.last=value;layer.el.style.transform='translate3d(0,'+value.toFixed(2)+'px,0)'+(layer.photo?' scale('+(compact?'1.095':'1.15')+')':'');
    }
    if(item.spark&&item.track){
      const p=limit((y+viewportHeight*.78-item.trackTop)/(compact?Math.max(120,item.trackHeight):viewportHeight*.72),0,1);
      const x=compact?0:item.trackWidth*p;
      const yy=compact?item.trackHeight*p:item.trackHeight*(.5+.3*Math.sin(p*4*Math.PI));
      item.spark.style.transform='translate3d('+x.toFixed(1)+'px,'+yy.toFixed(1)+'px,0) translate(-50%,-50%)';
      item.spark.style.opacity=p>.015&&p<.985?'1':'0';
    }
  }
  if(settling)scheduleMotion();else previousFrame=0;
}
window.addEventListener('scroll',scheduleMotion,{passive:true});
window.addEventListener('resize',scheduleGeometry,{passive:true});
window.addEventListener('load',scheduleGeometry,{once:true});
document.fonts?.ready.then(scheduleGeometry);
onMotionChange(()=>{
  setupReveals();
  for(const item of zones){
    item.active=false;item.zone.classList.remove('in-view');
    for(const layer of item.layers){layer.last=null;layer.el.style.removeProperty('transform')}
    if(item.spark)item.spark.style.opacity='0';
  }
  scheduleGeometry();
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;previousFrame=0;root.classList.add('page-hidden')}
  else{root.classList.remove('page-hidden');scheduleGeometry()}
});
measureGeometry();

// The golden star is the actual fine-pointer cursor. Sample its path between
// frames, including coalesced hardware events; retain a bounded fading trail.
// No layout reads or persistent JS animation loop while the pointer is idle.
const finePointer=matchMedia('(hover: hover) and (pointer: fine)');
const forcedPalette=matchMedia('(forced-colors: active)');
const TRAIL_COUNT=16, MAX_POINTS=20, MAX_EMISSIONS=12, TRAIL_SPACING=8, TRAIL_LENGTH=88;
const nativeCursorSelector='input, textarea, select, [contenteditable], label, iframe, video, audio, [role="textbox"], [data-native-cursor]';
let cursor,head,particles=[],cursorFrame=0,pendingPoints=[],trailPath=[],trailDistance=0,lastEmission=0,particleIndex=0,cursorAction=false;
const canStarlight=()=>typeof Element!=='undefined'&&typeof Element.prototype.animate==='function'&&finePointer.matches&&!motionDisabled()&&!forcedPalette.matches&&!document.hidden;
function clearStarlight(){
  if(cursorFrame)cancelAnimationFrame(cursorFrame);
  cursorFrame=0;pendingPoints=[];trailPath=[];trailDistance=0;lastEmission=0;cursorAction=false;
  root.classList.remove('starlight-active');
  if(cursor){cursor.hidden=true;cursor.classList.remove('is-pressed');cursor.classList.remove('is-action')}
  for(const p of particles){p.effect?.cancel();p.effect=null;p.distance=null;p.el.style.opacity='0'}
}
function createStarlight(){
  if(cursor)return;
  cursor=document.createElement('div');cursor.className='starlight';cursor.setAttribute('aria-hidden','true');cursor.hidden=true;
  head=document.createElement('i');head.className='starlight-head';
  const core=document.createElement('span');core.className='starlight-core';core.textContent='✦';
  head.append(core);cursor.append(head);
  for(let n=0;n<TRAIL_COUNT;n++){
    const el=document.createElement('i');el.className='starlight-segment starlight-colour-'+(n%5)+(n%3===1?' starlight-dot':'');
    cursor.append(el);particles.push({el,effect:null,distance:null});
  }
  document.body.append(cursor);
}
function emitTrail(from,to,distance){
  const dx=to.x-from.x,dy=to.y-from.y;
  const length=Math.hypot(dx,dy);
  if(length<.5)return;
  const p=particles[particleIndex++%particles.length];p.effect?.cancel();p.distance=distance;
  const placement='translate3d('+to.x.toFixed(1)+'px,'+to.y.toFixed(1)+'px,0) rotate('+Math.atan2(dy,dx).toFixed(3)+'rad)';
  p.el.style.transform=placement;p.el.style.setProperty('--trail-length',(length+1).toFixed(1)+'px');
  if(p.el.animate)p.effect=p.el.animate([
    {opacity:.95,transform:placement+' scale(1)'},
    {opacity:.46,transform:placement+' scale(.8)',offset:.40},
    {opacity:0,transform:placement+' scale(.35)'}
  ],{duration:340+(particleIndex%3)*20,easing:'cubic-bezier(.22,.65,.45,1)'});
}
function renderStarlight(){
  cursorFrame=0;
  if(!pendingPoints.length||!canStarlight()){clearStarlight();return}
  const samples=pendingPoints;pendingPoints=[];
  const latest=samples[samples.length-1];
  createStarlight();
  // The click hotspot is precisely the centre of the star, not an offset.
  head.style.transform='translate3d('+latest.x+'px,'+latest.y+'px,0)';
  cursor.classList.toggle('is-action',cursorAction);cursor.hidden=false;
  if(!root.classList.contains('starlight-active'))root.classList.add('starlight-active');

  // Keep only the most recent 88 CSS pixels of travelled path, not a
  // time-only trail. Fast sweeps can never draw a long ribbon across the page.
  for(const point of samples){
    const previous=trailPath[trailPath.length-1];
    if(previous){
      const delta=Math.hypot(point.x-previous.x,point.y-previous.y);
      if(delta<.25)continue;
      trailDistance+=delta;
    }
    trailPath.push({x:point.x,y:point.y,distance:trailDistance});
  }
  const cutoff=trailDistance-TRAIL_LENGTH;
  while(trailPath.length>2&&trailPath[1].distance<cutoff)trailPath.shift();
  // Bound memory even when hardware emits very dense coalesced events.
  if(trailPath.length>64)trailPath.splice(0,trailPath.length-64);
  function at(distance){
    for(let i=1;i<trailPath.length;i++){
      const a=trailPath[i-1],b=trailPath[i];
      if(distance<=b.distance){
        const f=limit((distance-a.distance)/(b.distance-a.distance),0,1);
        return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
      }
    }
    return trailPath[trailPath.length-1];
  }
  const start=Math.max(lastEmission+TRAIL_SPACING,cutoff+TRAIL_SPACING,trailPath[0].distance+TRAIL_SPACING);
  let emitted=0;
  for(let d=start;d<=trailDistance+.001&&emitted<MAX_EMISSIONS;d+=TRAIL_SPACING){
    emitTrail(at(d-TRAIL_SPACING),at(d),d);lastEmission=d;emitted++;
  }
  for(const p of particles){
    if(p.distance===null)continue;
    const age=trailDistance-p.distance;
    if(age>=TRAIL_LENGTH){p.effect?.cancel();p.distance=null;p.effect=null;p.el.style.opacity='0';p.el.style.setProperty('--tail-alpha','0');continue}
    const strength=Math.pow(Math.max(0,1-age/TRAIL_LENGTH),1.6);
    p.el.style.setProperty('--tail-alpha',strength.toFixed(3));
    p.el.style.setProperty('--tail-size',(.35+.65*strength).toFixed(3));
  }
}
function queuePoint(x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  const prev=pendingPoints[pendingPoints.length-1];
  if(prev&&prev.x===x&&prev.y===y)return;
  pendingPoints.push({x,y});
  if(pendingPoints.length>MAX_POINTS)pendingPoints.shift();
}
document.addEventListener('pointermove',e=>{
  if(!canStarlight()||e.pointerType!=='mouse'||e.target.closest(nativeCursorSelector)||
     e.clientX<0||e.clientY<0||e.clientX>=(root.clientWidth||innerWidth)||e.clientY>=innerHeight){
    if(cursorFrame||(cursor&&!cursor.hidden))clearStarlight();return;
  }
  cursorAction=!!e.target.closest('a,button,summary,[role="button"],[role="link"]');
  const events=typeof e.getCoalescedEvents==='function'?e.getCoalescedEvents():null;
  if(events?.length)for(const event of events.slice(-MAX_POINTS))queuePoint(event.clientX,event.clientY);
  queuePoint(e.clientX,e.clientY);
  if(!cursorFrame)cursorFrame=requestAnimationFrame(renderStarlight);
},{passive:true});
document.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&cursor&&!cursor.hidden)cursor.classList.add('is-pressed');
},{passive:true});
document.addEventListener('pointerup',()=>cursor?.classList.remove('is-pressed'),{passive:true});
document.addEventListener('pointercancel',clearStarlight,{passive:true});
document.addEventListener('pointerover',e=>{if(e.target.closest(nativeCursorSelector)&&(cursorFrame||(cursor&&!cursor.hidden)))clearStarlight()},{passive:true});
document.addEventListener('focusin',e=>{if(e.target.closest(nativeCursorSelector)&&(cursorFrame||(cursor&&!cursor.hidden)))clearStarlight()});
document.addEventListener('pointerleave',clearStarlight,{passive:true});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget)clearStarlight()},{passive:true});
document.addEventListener('keydown',e=>{if(e.key==='Tab'||e.key==='Escape')clearStarlight()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearStarlight()});
window.addEventListener('blur',clearStarlight);
listenMedia(finePointer,clearStarlight);
listenMedia(forcedPalette,clearStarlight);
onMotionChange(clearStarlight);

// Independent horizontal/vertical depth for the hero's decorative layers.
// Pointer input is sampled once per animation frame; CSS eases the return.
const heroScene=document.querySelector('.hero');
let sceneFrame=0,scenePoint=null;
const sceneLayers=heroScene?[...heroScene.querySelectorAll('.hero-far,.hero-near,.picture-orbit')]:[];
function resetScene(){
  if(sceneFrame)cancelAnimationFrame(sceneFrame);sceneFrame=0;scenePoint=null;
  for(const el of sceneLayers)el.style.removeProperty('translate');
}
if(heroScene){
  heroScene.addEventListener('pointermove',e=>{
    if(!finePointer.matches||motionDisabled()||e.pointerType!=='mouse')return;
    scenePoint={x:(e.clientX/Math.max(1,innerWidth)-.5)*2,y:(e.clientY/Math.max(1,innerHeight)-.5)*2};
    if(!sceneFrame)sceneFrame=requestAnimationFrame(()=>{
      sceneFrame=0;if(!scenePoint||motionDisabled())return;
      sceneLayers.forEach((el,i)=>{
        const depth=[9,20,6][i]||6;
        el.style.translate=(scenePoint.x*depth).toFixed(1)+'px '+(scenePoint.y*depth*.45).toFixed(1)+'px';
      });
    });
  },{passive:true});
  heroScene.addEventListener('pointerleave',resetScene,{passive:true});
  finePointer.addEventListener?.('change',resetScene);
  onMotionChange(resetScene);
}

// Offscreen footer animations stay paused rather than running for the entire visit.
const footerLogo=document.querySelector('.footer .logo-art');
if(footerLogo&&'IntersectionObserver' in window){
  footerLogo.dataset.offscreen='true';
  const footerObserver=new IntersectionObserver(entries=>{
    for(const entry of entries)entry.target.dataset.offscreen=String(!entry.isIntersecting);
  },{rootMargin:'80px'});
  footerObserver.observe(footerLogo);
}

// Tactile release plus a short starburst on genuine activation. A bounded
// shared pool supports both touch and mouse and never runs an idle loop.
const activeTaps=new WeakMap();
let burstLayer,burstParticles=[],burstIndex=0,burstRings=[],ringIndex=0;
function prepareBurst(){
  if(burstLayer)return;
  burstLayer=document.createElement('div');burstLayer.className='tap-effects';
  burstLayer.setAttribute('aria-hidden','true');
  for(let i=0;i<18;i++){
    const el=document.createElement('i');
    el.className='tap-spark tap-colour-'+(i%4);
    el.textContent=i%3===0?'✧':i%3===1?'✦':'•';
    burstLayer.append(el);burstParticles.push({el,effect:null});
  }
  for(let i=0;i<3;i++){
    const el=document.createElement('i');el.className='tap-ring';
    burstLayer.append(el);burstRings.push({el,effect:null});
  }
  document.body.append(burstLayer);
}
function cancelBursts(){
  for(const p of [...burstParticles,...burstRings])p.effect?.cancel();
}
function burstAt(event,trigger){
  if(motionDisabled()||document.hidden||!document.createElement)return;
  prepareBurst();
  const fallback=event.detail===0||!Number.isFinite(event.clientX)||!Number.isFinite(event.clientY);
  const rect=fallback?trigger.getBoundingClientRect():null;
  const x=fallback?(rect.left+rect.width/2):event.clientX;
  const y=fallback?(rect.top+rect.height/2):event.clientY;
  const ring=burstRings[ringIndex++%burstRings.length];ring.effect?.cancel();
  ring.el.style.transform='translate3d('+x+'px,'+y+'px,0)';
  const ringPosition='translate3d('+x+'px,'+y+'px,0)';
  if(ring.el.animate)ring.effect=ring.el.animate([
    {opacity:.65,transform:ringPosition+' scale(.25)'},{opacity:.3,transform:ringPosition+' scale(1)',offset:.4},{opacity:0,transform:ringPosition+' scale(2)'}
  ],{duration:460,easing:'cubic-bezier(.18,.76,.25,1)'});
  for(let i=0;i<8;i++){
    const p=burstParticles[burstIndex++%burstParticles.length];
    p.effect?.cancel();
    const angle=(i/8)*Math.PI*2+.18;
    const distance=34+(i%3)*12;
    const dx=Math.cos(angle)*distance,dy=Math.sin(angle)*distance-7;
    p.el.style.transform='translate3d('+x+'px,'+y+'px,0)';
    const place=(fraction,rotation,scale)=>'translate3d('+(x+dx*fraction).toFixed(1)+'px,'+(y+dy*fraction).toFixed(1)+'px,0) rotate('+rotation+'deg) scale('+scale+')';
    if(p.el.animate)p.effect=p.el.animate([
      {opacity:0,transform:place(0,0,.25)},
      {opacity:1,transform:place(.35,12,1.05),offset:.2},
      {opacity:0,transform:place(1,55,.35)}
    ],{duration:520+(i%3)*65,easing:'cubic-bezier(.18,.68,.28,1)'});
  }
}
document.addEventListener('click',e=>{
  const trigger=e.target.closest('.btn,.nav-cta,.funding .link,.menu-toggle,summary');
  if(trigger&&!trigger.disabled&&!motionDisabled()&&trigger.animate){
    activeTaps.get(trigger)?.cancel();
    const animation=trigger.animate([{scale:'.985'},{scale:'1.035',offset:.48},{scale:'1'}],{duration:290,easing:'cubic-bezier(.2,.7,.3,1)'});
    activeTaps.set(trigger,animation);
    burstAt(e,trigger);
  }
});
onMotionChange(cancelBursts);
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelBursts();resetScene()}});
// Reversible FAQ transitions: native details still work without JavaScript.
for (const item of document.querySelectorAll('.faq-item')) {
  const summary=item.querySelector('summary'), answer=item.querySelector('.faq-answer');
  if(!summary||!answer||typeof answer.animate!=='function')continue;
  let animation=null, desired=item.open;
  function complete(){
    if(animation){animation.cancel();animation=null;}
    item.open=desired; item.dataset.expanded=String(desired);
    answer.style.removeProperty('height');answer.style.removeProperty('opacity');
    answer.style.removeProperty('overflow');
    scheduleGeometry();
  }
  summary.addEventListener('click',event=>{
    if(motionDisabled()){if(animation){event.preventDefault();desired=!desired;complete();}return;}
    event.preventDefault();
    const wasOpen=item.open;
    const fromHeight=wasOpen?answer.getBoundingClientRect().height:0;
    const fromOpacity=wasOpen?Number(getComputedStyle(answer).opacity):0;
    if(animation){animation.cancel();animation=null;}
    desired=!desired;item.open=true;item.dataset.expanded=String(desired);
    answer.style.overflow='hidden';
    answer.style.height='auto';
    const targetHeight=desired?answer.getBoundingClientRect().height:0;
    const duration=Math.max(180,Math.min(430,Math.abs(targetHeight-fromHeight)*2.2+130));
    const current=answer.animate([{height:fromHeight+'px',opacity:fromOpacity},{height:targetHeight+'px',opacity:desired?1:0}],{duration,easing:'cubic-bezier(.22,.76,.25,1)',fill:'both'});
    animation=current;
    current.onfinish=()=>{if(animation===current)complete();};
  });
  // External/native toggle changes, e.g. find-in-page, must not leave stale state.
  item.addEventListener('toggle',()=>{if(!animation){desired=item.open;item.dataset.expanded=String(desired);scheduleGeometry();}});
  onMotionChange(()=>{if(animation&&motionDisabled())complete();});
}
const form=document.getElementById('enquiry-form');if(!form)return;const submit=document.getElementById('submit'),note=document.getElementById('preview-note'),status=document.getElementById('form-status');let live=false;let start=Date.now();function msg(text,error=false){status.textContent=text;status.hidden=false;status.classList.toggle('error',error);scheduleGeometry()}function preview(){note.hidden=false;submit.disabled=false;submit.textContent='Open email draft';note.textContent='Online email delivery is being set up. Complete the form to prepare an email in your own email app, then send it to us. You can also call us directly.';scheduleGeometry()}fetch('/api/form-status',{cache:'no-store'}).then(r=>r.json()).then(c=>{if(!c.enabled){preview();return}live=true;submit.textContent='Send enquiry';const s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;s.onload=()=>window.turnstile.render('#turnstile',{sitekey:c.siteKey,callback:()=>{submit.disabled=false},'expired-callback':()=>{submit.disabled=true},'error-callback':()=>msg('The security check could not load. Please refresh the page or contact us directly.',true)});s.onerror=()=>msg('The security check could not load. Please email or call us instead.',true);document.head.append(s)}).catch(preview);
form.addEventListener('submit',async e=>{e.preventDefault();if(!form.reportValidity())return;status.hidden=true;const v=Object.fromEntries(new FormData(form));if(!live){const body=['Hello Fun Learning,','','I would like to enquire about childcare.','','Parent / carer: '+v.parent,'Email: '+v.email,'Phone: '+(v.phone||'Not provided'),'Child’s first name: '+(v.child||'Not provided'),'Age: '+(v.age||'Not provided'),'Interest: '+v.service,'Preferred start: '+(v.start||'Not provided'),'Message: '+(v.message||'Not provided'),'','Kind regards,',v.parent].join('\n');const uri='mailto:info@fun-learning.org.uk?subject='+encodeURIComponent('Childcare enquiry')+'&body='+encodeURIComponent(body);if(uri.length>2000){msg('Your message is a little too long for an email draft. Please shorten it, or email us directly at info@fun-learning.org.uk.',true);return;}msg('Your email draft is ready. Please check and send it from your email app. Nothing has been sent by the website yet.');window.location.href=uri;return;}submit.disabled=true;submit.textContent='Sending…';try{const r=await fetch('/api/enquire',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...v,elapsed:Date.now()-start})});const j=await r.json();if(!r.ok)throw new Error(j.message||'Unable to send your enquiry.');msg(`Thank you for your enquiry! We'll aim to respond within 3–5 working days. ${j.confirmationSent?'A confirmation email has been sent to your address.':'We received your enquiry, but the confirmation email could not be sent.'} Reference: ${j.reference}`);form.reset();start=Date.now()}catch(err){msg(err.message||'Your enquiry could not be sent. Please try again or call us.',true)}finally{submit.textContent='Send enquiry';submit.disabled=true;window.turnstile?.reset()}});
})();
