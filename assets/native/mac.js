(()=>{
'use strict';
const section=document.getElementById('mac');
if(!section)return;
const pin=section.querySelector('.unfold'),stage=pin.querySelector('.machine');
const toggle=pin.querySelector('.mac-toggle');
const quiet=matchMedia('(prefers-reduced-motion: reduce)');
const save=navigator.connection?.saveData;
const labels=Object.values(JSON.parse(document.getElementById('real-labels').textContent))[0];
const media=stage.querySelector('video');
const source=new URL('horizon.mp4',document.currentScript.src);
const keys=stage.querySelector('.keys');
for(const count of [14,14,14,13,12,10]){
 const row=document.createElement('div');
 for(let i=0;i<count;i++){
  const key=document.createElement('i');
  if(count===10&&i===4)key.style.flex='5';
  else if(count<14&&(i===0||i===count-1))key.style.flex=String(1+(14-count)/2);
  row.append(key);
 }
 keys.append(row);
}
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=t=>t*t*(3-2*t);
const caption=pin.querySelector(".mac-guidance span:last-child");
let frame=0,wanted=0,shown=null,isVisible=true,staticOpen=true;
function seek(){
 if(!Number.isFinite(media.duration)||media.seeking||!isVisible||document.hidden)return;
 const t=Math.min(media.duration-.04,wanted*media.duration);
 if(Math.abs(media.currentTime-t)>.05)media.currentTime=t;
}
media.addEventListener('seeked',seek);
media.addEventListener('loadeddata',()=>{media.classList.add('ready');seek()});
media.addEventListener('error',()=>media.classList.remove('ready'));
function draw(){
 frame=0;
 const still=quiet.matches;
 const rect=section.getBoundingClientRect(), offset=parseFloat(getComputedStyle(pin).top)||0;
 const distance=Math.max(1,rect.height-pin.offsetHeight);
 const progress=still?(staticOpen?1:0):clamp((offset-rect.top)/distance);
 const lid=smooth(clamp((progress-.035)/.53));
 // The camera tracks the physical screen. Keep controls below the frame.
 const push=(still||save)?0:smooth(clamp((progress-.57)/.31));
 const maxWidth=pin.clientWidth*(pin.clientWidth<600?1.46:.97);
 const available=Math.max(240,Math.min(pin.clientHeight-142,pin.querySelector('.mac-ops').offsetTop-38));
 const scale=Math.max(1,Math.min(maxWidth/stage.offsetWidth,available/(stage.offsetHeight*.865)));
 const travel=stage.offsetTop+stage.offsetHeight*.452-(available*.5+18);
 stage.classList.toggle('frontal',push>.94);
 pin.style.setProperty('--push',push);
 pin.style.setProperty('--travel',(-travel*push)+'px');
 pin.style.setProperty('--camera',1+(scale-1)*push);
 const ease=smooth(clamp(progress/.67));
 const ready=smooth(clamp((lid-.42)/.42));
 const liftEase=smooth(clamp(progress/.48));
 const set=(name,value)=>stage.style.setProperty(name,value);
 set('--angle',(-119+120*lid)+'deg');
 set('--base',(61+23*liftEase)+'deg');
 set('--lift',(39+49*liftEase)+'%');
 set('--size',.84+.16*ease);
 set('--light',smooth(clamp((lid-.36)/.55)));
 set('--shade',.32-.17*ease);
 set('--gleam',(90*lid-46)+'%');
 pin.style.setProperty('--shown',ready);
 const expanded=lid>.5;
 if(expanded!==shown){
  toggle.textContent=expanded?labels.close:labels.open;
  toggle.setAttribute('aria-expanded',String(expanded));
  shown=expanded;
 }
 wanted=clamp((progress-.67)/.321);
 const chapter=wanted<.30?'after':wanted<.62?'focus':'return';
 if(caption.dataset.chapter!==chapter){
  caption.dataset.chapter=chapter;
  caption.textContent=labels[chapter];
  if(!still&&ready>.9)caption.animate?.([{opacity:.25},{opacity:1}],{duration:300});
 }
 if(still||save||innerWidth<700){
  media.classList.remove('ready');
  const poster=stage.querySelector('img');
  const name=chapter==='focus'?'focus':'atlas';
  if(name!==(poster.dataset.asset||'atlas')){
    poster.dataset.asset=name;
    poster.srcset='assets/native/'+name+'-small.webp 864w, assets/native/'+name+'.webp 1920w';
    poster.src='assets/native/'+name+'.webp';
  }
 }else if(progress>.31&&isVisible){
  if(!media.hasAttribute('src')){media.preload='auto';media.src=source;media.load()}
  else if(media.readyState>=2)media.classList.add('ready');
  seek();
 }else if(media.hasAttribute('src'))seek();
}
function update(){if(!frame&&isVisible&&!document.hidden)frame=requestAnimationFrame(draw)}
toggle.addEventListener('click',()=>{
 if(quiet.matches){staticOpen=!staticOpen;draw();return}
 const r=section.getBoundingClientRect();
 const top=scrollY+r.top-parseFloat(getComputedStyle(pin).top);
 window.scrollTo({top:top+(shown?0:.566)*(r.height-pin.offsetHeight),behavior:'smooth'});
});
quiet.addEventListener('change',()=>{staticOpen=true;draw()});
window.addEventListener('scroll',update,{passive:true});
window.addEventListener('resize',update);
window.addEventListener('pageshow',update);
document.addEventListener('visibilitychange',update);
if('ResizeObserver' in window)new ResizeObserver(update).observe(pin);
if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{
 isVisible=e.isIntersecting;update();
},{rootMargin:'250px'}).observe(section);
section.classList.add('animated');
draw();
})();
