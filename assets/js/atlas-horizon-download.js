(() => {
  'use strict';
  const {translate:t, animate, arrows, swipe, enter} = window.AtlasHorizon;
  const words = {
    preview: t("切换设备预览", "切換裝置預覽", "Choose a device", "プレビューする端末", "기기 미리보기"),
    zoom: t("放大设备界面", "放大裝置畫面", "Enlarge preview", "プレビューを拡大", "화면 확대"),
    details: t("查看版本信息", "檢視版本資訊", "Release details", "バージョン情報", "버전 정보"),
    verify: t("校验安装包", "驗證安裝檔", "Check your download", "ファイルを確認", "파일 확인"),
    ios: t("查看发布进度", "查看發佈進度", "View availability", "リリース情報", "출시 정보 보기"),
    web: t("体验网页版", "體驗網頁版", "Try it on the web", "Web 版を試す", "웹에서 사용하기"),
    forMac: t("适用于 macOS 14.0 及以上，兼容 Apple Silicon 和 Intel。", "適用於 macOS 14.0 或以上版本，支援 Apple Silicon 和 Intel。", "For macOS 14.0 or later on Apple Silicon and Intel.", "macOS 14.0 以降の Apple Silicon および Intel に対応。", "macOS 14.0 이상에서 Apple Silicon과 Intel을 지원합니다."),
    waiting: t("移动版正在等待 Apple 审批，暂未开放下载。", "行動版正在等待 Apple 審核，暫未開放下載。", "The mobile app is awaiting Apple review and is not yet available to download.", "モバイル版は Apple の審査待ちです。ダウンロードはまだできません。", "모바일 앱은 Apple 심사 대기 중이며 아직 다운로드할 수 없습니다."),
    lock: t("下载 Mac 版", "下載 Mac 版", "Download for Mac", "Mac 版をダウンロード", "Mac용 다운로드"),
    unlock: t("完成下方人机验证后，即可下载通用版 DMG。", "完成下方驗證後即可下載通用版 DMG。", "Complete the verification below to download the universal DMG.", "下の認証を完了すると、ユニバーサル版 DMG をダウンロードできます。", "아래 인증을 완료하면 범용 DMG를 다운로드할 수 있습니다."),
    sign: t("此版本以 Apple Development 证书签名，尚未通过 Apple 公证。", "此版本以 Apple Development 憑證簽署，尚未通過 Apple 公證。", "This build is signed with an Apple Development certificate. It has not been notarized by Apple.", "Apple Development 証明書で署名されています。Apple による公証は受けていません。", "Apple Development 인증서로 서명한 버전이며 Apple 공증은 받지 않았습니다."),
    checkTitle: t("核对下载的文件", "核對下載的檔案", "Check the file you downloaded", "ダウンロードしたファイルを確認", "다운로드한 파일 확인"),
    checkHelp: t("在此设备上计算 SHA-256，与下方发布值比对。文件不会上传。", "在此裝置計算 SHA-256，並與下方發佈值比對。檔案不會上傳。", "Compare the file’s SHA-256 with the published value below. Your file stays on this device.", "この端末で SHA-256 を計算し、下記の公開値と照合します。ファイルはアップロードされません。", "기기에서 SHA-256을 계산하고 아래의 공개 값과 비교합니다. 파일은 업로드되지 않습니다."),
    choose: t("选择 DMG 文件", "選取 DMG 檔案", "Choose a DMG", "DMG を選択", "DMG 파일 선택"),
    drop: t("或拖到这里", "或拖放至此", "or drop it here", "ここにドロップもできます", "또는 여기로 드래그하세요"),
    remove: t("清除", "清除", "Clear", "クリア", "지우기"),
    checking: t("正在计算 SHA-256…", "正在計算 SHA-256…", "Calculating SHA-256…", "SHA-256 を計算中…", "SHA-256 계산 중…"),
    match: t("校验值与此版本的发布值一致。", "驗證值與此版本的發佈值相同。", "The checksum matches this release.", "このリリースの SHA-256 と一致しました。", "이 버전의 체크섬과 일치합니다."),
    mismatch: t("校验值不一致，请检查版本或重新下载。", "驗證值不符，請確認版本或重新下載。", "The checksum differs. Check the version or download again.", "値が一致しません。バージョンを確認するか、再度ダウンロードしてください。", "체크섬이 다릅니다. 버전을 확인하거나 다시 다운로드하세요."),
    wrongSize: t("文件大小与此版本不符，请选择完整的安装包。", "檔案大小與此版本不符，請選取完整的安裝檔。", "File size differs from this release. Choose the complete download.", "ファイルサイズが異なります。完全なインストーラを選択してください。", "이 버전과 파일 크기가 다릅니다. 다운로드를 완료한 파일을 선택하세요."),
    notSupported: t("当前浏览器无法在本地计算，请手动核对下方 SHA-256。", "目前瀏覽器無法在本機計算，請手動核對下方 SHA-256。", "This browser cannot calculate the hash here. Compare the SHA-256 below manually.", "この環境では計算できません。下記の SHA-256 を手動で確認してください。", "현재 환경에서는 계산할 수 없습니다. 아래 SHA-256을 직접 확인하세요."),
    unreadable: t("无法读取，请重新选择一个 DMG 文件。", "無法讀取，請重新選取一個 DMG 檔案。", "Could not read the file. Choose one DMG.", "読み込めません。DMG を1つ選択してください。", "파일을 읽을 수 없습니다. DMG 한 개를 선택하세요."),
    guide: t("安装与首次启动说明", "安裝和首次啟動說明", "Installation and first launch", "インストールと初回起動", "설치 및 첫 실행"),
    info: t("设备与权限", "裝置與權限", "Devices and permissions", "デバイスと権限", "기기 및 권한"),
    features: t("原生应用功能", "原生應用程式功能", "Native app features", "ネイティブアプリの機能", "네이티브 앱 기능"),
    access: t("兼容性与系统权限", "相容性和系統權限", "Compatibility and permissions", "互換性とシステム権限", "호환성 및 시스템 권한")
  };
  window.AtlasHorizon.localize(words);
const gallery=document.querySelector('.hz-hardware');
const choices=Array.from(gallery.querySelectorAll('[data-hardware]'));
const images=Array.from(gallery.querySelectorAll('[data-preview]'));
const system=document.querySelector('[data-device-os]');
const platform=document.getElementById('download-page-title');
const mobileTabs=Array.from(document.querySelectorAll('[data-device-target]'));
const mobileCards=Array.from(document.querySelectorAll('[data-device-card]'));
let current=0;
function changeDevice(index){
  if(current===index)return;
  const direction=index>current?1:-1;
  current=index;
  const key=choices[index].dataset.hardware;
  choices.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===index)));
  images.forEach((img,i)=>img.hidden=i!==index);
  platform.textContent=images[index].alt;
  document.querySelector('[data-mac-action]').hidden=!!index;
  document.querySelector('[data-mobile-action]').hidden=!index;
  system.textContent=key==='ipad'?'iPadOS 17.0+':'iOS 17.0+';
  const tab=mobileTabs.find(button=>button.dataset.deviceTarget===key);
  if(tab && tab.getAttribute('aria-selected')!=='true')tab.click();
  animate(images[index],[{opacity:0,transform:'translateX('+direction*35+'px) scale(.94)'},{opacity:1,transform:'none'}],460);
  animate(platform,[{opacity:.35},{opacity:1}],280);
}
choices.forEach((btn,i)=>btn.addEventListener('click',()=>changeDevice(i)));
arrows(gallery,'[data-hardware]',(_,i)=>changeDevice(i));
swipe(gallery.querySelector('[data-hz-zoom]'),delta=>changeDevice((current+choices.length+delta)%choices.length));
// The detailed mobile gallery retains the native device tabs supplied by download.js.
function syncDevice(){
  const selected=mobileTabs.find(tab=>tab.getAttribute('aria-selected')==='true');
  if(!selected)return;
  const key=selected.dataset.deviceTarget;
  mobileTabs.forEach(tab=>tab.tabIndex=tab===selected?0:-1);
  mobileCards.forEach(card=>card.setAttribute('aria-pressed',String(card.dataset.deviceCard===key)));
  const active=choices.findIndex(btn=>btn.dataset.hardware===key);
  if(active>0)changeDevice(active);
  enter(document.getElementById(selected.getAttribute('aria-controls')));
}
const observer=new MutationObserver(syncDevice);
mobileTabs.forEach(tab=>{
  observer.observe(tab,{attributes:true,attributeFilter:['aria-selected']});
  tab.tabIndex=tab.getAttribute('aria-selected')==='true'?0:-1;
});
mobileCards.forEach(card=>{
  card.setAttribute('aria-pressed',card.dataset.active);
  card.addEventListener('keydown',event=>{
    if(event.key!=='Enter'&&event.key!==' ')return;
    event.preventDefault();
    card.click();
  });
});
swipe(document.querySelector('.dl-stage-viewport'),delta=>{
  const index=mobileTabs.findIndex(tab=>tab.getAttribute('aria-selected')==='true');
  mobileTabs[(index+delta+mobileTabs.length)%mobileTabs.length].click();
});

