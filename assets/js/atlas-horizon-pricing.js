(() => {
  'use strict';
  const {translate:t, animate, arrows, swipe, enter} = window.AtlasHorizon;
  const words = {
    head: t("选择适合你的方案", "選擇適合你的方案", "Choose your plan", "あなたに合うプランを", "내게 맞는 요금제"),
    lead: t("从免费版开始，按需要增加云端用量。", "從免費版開始，按需要增加雲端用量。", "Start free and add cloud capacity when you need it.", "無料で始めて、必要に応じてクラウド利用枠を増やせます。", "무료로 시작하고 필요할 때 클라우드 사용량을 늘리세요."),
    cycle: t("计费周期", "計費週期", "Billing cycle", "お支払いの周期", "결제 주기"),
    month: t("按月付费", "按月付費", "Monthly", "月払い", "월간"),
    year: t("按年付费", "按年付費", "Yearly", "年払い", "연간"),
    currency: t("显示币种", "顯示幣別", "Display currency", "表示通貨", "표시 통화"),
    compare: t("对比方案", "比較方案", "Compare plans", "プランを比較", "요금제 비교"),
    all: t("查看全部七档", "查看全部七種方案", "View all seven plans", "全7プランを見る", "전체 7개 요금제"),
    change: t("选择任意两档进行比较", "選擇任意兩種方案進行比較", "Choose any two plans", "2つのプランを選択", "비교할 요금제 두 개를 선택하세요"),
    first: t("左侧方案", "左側方案", "Left plan", "左のプラン", "왼쪽 요금제"),
    second: t("右侧方案", "右側方案", "Right plan", "右のプラン", "오른쪽 요금제"),
    diff: t("只看差异", "只看差異", "Differences only", "違いのみ表示", "차이점만 보기"),
    flip: t("交换两栏", "交換兩欄", "Swap plans", "左右のプランを入れ替える", "두 요금제 위치 바꾸기"),
    quota: t("用量与功能", "用量和功能", "Usage and features", "利用枠と機能", "사용량 및 기능"),
    tokens: t("每月 Token", "每月 Token", "Monthly tokens", "月間トークン", "월간 토큰"),
    chats: t("每月对话", "每月對話", "Monthly chats", "月間チャット", "월간 대화"),
    agents: t("智能体执行", "智能體執行", "Agent runs", "エージェント実行", "에이전트 실행"),
    reasoning: t("推理深度", "推理深度", "Reasoning", "推論の深さ", "추론 깊이"),
    memoryLimit: t("记忆和文档", "記憶和文件", "Memories and files", "記憶とファイル", "기억 및 문서"),
    ocrLimit: t("识别与设备", "辨識和裝置", "OCR, voice and devices", "認識とデバイス", "인식 및 기기"),
    extras: t("其他权益", "其他權益", "More benefits", "その他の特典", "추가 혜택"),
    local: t("本机推理与自备密钥", "本機推論與自備金鑰", "Local inference and BYOK", "ローカル推論と BYOK", "로컬 추론 및 BYOK"),
    uncharged: t("不占用 ATLAS 云端额度", "不佔用 ATLAS 雲端額度", "No ATLAS cloud usage", "ATLAS のクラウド枠は消費しません", "ATLAS 클라우드 할당량 미사용"),
    plans: t("全部七档方案", "全部七種方案", "All seven plans", "全7プラン", "전체 7개 요금제"),
    plan: t("方案", "方案", "Plan", "プラン", "요금제"),
    cost: t("价格", "價格", "Price", "料金", "가격"),
    table: t("完整用量对照表", "完整用量比較表", "Full comparison table", "利用枠の一覧表", "전체 사용량 표"),
    pick: t("加入对比", "加入比較", "Compare", "比較する", "비교하기"),
    detail: t("查看对比", "查看比較", "View comparison", "比較を見る", "비교 보기"),
    byok: t("使用本机模型或自备密钥", "使用本機模型或自備金鑰", "Use local models or your own API key", "ローカルモデルと自分の API キー", "로컬 모델 또는 개인 API 키 사용"),
    byokInfo: t("在 Apple Silicon 上本地运行 Astryv、Kerovi，或在 Ask 中使用自己的服务商密钥，都不占用 ATLAS 的月度云端额度。", "在 Apple Silicon 上於本機執行 Astryv、Kerovi，或在 Ask 使用自己的服務商金鑰，都不佔用 ATLAS 的每月雲端額度。", "Running Astryv or Kerovi locally on Apple Silicon or using your own provider key in Ask leaves your ATLAS cloud quota untouched.", "Apple Silicon 上の Astryv・Kerovi や、Ask で自分の API キーを利用する場合は、月間クラウド枠を消費しません。", "Apple Silicon에서 Astryv와 Kerovi를 로컬로 실행하거나 Ask에서 개인 API 키를 쓰면 ATLAS 월간 클라우드 한도가 차감되지 않습니다."),
    config: t("在 Ask 中配置", "在 Ask 中設定", "Set up in Ask", "Ask で設定", "Ask에서 설정하기"),
    terms: t("订阅、续费与退款", "訂閱、續費和退款", "Subscriptions, renewals and refunds", "登録、更新、返金", "구독, 갱신 및 환불"),
    renew: t("订阅为数字服务，付款确认后生效。订阅会自动续费，可在账单页面取消，或通过电子邮件联系我们。", "訂閱為數位服務，確認付款後即生效。訂閱會自動續費，可在帳單頁面取消，或透過電子郵件聯絡我們。", "Digital subscriptions activate after payment is confirmed and renew automatically. Cancel through the billing portal or contact us by email.", "デジタルサービスはお支払いの確認後に有効になり、自動更新されます。請求ページかメールで解約できます。", "디지털 구독은 결제 확인 후 활성화되며 자동 갱신됩니다. 청구 페이지에서 취소하거나 이메일로 문의하세요."),
    policy: t("计费和退款政策", "計費和退款政策", "Billing and refund policy", "お支払いと返金について", "청구 및 환불 정책"),
    use: t("AI 使用政策", "AI 使用政策", "AI acceptable use", "AI 利用規定", "AI 이용 정책"),
    pass: t("ATLAS 通行证", "ATLAS 通行證", "ATLAS Pass", "ATLAS パス", "ATLAS 패스"),
    passInfo: t("移动指针或用手指拖动，看看光线如何掠过卡面。这是交互预览，不代表订阅权益。", "移動游標或用手指拖曳，看看光線如何掠過卡面。此為互動預覽，不代表訂閱權益。", "Move your pointer or drag to see the light shift. This interactive preview does not represent a subscription.", "ポインターや指を動かして光の反射を確認できます。表示は体験用で、契約内容を示すものではありません。", "포인터를 움직이거나 드래그해 빛의 반사를 확인하세요. 구독 혜택과 무관한 체험용 미리보기입니다."),
    account: t("管理我的订阅", "管理我的訂閱", "Manage my subscription", "契約を管理", "구독 관리")
  };
  window.AtlasHorizon.localize(words);
const root=document.querySelector('[data-atlas-pricing]');
const selectors=Array.from(root.querySelectorAll('[data-plan]'));
const sides=Array.from(root.querySelectorAll('[data-side]'));
const differences=root.querySelector('[data-differences]');
const grid=root.querySelector('[data-tier-grid]');
const comparison=root.querySelector('[data-comparison]');
const rowKeys=['tokens','chats','agents','reasoning','memoryLimit','ocrLimit','extras','local'];
let entries=new Map();
let picks=['free','pro'];
function node(tag,text,className){
  const el=document.createElement(tag);
  if(className)el.className=className;
  el.textContent=text;
  return el;
}
function price(el,tier,direction){
  const amount=el.querySelector('.hz-amount');
  const sum=node('span',tier.price);
  amount.replaceChildren(sum,node('small',tier.suffix));
  animate(sum,[{opacity:0,transform:'translateY('+direction*10+'px)'},{opacity:1,transform:'none'}],320);
  const hint=el.querySelector('.hz-settle');
  hint.textContent=tier.equivText;
  hint.hidden=!tier.equivText;
  const link=el.querySelector('[data-subscribe]');
  link.textContent=tier.ctaText;
  link.href=tier.href;
}
function updateRows(){
  const fragment=document.createDocumentFragment();
  for(const key of rowKeys){
    const values=picks.map(id=>key==='local'?words.uncharged:entries.get(id)[key]);
    if(differences.checked&&values[0]===values[1])continue;
    const row=node('div','','hz-pair');
    row.dataset.field=key;
    row.append(node('h4',words[key]));
    values.forEach(value=>row.append(node('p',value)));
    fragment.append(row);
  }
  comparison.replaceChildren(fragment);
}
function render(){
  if(!entries.size)return;
  picks.forEach((id,i)=>{
    selectors[i].value=id;
    const offer=entries.get(id);
    sides[i].dataset.tier=id;
    price(sides[i],offer,i?1:-1);
  });
  updateRows();
  grid.querySelectorAll('[data-compare-tier]').forEach(link=>{
    const id=link.dataset.compareTier;
    link.textContent=picks.includes(id)?words.detail:words.pick;
    link.setAttribute('aria-label',link.textContent+' · '+entries.get(id).name);
  });
}
function choose(side,id){
  if(!entries.has(id)||id===picks[side])return;
  // Choosing the opposite plan exchanges the columns, preserving a useful comparison.
  if(picks.includes(id))picks.reverse();
  else picks[side]=id;
  render();
  animate(comparison,[{opacity:.36},{opacity:1}],300);
}
selectors.forEach((select,i)=>select.addEventListener('change',()=>choose(i,select.value)));
root.querySelector('.hz-swap').addEventListener('click',()=>choose(0,picks[1]));
differences.addEventListener('change',()=>{
  updateRows();
  enter(comparison);
});
grid.addEventListener('click',event=>{
  const link=event.target.closest('[data-compare-tier]');
  if(!link||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
  const id=link.dataset.compareTier;
  if(!picks.includes(id))choose(1,id);
});
arrows(root.querySelector('.hz-price-controls'),'[data-billing-cycle]',btn=>btn.click());
root.addEventListener('atlas:offers',event=>{
  const {offers}=event.detail;
  entries=new Map(offers.map(offer=>[offer.id,offer]));
  selectors.forEach(select=>{
    if(select.options.length)return;
    for(const offer of offers)select.add(new Option(offer.name,offer.id));
  });
  render();
});

})();
