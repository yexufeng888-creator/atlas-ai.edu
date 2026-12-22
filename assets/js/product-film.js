/* The existing product-film entry owns one player. The old storyboard is only
   available when the recording cannot be loaded, and is labeled separately. */
(() => {
  'use strict';
  const dialog=document.querySelector('[data-product-film]');
  const opener=document.querySelector('[data-open-product-film]');
  if(!opener||!dialog?.showModal)return;
  const get=selector=>dialog.querySelector(selector);
  const video=get('[data-mac-clip]');
  const strip=get('.hz-recording');
  const seek=get('[data-film-seek]');
  const title=get('#product-film-title');
  const kicker=get('.product-film-kicker');
  const close=get('[data-film-close]');
  const toggle=get('[data-film-toggle]');
  const stamp=get('[data-film-time]');
  const expand=get('[data-film-expand]');
  const stage=get('.product-film-stage');
  const steps=get('.film-progress');
  const scenes=Array.from(dialog.querySelectorAll('[data-film-scene]'));
  const positions=Array.from(dialog.querySelectorAll('[data-film-go]'));
  const cues=Array.from(dialog.querySelectorAll('[data-cue]'));
  const original={kicker:kicker.textContent,title:title.textContent};
  const labels=strip.dataset;
  const pauseLabel=toggle.dataset.pauseLabel||toggle.textContent;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let recording=false,playing=false,active=0,timer;
  const format=seconds=>'0:'+String(Math.floor(seconds||0)).padStart(2,'0');
  function playback(value){
    playing=value;
    toggle.removeAttribute('aria-pressed');
    const label=value?pauseLabel:recording&&video.ended?labels.replay:labels.play;
    if(toggle.textContent!==label)toggle.textContent=label;
    dialog.classList.toggle('is-paused',!value);
    clearInterval(timer);
    if(!recording&&playing&&dialog.open){
      timer=setInterval(()=>{
        if(active===scenes.length-1)playback(false);
        else showScene(active+1);
      },5500);
    }
  }
  function showScene(index){
    active=index;
    scenes.forEach((scene,i)=>{
      scene.classList.toggle('is-active',i===index);
      scene.setAttribute('aria-hidden',String(i!==index));
      positions[i].classList.toggle('is-active',i===index);
      positions[i].classList.toggle('is-complete',i<index);
      if(i===index)positions[i].setAttribute('aria-current','step');
      else positions[i].removeAttribute('aria-current');
    });
    stamp.textContent='0'+(index+1)+' / 0'+scenes.length;
  }
  function sync(){
    if(!recording)return;
    const t=video.currentTime||0;
    const duration=Number.isFinite(video.duration)?video.duration:12.13;
    seek.max=duration;
    seek.value=t;
    stamp.textContent=format(t)+' / '+format(duration);
    seek.setAttribute('aria-valuetext',stamp.textContent);
    cues.forEach((line,i)=>{
      const hidden=t<Number(line.dataset.cue)||t>=Number(cues[i+1]?.dataset.cue);
      if(line.hidden!==hidden)line.hidden=hidden;
    });
    playback(!video.paused&&!video.ended);
  }
  function view(clip){
    recording=clip;
    strip.hidden=seek.hidden=!clip;
    expand.hidden=!clip||!(document.fullscreenEnabled&&video.requestFullscreen||video.webkitEnterFullscreen);
    stage.hidden=steps.hidden=clip;
    dialog.classList.toggle('is-recording',clip);
    kicker.textContent=clip?labels.kicker:labels.unavailable+' · '+original.kicker;
    title.textContent=clip?labels.title:original.title;
    if(!clip){showScene(0);playback(false);}
  }
  function stop(){
    if(!video.paused)video.pause();
    playback(false);
  }
  function detach(){
    if(!video.hasAttribute('src'))return;
    video.removeAttribute('src');
    video.preload='none';
    video.load();
  }
  function fallback(){
    if(!recording||!dialog.open)return;
    stop();
    view(false);
    detach();
  }
  function start(){
    if(video.ended||video.duration-video.currentTime<.07)video.currentTime=0;
    // A playback policy may require a second tap. Leave the explicit control available.
    video.play()?.catch(error=>{
      if(!dialog.open||!recording)return;
      if(error.name==='NotSupportedError')fallback();
      else sync();
    });
  }
  function togglePlay(){
    if(!recording)playback(!playing);
    else if(video.paused)start();
    else stop();
  }
  opener.addEventListener('click',()=>{
    if(dialog.open)return;
    view(true);
    dialog.showModal();
    close.focus({preventScroll:true});
    // No media URL is set on the page until this explicit user action.
    video.src=video.dataset.macClip;
    video.preload=reduce.matches?'metadata':'auto';
    sync();
    if(!reduce.matches)start();
  });
  for(const name of ['loadedmetadata','timeupdate','play','pause','ended','seeked'])video.addEventListener(name,sync);
  video.addEventListener('error',fallback);
  video.addEventListener('click',togglePlay);
  toggle.addEventListener('click',togglePlay);
  seek.addEventListener('input',()=>{
    if(video.readyState>0)video.currentTime=Number(seek.value);
  });
  positions.forEach((button,index)=>button.addEventListener('click',()=>{
    showScene(index);
    playback(playing);
  }));
  // Use the browser's own player to make the Mac interface readable on phones.
  expand.addEventListener('click',async()=>{
    if(!dialog.open||!recording||!video.readyState)return;
    try{
      if(document.fullscreenEnabled&&video.requestFullscreen){
        await video.requestFullscreen();
      }else video.webkitEnterFullscreen?.();
    }catch{expand.focus({preventScroll:true});}
  });
  document.addEventListener('fullscreenchange',()=>{
    if(document.fullscreenElement===video)video.controls=true;
    else if(video.controls){
      video.controls=false;
      if(dialog.open)expand.focus({preventScroll:true});
    }
  });
  function release(){
    stop();
    recording=false;
    video.controls=false;
    detach();
  }
  function dismiss(){
    // A native 'close' event can arrive on a later frame.
    release();
    dialog.close();
  }
  close.addEventListener('click',dismiss);
  dialog.addEventListener('click',event=>{if(event.target===dialog)dismiss();});
  dialog.addEventListener('cancel',release);
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    release();
    opener.focus({preventScroll:true});
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open)stop();});
  window.addEventListener('pagehide',stop);
  reduce.addEventListener('change',()=>{if(reduce.matches&&dialog.open)stop();});
})();