// Compare only this release in memory. The selected file never enters the download or account APIs.
const region=document.querySelector('.hz-drop');
const picker=document.getElementById('hz-package');
const choose=document.getElementById('hz-select');
const clear=document.getElementById('hz-clear');
const filename=region.querySelector('[data-filename]');
const message=region.querySelector('[data-result]');
let revision=0;
function result(state,text){
  region.dataset.status=state;
  message.textContent=text;
  clear.hidden=!state;
  region.setAttribute('aria-busy',String(state==='checking'));
}
async function verify(files){
  const check=++revision;
  const file=files[0];
  filename.textContent=file?.name||'';
  if(files.length!==1||!file)return result('error',words.unreadable);
  if(file.size!==Number(region.dataset.size))return result('error',words.wrongSize);
  const expected=document.getElementById('dl-sha256-value').textContent.trim().toLowerCase();
  if(!window.crypto?.subtle||!/^[a-f0-9]{64}$/.test(expected))return result('error',words.notSupported);
  result('checking',words.checking);
  try{
    const buffer=await file.arrayBuffer();
    if(check!==revision)return;
    const bytes=await window.crypto.subtle.digest('SHA-256',buffer);
    if(check!==revision)return;
    const actual=Array.from(new Uint8Array(bytes),value=>value.toString(16).padStart(2,'0')).join('');
    if(actual===expected)result('match',words.match);
    else result('error',words.mismatch);
  }catch{
    if(check===revision)result('error',words.unreadable);
  }
}
choose.addEventListener('click',()=>picker.click());
picker.addEventListener('change',()=>{
  if(picker.files.length)verify(picker.files);
  picker.value='';
});
clear.addEventListener('click',()=>{
  revision++;
  filename.textContent='';
  result('','');
  choose.focus({preventScroll:true});
});
region.addEventListener('dragover',event=>{
  event.preventDefault();
  event.dataTransfer.dropEffect='copy';
  region.classList.add('is-over');
});
region.addEventListener('dragleave',event=>{
  if(!region.contains(event.relatedTarget))region.classList.remove('is-over');
});
region.addEventListener('drop',event=>{
  event.preventDefault();
  region.classList.remove('is-over');
  verify(event.dataTransfer.files);
});

// Keep the download dialog's focus within the current verification step.
const gate=document.getElementById('dlGateModal');
gate.addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const focusable=Array.from(gate.querySelectorAll('button:enabled, iframe, a[href], [tabindex="0"]')).filter(el=>el.getClientRects().length);
  const first=focusable[0], last=focusable[focusable.length-1];
  if(event.shiftKey&&event.target===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&event.target===last){event.preventDefault();first.focus();}
});

})();
