(() => {
 const panel=document.querySelector('#tessera');
 if(!panel)return;
 const dict=document.querySelector('#ts-copy');
 if(dict){
  const strings=JSON.parse(dict.textContent)[document.documentElement.lang.toLowerCase()];
  if(strings){
   panel.querySelectorAll('[data-ts]').forEach(e=>e.textContent=strings[e.dataset.ts]);
   panel.querySelector('.ts-go').href=strings.url;
  }
 }
 const hero=document.querySelector('.hz-hero');
 const bar=()=>document.getElementById('hz-nav');
 const quiet=matchMedia('(prefers-reduced-motion:reduce)');
 let raf=0;
 function move(){
   raf=0;
   const canMove=!quiet.matches&&!navigator.connection?.saveData;
   const y=scrollY;
   const rect=panel.getBoundingClientRect();
   const shift=canMove?Math.max(-1,Math.min(1,(innerHeight-rect.top*2-rect.height)/(innerHeight+rect.height))):0;
   panel.style.setProperty('--ridge',(shift*48).toFixed(1)+'px');
   if(hero){
     const p=canMove?Math.min(1,Math.max(0,y/hero.offsetHeight)):0;
     hero.style.setProperty('--rise',p.toFixed(4));
   }
   bar()?.classList.toggle('studio-scrolled',y>48)
 }
 function queue(){if(!raf&&!document.hidden)raf=requestAnimationFrame(move)}
 for(const event of ['scroll','resize','pageshow'])window.addEventListener(event,queue,{passive:true});
 quiet.addEventListener('change',queue);queue();
 const load=()=>{panel.querySelector('.ts-scene').src='assets/tessera/alpenglow'+(innerWidth<761||navigator.connection?.saveData?'-small':'')+'.webp'};
 if(!('IntersectionObserver' in window))return load();
 const lazy=new IntersectionObserver(([e])=>{if(e.isIntersecting){load();lazy.disconnect()}},{rootMargin:'320px'});
 lazy.observe(panel);
})();

/* The decorative pass does not need a second GL context until it is near. */
(()=>{
 const card=document.querySelector('[data-studio-pass]');
 if(!card||!window.IntersectionObserver||navigator.connection?.saveData)return;
 const motion=matchMedia('(prefers-reduced-motion:reduce)');
 let visible=false,requested=false,instance;
 function render(){
   const enable=visible&&!motion.matches&&!document.hidden;
   if(!enable){
     if(instance&&motion.matches){instance.destroy();instance=null}
     return;
   }
   if(window.AtlasReflectivePass){
     instance=window.AtlasReflectivePass.mount(card);
   }else if(!requested){
     requested=true;
     const load=document.createElement('script');
     load.src='assets/js/atlas-reflective-pass.js?v=20261204e';
     load.onload=render;
     document.head.appendChild(load);
   }
 }
 const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;render()},{rootMargin:'260px'});
 io.observe(card);
 motion.addEventListener('change',render);
 document.addEventListener('visibilitychange',render);
 window.addEventListener('pageshow',render);
})();
