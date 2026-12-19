/* Small interaction helpers shared by the four public pages. */
(() => {
'use strict';
if (!document.body.hasAttribute('data-horizon')) return;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const language = document.documentElement.lang.toLowerCase();
const locale = /^zh-(tw|hk|hant)/.test(language) ? 'tc' : language.slice(0,2);
const translate = (zh,tc,en,ja,ko) => ({tc,en,ja,ko}[locale] || zh);
const running = new WeakMap();
function animate(el, frames, duration=420, delay=0) {
  if (!el?.animate || motion.matches || document.hidden) return;
  running.get(el)?.cancel();
  const animation = el.animate(frames, {duration, delay, easing:'cubic-bezier(.22,.68,.21,1)', fill:'backwards'});
  running.set(el,animation);
  return animation;
}
function enter(el, delay=0) {
  return animate(el,[{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none'}],540,delay);
}
// Move focus within a group without intercepting keyboard input in form controls.
function arrows(group, selector, choose) {
  group.addEventListener('keydown',event=>{
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const all=Array.from(group.querySelectorAll(selector));
    const i=all.indexOf(event.target);
    if(i<0)return;
    const next={Home:0,End:all.length-1,ArrowLeft:(i-1+all.length)%all.length, ArrowRight:(i+1)%all.length}[event.key];
    if(next===undefined) return;
    event.preventDefault();
    all[next].focus({preventScroll:true});
    choose(all[next],next);
  });
}
function swipe(node, move){
  let start;
  node.addEventListener('pointerdown',event=>{
    if(event.isPrimary && event.button===0) start={id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  node.addEventListener('pointercancel',()=>{start=null;});
  node.addEventListener('pointerup',event=>{
    if(!start||event.pointerId!==start.id)return;
    const dx=event.clientX-start.x, dy=event.clientY-start.y;
    start=null;
    if (Math.abs(dx)<Math.max(38,Math.abs(dy)*1.4)) return;
    move(dx<0?1:-1);
    // The same gesture must not also activate a checkbox or image underneath.
    const prevent=e=>{e.preventDefault();e.stopImmediatePropagation();};
    node.addEventListener('click',prevent,{once:true,capture:true});
    setTimeout(()=>node.removeEventListener('click',prevent,true),400);
  });
}

function localize(words){
  document.querySelectorAll('[data-hz-copy]').forEach(el=>{
    const text=words[el.dataset.hzCopy];
    if(text)el.textContent=text;
  });
  document.querySelectorAll('[data-hz-label]').forEach(el=>{
    const label=words[el.dataset.hzLabel];
    if(label)el.setAttribute('aria-label',label);
  });
  const landing=document.querySelector('#hz-nav .atlas-brand')?.getAttribute('href');
  if(landing)document.querySelectorAll('[data-hz-home]').forEach(link=>link.setAttribute('href',landing+link.hash));
}
window.AtlasHorizon={translate,motion,animate,enter,arrows,swipe,localize};
if('IntersectionObserver' in window && !motion.matches) {
  const reveal=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting) continue;
      reveal.unobserve(entry.target);
      enter(entry.target,Number(entry.target.dataset.hzReveal)||0);
    }
  },{rootMargin:'0px 0px -3% 0px'});
  document.querySelectorAll('[data-hz-reveal],.hz-compose,.hz-agenda,.hz-mac-text,.hz-mac figure').forEach(el=>reveal.observe(el));
}
document.querySelectorAll('details.hz-archive,details.hz-panel').forEach(group=>{
  group.addEventListener('toggle',()=>{
    if(group.open) enter(group.querySelector('summary + *'));
  });
});
const closeLabel=translate('关闭大图','關閉大圖','Close image','画像を閉じる','이미지 닫기');
document.querySelectorAll('[data-hz-zoom]').forEach(trigger=>{
  trigger.addEventListener('click',()=>{
    const original=trigger.querySelector('img:not([hidden])');
    if(!original)return;
    const dialog=document.createElement('dialog');
    if(!dialog.showModal){window.open(original.src,'_blank','noopener');return;}
    dialog.className='hz-lightbox';
    dialog.setAttribute('aria-label',original.alt || trigger.getAttribute('aria-label'));
    const img=new Image();
    img.src=original.currentSrc || original.src;
    img.alt=original.alt;
    const close=document.createElement('button');
    close.type='button';
    close.setAttribute('aria-label',closeLabel);
    const icon=document.createElement('b');
    icon.textContent='×';
    const caption=document.createElement('span');
    caption.textContent=img.alt;
    close.append(img,icon,caption);
    dialog.append(close);
    document.body.append(dialog);
    dialog.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{
      dialog.remove();
      trigger.focus({preventScroll:true});
    },{once:true});
    dialog.showModal();
    animate(img,[{transform:'scale(.94)',opacity:0},{transform:'none',opacity:1}]);
  });
});
})();
