(() => {
  'use strict';
  const {translate:t, animate, arrows, swipe, enter} = window.AtlasHorizon;
  const words = {
    head: t("从用户访谈，", "從使用者訪談，", "From interviews", "インタビューを", "사용자 인터뷰를"),
    tail: t("到行动清单", "到行動清單", "to action.", "次の行動へ", "실행 목록으로"),
    lead: t("选几条反馈，整理成下午的评审清单。会后，回看哪些已通过，哪些还要跟进。", "選幾條使用者意見，整理成下午的評審清單。評審結束，再把決定和待辦分開。", "Pick a few comments for the afternoon review. Keep decisions and follow-ups separate when you’re done.", "気になる声を選び、午後のレビュー項目に。最後に決定事項と残ったタスクを整理します。", "오후에 검토할 피드백을 선택하세요. 검토가 끝나면 결정 사항과 후속 과제를 정리할 수 있습니다."),
    story: t("体验一次产品评审", "體驗一次產品評審", "Try a design review", "レビューを体験", "리뷰 체험"),
    notes: t("访谈摘录", "訪談摘錄", "Interviews", "インタビュー", "인터뷰"),
    review: t("原型评审", "原型評審", "Review", "レビュー", "리뷰"),
    recap: t("记录决定", "記錄決定", "Decisions", "決定事項", "결정 사항"),
    sample: t("互动示例", "互動範例", "Interactive example", "体験サンプル", "체험 예시"),
    main: t("免费体验 ATLAS", "免費體驗 ATLAS", "Try ATLAS free", "無料で体験", "무료로 체험하기"),
    explore: t("浏览产品功能", "瀏覽產品功能", "Explore features", "機能を見る", "기능 살펴보기"),
    select: t("选择要讨论的反馈", "選擇要討論的意見", "Choose feedback to discuss", "話し合う意見を選択", "논의할 피드백 선택"),
    quote0: t("“我想先试试，再决定要不要注册。”", "「我想先試試，再決定要不要註冊。」", "“I’d like to try it before I sign up.”", "「登録の前に、一度試してみたい。」", "“가입하기 전에 먼저 써 보고 싶어요.”"),
    quote1: t("“会议改了时间，待办还得手动改。”", "「會議改了時間，待辦還得手動改。」", "“When a meeting moves, I have to update my tasks by hand.”", "「会議の時間を変更したら、タスクも手動で直しています。」", "“회의 시간을 바꾸면 할 일도 직접 수정해야 해요.”"),
    quote2: t("“每次都要翻聊天记录找结论。”", "「會後總要翻聊天記錄，才知道決定了什麼。」", "“I keep scrolling back through chat to find our decisions.”", "「会議の結論を探すために、毎回チャットを読み返します。」", "“회의에서 결정한 내용을 찾으려면 채팅을 다시 봐야 해요.”"),
    task0: t("让访客在注册前试用产品", "讓訪客在註冊前試用產品", "Let visitors try ATLAS before signing up", "登録前に製品を試せるようにする", "가입 전에도 체험할 수 있도록 하기"),
    task1: t("会议改期时同步更新关联待办", "會議改期時同步更新相關待辦", "Reschedule linked tasks when meetings move", "会議の変更を関連タスクにも反映する", "회의 변경 시 관련 할 일도 업데이트하기"),
    task2: t("把评审结论放在会议记录开头", "把評審結論放在會議記錄開頭", "Put decisions at the top of the notes", "議事録の冒頭に決定事項をまとめる", "회의록 상단에 결정 사항 표시하기"),
    make: t("生成评审清单", "產生評審清單", "Build review list", "レビュー項目を作成", "리뷰 목록 만들기"),
    list: t("勾选评审通过的改进", "勾選評審通過的改進", "Mark approved changes", "採用する改善案を選択", "승인한 개선 사항 선택"),
    finish: t("整理评审结论", "整理評審結論", "Summarize review", "結果をまとめる", "리뷰 정리하기"),
    result: t("评审纪要", "評審紀要", "Review notes", "レビュー記録", "리뷰 기록"),
    decided: t("已通过", "已通過", "Approved", "採用", "승인됨"),
    left: t("待跟进", "待跟進", "Follow up", "要確認", "후속 과제"),
    copy: t("复制纪要", "複製紀要", "Copy notes", "記録をコピー", "기록 복사"),
    copied: t("已复制", "已複製", "Copied", "コピーしました", "복사됨"),
    manual: t("选中并复制纪要", "選取並複製紀要", "Select and copy the notes", "記録を選択してコピー", "기록을 선택하고 복사하세요"),
    again: t("重新体验", "重新體驗", "Start over", "やり直す", "다시 시작"),
    back: t("上一步", "上一步", "Back", "戻る", "뒤로"),
    tour: t("看看 ATLAS 能做什么", "看看 ATLAS 能做什麼", "Explore ATLAS", "ATLAS でできること", "ATLAS 살펴보기"),
    tourLead: t("选择一个场景，查看它用到的工具和处理步骤。", "選擇一個場景，查看相關工具和處理步驟。", "Choose a task to see which tools it uses and how it works.", "場面を選ぶと、使うツールと手順を確認できます。", "작업을 선택하면 사용 도구와 처리 단계를 볼 수 있습니다."),
    tabModels: t("模型选择", "模型選擇", "Models", "モデル", "모델"),
    tabWork: t("编程", "程式設計", "Code", "コード", "코딩"),
    tabSkills: t("工具连接", "工具連接", "Tools", "ツール", "도구"),
    tabFocus: t("专注记录", "專注記錄", "Focus", "集中", "집중"),
    tabLife: t("文字识别", "文字辨識", "OCR", "文字認識", "텍스트 인식"),
    agents: t("打开智能体中心", "開啟智能體中心", "Open agents", "エージェントを開く", "에이전트 열기"),
    models: t("为任务选一个模型", "為任務選一個模型", "Find a model for the task", "タスクに合うモデルを選ぶ", "작업에 맞는 모델 선택"),
    modelsLead: t("比较四个模型的运行方式和上下文长度，再试试不同的推理深度。", "比較四個模型的執行方式和上下文長度，再試試不同的推理深度。", "Compare where each model runs and how much context it holds. Then adjust its reasoning depth.", "4つのモデルの実行環境とコンテキスト長を比べ、推論の深さを調整できます。", "네 가지 모델의 실행 환경과 컨텍스트 길이를 비교하고 추론 수준을 조절하세요."),
    cost: t("用量规则", "用量規則", "Usage", "使用量", "사용량"),
    speed: t("响应速度", "回應速度", "Speed", "応答速度", "응답 속도"),
    depth: t("推理能力", "推理能力", "Reasoning", "推論", "추론"),
    synthesis: t("知识综合", "知識綜合", "Synthesis", "情報の統合", "정보 종합"),
    reason: t("推理深度", "推理深度", "Reasoning depth", "推論の深さ", "추론 수준"),
    more: t("你的工作习惯", "你的工作習慣", "Make it yours", "自分のスタイルに合わせる", "나에게 맞게 설정하기"),
    topic0: t("管理智能体与审批", "管理智能體與審批", "Agents and approvals", "エージェントと承認", "에이전트 및 승인"),
    body0: t("在智能体中心查看任务队列、运行历史和待审批的操作，逐项核对后再决定是否放行。", "在智能體中心查看任務佇列、執行歷史和待核准的操作，逐項確認後再決定是否放行。", "See queued tasks, activity history and requests awaiting your approval in one place.", "エージェントのタスク、実行履歴、承認待ちの操作を一覧で確認できます。", "대기 중인 작업, 실행 기록 및 승인이 필요한 요청을 한 곳에서 확인하세요."),
    topic1: t("调整主题和信息密度", "調整主題和資訊密度", "Theme and layout", "テーマと情報密度", "테마 및 정보 밀도"),
    body1: t("在浅色和深色之间切换，搭配五种强调色和三种间距，找到适合自己的阅读节奏。", "在淺色和深色之間切換，可搭配五種強調色和三種間距。", "Choose light or dark mode, five accent colors and three spacing options for the workspace.", "ライトとダーク、5種類のアクセントカラー、3段階の表示密度から選べます。", "밝은 화면과 어두운 화면, 강조 색상 다섯 가지, 세 가지 간격을 조합하세요."),
    topic2: t("回看你的专注时间", "回顧你的專注時間", "Focus history", "集中時間の振り返り", "집중 시간 기록"),
    body2: t("在 Insights 里回看过去 90 天的专注记录。选中某一天，查看当天的专注时长。", "在 Insights 檢視過去 90 天的專注記錄。選擇一天即可查看當天的專注時長。", "Explore 90 days of focus history in Insights. Choose a day to see how long you spent in focus sessions.", "Insights で過去90日間の集中記録を振り返り、日ごとの集中時間を確認できます。", "Insights에서 최근 90일간의 기록을 살펴보세요. 날짜별로 집중 시간을 확인할 수 있습니다."),
    topic3: t("开始一段专注计时", "開始一段專注計時", "Focus timer", "集中タイマー", "집중 타이머"),
    body3: t("打开专注计时器，给手头的工作留出一段不被打断的时间。", "開啟專注計時器，為手上的工作留出一段不受打擾的時間。", "Start a timer and set aside uninterrupted time for the task in front of you.", "タイマーを使って、目の前の作業に集中する時間を確保します。", "타이머를 시작하고 지금 하는 일에 집중하세요."),
    topic4: t("导出和管理数据", "匯出和管理資料", "Privacy and export", "プライバシーと書き出し", "개인정보 및 내보내기"),
    body4: t("在隐私设置中管理同步和备份。按需导出 JSON、Markdown、CSV 或 ICS 日历文件。", "在隱私設定管理同步和備份。可匯出 JSON、Markdown、CSV 或 ICS 行事曆檔案。", "Manage sync and backups in privacy settings. Choose JSON, Markdown, CSV or ICS when exporting.", "設定で同期とバックアップを管理できます。JSON、Markdown、CSV、ICS に書き出せます。", "개인정보 설정에서 동기화와 백업을 관리하고 JSON, Markdown, CSV, ICS로 내보낼 수 있습니다."),
    open: t("前往查看", "前往查看", "Open", "開く", "열기"),
    start: t("安排好你的今天", "安排好你的今天", "Plan your day", "今日の予定を立てる", "오늘 일정 계획하기"),
    workspace: t("打开工作台", "開啟工作區", "Open workspace", "ワークスペースを開く", "워크스페이스 열기"),
    mac: t("下载 Mac 版", "下載 Mac 版", "Get for Mac", "Mac 版を入手", "Mac용 다운로드"),
    pricing: t("比较订阅方案", "比較訂閱方案", "Compare plans", "プランを比較", "요금제 비교")
  };
  window.AtlasHorizon.localize(words);
// This three-step walkthrough has its own state. Leaving the page clears it.
const sheet=document.querySelector('.hz-sheet');
const steps=document.querySelector('.hz-steps');
const buttons=Array.from(steps.querySelectorAll('[data-hz-step]'));
const quotes=sheet.querySelector('.hz-quotes');
const list=sheet.querySelector('.hz-decisions');
const recap=sheet.querySelector('.hz-recap');
const manual=sheet.querySelector('.hz-manual');
const next=sheet.querySelector('.hz-next');
const back=sheet.querySelector('[data-sheet-back]');
const tally=sheet.querySelector('[data-tally]');
const checked=el=>Array.from(el.querySelectorAll('input:checked'),input=>Number(input.value));
const tasks=[words.task0,words.task1,words.task2];
const approved=new Set();
let step=0;
let version=0;
function updateCount(){
  const selected=checked(quotes);
  const accepted=selected.filter(i=>approved.has(i));
  next.disabled=!selected.length;
  buttons.slice(1).forEach(btn=>btn.disabled=!selected.length);
  tally.textContent=step===0?selected.length+' / '+tasks.length:accepted.length+' / '+selected.length;
  tally.hidden=step===2;
  sheet.style.setProperty('--progress',100*(step===0?selected.length/tasks.length:accepted.length/selected.length)+'%');
}
function show(stepIndex){
  const selected=checked(quotes);
  if(stepIndex<0 || stepIndex>2 || (stepIndex && !selected.length))return;
  const dx=stepIndex>step?32:-32;
  step=stepIndex;
  version++;
  steps.style.setProperty('--step',step);
  sheet.dataset.page=step;
  buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===step)));
  sheet.querySelector('[data-sheet-step]').textContent=[words.notes,words.review,words.recap][step];
  sheet.querySelector('h2').textContent=[words.select,words.list,words.result][step];
  quotes.hidden=step!==0;
  list.hidden=step!==1;
  recap.hidden=step!==2;
  manual.hidden=true;
  next.querySelector('span').textContent=[words.make,words.finish,words.copy][step];
  next.querySelector('svg').hidden=step===2;
  back.hidden=false;
  back.textContent=step===2?words.again:words.back;
  back.hidden=step===0;
  if(step===1){
    list.replaceChildren();
    selected.forEach(i=>{
      const row=document.createElement('label');
      row.className='hz-choice';
      const input=document.createElement('input');
      input.type='checkbox';
      input.checked=approved.has(i);
      input.value=i;
      const title=document.createElement('span');
      title.textContent=tasks[i];
      row.append(input,title);
      list.append(row);
    });
  }else if(step===2){
    recap.replaceChildren();
    const lines=[words.result];
    for(const accepted of [true,false]){
      const group=selected.filter(i=>approved.has(i)===accepted);
      if(!group.length)continue;
      const heading=document.createElement('h3');
      heading.textContent=accepted?words.decided:words.left;
      recap.append(heading);
      lines.push('',heading.textContent);
      group.forEach(i=>{
        const item=document.createElement('p');
        item.textContent=tasks[i];
        recap.append(item);
        lines.push('• '+tasks[i]);
      });
    }
    manual.value=lines.join('\n');
  }
  updateCount();
  animate(sheet.querySelector('.hz-page'),[{opacity:.16,transform:'translateX('+dx+'px)'},{opacity:1,transform:'none'}],360);
  [quotes,list,recap][step].querySelectorAll('.hz-choice,p').forEach((el,index)=>enter(el,index*45));
}
sheet.addEventListener('change',e=>{
  const idx=Number(e.target.value);
  if(step===1&&e.target.checked)approved.add(idx);
  else approved.delete(idx);
  updateCount();
  animate(tally,[{opacity:.25},{opacity:1}],220);
});
buttons.forEach((button,i)=>button.addEventListener('click',()=>{if(step!==i)show(i);}));
arrows(steps,'button:enabled',button=>button.click());
swipe(sheet,delta=>show(step+delta));
back.addEventListener('click',()=>{
  if(step===2){
    quotes.querySelectorAll('input').forEach(input=>input.checked=input.defaultChecked);
    approved.clear();
  }
  show(0);
  next.focus({preventScroll:true});
});
next.addEventListener('click',async ()=>{
  if(step<2){show(step+1);return;}
  const current=version;
  try{
    await navigator.clipboard.writeText(manual.value);
    if(version===current)next.querySelector('span').textContent=words.copied;
  }catch{
    if(version!==current)return;
    manual.hidden=false;
    manual.focus();
    manual.select();
    next.querySelector('span').textContent=words.manual;
  }
});
updateCount();

