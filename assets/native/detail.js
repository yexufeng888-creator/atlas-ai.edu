(()=>{
'use strict';
const $=(s,root=document)=>root.querySelector(s);
const all=(s,root=document)=>[...root.querySelectorAll(s)];

let mode='work';
const small=matchMedia('(max-width:740px)'),quiet=matchMedia('(prefers-reduced-motion:reduce)');
const motion=()=>!quiet.matches&&!navigator.connection?.saveData;
const enter=(el,x=0,y=12)=>motion()&&el.animate?.([{transform:'translate('+x+'px,'+y+'px)',opacity:.28},{transform:'translate(0,0)',opacity:1}],{duration:480,easing:'cubic-bezier(.18,.74,.21,1)'});
const press=(el,v)=>el.setAttribute('aria-pressed',String(v));
const expand=(el,v)=>el.setAttribute('aria-expanded',String(v));
const group=(selector,attr,key)=>all(selector).forEach(el=>press(el,el.dataset[attr]===String(key)));
function keys(el,selector){
 el.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.shiftKey)return;
  const items=all(selector,el),i=items.indexOf(e.target),n=items.length;
  if(i<0)return;
  const j={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1}[e.key];
  if(j===undefined)return;
  e.preventDefault();items[j].focus({preventScroll:true});items[j].click();
 });
}
const lang=$('#lang'),burger=$('#burger'),menu=$('#menu'),languages=$('#languages');
function toggle(btn){
 const active=btn?.getAttribute('aria-expanded')==='false';
 languages.hidden=!(active&&btn===lang);
 menu.classList.toggle('show',!!active&&btn===burger);
 expand(burger,menu.classList.contains('show'));expand(lang,!languages.hidden);
}
for(const el of [lang,burger])el.onclick=e=>{
 toggle(el);
 if(!e.detail&&el===burger&&menu.classList.contains('show'))$('a',menu).focus();
};
menu.addEventListener('keydown',e=>{
 if(!menu.classList.contains('show'))return;
 const links=all('a',menu), i=links.indexOf(e.target);
 if(e.key==='Tab'&&(e.shiftKey&&i===0||!e.shiftKey&&i===links.length-1)){e.preventDefault();toggle();burger.focus()}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();links[(i+(e.key==='ArrowDown'?1:-1)+links.length)%links.length].focus()}
});
document.addEventListener('click',e=>{
 if(!e.target.closest('#burger,#lang'))toggle();
});
document.addEventListener('focusin',e=>{
 if(!e.target.closest('#bar')||(!languages.hidden&&!e.target.closest('#lang,#languages')))toggle();
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||document.querySelector("dialog[open]"))return;
 if(!languages.hidden||menu.classList.contains('show')){(languages.hidden?burger:lang).focus();toggle()}
});
for(const a of all('[data-locale]')){
 const update=()=>{
  const url=new URL(a.href);url.search=location.search;url.searchParams.set('lang',a.dataset.locale);url.hash=location.hash;a.href=url.href;
 };
 update();
 window.addEventListener('hashchange',update);
 a.addEventListener('click',()=>{
   const url=new URL(a.href);
   url.searchParams.set('mode',mode);
   a.href=url.href;
 });

}
const sections=all('#menu a[href^="#"]').map(a=>[a,$(a.hash)]);
let frame;
function track(){
 frame=0;const y=scrollY;
 $('#bar').classList.toggle('scrolled',y>30);
 const here=sections.filter(([a,section])=>section.getBoundingClientRect().top<innerHeight*.34).at(-1);
 sections.forEach(([a])=>a.classList.toggle('active',here?.[0]===a));
 $('#scenery').style.setProperty('--shift',motion()?Math.min(64,y*.135)+'px':'0px');
}
function schedule(){if(!frame)frame=requestAnimationFrame(track)}
window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);
track();
$('#intro').onpointermove=e=>{
 if(e.pointerType==='mouse'&&motion())$('#scenery').style.setProperty('--glide',Math.round(30+40*e.clientX/innerWidth)+'%');
};
const stars=$('.sky');
if(!navigator.connection?.saveData)for(let n=0;n<56;n++){
 const star=document.createElement('i'),size=n%5?1:1.7;
 star.style.cssText='width:'+size+'px;height:'+size+'px;top:'+((n*83.43)%41)+'%;left:'+((n*43.617)%100)+'%;animation-delay:-'+(n*.37)+'s;animation-duration:'+(3+n%4)+'s';stars.append(star);
}
let introVisible=true;
function moving(){$('#intro').classList.toggle('moving',motion()&&introVisible&&!document.hidden);schedule()}
if('IntersectionObserver'in window){
 const hero=new IntersectionObserver(([e])=>{introVisible=e.isIntersecting;moving()});hero.observe($("#workspace"));
 const reveal=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){enter(e.target,0,22);reveal.unobserve(e.target)}}),{threshold:.08});all('.reveal').forEach(el=>reveal.observe(el));
}
document.addEventListener('visibilitychange',moving);quiet.addEventListener('change',moving);moving();
window.addEventListener('real-mode',event=>{mode=event.detail});
// Each illustration is generated only when that capability is selected.
const seq=(n,cb)=>Array.from({length:n},(_,i)=>cb(i)).join('');
const svg=body=>`<svg viewBox="0 0 520 300" fill="none" stroke-linecap="round" aria-hidden="true">
<defs>
 <linearGradient id="edge" x2=".9" y2=".3"><stop stop-color="#638ef9"/><stop offset=".47" stop-color="#c5d6ff"/><stop offset=".78" stop-color="#e8baff"/><stop offset="1" stop-color="#9584fa"/></linearGradient>
 <linearGradient id="paper" x2=".72" y2="1"><stop stop-color="#939dff" stop-opacity=".66"/><stop offset=".45" stop-color="#50479d" stop-opacity=".83"/><stop offset="1" stop-color="#221e4f" stop-opacity=".96"/></linearGradient>
 <radialGradient id="bloom"><stop stop-color="#e3dbff"/><stop offset=".18" stop-color="#9971ff" stop-opacity=".6"/><stop offset="1" stop-color="#4677fb" stop-opacity="0"/></radialGradient>
</defs>${body}</svg>`;
const dot=(x,y,r=5)=>`<circle cx="${x}" cy="${y}" r="${r*6}" fill="url(#bloom)"/><circle cx="${x}" cy="${y}" r="${r+6}" stroke="#dddfff" opacity=".54"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`;
const check=(x,y)=>`<g transform="translate(${x} ${y})"><circle r="33" fill="url(#paper)" stroke="url(#edge)"/><path d="M-13 0l9 9 18-18" stroke="white" stroke-width="3.4" stroke-linejoin="round"/></g>`;
const caption=(x,y,name)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="white" font-size="14" letter-spacing="1.4" font-family="ui-monospace,monospace">${name}</text>`;
function flow(start,end,dir){
 const [x,y]=start,[u,v]=end;
 return seq(17,n=>{
   const a=(n-8)*dir;
   return `<path d="M${x} ${y} C${x+(u-x)*.47} ${y+a*5} ${u-(u-x)*.42} ${v-a*6} ${u} ${v}" stroke="url(#edge)" stroke-width="${n===8?2:.7}" opacity="${n===8?1:.25+Math.sin(n/16*Math.PI)*.48}"/>`;
 });
}
const diagrams=[
 ()=>flow([44,150],[150,150],.55)+[52,150,248].map((y,i)=>`<g opacity="${i===1?1:.52}">${flow([150,150],[404,y],i===1?1.5:.85)}${i===1?check(404,y):dot(404,y)}${caption(466,y+5,'ABC'[i])}</g>`).join('')+dot(44,150)+dot(150,150,8)+dot(268,150,4),
 ()=>seq(6,i=>{
  const angle=i*Math.PI/3,x=260+198*Math.cos(angle),y=150+133*Math.sin(angle);
  return flow([260,150],[x,y],.78)+`<g transform="translate(${x} ${y})"><rect x="-36" y="-22" width="72" height="44" rx="11" fill="url(#paper)" stroke="url(#edge)"/>${caption(0,5,['PDF','MD','TXT','PNG','JS','CSV'][i])}</g>`;
 })+'<circle cx="260" cy="150" r="56" fill="#25214a" stroke="url(#edge)"/>'+check(260,150),
 ()=>seq(3,i=>`<g transform="translate(${100+82*i} ${62-12*i}) skewY(-9) rotate(${i*4})">
 <rect x="-6" y="6" width="166" height="218" rx="16" fill="#101328" stroke="#535eaa"/>
 <rect width="166" height="218" rx="16" fill="url(#paper)" stroke="url(#edge)" stroke-width="1.5"/>
 ${caption(44,40,'v0'+(i+1))}<path d="M22 62h120" stroke="#ffffff55"/>
 ${seq(4,j=>`<path d="M23 ${88+j*17}h${[120,87,109,57][j]}" stroke="#e0dcff" opacity=".75" stroke-width="5"/>`)}
 ${i===2?flow([20,178],[146,178],.8):''}</g>`)+check(410,243),
 ()=>seq(31,i=>`<ellipse cx="260" cy="150" rx="${163+1.83*i}" ry="${42+i*1.5}" transform="rotate(${-32+i*.74} 260 150)" stroke="url(#edge)" stroke-width=".84" opacity="${.15+.68*Math.sin(Math.PI*i/30)}"/>`)+
 '<circle cx="260" cy="150" r="76" fill="url(#paper)" stroke="url(#edge)" stroke-width="1.4"/>'+seq(60,i=>`<path d="M260 84v${i%5?3:8}" transform="rotate(${i*6} 260 150)" stroke="#efe6ff" stroke-opacity="${i%5?.45:1}"/>`)+
 '<path d="M260 111v39l32 18" stroke="white" stroke-width="4" stroke-linejoin="round"/>'+dot(260,150,4)+dot(416,56)+dot(104,244)
];
function diagram(n){
 const figure=$('.figure');
 figure.innerHTML=svg(diagrams[n]());
 $('.diagramBrand span').textContent=$('#f'+n+' span').firstChild.nodeValue;
 $('.visual').dataset.view=n;
 enter(figure,0,8);
 if(!motion())return;
 all('path,ellipse',figure).forEach((p,i)=>{
   const len=p.getTotalLength();
   p.animate([{strokeDasharray:len+' '+len,strokeDashoffset:len},{strokeDasharray:len+' '+len,strokeDashoffset:0}],{duration:770,delay:(i%17)*14,fill:'backwards',easing:'ease-out'});
 });
}
all('[data-core]').forEach((b,n)=>b.onclick=()=>{
 if(b.getAttribute('aria-expanded')==='true'){expand(b,false);$('#ex'+n).hidden=true;return}
 all('[data-core]').forEach((el,i)=>{expand(el,i===n);$('#ex'+i).hidden=i!==n});enter($('#ex'+n));diagram(n);
});
keys($('.list'),'button');
if('IntersectionObserver' in window){
 const observer = new IntersectionObserver(([entry])=>{
   if(!entry.isIntersecting)return;
   observer.disconnect();
   if(!$('.figure svg'))diagram(0);
 },{rootMargin:'180px'});
 observer.observe($('.visual'));
}else diagram(0);
window.addEventListener('load',()=>{
 const ticket=$('#atlasFabTicketLink');
 if(!ticket)return;
 const resolveTicket=()=>{
   const href=ticket.getAttribute('href');
   if(href?.startsWith('contact.html'))ticket.setAttribute('href','../'+href);
 };
 resolveTicket();
 new MutationObserver(resolveTicket).observe(ticket,{attributeFilter:['href']});
});
})();
