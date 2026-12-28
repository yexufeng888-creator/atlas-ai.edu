/* Forward project the ATLAS day, night and cloud maps onto the visible limb of Earth. */
(() => {
  'use strict';
  const canvas=document.querySelector('[data-hz-planet]');
  if (!canvas) return;
  const root=canvas.parentElement;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const textureUrls=['earth_day.webp','earth_lights.webp','earth_clouds.webp'].map(name=>'assets/img/earth/'+name);
  const poster = root.querySelector('img');
  const mobilePoster = root.querySelector('source');
  const preview=root.closest('main').querySelector('.hz-snapshot');
  const portrait=matchMedia(mobilePoster.media);
  const compact=matchMedia('(max-width: 800px), (pointer: coarse)');
  const connection=navigator.connection;
  let reduced=motion.matches,small=compact.matches;
  const staticScene=()=>reduced||small||location.protocol==='file:'||
    connection?.saveData||/^(slow-)?2g$/.test(connection?.effectiveType)||
    navigator.deviceMemory<=2||navigator.hardwareConcurrency<=2;
  const clamp=x=>Math.min(1,Math.max(0,x));
  // Calibrate the original shader to the three times in the story. The order of
  // the buttons is independent of this scale. 16:00 is exactly halfway to dusk.
  const phaseFor=m=>m<=840?clamp((m-510)/330):1+clamp((m-840)/240);
  const label=m=>[Math.floor(m/60),m%60].map(n=>String(n).padStart(2,'0')).join(':');
  const art=m=>'assets/img/atlas-horizon/'+(m<675?'morning':m<900?'poster':m<1020?'afternoon':'evening');
  const brightness=m=>1-.5*clamp(Math.max(510-m,m-1080)/220);
  let minute=840,selectedMinute=840;
  function syncPreview(){
    if(!preview)return;
    // A crop of the same picture, without a second renderer or a video.
    const file=art(selectedMinute)+(portrait.matches?'-sm.jpg':'.jpg');
    preview.style.setProperty('--hz-scene','url("'+new URL(file,document.baseURI).href+'")');
    preview.style.setProperty('--hz-light',brightness(selectedMinute));
    preview.dataset.time=label(selectedMinute);
  }
  function showPoster(){
    const src=art(minute);
    if(poster.getAttribute('src')!==src+'.jpg'){
      // Change the active candidate first. Updating an unmatched <source>
      // first can make WebKit/Blink request the previous fallback again.
      if(portrait.matches)mobilePoster.srcset=src+'-sm.jpg';
      poster.src=src+'.jpg';
      if(!portrait.matches)mobilePoster.srcset=src+'-sm.jpg';
    }
    root.dataset.time=label(minute);
    root.dataset.phase=phaseFor(minute).toFixed(3);
    root.style.filter=brightness(minute)===1?'':'brightness('+brightness(minute)+')';
  }
  showPoster();
  if(portrait.addEventListener)portrait.addEventListener('change',syncPreview);
  let gl,maxSize,generation=0,loading=false,lost=false,unavailable=false,queued=false;
  let renderProgram;
  const stage=(type,source)=>{
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(renderProgram,shader);
    gl.deleteShader(shader);
  };
  let current=1,target=1,from=1,duration=980,started=0,intro=1,time0=0,frame=0,visible=!document.hidden,inView=!(window.IntersectionObserver),ready=false;
  const ease=t=>t*t*(3-2*t);
  const uniforms={};
  function render(){
    const W=root.clientWidth,H=root.clientHeight;
    const density=Math.min(window.devicePixelRatio||1,2,Math.sqrt(3200000/(W*H)),maxSize/Math.max(W,H));
    const w=Math.round(W*density),h=Math.round(H*density);
    if(w<=0||h<=0)return;
    if(canvas.width!==w||canvas.height!==h){
      canvas.width=w;
      canvas.height=h;
      gl.viewport(0,0,w,h);
    }
    gl.uniform2f(uniforms.resolution,w,h);
    gl.uniform2f(uniforms.viewport,W,H);
    gl.uniform1f(uniforms.phase,current);
    gl.uniform1f(uniforms.progress,intro);
    gl.uniform1f(uniforms.journey,clamp(-root.getBoundingClientRect().top/H));
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function tick(now){
    frame=0;
    if(!ready||!visible||!inView||staticScene())return;
    const f=reduced?1:Math.min(1,Math.max(0,(now-started)/duration));
    current=from+(target-from)*ease(f);
    intro=reduced?1:1-Math.pow(1-Math.min(1,Math.max(0,(now-time0)/2800)),3);
    render();
    if(!canvas.classList.contains('rendered')&&!gl.isContextLost())canvas.classList.add('rendered');
    if(f<1||intro<1) schedule();
  }
  function schedule(){
    if(ready&&visible&&inView&&!frame&&!staticScene())frame=requestAnimationFrame(tick);
  }
  function loadMap(img,name,i){
    gl.activeTexture(gl.TEXTURE0+i);
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(gl.getUniformLocation(renderProgram,name),i);
  }
  function init(token){
    renderProgram=gl.createProgram();
    stage(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
    stage(gl.FRAGMENT_SHADER,`
precision highp float;
uniform vec2 resolution;
uniform vec2 viewport;
uniform float phase;
uniform float progress;
uniform float journey;
uniform sampler2D dayMap;
uniform sampler2D nightMap;
uniform sampler2D clouds;
const float pi=3.14159265359;
float hash(vec2 a){
    vec3 p=fract(vec3(a.xyx)*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){
    vec2 i=floor(p);
    vec2 f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
               mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
float stars(vec2 p,float scale,float threshold,float size){
    vec2 cell=floor(p/scale);
    float mag=hash(cell+48.3);
    if(mag<threshold) return 0.;
    vec2 local=fract(p/scale)-.12-.76*vec2(hash(cell),hash(cell-4.));
    float d=length(local)*scale;
    float intensity=pow((mag-threshold)/(1.-threshold),3.);
    float s=.28+intensity*size;
    return (.15+.85*intensity)*(.8*exp(-d*d/(s*s))+.13*exp(-d/s*.46));
}
mat2 rotation(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
    vec2 uv=gl_FragCoord.xy/resolution;
    vec2 p=(uv-vec2(.5,0.))*viewport;
    float w=viewport.x;
    float h=viewport.y;
    float xs=smoothstep(.67,1.65,w/h);
    float R=max(1.09*w,h*.55);
    float top=(.426+.026*journey-.017*(1.-progress)-.018*(1.-xs))*h;
    vec2 xy=vec2(p.x,p.y-top+R);
    float altitude=(length(xy)-R)/h;
    float drift=phase-1.;
    float sx=drift*min(.235*w,.37*h);
    float sy=sqrt(R*R-sx*sx)-R+top;
    vec2 sunPosition=vec2(sx,sy);
    vec2 atSun=rotation(asin(sx/R))*(p-sunPosition)/h;
    float limb=abs(altitude);
    float axial=abs(atSun.x);
    float warm=abs(drift);
    vec3 white=mix(vec3(1.,.972,.92),mix(vec3(1.,.685,.375),vec3(1.,.41,.255),phase*.5),warm);
    float solar=exp(-axial*axial*7.0);
    float edges=exp(-axial*axial*1.28);
    vec3 ink=vec3(.015,.021,.033);
    vec3 sapphire=mix(vec3(.092,.39,.93),mix(vec3(.17,.32,.56),vec3(.21,.13,.36),phase*.5),warm);
    vec3 ice=mix(vec3(.30,.61,.97),mix(vec3(1.,.45,.19),vec3(1.,.22,.12),phase*.5),solar*warm);
    vec3 sky=ink;
    float star=stars(p,15.,.79,.39)*.57+stars(p,51.,.75,.7)*.69+stars(p,130.,.71,.75)*.97;
    float fog=noise(vec2(p.x*.0024,p.y*.0045))*.5+noise(p*.009)*.28+noise(p*.023)*.15+noise(p*.047)*.07;
    float nebula=exp(-pow(abs(p.y/h-.49-.11*p.x/h)*5.,2.));
    sky+=vec3(.032,.068,.145)*nebula*fog*fog;
    sky+=vec3(.86,.926,1.)*star*smoothstep(.003,.085,altitude);
    sky+=sapphire*(.070+.17*solar)*exp(-limb*8.)*edges;
    sky+=sapphire*(.15+.18*solar)*exp(-limb*20.)*(.50+.50*edges);
    sky+=ice*(.20+.29*solar)*exp(-limb*69.);
    sky+=vec3(.55,.78,1.)*.38*exp(-limb*220.);
    vec3 world=ink;
    if(altitude<.0025){
      vec3 n=vec3(xy/R,sqrt(max(.0000001,1.-dot(xy/R,xy/R))));
      vec3 model=n;
      model.xy=rotation(.13+drift*.039)*model.xy;
      model.yz=rotation(.506-.10*(1.-xs))*model.yz;
      vec2 geo=vec2(.5+atan(model.x,model.z)/(2.*pi),.5-asin(clamp(model.y,-1.,1.))/pi);
      geo.x+=.298+.056*drift+.006*progress+.022*journey;
      vec3 albedo=texture2D(dayMap,geo).rgb;
      vec3 emission=texture2D(nightMap,geo).rgb;
      float lights=dot(emission,vec3(.30,.59,.11));
      float city=smoothstep(.078,.81,lights);
      vec2 cloudUV=geo+vec2(.0009*progress,.0);
      float cloud=texture2D(clouds,cloudUV).a;
      float fine=texture2D(clouds,geo*vec2(4.,5.)+.17).a;
      float wisps=texture2D(clouds,geo*vec2(11.,16.)+.076).a;
      float grain=noise(geo*vec2(2000.,1000.));
      float turbulence=noise(geo*vec2(659.,363.))*.55+grain*.45;
      cloud=clamp(cloud*(.47+.80*fine+.53*wisps+.26*turbulence)+.055*fine,0.,1.);
      vec3 lightDir=normalize(vec3(sx/R*.52,.155+.035*solar,-1.));
      float l=dot(n,lightDir);
      float dawn=smoothstep(-.155,.15,l);
      float twilight=exp(-abs(l)*4.);
      float terrain=dot(albedo,vec3(.27,.6,.13));
      vec3 land=vec3(.018,.038,.062)+vec3(.10,.14,.21)*terrain;
      vec3 ground=land+vec3(.105,.139,.17)*dawn+albedo*vec3(.19,.33,.38)*(.27+.73*dawn);
      vec3 vapor=vec3(.16,.24,.375)*(.58+1.4*dawn+twilight)+.36*vec3(.65,.77,1.)*solar*twilight;
      world=mix(ground,vapor,cloud*(.77+.15*grain));
      world+=vec3(.075,.22,.45)*twilight*(.54+solar*.45);
      float fineLight=hash(floor(geo*vec2(17500.,8750.)));
      float speckle=hash(floor(geo*vec2(10500.,5250.)));
      float grit=smoothstep(.14,.74,speckle)*.63+step(.67,fineLight)*.5+.19;
      vec3 litColor=mix(vec3(1.,.57,.25),vec3(1.,.84,.60),smoothstep(.40,.93,lights));
      float visible=(1.-.76*cloud)*smoothstep(.005,.056,limb);
      world+=litColor*visible*(pow(city,1.15)*grit*1.4+.18*city);
      world+=vec3(1.,.60,.31)*smoothstep(.08,.44,lights)*visible*.047;
      world+=sapphire*(.43+solar*.13)*exp(-limb*30.);
      world+=ice*(.64+.14*solar)*exp(-limb*91.);
      world+=vec3(.78,.89,1.)*.41*exp(-limb*280.);
      world=mix(world,ink,smoothstep(.077,.39,limb)*.97);
    }
    vec3 color=mix(world,sky,smoothstep(-.94/resolution.y,.94/resolution.y,altitude));
    float flare=length(atSun*vec2(.95,1.56))*mix(1.4,1.,xs);
    vec3 glare=white*(.32*exp(-flare*8.8)+.83*exp(-flare*37.)+1.7*exp(-flare*95.));
    glare+=mix(vec3(.36,.58,.96),white,.4)*.48*exp(-axial*6.8-abs(atSun.y)*180.);
    glare+=white*.31*exp(-axial*3.6-abs(atSun.y)*623.);
    glare+=vec3(.34,.52,.96)*.19*exp(-limb*126.);
    color+=glare;
    color=mix(color,ink,smoothstep(.05,.44,1.-uv.y-.53)*.5);
    color*=1.-.15*pow(abs(uv.x-.5)*2.,2.);
    color=mix(ink,color,smoothstep(.0,.19,uv.y));
    color+=(hash(gl_FragCoord.xy)-.5)*(.0045+.010*min(color.g*3.,1.));
    gl_FragColor=vec4(color,1.);
}
`);
    gl.linkProgram(renderProgram);
    if(!gl.getProgramParameter(renderProgram,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(renderProgram));
    gl.useProgram(renderProgram);
    const pos=gl.getAttribLocation(renderProgram,'p');
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
    ['resolution','viewport','phase','progress','journey'].forEach(n=>uniforms[n]=gl.getUniformLocation(renderProgram,n));
    Promise.all(textureUrls.map(url=>new Promise((resolve,reject)=>{
      const img=new Image();
      img.onload=()=>resolve(img);img.onerror=reject;img.src=url;
    }))).then(maps=>{
      if(token!==generation||gl.isContextLost())return;
      maps.forEach((img,i)=>loadMap(img,['dayMap','nightMap','clouds'][i],i));
      loading=false;
      ready=true;
      time0=performance.now();
      started=time0-duration;current=target;from=target;
      schedule();
    }).catch(()=>{if(token===generation)fallback();});
  }
  function stop(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;
  }
  function useStill(){
    stop();
    showPoster();
    canvas.classList.remove('rendered');
  }
  function fallback(){
    generation++;
    ready=loading=false;
    unavailable=true;
    useStill();
  }
  function active(){
    return visible&&inView&&!staticScene()&&!unavailable&&!lost;
  }
  function boot(){
    queued=false;
    if(ready||loading||!active())return;
    try {
      gl=gl||canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
      if(!gl){fallback();return;}
      maxSize=gl.getParameter(gl.MAX_TEXTURE_SIZE);
      loading=true;
      init(++generation);
    }catch{fallback();}
  }
  function resume(){
    if(staticScene()){useStill();return;}
    if(!active()){stop();return;}
    if(ready){schedule();return;}
    if(document.readyState!=='complete'||queued||loading)return;
    queued=true;
    if('requestIdleCallback' in window)window.requestIdleCallback(boot,{timeout:1200});
    else window.setTimeout(boot,200);
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    lost=true;generation++;ready=loading=false;
    useStill();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=unavailable=false;
    resume();
  });
  window.addEventListener('atlas-moment',event=>{
    const {minutes,scrub,selected}=event.detail;
    if(!Number.isFinite(minutes))return;
    minute=Math.round(minutes);
    if(selected){selectedMinute=minute;syncPreview();}
    // Keep the fallback current *under* WebGL, including during a transition.
    showPoster();
    const phase=phaseFor(minute);
    if(target===phase)return;
    target=phase;from=current;started=performance.now();duration=scrub?65:760;
    schedule();
  });
  if(window.ResizeObserver)new ResizeObserver(schedule).observe(root);
  // Native anchors leave a small strip under the sticky nav. It contains
  // no visible Earth, so don't fetch textures or render for that strip.
  if(window.IntersectionObserver)new IntersectionObserver(entries=>{
    const entry=entries[entries.length-1];
    inView=entry.isIntersecting&&entry.intersectionRatio>=.2;
    resume();
  },{threshold:[0,.2]}).observe(root);
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;resume();});
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  window.addEventListener('pageshow',resume);
  window.addEventListener('load',resume,{once:true});
  motion.addEventListener('change',e=>{reduced=e.matches;resume();});
  compact.addEventListener('change',e=>{small=e.matches;resume();});
  connection?.addEventListener?.('change',resume);
  resume();
})();