// Keep the product tour and the original 3D model explorer in sync with the keyboard.
const tabs=document.querySelector('.atlas-g-tabs');
const panel=document.getElementById('prod-panel');
function syncPanel(tab){
  tabs.querySelectorAll('[data-stage-tab]').forEach(btn=>btn.tabIndex=btn===tab?0:-1);
  panel.setAttribute('aria-labelledby',tab.id);
  animate(panel,[{opacity:.36,transform:'translateY(8px)'},{opacity:1,transform:'none'}],325);
}
tabs.addEventListener('click',event=>{
  const tab=event.target.closest('[data-stage-tab]');
  if(tab)syncPanel(tab);
});
arrows(tabs,'[data-stage-tab]',tab=>tab.click());
tabs.querySelectorAll('[aria-selected="false"]').forEach(tab=>tab.tabIndex=-1);
swipe(panel,delta=>{
  const options=Array.from(tabs.querySelectorAll('[data-stage-tab]'));
  const active=options.findIndex(tab=>tab.getAttribute('aria-selected')==='true');
  options[(active+options.length+delta)%options.length].click();
});
const matrix=document.querySelector('[data-atlas-model-matrix]');
arrows(matrix,'[data-model-pick]',btn=>btn.click());
arrows(matrix,'[data-reasoning-level]',btn=>btn.click());
arrows(matrix,'[data-m3d-pick]',btn=>btn.click());
function syncChoices(){
  matrix.querySelectorAll('[data-model-pick],[data-reasoning-level],[data-m3d-pick]').forEach(btn=>{
    btn.setAttribute('aria-pressed',String(btn.matches('.is-selected,.is-active')));
  });
}
new MutationObserver(syncChoices).observe(matrix,{subtree:true,attributes:true,attributeFilter:['class'],childList:true});
syncChoices();

})();
