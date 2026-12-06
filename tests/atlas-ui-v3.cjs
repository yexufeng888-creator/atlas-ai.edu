const {chromium}=require('playwright');
const {existsSync}=require('fs');const path=require('path');const assert=require('assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{const browser=await chromium.launch();try{
for(const width of [320,820,1120])for(const theme of ['light','dark']){
 const c=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
 await c.addInitScript(t=>localStorage.setItem('atlas-theme',t),theme);
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!=='http://atlas-preview.test')return r.abort();if(['/supabase-auth.js','/atlas-site-gate.js'].some(x=>u.pathname.endsWith(x)))return r.fulfill({contentType:'application/javascript',body:''});let f=path.join(root,u.pathname);return existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''});});
 const p=await c.newPage();
 for(const name of ['index','index-en','index-hk','index-tw','index-ja','index-ko','home','memory','life-tasks','agents','settings','ask','product','pricing','login','contact','terms']){
  await p.goto('http://atlas-preview.test/'+name+'.html',{waitUntil:'load'});
  const s=await p.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
  assert.ok(s.scrollWidth<=s.width+1,`${theme} ${width} ${name} overflow ${JSON.stringify(s)}`);
  if(name==='index'){
   const film=p.locator('[data-product-film]');await p.locator('[data-open-product-film]').click();assert.equal(await film.evaluate(el=>el.open),true);await p.keyboard.press('Escape');assert.equal(await film.evaluate(el=>el.open),false);
   await p.locator('.faq-item summary').first().scrollIntoViewIfNeeded();await p.locator('.faq-item summary').first().click();assert.equal(await p.locator('.faq-item').first().getAttribute('open'),'');
   await p.locator('a[href="#atlas-2-showcase"]').first().click();assert.equal(new URL(p.url()).hash,'#atlas-2-showcase');
  }
  if(name==='home'){
   let cells=await p.locator('.atlas-heatmap-cell').count();assert.ok(cells>=90,`heatmap ${cells}`);
   let colors=await p.evaluate(()=>{const x=document.querySelector('.atlas-heatmap-cell');x.dataset.tier='0';let a=getComputedStyle(x).backgroundColor;x.dataset.tier='4';let b=getComputedStyle(x).backgroundColor;return [a,b]});assert.notEqual(colors[0],colors[1],'heatmap tier distinct');
  }
 }
 console.log(`${theme} ${width}: 17 pages, film, FAQ, links, heatmap`);await c.close();
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
