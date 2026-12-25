(()=>{
'use strict';
const root=new URL('.',document.currentScript.src);
const $=(s,r=document)=>r.querySelector(s), all=(s,r=document)=>[...r.querySelectorAll(s)];
const copy=JSON.parse($('#real-labels').textContent), d=copy[document.documentElement.lang.toLowerCase()]||Object.values(copy)[0];
const quiet=matchMedia('(prefers-reduced-motion:reduce)'), save=navigator.connection?.saveData;
all('[data-native-text]').forEach(e=>e.textContent=d[e.dataset.nativeText]);
all('[data-capture]').forEach(e=>e.setAttribute('aria-label',d.zoom));
const url=(name,small=false)=>new URL(name+(small?'-small':'')+'.webp',root).href;
const appear=e=>{if(!quiet.matches&&!save)e.animate?.([{opacity:.45,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:300,easing:'ease-out'})};
function swap(node,name){
 const button=$('[data-capture]',node);
 if(!button||button.dataset.capture===name)return;
 button.dataset.capture=name;
 const img=$('img',button);
 img.alt='ATLAS · '+name;
 img.srcset=url(name,true)+' 864w, '+url(name)+' 1920w';
 img.src=url(name);
 appear(img);
}
function picker(group,selector,target,change){
 const list=all(selector,group);
 function go(i){
  i=(i+list.length)%list.length;
  list.forEach((el,k)=>el.setAttribute('aria-pressed',String(k===i)));
  change(i,list[i]);
 }
 list.forEach((btn,j)=>{
  btn.addEventListener('click',()=>go(j));
  btn.addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return;
   const k={ArrowLeft:j-1,ArrowRight:j+1,Home:0,End:list.length-1}[e.key];
   if(k==null)return;
   e.preventDefault();list[(k+list.length)%list.length].focus();go(k);
  });
 });
 let start,suppress=0;
 target.addEventListener('touchstart',e=>start=e.touches.length===1?e.touches[0]:null,{passive:true});
 target.addEventListener('touchcancel',()=>start=null);
 target.addEventListener('touchend',e=>{
  if(!start)return;
  const x=e.changedTouches[0].clientX-start.clientX,y=e.changedTouches[0].clientY-start.clientY;
  start=null;
  if(Math.abs(x)>Math.max(40,Math.abs(y)*1.7)){
   go(list.findIndex(btn=>btn.getAttribute('aria-pressed')==='true')+(x<0?1:-1));
   suppress=performance.now()+400;
  }
 },{passive:true});
 target.addEventListener('click',e=>{if(e.detail&&performance.now()<suppress)e.stopImmediatePropagation()},true);
 return go;
}
const tour=$('.real-tour');
if(tour){
 const rail=$('.real-picks',tour);
 const clips=[
   ['atlas','horizon',0,'today'],
   ['models','tessera',0,'work'],
   ['choice','review',0,'act'],
   ['focus','horizon',0,'ai'],
   ['develop','tessera',6.8,'dev']
 ];
 picker(tour,'[data-hz-step]',$('.real-art',tour),(index,button)=>{
   const key=Number(button.dataset.hzStep);
   const [still,film,start,copy]=clips[key];
   const art=$('.real-art',tour);
   swap(art,still);
   art.dataset.screen=String(key);
   const p=$('.real-copy p',tour);p.textContent=d[copy];appear(p);
   const play=$('[data-reel]',tour);
   play.dataset.reel=film;play.dataset.start=String(start);
   if(rail.scrollWidth>rail.clientWidth){
     const delta=button.getBoundingClientRect().left-rail.getBoundingClientRect().left+(button.offsetWidth-rail.clientWidth)/2;
     rail.scrollBy({left:delta,behavior:quiet.matches||save?'instant':'smooth'});
   }
 });
}
const planner=$('#planner');
if(planner){
 const reveal=()=>{planner.open=true};
 if(['#planner','#web-planner'].includes(location.hash))reveal();
 all('[data-moment], a[href="#planner"]').forEach(a=>a.addEventListener('click',reveal,true));
}
const story=$('.mac-follow');
if(story && $('.reel-deck',story)){
 const stage=$('.follow-asset',story), screen=$('.reel-screen',stage);
 const poster=$('[data-capture]',screen), video=$('video',screen);
 const play=$('.reel-toggle',stage), expand=$('.reel-expand',stage);
 const range=$('input',stage), clock=$('output',stage), error=$('.reel-error',stage);
 const steps=all('[data-part]',story), caption=$('.follow-text p',story);
 const scenery=new IntersectionObserver(([entry])=>{
   if(entry.isIntersecting){stage.classList.add('in-range');scenery.disconnect()}
 },{rootMargin:'480px 0px'});
 scenery.observe(stage);
 const stills=['brief','confirm','result'], marks=[0,4.05,7.5];
 let selected=0, position=0, frame=0, pending=null;
 function paint(time){
   position=time;
   const t='0:'+String(Math.floor(time)).padStart(2,'0');
   if(clock.firstChild.data!==t){clock.firstChild.data=t;range.setAttribute('aria-valuetext',t)}
   range.value=String(time);
   stage.style.setProperty('--elapsed',(time/Number(range.max)*100)+'%');
 }
 function chapter(i){
   selected=i;
   story.style.setProperty('--part',i);
   steps.forEach((btn,k)=>btn.setAttribute('aria-pressed',String(k===i)));
   caption.textContent=$('.chapter-note',steps[i]).textContent;
   if(caption.offsetHeight)appear(caption);
 }
 function sync(){
   if(pending!==null||video.hidden)return;
   const time=video.currentTime;
   paint(time);
   const next=time+0.001>=marks[2]?2:time+0.001>=marks[1]?1:0;
   if(next!==selected)chapter(next);
 }
 function tick(){
   sync();
   if(!video.paused&&!quiet.matches&&!save)frame=requestAnimationFrame(tick);
 }
 function controls(){
   const playing=!video.paused&&!video.ended;
   const label=playing?play.dataset.pause:video.ended?play.dataset.replay:play.dataset.play;
   play.setAttribute('aria-label',label);
   $('span',play).textContent=label;
   stage.classList.toggle('is-playing',playing);
   cancelAnimationFrame(frame);
   if(playing)tick();
 }
 function seek(time){
   paint(time);
   if(!video.hasAttribute('src')){
     pending=time;
     video.preload='metadata';
     video.src=new URL('../video/atlas-mac-review.mp4',root);
   }else if(video.readyState<1)pending=time;
   else video.currentTime=time;
 }
 function toggle(){
   if(!video.paused){video.pause();return}
   error.textContent='';
   if(!video.hasAttribute('src')||video.ended)seek(video.ended?0:position);
   video.play().catch(e=>{if(e.name!=='AbortError')error.textContent=d.error});
 }
 function showVideo(){
   if(!video.hasAttribute('src')||pending!==null||video.seeking)return;
   video.hidden=false;
   poster.hidden=true;
   sync();
 }
 video.addEventListener('loadedmetadata',()=>{
   if(Number.isFinite(video.duration))range.max=String(video.duration);
   if(pending!==null){const time=pending;pending=null;video.currentTime=time}
 });
 video.addEventListener('loadeddata',showVideo);
 video.addEventListener('seeked',showVideo);
 video.addEventListener('playing',showVideo);
 video.addEventListener('timeupdate',sync);
 ['play','pause','ended'].forEach(event=>video.addEventListener(event,controls));
 video.addEventListener('error',()=>{
   if(!video.hasAttribute('src'))return;
   video.pause();
   pending=null;
   video.removeAttribute('src');video.load();
   video.hidden=true;poster.hidden=false;
   swap(screen,stills[selected]);paint(marks[selected]);controls();
   error.textContent=d.error;
 });
 range.setAttribute('aria-valuetext','0:00');
 play.addEventListener('click',toggle);
 video.addEventListener('click',toggle);
 range.oninput=()=>{error.textContent='';seek(range.valueAsNumber)};
 picker(story,'[data-part]',screen,i=>{
   if(selected!==i)chapter(i);
   if(video.hasAttribute('src'))seek(marks[i]);
   else {swap(screen,stills[i]);paint(marks[i])}
 });
 const fullscreen=()=>document.fullscreenElement===stage||document.webkitFullscreenElement===stage;
 poster.addEventListener('click',e=>{
   if(fullscreen()){e.stopPropagation();toggle()}
 });
 const resize=()=>{
   expand.setAttribute('aria-label',fullscreen()?expand.dataset.leave:expand.dataset.enter);
 };
 document.addEventListener('fullscreenchange',resize);
 document.addEventListener('webkitfullscreenchange',resize);
 expand.onclick=async()=>{
   try{
     if(fullscreen())return await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
     const request=stage.requestFullscreen||stage.webkitRequestFullscreen;
     if(request)return await request.call(stage);
   }catch{}
   if(!video.hidden && video.webkitEnterFullscreen)video.webkitEnterFullscreen();
   else if(!poster.hidden)poster.click();
   else {
     video.pause();
     showMedia(expand,'review',position);
   }
 };
 const suspend=()=>{if(!video.paused)video.pause()};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
 new IntersectionObserver(([e])=>{if(!e.isIntersecting&&!fullscreen())suspend()}).observe(stage);
}
const panel=$('#tessera');
if(panel){
 const preview=$('.ts-preview',panel);
 picker(panel,'[data-ts-mode]',preview,(i,btn)=>{
   const mode=btn.dataset.tsMode;
   panel.dataset.mode=mode;

   swap(preview,mode);
   const info=$('.ts-switch-copy',panel);
   if(info){info.textContent=d[i?'dev':'work'];appear(info)}
   const link=new URL($('.ts-go',panel).href);
   link.searchParams.set('mode',mode);link.hash='workspace';
   $('.ts-go',panel).href=link.href;
   $('[data-reel]',panel).dataset.start=i?'6.8':'0';
 });
}
const deck=$('#workspace[data-mode]');
const shots=['work','commands','models','develop','diff','preview'];
const starts=[0,1.6,4.55,6.8,9,11.35];
if(deck){
 const go=picker(deck,'[data-shot]',$('.real-zoom',deck),i=>{
  deck.dataset.mode=i>=3?'develop':'work';
  document.getElementById('intro').dataset.tone=deck.dataset.mode;
  swap(deck,shots[i]);
  $('[data-reel]',deck).dataset.start=String(starts[i]);
  window.dispatchEvent(new CustomEvent('real-mode',{detail:deck.dataset.mode}));
 });
 all('[data-to]').forEach(a=>a.onclick=()=>go(a.dataset.to==='work'?0:3));
 if(new URL(location.href).searchParams.get('mode')==='develop')go(3);
}
all('[data-atlas-showcase]').forEach(section=>{
 all('[data-stage-tab]',section).forEach((btn,i)=>btn.addEventListener('click',()=>swap(section,['models','develop','commands','focus','atlas'][i])));
});
const dialog=document.createElement('dialog');
dialog.id='real-player';
dialog.innerHTML='<div class="film-heading"><strong></strong><button type="button">×</button></div><div class="real-media"></div><p aria-live="polite"></p>';
document.body.append(dialog);
const exit=$('button',dialog), content=$('.real-media',dialog),heading=$('strong',dialog),note=$('p',dialog);
exit.setAttribute('aria-label',d.exit);
dialog.setAttribute('aria-label',d.label);
exit.onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog&&!(e.target.getBoundingClientRect().left<=e.clientX&&e.clientX<=e.target.getBoundingClientRect().right&&e.target.getBoundingClientRect().top<=e.clientY&&e.clientY<=e.target.getBoundingClientRect().bottom))dialog.close()});
let returnTo;
dialog.onclose=()=>{
 const video=$('video',dialog);
 if(video){video.pause();video.removeAttribute('src');video.load()}
 content.replaceChildren();returnTo?.focus({preventScroll:true});
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)$('video',dialog)?.pause()});
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-capture],[data-reel]');
 if(!el||dialog.open)return;
 showMedia(el,el.dataset.reel,Number(el.dataset.start)||0);
});
function showMedia(el,key,start){
 const name=el.dataset.capture;
 returnTo=el;
 heading.textContent=key==='review'||el.closest('#workflow')?d.legacy:d.recording;
 note.textContent='';
 content.replaceChildren();
 dialog.classList.toggle('still',!!name);
 if(name){
  const img=new Image();img.alt=$('img',el).alt;img.src=url(name);
  content.append(img);
  dialog.showModal();return;
 }
 const v=document.createElement('video');
 v.preload='none';v.controls=true;v.playsInline=true;v.muted=true;
 v.disablePictureInPicture=true;
 const src=key==='review'?'../video/atlas-mac-review.mp4':key+'.mp4';
 const active=el.closest('.real-tour')?.querySelector('.real-copy p');
 const description=active?.textContent || (key==='tessera'?d.b1:key==='review'?d.b2:d.b0);
 v.setAttribute('aria-label',description);
 note.textContent=description;
 v.poster=url(key==='review'?'brief':key==='horizon'?'atlas':shots[starts.indexOf(start)]||'work',innerWidth<650);
 content.append(v);dialog.showModal();
 if(start)v.addEventListener('loadedmetadata',()=>{if(dialog.open&&v.isConnected)v.currentTime=start},{once:true});
 v.onerror=()=>{if(v.isConnected&&v.hasAttribute('src')){note.textContent=d.error;v.removeAttribute('src')}};
 v.src=new URL(src,root);
 v.play().catch(()=>{});
}
})();
