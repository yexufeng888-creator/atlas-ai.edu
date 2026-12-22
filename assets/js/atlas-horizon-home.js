/* Horizon timeline and an isolated, editable preview of the local workspace. */
(() => {
  'use strict';
  const {translate:t,animate,arrows,motion} = window.AtlasHorizon;
  const $=selector=>document.querySelector(selector);
  const all=selector=>Array.from(document.querySelectorAll(selector));
  const day=$('.hz-day');
  if(!day)return;
  const links=all('[data-moment]');
  const cards=all('[data-item].hz-event');
  const input=$('[data-sandbox-input]');
  const reset=$('.hz-reset');
  const snapshot=$('.hz-snapshot');
  const materials=$('.hz-materials');
  const files=all('[data-hz-file]');
  const edit=t('修改','修改','Edit','編集','수정');
  const cancel=t('取消','取消','Cancel','キャンセル','취소');
  const returnLabel=snapshot.title;
  const setFile=file=>{
    files.forEach(button=>{
      const active=button===file;
      button.setAttribute('aria-expanded',String(active));
      document.getElementById(button.getAttribute('aria-controls')).hidden=!active;
    });
  };
  files.forEach(button=>button.addEventListener('click',()=>{
    setFile(button.getAttribute('aria-expanded')==='true'?null:button);
  }));
  materials.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    const file=files.find(button=>button.getAttribute('aria-expanded')==='true');
    if(!file)return;
    event.stopPropagation();
    setFile(null);
    file.focus({preventScroll:true});
  });
  const confirm=$('.hz-confirm');
  const save=$('.hz-save');
  const commit=$('[data-sandbox-commit]');
  const status=$('#hz-state');
  const agenda=$('.hz-events');
  const prompt=$('#hz-prompt');
  const sampleTitle=$('.hz-agenda-title h3');
  const today=sampleTitle.textContent;
  const generic=t('安排预览','安排預覽','Your preview','予定のプレビュー','일정 미리보기');
  const preference=t('偏好','偏好','Pref.','好み','선호');
  const confirmLabel=confirm.textContent;
  const pending=t('待确认','待確認','To confirm','未確定','확인 대기');
  const done=t('已确认','已確認','Confirmed','確定済み','확인됨');
  const saved=t('已保存到工作台','已儲存至工作區','Saved to workspace','ワークスペースに保存しました','워크스페이스에 저장됨');
  const noMatch=t('示例里还没有与这件事相关的记忆。','範例中還沒有相關的記憶。','No matching memory in this example.','この例に関連する記憶はありません。','예시에 관련 기억이 없습니다.');
  const emptyText=t('写下一件想做的事','寫下一件想做的事','Add a task','予定を入力してください','할 일을 입력하세요');
  const noTask=t('作为偏好保留，不会新增待办。','保留為偏好，不會新增待辦。','Saved as a preference. No task will be added.','好みとして扱い、タスクには追加しません。','선호 사항으로만 저장되며 할 일이 추가되지 않습니다.');
  const data=cards.map((card,i)=>({
    original:card.dataset.example,
    text:card.dataset.example,
    time:links[i].querySelector('time').dateTime,
    caption:links[i].querySelector('span').textContent,
    // Typed text is a draft. Commit and undo replace the same snapshot for
    // the agenda, the horizon and the editor. No real workspace is involved.
    applied:{text:card.dataset.example,confirmed:false},
    history:[],
    confirmed:false
  }));
  const savedValues=new Set();
  let selected=1;
  let workspace;
  const timeline=()=>Array.from(day.querySelectorAll('[data-moment]'));

  // Draw the minute marks along the quadratic horizon in normalized SVG units.
  let ticks='';
  for(let i=1;i<100;i++){
    if([19,24,50,76,81].some(n=>Math.abs(i-n)<1.5))continue;
    const y=100*Math.pow(i/50-1,2),len=i%5===0?9:4.4;
    ticks+=`M${i*10} ${y+3}l${(50-i)/50*len*.16} ${len}`;
  }
  $('#hz-ticks').setAttribute('d',ticks);
  function paint(index,minute,selected=false,scrub=false){
    links.forEach((link,i)=>{
      if(i===index)link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    });
    window.dispatchEvent(new CustomEvent('atlas-moment',{detail:{minutes:minute,selected,scrub}}));
  }
  const clockOf=link=>minutes(link.querySelector('time').dateTime);
  function highlight(i,commit=false){
    const link=links[i];
    if(commit){
      const stamp=link.querySelector('time').dateTime;
      const name=link.querySelector('span').textContent;
      const time=snapshot.querySelector('time');
      time.dateTime=time.textContent=stamp;
      snapshot.querySelector('span').textContent=name;
      snapshot.setAttribute('aria-label',[stamp,name,returnLabel].join(' · '));
      snapshot.hidden=false;
    }
    paint(i,clockOf(link),commit);
  }
  snapshot.addEventListener('click',()=>links[selected].focus({preventScroll:true}));
  function select(i){
    selected=i;
    input.value=data[i].text;
    if(workspace)render();
    else highlight(i,true);
  }
  let pointer=null;
  let suppressUntil=0;
  links.forEach((link,i)=>{
    link.addEventListener('pointerenter',event=>{
      if(!pointer && event.pointerType==='mouse') highlight(i);
    });
    link.addEventListener('focus',()=>{if(!pointer)highlight(i);});
    link.addEventListener('click',()=>select(i));
  });
  arrows(day,'[data-moment]',link=>select(links.indexOf(link)));
  day.addEventListener('pointerleave',()=>{if(!pointer)highlight(selected);});
  day.addEventListener('focusout',event=>{if(!day.contains(event.relatedTarget)&&!pointer)highlight(selected);});
  day.addEventListener('dragstart',event=>event.preventDefault());
  day.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0)return;
    suppressUntil=0;
    const centers=timeline().map(link=>{
      const rect=link.getBoundingClientRect();
      return rect.left+rect.width/2;
    });
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,left:centers[0],width:centers[2]-centers[0]};
  });
  day.addEventListener('pointermove',event=>{
    if(!pointer||event.pointerId!==pointer.id)return;
    const dx=Math.abs(event.clientX-pointer.x);
    if(pointer.position===undefined){
      if(dx<8||dx<Math.abs(event.clientY-pointer.y))return;
      day.setPointerCapture(event.pointerId);
      day.classList.add('is-scrubbing');
    }
    pointer.position=Math.min(2,Math.max(0,2*(event.clientX-pointer.left)/pointer.width));
    const order=timeline(),left=Math.min(1,Math.floor(pointer.position));
    const a=clockOf(order[left]),b=clockOf(order[left+1]);
    const interpolated=a+(b-a)*(pointer.position-left);
    paint(links.indexOf(order[Math.round(pointer.position)]),interpolated,false,true);
  });
  function release(event){
    if(event.pointerId!==pointer?.id)return;
    // On touch the pressed <time> or dot has implicit capture. Its bubbling
    // loss while capture transfers to the rail is not the end of the drag.
    if(event.type==='lostpointercapture'&&event.target!==day)return;
    const position=pointer.position;
    pointer=null;
    day.classList.remove('is-scrubbing');
    if(position===undefined)return;
    suppressUntil=performance.now()+450;
    if(event.type==='pointerup')select(links.indexOf(timeline()[Math.round(position)]));
    else highlight(selected);
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,release);
  day.addEventListener('click',event=>{
    if(event.detail && performance.now()<suppressUntil){event.preventDefault();event.stopImmediatePropagation();}
  },true);

  // Match only the sample memories. Personal workspace contents stay out of the public demo.
  const tags=[['访谈','訪談','interview','インタビュー','인터뷰'],['林峰','Alex','原型','prototype','アレックス','알렉스'],['陈晨','陳晨','Chen','チェン','첸','排期']];
  const examples=cards.map((card,i)=>({id:'demo-'+i,title:card.dataset.memory,category:'work',tags:tags[i]}));
  examples.push({id:'demo-pref',title:$('#hz-insight').dataset.prefMemory,category:'preferences',tags:['结论','結論','conclusion','결론']});
  const clock=/(?:[01]?\d|2[0-3])[:：][0-5]\d/;
  const prefix=/^(?:(?:今天|今日|오늘|today)\s*)?(?:早上|上午|中午|下午|晚上|午前|午後|오전|오후)?\s*(?:[01]?\d|2[0-3])[:：][0-5]\d(?:\s*(?:am|pm)\b)?(?:\s*[,，])?\s*/i;
  const sameActivity=demo=>demo.text.trim().replace(clock,'')===demo.original.replace(clock,'');
  function minutes(value){
    const [h,m]=value.split(/[:：]/).map(Number);
    return h*60+m;
  }
  function parse(demo,i){
    const text=demo.text.trim();
    if(!text)return {empty:true,label:'—',order:1600,title:emptyText,action:'',memory:emptyText};
    const result=workspace.analyzeInput(text,examples);
    const pref=result.intent==='memory';
    const preparation=!pref&&text.match(/[，,。.！!]\s*((?:提前|先|会前|會前|记得|記得|随后|然后|事前に|まず|미리\s|먼저\s|prepare\s|first,\s).+)$/i);
    const subject=preparation?.index>0?text.slice(0,preparation.index):text;
    const due=pref?'':workspace.scheduleFromText(subject);
    const time=due.match(clock);
    const customDay=due.replace(/今天|今日|오늘|\btoday\b/ig,'').replace(/(?:上午|早上|中午|下午|傍晚|晚上|午前|午後|오전|오후)?\s*(?:[01]?\d|2[0-3])[:：][0-5]\d(?:\s*(?:am|pm)\b)?/i,'').replace(/\bat\b/i,'').trim();
    let label=pref?preference:due?t('日程','日程','Task','予定','일정'):t('待定','待定','TBD','未定','미정');
    let title=subject;
    let order=1500;
    if(time){
      let minute=minutes(time[0]);
      if(/下午|晚上|傍晚|午後|오후|pm/i.test(due)&&minute<720)minute+=720;
      if(/上午|早上|午前|오전|am/i.test(due)&&minute>=720&&minute<780)minute-=720;
      label=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
      if(!customDay)order=minute;
      title=subject.replace(prefix,'')||subject;
    }
    const preferred=result.related_memories.find(entry=>entry.id==='demo-pref');
    const match=result.related_memories.find(entry=>{
      const source=examples.find(example=>example.id===entry.id);
      return source.tags.some(tag=>subject.toLowerCase().includes(tag.toLowerCase()));
    });
    const memory=sameActivity(demo)?examples[i]:pref?preferred:match||result.related_memories[0];
    const action=pref?noTask:preparation?preparation[1]:due&&!prefix.test(text)?due:'';
    return {pref,due,title:title.replace(/[。！.]$/,''),label,order,action,memory:memory?.title||noMatch};
  }

  const quick=document.createElement('button');
  quick.type='button';
  quick.className='hz-quick';
  quick.addEventListener('click',()=>{
    update(input.value.replace(clock,quick.dataset.time));
    status.textContent=quick.dataset.time+' · '+pending;
  });
  function guidance(demo,row,stored){
    if(stored&&demo.confirmed){
      prompt.textContent=saved;
    }else if(demo.confirmed){
      prompt.textContent=t('已在示例中确认，你可以随时撤销。','已在範例中確認，可以隨時撤銷。','Confirmed in this example. You can undo it.','この例で確定しました。いつでも元に戻せます。','예시에서 확인했습니다. 언제든 되돌릴 수 있습니다.');
    }else if(!row.pref&&prefix.test(demo.text)){
      const alternative=['09:30','16:00','19:00'][selected];
      const time=row.label===alternative?demo.time:alternative;
      quick.dataset.time=time;
      const name=sameActivity(demo)?demo.caption:t('时间','時間','time','時間','시간');
      const before=t('试着把'+(name==='原型评审'?'评审':name),'試著把'+name,'Try moving '+name.toLowerCase()+' ','予定を','일정을 ');
      const after=t('，看看日程怎么变。','，看看日程怎麼變。',' to see the schedule change.',' に変更してみましょう。','(으)로 변경해 보세요.');
      quick.textContent=t('改到 '+time,'改到 '+time,'to '+time,time,time);
      if(!quick.isConnected)prompt.replaceChildren(document.createTextNode(''),quick,document.createTextNode(''));
      prompt.firstChild.nodeValue=before;
      prompt.lastChild.nodeValue=after;
    }else prompt.textContent=row.pref?noTask:t('写下一个时间和一件事，看看日程怎么变。','寫下一個時間和一件事，看看日程怎麼變。','Type a time and a task to see your schedule change.','時間と予定を入力してみましょう。','시간과 할 일을 입력해 보세요.');
  }
  function reorder(parent,nodes,keys){
    const sorted=nodes.slice().sort((a,b)=>keys[nodes.indexOf(a)]-keys[nodes.indexOf(b)]);
    const current=Array.from(parent.children).filter(el=>nodes.includes(el));
    if(sorted.every((el,j)=>current[j]===el))return;
    const focus=document.activeElement;
    const old=nodes.map(el=>el.getBoundingClientRect().top);
    sorted.forEach(el=>parent.append(el));
    if(nodes.includes(focus))focus.focus({preventScroll:true});
    if(parent!==day&&!motion.matches)nodes.forEach((el,j)=>{
      const dy=old[j]-el.getBoundingClientRect().top;
      if(dy)animate(el,[{transform:`translateY(${dy}px)`},{transform:'none'}],350);
    });
  }
  function render(){
    const demo=data[selected];
    const rows=data.map((item,i)=>parse({...item,text:item.applied.text},i));
    const row=demo.applied.text===demo.text?rows[selected]:parse(demo,selected);
    const editing=!demo.confirmed&&(demo.applied.confirmed||demo.text!==demo.applied.text);
    // Preserve live previews for custom examples. A proposed time stays in
    // the editor until the user confirms it, including on a second edit.
    if(editing&&!sameActivity(demo)&&!demo.applied.confirmed)rows[selected]=row;
    const stored=savedValues.has(demo.text.trim());
    const confirmed=demo.confirmed;
    sampleTitle.textContent=rows.every(item=>item.order<1440)?today:generic;
    const keys=rows.map((item,i)=>{
      const card=cards[i];
      const checked=data[i].applied.confirmed;
      card.setAttribute('aria-pressed',String(i===selected));
      card.classList.toggle('checked',checked);
      card.setAttribute('aria-label',[item.label,item.title,checked?done:'',i===selected?item.action:''].filter(Boolean).join(' · '));
      const stampLabel=card.querySelector('time');
      stampLabel.textContent=item.label;
      stampLabel.title=item.due||item.label;
      card.querySelector('strong').textContent=item.title;
      card.querySelector('.hz-linkage').textContent=item.action;
      const shifted=checked&&item.order<1440&&!item.empty;
      const stamp=links[i].querySelector('time');
      stamp.dateTime=stamp.textContent=shifted?item.label:data[i].time;
      links[i].querySelector('span').textContent=shifted&&!sameActivity({...data[i],text:data[i].applied.text})?t('我的安排','我的安排','My task','自分の予定','내 일정'):data[i].caption;
      return minutes(stamp.dateTime);
    });
    reorder(agenda,cards,rows.map(item=>item.order));
    reorder(day,links,keys);
    highlight(selected,true);
    materials.hidden=selected!==1||!sameActivity(demo);
    $('.hz-decision').hidden=materials.hidden;
    if(materials.hidden)setFile(null);
    snapshot.hidden=!sameActivity(demo)&&row.order>=1440;
    const insight=$('[data-sandbox-memories]');
    const message=row.empty?'':row.memory;
    if(insight.textContent!==message){
      insight.textContent=message;
      animate(insight,[{opacity:.25},{opacity:1}],280);
    }
    guidance(demo,row,stored);
    status.textContent=stored?saved:confirmed?done:row.empty?t('等待输入','等待輸入','Waiting for input','入力待ち','입력 대기'):pending;
    status.classList.toggle('done',confirmed);
    input.readOnly=confirmed;
    confirm.disabled=Boolean(row.empty);
    confirm.classList.toggle('undo',confirmed);
    const label=stored&&confirmed?t('编辑示例','編輯範例','Edit example','例を編集','예시 편집'):confirmed?t('撤销','撤銷','Undo','元に戻す','되돌리기'):row.pref?t('确认偏好','確認偏好','Confirm preference','好みを確定','선호 확인'):confirmLabel;
    if(confirm.dataset.action!==label){
      confirm.dataset.action=label;
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      const path=document.createElementNS(svg.namespaceURI,'path');
      svg.setAttribute('viewBox','0 0 24 24');
      svg.setAttribute('aria-hidden','true');
      path.setAttribute('d',stored?'M4 20l4-1 12-12-3-3L5 16z':confirmed?'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 6 6v2':'M4 12l5 5L20 6');
      svg.append(path);
      confirm.replaceChildren(label,svg);
    }
    all('[data-sandbox-preset]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.sandboxPreset===demo.text));
    });
    reset.hidden=!editing&&!confirmed;
    reset.textContent=editing?cancel:edit;
    if(editing&&row.order<1440&&row.label!==rows[selected].label)status.textContent=row.label+' · '+pending;
    save.hidden=!confirmed&&!stored;
    commit.disabled=!confirmed||stored;
    commit.hidden=stored;
    save.querySelector('a').hidden=!stored;
  }
  function update(text){
    const demo=data[selected];
    demo.text=text;
    demo.confirmed=false;
    if(input.value!==text)input.value=text;
    render();
  }
  function init(){
    if(workspace||!window.AtlasOS)return;
    workspace=window.AtlasOS;
    cards.forEach((btn,i)=>{
      btn.disabled=false;
      btn.addEventListener('click',()=>{
        select(i);
        if(input.getBoundingClientRect().bottom<80)input.scrollIntoView({block:'center',behavior:motion.matches?'instant':'smooth'});
      });
    });
    all('[data-sandbox-preset]').forEach(button=>{
      button.disabled=false;
      button.addEventListener('click',()=>update(button.dataset.sandboxPreset));
    });
    input.addEventListener('input',()=>update(input.value));
    input.addEventListener('keydown',event=>{
      if(event.key==='Enter'&&!event.isComposing&&!event.shiftKey&&!input.readOnly){
        event.preventDefault();
        if(!confirm.disabled)confirm.click();
      }
    });
    function restore(snapshot){
      const demo=data[selected];
      demo.applied=snapshot;
      demo.text=input.value=snapshot.text;
      demo.confirmed=snapshot.confirmed;
      render();
    }
    function cancelEdit(){
      restore(data[selected].applied);
      (input.readOnly?confirm:input).focus({preventScroll:true});
    }
    function startEdit(){
      data[selected].confirmed=false;
      render();
      input.focus({preventScroll:true});
    }
    input.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!event.isComposing&&!reset.hidden&&!input.readOnly){
        event.preventDefault();
        cancelEdit();
      }
    });
    reset.addEventListener('click',()=>input.readOnly?startEdit():cancelEdit());
    confirm.addEventListener('click',()=>{
      const demo=data[selected];
      if(!input.value.trim())return;
      if(demo.confirmed){
        if(savedValues.has(demo.text.trim())){startEdit();return;}
        restore(demo.history.pop()||{text:demo.original,confirmed:false});
        return;
      }
      if(!demo.applied.confirmed||demo.text!==demo.applied.text)demo.history.push(demo.applied);
      restore({text:demo.text,confirmed:true});
      if(!save.hidden)animate(save,[{opacity:0},{opacity:1}],260);
    });
    commit.addEventListener('click',()=>{
      const demo=data[selected],text=demo.text.trim();
      if(!demo.confirmed||!text||savedValues.has(text)||commit.disabled)return;
      commit.disabled=true;
      try {
        if(!workspace.commitSandboxAnalysis(text))throw new Error();
        savedValues.add(text);
        render();
        save.querySelector('a').focus({preventScroll:true});
      }catch{
        commit.disabled=false;
        status.textContent=t('保存未完成，请重试','儲存未完成，請重試','Could not save. Retry.','再度保存してください','다시 저장해 주세요');
      }
    });
    files.forEach(button=>button.disabled=false);
    arrows(agenda,'.hz-event',button=>select(cards.indexOf(button)));
    agenda.addEventListener('keydown',event=>{
      if(event.altKey||event.metaKey||event.ctrlKey||!['ArrowUp','ArrowDown'].includes(event.key))return;
      const group=Array.from(agenda.querySelectorAll('.hz-event'));
      const index=group.indexOf(event.target);
      if(index<0)return;
      event.preventDefault();
      const next=group[(index+(event.key==='ArrowDown'?1:-1)+group.length)%group.length];
      next.focus({preventScroll:true});
      select(cards.indexOf(next));
    });
    data[selected].text=input.value;
    render();
  }
  // Depth lives on a decorative plane. Neither line boxes nor hit areas move.
  const fine=matchMedia('(hover: hover) and (pointer: fine)');
  for(const el of [...cards,...files,...links,snapshot]){
    const neutral=()=>{
      el.classList.remove('is-pressed');
      el.style.removeProperty('--hz-x');
      el.style.removeProperty('--hz-y');
    };
    el.addEventListener('pointermove',event=>{
      if(motion.matches||!fine.matches||event.pointerType!=='mouse'||pointer)return;
      const box=el.getBoundingClientRect();
      el.style.setProperty('--hz-x',((.5-(event.clientY-box.top)/box.height)*3).toFixed(2)+'deg');
      el.style.setProperty('--hz-y',(((event.clientX-box.left)/box.width-.5)*4).toFixed(2)+'deg');
    },{passive:true});
    el.addEventListener('pointerdown',event=>{
      if(event.isPrimary&&event.button===0)el.classList.add('is-pressed');
    },{passive:true});
    for(const type of ['pointerleave','pointerup','pointercancel','blur'])el.addEventListener(type,neutral,{passive:true});
  }
  if(window.AtlasOS)init();
  else window.addEventListener('atlas:state-ready',init,{once:true});
})();
