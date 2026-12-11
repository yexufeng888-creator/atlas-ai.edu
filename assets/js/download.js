(function (window, document) {
  'use strict';

  const PKG_SEGMENTS = ['assets', 'downloads', 'ATLAS-2.0.1-macOS-Universal.dmg'];
  const PKG_NAME = 'ATLAS-2.0.1-macOS-Universal.dmg';

  const COPY = {
    'zh-cn': {
      title: '下载 ATLAS 2.0 - macOS 原生客户端与多端发布说明',
      description: '通过人机安全验证后下载 ATLAS 2.0 macOS Universal 原生客户端（.dmg，兼容 Apple Silicon 与 Intel）；查看 iOS 端（包括 iPhone、iPhone Duo 与 iPad）审批与上线说明。',
      hero: {
        pill: 'ATLAS 2.0.1 (Build 201)，macOS Universal 已开放下载',
        title: '下载 ATLAS 2.0.1<br>原生空间工作台',
        lead: '面向 macOS 的 SwiftUI 原生客户端现已打包上线，支持 Apple Silicon 与 Intel 双架构。每次下载均通过 Cloudflare Turnstile 人机验证与服务端签发保护。iOS 端（涵盖 iPhone、iPhone Duo 与 iPad）正式推出时间将根据 Apple 官方审批时间而定。',
        primaryCta: '人机验证并下载 macOS (.dmg)',
        primaryCtaUnlocked: '立即下载 ATLAS 2.0.1 (.dmg)',
        secondaryCta: 'iPhone / iPhone Duo / iPad',
        tertiaryCta: 'SHA-256 校验',
        metaArch: 'Universal arm64 + x86_64',
        metaGate: 'Cloudflare Turnstile Protected',
        windowTitle: 'ATLAS 2.0 macOS 空间玻璃工作台',
        phoneTag: 'iOS（视审批时间）'
      },
      vault: {
        sectionTitle: '安全下载通道与多端分发说明',
        sectionDesc: '桌面端安装镜像经签名与哈希封签后托管。完成右侧人机安全验证后，系统将向 Edge 服务核验单次凭证并立即解锁直接下载。'
      },
      mac: {
        title: 'ATLAS for macOS',
        sub: 'Universal Release 磁盘镜像（Apple Silicon & Intel）',
        badge: '验证后下载',
        kvPackage: '分发文件',
        kvBundle: 'Bundle Identifier',
        kvExtensions: '系统集成扩展',
        kvSigning: '签名与沙盒边界',
        kvSigningVal: 'Apple Development · App Sandbox',
        features: [
          '<strong>原生性能与混合 AI：</strong>支持 macOS 14.0+，在兼容硬件与系统上弱链接并启用 Apple Silicon 本地推理与 FoundationModels 能力。',
          '<strong>系统工作流协同：</strong>集成桌面小组件、系统分享 OCR 截取扩展、CoreSpotlight 全局索引及 EventKit 日历双向同步。',
          '<strong>可迁移数据主权：</strong>本地 SwiftData 优先持久化，按需启用 Supabase 多端增量同步或全量导出 JSON / Markdown / CSV / ICS。'
        ],
        shaFileBtn: '查看 SHA256SUMS.txt'
      },
      gate: {
        title: '下载前人机安全认证',
        badgeLocked: '待验证',
        badgeVerifying: '核验中…',
        badgeUnlocked: '已核验放行',
        sub: '为防止自动化批量爬取并保障镜像分发稳定性，请先通过 Cloudflare Turnstile 验证并完成服务端签发校验。',
        step1: '1. 人机验证',
        step2: '2. Edge 验签',
        step3: '3. 释放下载',
        statusWaiting: '请完成上方人机验证以解锁 ATLAS-2.0.1-macOS-Universal.dmg (35.8 MB)。',
        statusVerifying: '正在向 ATLAS Edge 服务端核验 Cloudflare Turnstile 单次凭证…',
        statusUnlocked: '人机验证已通过，可立即安全下载 ATLAS-2.0.1-macOS-Universal.dmg。',
        statusDownloading: '安全验证已通过，正在启动 ATLAS-2.0.1-macOS-Universal.dmg 下载…',
        statusFileProto: '检测到本地 file:// 协议：请在 http(s)://（如 https://wwwatlasai.com 或 localhost）下完成 Cloudflare Turnstile 验证后下载。',
        statusUnconfigured: '未检测到 Cloudflare Turnstile 配置，安装包已保持锁定。',
        statusFailed: '人机验证未通过或已过期，请点击下方重新完成验证。',
        vaultBtnLocked: '完成人机验证后下载 (.dmg)',
        vaultBtnUnlocked: '立即下载 .dmg 安装包 (35.8 MB)',
        refreshBtn: '重新加载验证'
      },
      modal: {
        title: '安全人机验证后即可下载',
        sub: '通过 Cloudflare Turnstile 与 ATLAS Edge 校验后将自动开始传输安装包。',
        statusWaiting: '请完成上方验证组件，校验成功后将自动触发安全下载。',
        downloadBtn: '等待验证完成',
        downloadBtnReady: '立即下载 .dmg (35.8 MB)'
      },
      ios: {
        title: 'ATLAS for iOS / iPadOS',
        sub: '支持 iPhone、iPhone Duo 折叠屏与 iPad 原生矩阵',
        badge: '待 Apple 审批上线',
        noticeHeading: 'iOS 端推出时间声明',
        noticeBody: 'ATLAS iOS 端完整涵盖 iPhone、iPhone Duo 折叠形态及 iPad。依据 Apple App Store 分发与审核合规要求，具体上架与开放下载时间将严格根据 Apple 官方审批时间而定。审核通过后，本页面将第一时间更新 App Store 直达链接。',
        iphoneMeta: 'iOS 17.0+ (视审批时间)',
        iphoneDesc: '内置灵动岛实时专注、Siri AppIntents 语音问询与 Face ID 私密记忆保护。',
        duoMeta: 'Foldable iOS (视审批时间)',
        duoDesc: '针对双屏与折叠形态自适应布局：合盖外屏轻量化速记，展开大屏启用分栏工作台与智能体悬浮窗。',
        ipadMeta: 'iPadOS 17.0+ (视审批时间)',
        ipadDesc: '适配 NavigationSplitView 三栏工作区、外接键盘 ⌘K 命令中心与台前调度多任务。',
        stageStatus: '推出时间依据 Apple 官方审批进度而定',
        stageNames: {
          iphone: 'iPhone (iOS 17.0+ 原生客户端)',
          duo: 'iPhone Duo (双屏折叠展开工作区)',
          ipad: 'iPad (iPadOS 17.0+ 三栏工作区)'
        },
        footerNote: '等待审批期间，可通过 Web 工作台实时同步日常任务、记忆库与智能体提案。',
        webBtn: '打开 Web 工作台',
        changelogBtn: '查看更新日志'
      },
      arch: {
        title: '原生客户端架构特性',
        desc: '相比纯网页模式，ATLAS 2.0 macOS 与 iOS 原生套件直接调用系统级安全沙盒、端侧芯片算力与系统扩展框架。',
        c1Title: 'Apple Silicon 端侧推理与 FoundationModels 协同',
        c1Desc: '二进制包弱链接 Apple FoundationModels 框架并在兼容机型自动激活端侧推理路由。高敏感个人记忆默认留存本地加密数据库，云端及 BYOK 接口由用户在模型设置页显式配置。',
        c2Title: '空间玻璃交互与 ⌘K 全局调度',
        c2Desc: '围绕多窗口协作与快速上下文切换设计的 Liquid Glass 侧栏，Mac 与 iPad 支持全键盘指令直达，iPhone Duo 自动感知折叠展开姿态。',
        c3Title: '小组件、分享 OCR 与 Siri 集成',
        c3Desc: '内建 WidgetKit 桌面及锁屏状态组件、Share Extension 网页/文档一键收录，以及面向 iOS / macOS 的 Siri AppIntents 快捷指令。',
        c4Title: '本地优先 SwiftData 与跨端增量同步',
        c4Desc: '完全离线即可浏览与编排数据；绑定账号后通过游标增量与幂等冲突校验同步至多台设备，并随时无损导出常见开放格式。'
      },
      verify: {
        title: 'SHA-256 校验与首次启动说明',
        desc: '该直接分发的 DMG 安装包目前采用 Apple Development 证书签名并开启 Hardened Runtime 与 App Sandbox（尚未经 Apple Notary 公证服务公证），首次从浏览器下载后请按以下指引核验并确认运行。',
        hashTitle: '安装包 SHA-256 指纹',
        hashSub: '下载完成后建议在终端核对磁盘镜像完整性',
        copyHashBtn: '复制 SHA-256',
        copyCmdBtn: '复制去隔离属性命令',
        guideTitle: 'macOS 三步安装与首次授权',
        guideSub: '适用于 macOS 14.0+（含 Sonoma / Sequoia / Tahoe 及后续版本）',
        steps: [
          '<strong>挂载镜像并拖入应用程序：</strong>双击打开 <code class="dl-inline-code">ATLAS-2.0.1-macOS-Universal.dmg</code>，将 <strong>ATLAS.app</strong> 拖动到右侧 <code class="dl-inline-code">Applications</code> 文件夹。',
          '<strong>处理 Gatekeeper 安全提示：</strong>如系统提示「无法打开，因为 Apple 无法检查其是否包含恶意软件」，请先点击「完成」，再前往 <strong>系统设置 → 隐私与安全性 → 仍要打开</strong> 确认执行。',
          '<strong>命令行快捷选项（高级用户）：</strong>将应用放入应用程序目录后，亦可运行 <code class="dl-inline-code">xattr -rd com.apple.quarantine /Applications/ATLAS.app</code> 清除浏览器下载隔离标记。'
        ]
      },
      matrix: {
        colDevice: '设备平台',
        colOs: '系统要求',
        colMode: '分发途径与上线说明',
        rows: [
          ['<strong>Mac (macOS)</strong>', 'macOS 14.0+ (arm64 + x86_64)', '官网通过 Cloudflare Turnstile 验证后直接下载 DMG（35.8 MB）'],
          ['<strong>iPhone</strong>', 'iOS 17.0+', 'App Store 提交审核，正式推出时间依据 Apple 官方审批时间而定'],
          ['<strong>iPhone Duo</strong>', 'iOS (双屏折叠自适应)', '与 iOS 主版本统筹送审，推出时间依据 Apple 官方审批时间而定'],
          ['<strong>iPad</strong>', 'iPadOS 17.0+', '支持横竖分栏与台前调度，推出时间依据 Apple 官方审批时间而定']
        ]
      },
      perms: {
        title: '系统兼容性矩阵与沙盒权限清单',
        desc: '下列平台状态与权限声明均与当前 Release 打包工程中的二进制 Entitlements 严格对齐。',
        colPerm: '权限 / Entitlement',
        colScope: '实际用途',
        colControl: '用户控制方式',
        rows: [
          ['<code>com.apple.security.app-sandbox</code>', '强制开启 macOS App Sandbox 隔离与 Hardened Runtime 保护。', '系统级默认强制启用。'],
          ['<code>com.apple.security.files.user-selected.read-write</code>', '仅在你主动通过文件选择器打开或导出 JSON / Markdown / CSV / ICS 文档时读取或写入目标文件。', '每次选择授权范围。'],
          ['<code>com.apple.security.personal-information.calendars</code>', '双向同步工作台任务与日程到 Apple 日历（EventKit）。', '首次使用时弹出系统授权，可随时在系统设置关闭。'],
          ['<code>com.apple.security.device.audio-input</code>', '支持麦克风语音问询与本地/会议转写输入。', '仅在你点击语音按钮时触发系统授权。'],
          ['<code>com.apple.security.network.client</code>', '用于登录、Supabase 多端增量同步以及你自选云端/BYOK 模型路由；纯本地与沙盒模式可不触发外连。', '端侧模型路由或本地模式可全程离线运行。']
        ]
      },
      legal: {
        summary: '使用 ATLAS 桌面端与移动端适用对应的隐私政策、Apple App Store 最终用户许可条款（EULA）及端侧容器说明。',
        privacyLink: '隐私政策与 Siri / Apple Intelligence 说明',
        termsLink: '服务条款与 Apple EULA',
        cookiesLink: '端侧存储容器说明'
      },
      copied: '已复制到剪贴簿'
    },
    'zh-hk': {
      title: '下載 ATLAS 2.0 - macOS 原生用戶端與多端發佈說明',
      description: '通過人機安全驗證後下載 ATLAS 2.0 macOS Universal 原生用戶端（.dmg，相容 Apple Silicon 與 Intel）；查看 iOS 端（包括 iPhone、iPhone Duo 與 iPad）審批與上線說明。',
      hero: {
        pill: 'ATLAS 2.0.1 (Build 201)，macOS Universal 已開放下載',
        title: '下載 ATLAS 2.0.1<br>原生空間工作台',
        lead: '面向 macOS 的 SwiftUI 原生用戶端現已打包上線，支援 Apple Silicon 與 Intel 雙架構。每次取得安裝包均經 Cloudflare Turnstile 人機驗證與伺服器端簽發保護。iOS 端（涵蓋 iPhone、iPhone Duo 與 iPad）正式推出時間將嚴格根據 Apple 官方審批時間而定。',
        primaryCta: '人機驗證並下載 macOS (.dmg)',
        primaryCtaUnlocked: '立即下載 ATLAS 2.0.1 (.dmg)',
        secondaryCta: 'iPhone / iPhone Duo / iPad',
        tertiaryCta: 'SHA-256 校驗',
        metaArch: 'Universal arm64 + x86_64',
        metaGate: 'Cloudflare Turnstile Protected',
        windowTitle: 'ATLAS 2.0 macOS 空間玻璃工作台',
        phoneTag: 'iOS（視審批時間）'
      },
      vault: {
        sectionTitle: '安全下載通道與多端分發說明',
        sectionDesc: '桌面端安裝映像經簽名與雜湊封裝後託管。完成右側人機安全驗證後，系統將向 Edge 服務核驗單次憑證並立即解鎖直接下載。'
      },
      mac: {
        title: 'ATLAS for macOS',
        sub: 'Universal Release 磁碟映像（Apple Silicon & Intel）',
        badge: '驗證後下載',
        kvPackage: '分發檔案',
        kvBundle: 'Bundle Identifier',
        kvExtensions: '系統整合擴展',
        kvSigning: '簽名與沙盒邊界',
        kvSigningVal: 'Apple Development · App Sandbox',
        features: [
          '<strong>原生效能與混合 AI：</strong>支援 macOS 14.0+，在相容硬件與系統上弱連結並啟用 Apple Silicon 本機推理與 FoundationModels 能力。',
          '<strong>系統工作流協同：</strong>內置桌面小工具、系統分享 OCR 擷取擴展、CoreSpotlight 全域索引及 EventKit 日曆雙向同步。',
          '<strong>可遷移數據主權：</strong>本機 SwiftData 優先持久化，按需啟用 Supabase 多端增量同步或全量匯出 JSON / Markdown / CSV / ICS。'
        ],
        shaFileBtn: '查看 SHA256SUMS.txt'
      },
      gate: {
        title: '下載前人機安全認證',
        badgeLocked: '待驗證',
        badgeVerifying: '核驗中…',
        badgeUnlocked: '已核驗放行',
        sub: '為防止自動化批量爬取並保障映像分發穩定性，請先通過 Cloudflare Turnstile 驗證並完成伺服器端簽發校驗。',
        step1: '1. 人機驗證',
        step2: '2. Edge 驗簽',
        step3: '3. 釋放下戴',
        statusWaiting: '請完成上方人機驗證以解鎖 ATLAS-2.0.1-macOS-Universal.dmg (35.8 MB)。',
        statusVerifying: '正在向 ATLAS Edge 伺服器核驗 Cloudflare Turnstile 單次憑證…',
        statusUnlocked: '人機驗證已通過，可立即安全下載 ATLAS-2.0.1-macOS-Universal.dmg。',
        statusDownloading: '安全驗證已通過，正在啟動 ATLAS-2.0.1-macOS-Universal.dmg 下載…',
        statusFileProto: '偵測到本機 file:// 協議：請於 http(s)://（如 https://wwwatlasai.com 或 localhost）下完成 Cloudflare Turnstile 驗證後下載。',
        statusUnconfigured: '未偵測到 Cloudflare Turnstile 設定，安裝包維持鎖定。',
        statusFailed: '人機驗證未通過或已過期，請點擊下方重新完成驗證。',
        vaultBtnLocked: '完成人機驗證後下載 (.dmg)',
        vaultBtnUnlocked: '立即下載 .dmg 安裝包 (35.8 MB)',
        refreshBtn: '重新載入驗證'
      },
      modal: {
        title: '安全人機驗證後即可下載',
        sub: '通過 Cloudflare Turnstile 與 ATLAS Edge 校驗後將自動開始傳輸安裝包。',
        statusWaiting: '請完成上方驗證元件，校驗成功後將自動觸發安全下載。',
        downloadBtn: '等待驗證完成',
        downloadBtnReady: '立即下載 .dmg (35.8 MB)'
      },
      ios: {
        title: 'ATLAS for iOS / iPadOS',
        sub: '支援 iPhone、iPhone Duo 摺疊屏與 iPad 原生矩陣',
        badge: '待 Apple 審批上線',
        noticeHeading: 'iOS 端推出時間聲明',
        noticeBody: 'ATLAS iOS 端完整涵蓋 iPhone、iPhone Duo 摺疊形態及 iPad。依據 Apple App Store 分發與審核合規要求，具體上架與開放下載時間將嚴格根據 Apple 官方審批時間而定。審核通過後，本頁面將第一時間更新 App Store 直達連結。',
        iphoneMeta: 'iOS 17.0+ · 視審批時間',
        iphoneDesc: '內置動態島實時專注、Siri AppIntents 語音問詢與 Face ID 私密記憶保護。',
        duoMeta: 'Foldable iOS · 視審批時間',
        duoDesc: '針對雙屏與摺疊形態自適應佈局：合蓋外屏輕量化速記，展開大屏啟用分欄工作台與智能體懸浮窗。',
        ipadMeta: 'iPadOS 17.0+ · 視審批時間',
        ipadDesc: '適配 NavigationSplitView 三欄工作區、外接鍵盤 ⌘K 命令中心與幕前調度多任務。',
        stageStatus: '推出時間依據 Apple 官方審批進度而定',
        stageNames: {
          iphone: 'iPhone — iOS 17.0+ 原生用戶端',
          duo: 'iPhone Duo — 雙屏摺疊展開工作區',
          ipad: 'iPad — iPadOS 17.0+ 三欄工作區'
        },
        footerNote: '等待審批期間，可透過 Web 工作台實時同步日常任務、記憶庫與智能體提案。',
        webBtn: '開啟 Web 工作台',
        changelogBtn: '查看更新日誌'
      },
      arch: {
        title: '原生用戶端架構特性',
        desc: '相比純網頁模式，ATLAS 2.0 macOS 與 iOS 原生套件直接調用系統級安全沙盒、端側晶片算力與系統擴展框架。',
        c1Title: 'Apple Silicon 端側推理與 FoundationModels 協同',
        c1Desc: '二進位包弱連結 Apple FoundationModels 框架並於相容機型自動啟用端側推理路由。高敏感個人記憶預設留存本機加密數據庫。',
        c2Title: '空間玻璃交互與 ⌘K 全域調度',
        c2Desc: '圍繞多視窗協作與快速上下文切換設計的 Liquid Glass 側欄，Mac 與 iPad 支援全鍵盤指令直達，iPhone Duo 自動感知摺疊展開姿態。',
        c3Title: '小工具、分享 OCR 與 Siri 整合',
        c3Desc: '內建 WidgetKit 桌面及鎖定畫面元件、Share Extension 一鍵收錄及 Siri AppIntents 捷徑。',
        c4Title: '本機優先 SwiftData 與跨端增量同步',
        c4Desc: '完全離線即可瀏覽與編排數據；綁定帳號後透過游標增量同步至多部裝置並隨時無損匯出。'
      },
      verify: {
        title: 'SHA-256 校驗與首次啟動說明',
        desc: '該直接分發的 DMG 安裝包目前採用 Apple Development 證書簽名並開啟 Hardened Runtime 與 App Sandbox（尚未經 Apple Notary 公證服務公證），首次從瀏覽器下載開啟時請依以下步驟確認信任。',
        hashTitle: '安裝包 SHA-256 指紋',
        hashSub: '建議於安裝前核對磁碟映像完整性',
        copyHashBtn: '複製 SHA-256',
        copyCmdBtn: '複製移除隔離屬性命令',
        guideTitle: 'macOS 三步安裝與首次授權',
        guideSub: '適用於 macOS 14.0+（含 Sequoia / Tahoe 及後續版本）',
        steps: [
          '<strong>掛載映像並拖入應用程式：</strong>雙擊開啟 <code class="dl-inline-code">ATLAS-2.0.1-macOS-Universal.dmg</code>，將 <strong>ATLAS.app</strong> 拖曳至右側 <code class="dl-inline-code">Applications</code> 資料夾。',
          '<strong>處理 Gatekeeper 安全提示：</strong>如系統提示無法驗證開發者，請先點擊「完成」，再前往 <strong>系統設定 → 私隱與保安 → 仍要開啟</strong> 確認執行。',
          '<strong>命令列快捷選項（進階用戶）：</strong>將應用放入應用程式目錄後，亦可執行 <code class="dl-inline-code">xattr -rd com.apple.quarantine /Applications/ATLAS.app</code> 清除下載隔離標記。'
        ]
      },
      matrix: {
        colDevice: '裝置平台',
        colOs: '系統要求',
        colMode: '分發途徑與上線說明',
        rows: [
          ['<strong>Mac (macOS)</strong>', 'macOS 14.0+ (arm64 + x86_64)', '官網經 Cloudflare Turnstile 驗證後直接下載 DMG（35.8 MB）'],
          ['<strong>iPhone</strong>', 'iOS 17.0+', 'App Store 提交審核，正式推出時間依 Apple 官方審批時間而定'],
          ['<strong>iPhone Duo</strong>', 'iOS (雙屏摺疊自適應)', '與 iOS 主版本統籌送審，推出時間依 Apple 官方審批時間而定'],
          ['<strong>iPad</strong>', 'iPadOS 17.0+', '支援橫豎分欄與幕前調度，推出時間依 Apple 官方審批時間而定']
        ]
      },
      perms: {
        title: '系統兼容性矩陣與沙盒權限清單',
        desc: '下列平台狀態與權限聲明均與現時 Release 封裝工程中的二進位 Entitlements 嚴格對齊。',
        colPerm: '權限 / Entitlement',
        colScope: '實際用途',
        colControl: '用戶控制方式',
        rows: [
          ['<code>com.apple.security.app-sandbox</code>', '強制開啟 macOS App Sandbox 隔離與 Hardened Runtime 保護。', '系統級預設強制啟用。'],
          ['<code>com.apple.security.files.user-selected.read-write</code>', '僅在你主動透過檔案選擇器開啟或匯出 JSON / Markdown / CSV / ICS 文件時讀取或寫入目標檔案。', '每次選擇授權範圍。'],
          ['<code>com.apple.security.personal-information.calendars</code>', '雙向同步工作台任務與日程至 Apple 日曆（EventKit）。', '首次使用時彈出系統授權，可隨時於系統設定關閉。'],
          ['<code>com.apple.security.device.audio-input</code>', '支援咪高峰語音問詢與本機/會議轉寫輸入。', '僅於你點擊語音按鈕時觸發系統授權。'],
          ['<code>com.apple.security.network.client</code>', '用於登入、Supabase 多端增量同步及你自選雲端/BYOK 模型路由；純本機與沙盒模式可不觸發外連。', '端側模型路由或本機模式可全程離線執行。']
        ]
      },
      legal: {
        summary: '使用 ATLAS 桌面端與流動端適用對應的私隱政策、Apple App Store 最終用戶許可條款（EULA）及端側容器說明。',
        privacyLink: '私隱政策與 Siri / Apple Intelligence 說明',
        termsLink: '服務條款與 Apple EULA',
        cookiesLink: '端側儲存容器說明'
      },
      copied: '已複製到剪貼簿'
    },
    'zh-tw': {
      title: '下載 ATLAS 2.0 - macOS 原生用戶端與多端發布說明',
      description: '通過人機安全驗證後下載 ATLAS 2.0 macOS Universal 原生用戶端（.dmg，相容 Apple Silicon 與 Intel）；查看 iOS 端（包括 iPhone、iPhone Duo 與 iPad）審核與上線說明。',
      hero: {
        pill: 'ATLAS 2.0.1 (Build 201)，macOS Universal 已開放下載',
        title: '下載 ATLAS 2.0.1<br>原生空間工作台',
        lead: '面向 macOS 的 SwiftUI 原生用戶端現已打包上線，支援 Apple Silicon 與 Intel 雙架構。每次取得安裝檔均經 Cloudflare Turnstile 人機驗證與伺服器端簽發保護。iOS 端（涵蓋 iPhone、iPhone Duo 與 iPad）正式推出時間將依 Apple 官方審核時間而定。',
        primaryCta: '人機驗證並下載 macOS (.dmg)',
        primaryCtaUnlocked: '立即下載 ATLAS 2.0.1 (.dmg)',
        secondaryCta: 'iPhone / iPhone Duo / iPad',
        tertiaryCta: 'SHA-256 校驗',
        metaArch: 'Universal arm64 + x86_64',
        metaGate: 'Cloudflare Turnstile Protected',
        windowTitle: 'ATLAS 2.0 macOS 空間玻璃工作台',
        phoneTag: 'iOS（依審核時間）'
      },
      vault: {
        sectionTitle: '安全下載通道與多端分發說明',
        sectionDesc: '桌面端安裝映像經簽章與雜湊封裝後託管。完成右側人機安全驗證後，系統將向 Edge 服務核驗單次憑證並立即解鎖直接下載。'
      },
      mac: {
        title: 'ATLAS for macOS',
        sub: 'Universal Release 磁碟映像（Apple Silicon & Intel）',
        badge: '驗證後下載',
        kvPackage: '分發檔案',
        kvBundle: 'Bundle Identifier',
        kvExtensions: '系統整合延伸功能',
        kvSigning: '簽章與沙盒邊界',
        kvSigningVal: 'Apple Development · App Sandbox',
        features: [
          '<strong>原生效能與混合 AI：</strong>支援 macOS 14.0+，於相容硬體與系統弱連結並啟用 Apple Silicon 本機推理與 FoundationModels 能力。',
          '<strong>系統工作流協同：</strong>內建桌面小工具、系統分享 OCR 擷取延伸功能、CoreSpotlight 全域索引及 EventKit 行事曆雙向同步。',
          '<strong>可遷移資料主權：</strong>本機 SwiftData 優先持久化，依需求啟用 Supabase 跨端增量同步或全量匯出 JSON / Markdown / CSV / ICS。'
        ],
        shaFileBtn: '檢視 SHA256SUMS.txt'
      },
      gate: {
        title: '下載前人機安全認證',
        badgeLocked: '待驗證',
        badgeVerifying: '核驗中…',
        badgeUnlocked: '已核驗放行',
        sub: '為防止自動化批量爬取並保障映像分發穩定性，請先通過 Cloudflare Turnstile 驗證並完成伺服器端簽發校驗。',
        step1: '1. 人機驗證',
        step2: '2. Edge 驗簽',
        step3: '3. 釋放下戴',
        statusWaiting: '請完成上方人機驗證以解鎖 ATLAS-2.0.1-macOS-Universal.dmg (35.8 MB)。',
        statusVerifying: '正在向 ATLAS Edge 伺服器核驗 Cloudflare Turnstile 單次憑證…',
        statusUnlocked: '人機驗證已通過，可立即安全下載 ATLAS-2.0.1-macOS-Universal.dmg。',
        statusDownloading: '安全驗證已通過，正在啟動 ATLAS-2.0.1-macOS-Universal.dmg 下載…',
        statusFileProto: '偵測到本機 file:// 通訊協定：請於 http(s)://（如 https://wwwatlasai.com 或 localhost）下完成 Cloudflare Turnstile 驗證後下載。',
        statusUnconfigured: '未偵測到 Cloudflare Turnstile 設定，安裝檔維持鎖定。',
        statusFailed: '人機驗證未通過或已過期，請點擊下方重新完成驗證。',
        vaultBtnLocked: '完成人機驗證後下載 (.dmg)',
        vaultBtnUnlocked: '立即下載 .dmg 安裝檔 (35.8 MB)',
        refreshBtn: '重新載入驗證'
      },
      modal: {
        title: '安全人機驗證後即可下載',
        sub: '通過 Cloudflare Turnstile 與 ATLAS Edge 校驗後將自動開始傳輸安裝檔。',
        statusWaiting: '請完成上方驗證元件，校驗成功後將自動觸發安全下載。',
        downloadBtn: '等待驗證完成',
        downloadBtnReady: '立即下載 .dmg (35.8 MB)'
      },
      ios: {
        title: 'ATLAS for iOS / iPadOS',
        sub: '支援 iPhone、iPhone Duo 摺疊螢幕與 iPad 原生矩陣',
        badge: '待 Apple 審核上線',
        noticeHeading: 'iOS 端推出時間聲明',
        noticeBody: 'ATLAS iOS 端完整涵蓋 iPhone、iPhone Duo 摺疊形態及 iPad。依據 Apple App Store 分發與審核合規要求，正式上架與開放下載時間將嚴格依 Apple 官方審核進度而定。審核通過後，本頁將第一時間更新 App Store 直達連結。',
        iphoneMeta: 'iOS 17.0+ · 依審核時間',
        iphoneDesc: '內建動態島即時專注、Siri AppIntents 語音問詢與 Face ID 私密記憶保護。',
        duoMeta: 'Foldable iOS · 依審核時間',
        duoDesc: '針對雙螢幕與摺疊形態自適應版面：闔蓋外螢幕輕量化速記，展開大螢幕啟用分欄工作台與智慧代理懸浮窗。',
        ipadMeta: 'iPadOS 17.0+ · 依審核時間',
        ipadDesc: '適配 NavigationSplitView 三欄工作區、外接鍵盤 ⌘K 命令中心與幕前調度多工處理。',
        stageStatus: '推出時間依 Apple 官方審核進度而定',
        stageNames: {
          iphone: 'iPhone — iOS 17.0+ 原生用戶端',
          duo: 'iPhone Duo — 雙螢幕摺疊展開工作區',
          ipad: 'iPad — iPadOS 17.0+ 三欄工作區'
        },
        footerNote: '等待審核期間，可透過 Web 工作台即時同步日常任務、記憶庫與智慧代理提案。',
        webBtn: '開啟 Web 工作台',
        changelogBtn: '檢視更新日誌'
      },
      arch: {
        title: '原生用戶端架構特性',
        desc: '相較純網頁模式，ATLAS 2.0 macOS 與 iOS 原生套件直接呼叫系統級安全沙盒、端側晶片算力與系統延伸框架。',
        c1Title: 'Apple Silicon 端側推理與 FoundationModels 協同',
        c1Desc: '二進位套件弱連結 Apple FoundationModels 框架並於相容機型自動啟用端側推理路由。高敏感個人記憶預設留存本機加密資料庫。',
        c2Title: '空間玻璃互動與 ⌘K 全域調度',
        c2Desc: '圍繞多視窗協作與快速上下文切換設計的 Liquid Glass 側欄，Mac 與 iPad 支援全鍵盤指令直達，iPhone Duo 自動感知摺疊展開姿態。',
        c3Title: '小工具、分享 OCR 與 Siri 整合',
        c3Desc: '內建 WidgetKit 桌面及鎖定畫面元件、Share Extension 一鍵收錄及 Siri AppIntents 捷徑。',
        c4Title: '本機優先 SwiftData 與跨端增量同步',
        c4Desc: '完全離線即可瀏覽與編排資料；綁定帳號後透過游標增量同步至多部裝置並隨時無損匯出。'
      },
      verify: {
        title: 'SHA-256 校驗與首次啟動說明',
        desc: '此直接分發的 DMG 安裝檔目前採用 Apple Development 憑證簽章並開啟 Hardened Runtime 與 App Sandbox（尚未經 Apple Notary 公證服務公證），首次從瀏覽器下載開啟時請依下列步驟確認信任。',
        hashTitle: '安裝檔 SHA-256 指紋',
        hashSub: '建議於安裝前核對磁碟映像完整性',
        copyHashBtn: '複製 SHA-256',
        copyCmdBtn: '複製移除隔離屬性指令',
        guideTitle: 'macOS 三步安裝與首次授權',
        guideSub: '適用於 macOS 14.0+（含 Sequoia / Tahoe 及後續版本）',
        steps: [
          '<strong>掛載映像並拖入應用程式：</strong>雙擊開啟 <code class="dl-inline-code">ATLAS-2.0.1-macOS-Universal.dmg</code>，將 <strong>ATLAS.app</strong> 拖曳至右側 <code class="dl-inline-code">Applications</code> 資料夾。',
          '<strong>處理 Gatekeeper 安全提示：</strong>若系統提示無法驗證開發者，請先點擊「完成」，再前往 <strong>系統設定 → 隱私權與安全性 → 仍要開啟</strong> 確認執行。',
          '<strong>終端機快捷選項（進階使用者）：</strong>將應用放入應用程式目錄後，亦可執行 <code class="dl-inline-code">xattr -rd com.apple.quarantine /Applications/ATLAS.app</code> 清除下載隔離標記。'
        ]
      },
      matrix: {
        colDevice: '裝置平台',
        colOs: '系統需求',
        colMode: '分發途徑與上線說明',
        rows: [
          ['<strong>Mac (macOS)</strong>', 'macOS 14.0+ (arm64 + x86_64)', '官網經 Cloudflare Turnstile 驗證後直接下載 DMG（35.8 MB）'],
          ['<strong>iPhone</strong>', 'iOS 17.0+', 'App Store 提交審核，正式推出時間依 Apple 官方審核進度而定'],
          ['<strong>iPhone Duo</strong>', 'iOS (雙螢幕摺疊自適應)', '與 iOS 主版本統籌送審，推出時間依 Apple 官方審核進度而定'],
          ['<strong>iPad</strong>', 'iPadOS 17.0+', '支援橫豎分欄與幕前調度，推出時間依 Apple 官方審核進度而定']
        ]
      },
      perms: {
        title: '系統相容性矩陣與沙盒權限清單',
        desc: '下列平台狀態與權限聲明均與目前 Release 封裝工程中的二進位 Entitlements 嚴格對齊。',
        colPerm: '權限 / Entitlement',
        colScope: '實際用途',
        colControl: '使用者控制方式',
        rows: [
          ['<code>com.apple.security.app-sandbox</code>', '強制開啟 macOS App Sandbox 隔離與 Hardened Runtime 保護。', '系統層級預設強制啟用。'],
          ['<code>com.apple.security.files.user-selected.read-write</code>', '僅於您主動透過檔案選擇器開啟或匯出 JSON / Markdown / CSV / ICS 文件時讀取或寫入目標檔案。', '每次選擇授權範圍。'],
          ['<code>com.apple.security.personal-information.calendars</code>', '雙向同步工作台任務與行程至 Apple 行事曆（EventKit）。', '首次使用時彈出系統授權，可隨時於系統設定關閉。'],
          ['<code>com.apple.security.device.audio-input</code>', '支援麥克風語音問詢與本機/會議轉錄輸入。', '僅於您點擊語音按鈕時觸發系統授權。'],
          ['<code>com.apple.security.network.client</code>', '用於登入、Supabase 跨端增量同步及自選雲端/BYOK 模型路由；純本機與沙盒模式可不觸發外連。', '端側模型路由或本機模式可全程離線執行。']
        ]
      },
      legal: {
        summary: '使用 ATLAS 桌面端與行動端適用對應的隱私權政策、Apple App Store 最終使用者授權條款（EULA）及端側容器說明。',
        privacyLink: '隱私權政策與 Siri / Apple Intelligence 說明',
        termsLink: '服務條款與 Apple EULA',
        cookiesLink: '端側儲存容器說明'
      },
      copied: '已複製到剪貼簿'
    },
    en: {
      title: 'Download ATLAS 2.0 - Native macOS & Apple Ecosystem',
      description: 'Complete human verification to download ATLAS 2.0 Universal native macOS (.dmg for Apple Silicon & Intel). View iOS approval notice for iPhone, iPhone Duo, and iPad.',
      hero: {
        pill: 'ATLAS 2.0.1 (Build 201), macOS Universal Ready',
        title: 'Download ATLAS 2.0.1<br>Native Spatial Workspace',
        lead: 'The native SwiftUI desktop app for macOS is ready for direct download on Apple Silicon and Intel Macs after passing Cloudflare Turnstile human verification. iOS releases, covering iPhone, iPhone Duo, and iPad, depend strictly on Apple App Review approval timing.',
        primaryCta: 'Verify & Download macOS (.dmg)',
        primaryCtaUnlocked: 'Download ATLAS 2.0.1 (.dmg)',
        secondaryCta: 'iPhone / iPhone Duo / iPad',
        tertiaryCta: 'SHA-256 Checksum',
        metaArch: 'Universal arm64 + x86_64',
        metaGate: 'Cloudflare Turnstile Protected',
        windowTitle: 'ATLAS 2.0 Liquid Glass Desktop Workspace',
        phoneTag: 'iOS (Pending Review)'
      },
      vault: {
        sectionTitle: 'Verified Release Vault & Platform Distribution',
        sectionDesc: 'Every installer download is protected by Cloudflare Turnstile and server-side Supabase Edge verification before releasing the Universal DMG image.'
      },
      mac: {
        title: 'ATLAS for macOS',
        sub: 'Universal Disk Image (Apple Silicon & Intel Release)',
        badge: 'Turnstile Verified',
        kvPackage: 'Distribution File',
        kvBundle: 'Bundle Identifier',
        kvExtensions: 'Bundled Extensions',
        kvSigning: 'Signing & Sandbox',
        kvSigningVal: 'Apple Development · App Sandbox',
        features: [
          '<strong>Native Performance & Hybrid AI:</strong> Built for macOS 14.0+ with weak-linked FoundationModels support on compatible Apple Silicon Macs.',
          '<strong>System Integration:</strong> Includes WidgetKit desktop widgets, Share Extension OCR, CoreSpotlight indexing, and two-way EventKit Calendar sync.',
          '<strong>Portable Data Sovereignty:</strong> Local SwiftData storage with optional Supabase delta sync and full JSON, Markdown, CSV, and ICS exports.'
        ],
        shaFileBtn: 'View SHA256SUMS.txt'
      },
      gate: {
        title: 'Human Verification Before Download',
        badgeLocked: 'Verification Required',
        badgeVerifying: 'Verifying…',
        badgeUnlocked: 'Verified & Unlocked',
        sub: 'To prevent automated scraping and ensure reliable distribution, complete Cloudflare Turnstile and server-side verification to unlock the installer.',
        step1: '1. Human Check',
        step2: '2. Edge Verify',
        step3: '3. Unlock DMG',
        statusWaiting: 'Complete the Turnstile check above to unlock ATLAS-2.0.1-macOS-Universal.dmg (35.8 MB).',
        statusVerifying: 'Verifying one-time Turnstile token with ATLAS Edge server…',
        statusUnlocked: 'Verification succeeded. You may now download ATLAS-2.0.1-macOS-Universal.dmg.',
        statusDownloading: 'Verification confirmed. Starting download of ATLAS-2.0.1-macOS-Universal.dmg…',
        statusFileProto: 'Local file:// origin detected. Open via https://wwwatlasai.com or http://localhost to run Cloudflare Turnstile verification.',
        statusUnconfigured: 'Turnstile site key is unavailable. Binary download remains locked.',
        statusFailed: 'Human verification failed or expired. Please reload and verify again.',
        vaultBtnLocked: 'Complete Verification to Download (.dmg)',
        vaultBtnUnlocked: 'Download .dmg Now (35.8 MB)',
        refreshBtn: 'Reload Verification'
      },
      modal: {
        title: 'Complete Human Verification to Download',
        sub: 'Your macOS Universal installer will start downloading immediately after Cloudflare Turnstile and server validation pass.',
        statusWaiting: 'Complete the challenge above to authorize and begin the download.',
        downloadBtn: 'Awaiting Verification',
        downloadBtnReady: 'Download .dmg Now (35.8 MB)'
      },
      ios: {
        title: 'ATLAS for iOS / iPadOS',
        sub: 'Native lineup spanning iPhone, foldable iPhone Duo, and iPad',
        badge: 'Pending Apple Approval',
        noticeHeading: 'iOS Release Timing Statement',
        noticeBody: 'The ATLAS iOS release spans iPhone, foldable iPhone Duo, and iPad. Official App Store availability and public download timing depend strictly on Apple App Review approval. Links will be published here immediately upon approval.',
        iphoneMeta: 'iOS 17.0+ · Pending Review',
        iphoneDesc: 'ActivityKit Dynamic Island focus timer, Siri AppIntents voice queries, and Face ID private vault protection.',
        duoMeta: 'Foldable iOS · Pending Review',
        duoDesc: 'Adaptive layout for dual and foldable displays: compact quick capture when closed and split spatial workspace when unfolded.',
        ipadMeta: 'iPadOS 17.0+ · Pending Review',
        ipadDesc: 'Three-column NavigationSplitView workspace, hardware keyboard ⌘K command center, and Stage Manager multitasking.',
        stageStatus: 'Availability subject to Apple App Review approval timing',
        stageNames: {
          iphone: 'iPhone — iOS 17.0+ Native App',
          duo: 'iPhone Duo — Unfolded Split Workspace',
          ipad: 'iPad — iPadOS 17.0+ Three-Column Workspace'
        },
        footerNote: 'While Apple App Review proceeds, access tasks, memory vault, and agent workflows anytime via the Web workspace.',
        webBtn: 'Open Web Workspace',
        changelogBtn: 'View Changelog'
      },
      arch: {
        title: 'Native Client Architecture',
        desc: 'Beyond the browser sandbox, ATLAS 2.0 native clients leverage macOS App Sandbox, local Apple Silicon frameworks, and OS-level extensions.',
        c1Title: 'Apple Silicon On-Device Compute & FoundationModels',
        c1Desc: 'Weak-links Apple FoundationModels on supported Macs to keep private memory reasoning local, while optional cloud and BYOK models remain explicitly user-configured.',
        c2Title: 'Liquid Glass Spatial UI & ⌘K Command HUD',
        c2Desc: 'Keyboard-driven multi-window navigation designed for macOS and iPadOS, plus foldable screen posture continuity on iPhone Duo.',
        c3Title: 'WidgetKit, Share OCR & Siri Integration',
        c3Desc: 'Ships bundled desktop/lock-screen widgets, Share Extension page/image capture, and native Siri AppIntents shortcuts.',
        c4Title: 'Local-First SwiftData & Incremental Sync',
        c4Desc: 'Operates offline-first with idempotent cursor sync to Supabase when signed in and full open-format archives.'
      },
      verify: {
        title: 'SHA-256 Checksum & Gatekeeper Guide',
        desc: 'This direct-download DMG is signed with an Apple Development certificate with Hardened Runtime and App Sandbox enabled (not yet Apple notarized). Follow the steps below on first launch.',
        hashTitle: 'Package SHA-256 Digest',
        hashSub: 'Verify image integrity before mounting',
        copyHashBtn: 'Copy SHA-256',
        copyCmdBtn: 'Copy Quarantine Clear Command',
        guideTitle: '3-Step macOS Install & Approval',
        guideSub: 'For macOS 14.0+ (Sonoma, Sequoia, and newer)',
        steps: [
          '<strong>Mount & Drag to Applications:</strong> Open <code class="dl-inline-code">ATLAS-2.0.1-macOS-Universal.dmg</code> and drag <strong>ATLAS.app</strong> into the <code class="dl-inline-code">Applications</code> alias.',
          '<strong>Approve in macOS Gatekeeper:</strong> If macOS warns that the developer cannot be verified, click Done and open <strong>System Settings → Privacy &amp; Security → Open Anyway</strong>.',
          '<strong>Optional Terminal Method:</strong> After copying ATLAS.app to /Applications, clear the quarantine attribute via <code class="dl-inline-code">xattr -rd com.apple.quarantine /Applications/ATLAS.app</code>.'
        ]
      },
      matrix: {
        colDevice: 'Device Platform',
        colOs: 'Minimum OS',
        colMode: 'Distribution & Release Status',
        rows: [
          ['<strong>Mac (macOS)</strong>', 'macOS 14.0+ (arm64 + x86_64)', 'Direct Universal DMG download (35.8 MB) after Turnstile human check'],
          ['<strong>iPhone</strong>', 'iOS 17.0+', 'Submitted for App Store review; release timing depends on Apple approval'],
          ['<strong>iPhone Duo</strong>', 'iOS (Foldable Dual-Screen)', 'Coordinated iOS submission; release timing depends on Apple approval'],
          ['<strong>iPad</strong>', 'iPadOS 17.0+', 'Split workspace & Stage Manager; release timing depends on Apple approval']
        ]
      },
      perms: {
        title: 'Compatibility Matrix & Sandbox Entitlements',
        desc: 'All platform targets and permissions match the compiled Release entitlements shipped inside the macOS bundle.',
        colPerm: 'Entitlement Key',
        colScope: 'Purpose',
        colControl: 'User Control',
        rows: [
          ['<code>com.apple.security.app-sandbox</code>', 'Enforces macOS App Sandbox isolation and Hardened Runtime execution boundaries.', 'Always enforced by macOS.'],
          ['<code>com.apple.security.files.user-selected.read-write</code>', 'Reads or writes user files only when you explicitly pick documents or export JSON/Markdown/CSV/ICS.', 'Scoped per file picker action.'],
          ['<code>com.apple.security.personal-information.calendars</code>', 'Synchronizes workspace events and itineraries with Apple Calendar (EventKit).', 'System prompt on first use; revocable anytime.'],
          ['<code>com.apple.security.device.audio-input</code>', 'Supports microphone voice queries and local/meeting transcription input.', 'Prompted only when starting voice capture.'],
          ['<code>com.apple.security.network.client</code>', 'Handles authentication, Supabase incremental sync, and user-chosen cloud/BYOK routing; on-device mode works offline.', 'Optional when running local-only routing.']
        ]
      },
      legal: {
        summary: 'Use of the ATLAS desktop and mobile apps is governed by our Privacy Policy, Apple App Store EULA terms, and On-Device Container disclosures.',
        privacyLink: 'Privacy Policy & Apple Intelligence / Siri',
        termsLink: 'Terms of Service & Apple EULA',
        cookiesLink: 'On-Device Storage Containers'
      },
      copied: 'Copied to clipboard'
    },
    ja: {
      title: 'ATLAS 2.0 をダウンロード - macOS ネイティブ版 & iOS 案内',
      description: 'Cloudflare Turnstile 人間認証後に ATLAS 2.0 macOS Universal ネイティブアプリ（.dmg）をダウンロード。iPhone・iPhone Duo・iPad 対応 iOS 版の審査スケジュールも掲載。',
      hero: {
        pill: 'ATLAS 2.0.1 (Build 201) · macOS Universal 公開中 · iOS 審査中',
        title: 'ATLAS 2.0 をダウンロード<br>空間ネイティブ作業基盤',
        lead: 'Apple Silicon / Intel 両対応の SwiftUI ネイティブ macOS クライアントを公開しています。ダウンロード前には Cloudflare Turnstile とサーバー署名検証による人間認証が必要です。iOS 版（iPhone・iPhone Duo・iPad）の公開時期は Apple の公式審査スケジュールに準じます。',
        primaryCta: '人間認証して macOS 版 (.dmg) を取得',
        primaryCtaUnlocked: '今すぐダウンロード ATLAS 2.0.1 (.dmg)',
        secondaryCta: 'iPhone · Duo · iPad 状況',
        tertiaryCta: 'SHA-256 検証',
        metaArch: 'Universal arm64 + x86_64',
        metaGate: 'Cloudflare Turnstile Protected',
        windowTitle: 'ATLAS 2.0 — 空間ガラス macOS ワークスペース',
        phoneTag: 'iOS · 審査スケジュール準拠'
      },
      vault: {
        sectionTitle: '認証付きセキュアダウンロード & マルチプラットフォーム案内',
        sectionDesc: '右側の Cloudflare Turnstile 人間認証およびサーバー側検証を完了すると、Universal DMG インストーラーのダウンロードが即座に解除されます。'
      },
      mac: {
        title: 'ATLAS for macOS',
        sub: 'ユニバーサル DMG（Apple Silicon & Intel Release ビルド）',
        badge: '認証後ダウンロード',
        kvPackage: '配布パッケージ',
        kvBundle: 'Bundle Identifier',
        kvExtensions: '同梱システム拡張',
        kvSigning: '署名・サンドボックス',
        kvSigningVal: 'Apple Development · App Sandbox',
        features: [
          '<strong>ネイティブ性能とハイブリッド AI：</strong>macOS 14.0 以降に対応し、Apple Silicon 環境でオンデバイス FoundationModels 連携を有効化します。',
          '<strong>OS レベル統合：</strong>WidgetKit ウィジェット、Share Extension OCR、CoreSpotlight 検索、EventKit カレンダー双方向同期を搭載。',
          '<strong>データ主権と同期：</strong>SwiftData ローカル優先保存に加え、Supabase 増分同期および JSON / Markdown / CSV / ICS 書き出しに対応。'
        ],
        shaFileBtn: 'SHA256SUMS.txt を表示'
      },
      gate: {
        title: 'ダウンロード前の人間認証チェック',
        badgeLocked: '未認証',
        badgeVerifying: 'サーバー検証中…',
        badgeUnlocked: '認証済み',
        sub: '自動クローラーからの負荷を防ぎ安全に配布するため、Cloudflare Turnstile とサーバー署名検証を完了してください。',
        step1: '1. 人間認証',
        step2: '2. Edge 検証',
        step3: '3. 配布解除',
        statusWaiting: '上の Turnstile 認証を完了すると ATLAS-2.0.1-macOS-Universal.dmg (35.8 MB) が解除されます。',
        statusVerifying: 'ATLAS Edge サーバーで Turnstile トークンを検証中…',
        statusUnlocked: '認証が完了しました。今すぐ安全にダウンロードできます。',
        statusDownloading: '認証を確認しました。ATLAS-2.0.1-macOS-Universal.dmg のダウンロードを開始しています…',
        statusFileProto: 'ローカル file:// 環境のため認証できません。https://wwwatlasai.com または localhost 経由でアクセスしてください。',
        statusUnconfigured: 'Turnstile 設定が見つからないためダウンロードはロックされています。',
        statusFailed: '認証に失敗したか期限切れです。もう一度お試しください。',
        vaultBtnLocked: '認証を完了してダウンロード (.dmg)',
        vaultBtnUnlocked: '.dmg を今すぐダウンロード (35.8 MB)',
        refreshBtn: '認証を再読み込み'
      },
      modal: {
        title: '人間認証の完了後にダウンロードを開始します',
        sub: 'Cloudflare Turnstile と ATLAS Edge サーバー検証を通過すると自動でダウンロードが始まります。',
        statusWaiting: '上のウィジェットを完了してダウンロードを許可してください。',
        downloadBtn: '認証完了待ち',
        downloadBtnReady: '.dmg をダウンロード (35.8 MB)'
      },
      ios: {
        title: 'ATLAS for iOS / iPadOS',
        sub: 'iPhone・折りたたみ iPhone Duo・iPad ネイティブ構成',
        badge: 'Apple 審査承認待ち',
        noticeHeading: 'iOS 版リリース時期に関するお知らせ',
        noticeBody: 'ATLAS の iOS 版は iPhone、折りたたみ型 iPhone Duo、および iPad に対応しています。App Store での正式公開およびダウンロード開始時期は Apple の審査承認スケジュールに応じて決定し、承認完了次第こちらに公式リンクを掲載します。',
        iphoneMeta: 'iOS 17.0+ · 審査時期準拠',
        iphoneDesc: 'Live Activities（Dynamic Island）、Siri AppIntents 音声操作、Face ID 保護を搭載。',
        duoMeta: 'Foldable iOS · 審査時期準拠',
        duoDesc: '閉じた状態の外画面での素早い記録と、展開時の大画面分割ワークスペースをシームレスに切り替え。',
        ipadMeta: 'iPadOS 17.0+ · 審査時期準拠',
        ipadDesc: 'NavigationSplitView 3カラム、外付けキーボード ⌘K、ステージマネージャに対応。',
        stageStatus: 'リリース時期は Apple の公式審査スケジュールに応じて決定します',
        stageNames: {
          iphone: 'iPhone — iOS 17.0+ ネイティブ版',
          duo: 'iPhone Duo — 折りたたみ展開ワークスペース',
          ipad: 'iPad — iPadOS 17.0+ 3カラムワークスペース'
        },
        footerNote: '審査完了まではブラウザ版 Web ワークスペースをご利用いただけます。',
        webBtn: 'Web ワークスペースを開く',
        changelogBtn: '更新履歴を見る'
      },
      arch: {
        title: 'ネイティブクライアント技術基盤',
        desc: 'ブラウザ版の利便性を超え、macOS サンドボックスとオンデバイス計算基盤を直接活用します。',
        c1Title: 'Apple Silicon オンデバイス推論 & FoundationModels',
        c1Desc: '対応環境では Apple FoundationModels を弱リンクで活用し、高機密メモリをローカルに保持したまま処理します。',
        c2Title: 'Liquid Glass 空間 UI & ⌘K コマンドバー',
        c2Desc: 'マルチウィンドウ操作と iPhone Duo の開閉姿勢変化にシームレスに追従するネイティブ UI。',
        c3Title: 'WidgetKit・Share OCR・Siri 統合',
        c3Desc: 'システム標準のウィジェット、共有拡張、AppIntents 音声トリガーを標準同梱。',
        c4Title: 'SwiftData ローカル優先 & 増分同期',
        c4Desc: 'オフライン環境でも即応し、サインイン時はカーソル制御により安全にクロスデバイス同期。'
      },
      verify: {
        title: 'SHA-256 確認と初回起動ガイド',
        desc: '直接配布版 DMG は Apple Development 証明書（Hardened Runtime + App Sandbox 有効）で署名されており、Apple 公証（Notarization）は未取得です。初回起動時は下記手順で許可してください。',
        hashTitle: 'パッケージ SHA-256 ダイジェスト',
        hashSub: 'マウント前のファイル整合性確認用',
        copyHashBtn: 'SHA-256 をコピー',
        copyCmdBtn: '隔離属性解除コマンドをコピー',
        guideTitle: 'macOS 3ステップ導入手順',
        guideSub: 'macOS 14.0 以降向け',
        steps: [
          '<strong>DMG を開いて Applications へコピー：</strong><code class="dl-inline-code">ATLAS-2.0.1-macOS-Universal.dmg</code> を開き、<strong>ATLAS.app</strong> を <code class="dl-inline-code">Applications</code> へドラッグします。',
          '<strong>Gatekeeper の初回許可：</strong>「開発元を検証できないため開けません」と表示された場合は「完了」を押し、<strong>システム設定 → プライバシーとセキュリティ → このまま開く</strong> を選択してください。',
          '<strong>ターミナルでの解除（任意）：</strong>Applications へ配置後、<code class="dl-inline-code">xattr -rd com.apple.quarantine /Applications/ATLAS.app</code> を実行することもできます。'
        ]
      },
      matrix: {
        colDevice: 'プラットフォーム',
        colOs: '最小 OS 要件',
        colMode: '配布方法・ステータス',
        rows: [
          ['<strong>Mac (macOS)</strong>', 'macOS 14.0+ (arm64 + x86_64)', 'Turnstile 人間認証完了後に Universal DMG（35.8 MB）を直接配布'],
          ['<strong>iPhone</strong>', 'iOS 17.0+', 'App Store 審査提出中（公開時期は Apple 審査状況に準拠）'],
          ['<strong>iPhone Duo</strong>', 'iOS（折りたたみデュアル画面）', 'iOS 版と統合審査提出（公開時期は Apple 審査状況に準拠）'],
          ['<strong>iPad</strong>', 'iPadOS 17.0+', '3カラム＆ステージマネージャ対応（公開時期は Apple 審査状況に準拠）']
        ]
      },
      perms: {
        title: '対応デバイス一覧 & サンドボックス権限',
        desc: '以下の要件および権限項目はビルド済みバイナリの Entitlements と一致しています。',
        colPerm: 'Entitlement キー',
        colScope: '利用目的',
        colControl: 'ユーザー管理',
        rows: [
          ['<code>com.apple.security.app-sandbox</code>', 'App Sandbox 分離および Hardened Runtime による実行保護を強制します。', 'システムレベルで常時有効。'],
          ['<code>com.apple.security.files.user-selected.read-write</code>', 'ファイル選択ダイアログで明示的に指定したファイルの読み込みおよび書き出しにのみ使用します。', '選択操作ごとに限定付与。'],
          ['<code>com.apple.security.personal-information.calendars</code>', 'EventKit を介して Apple カレンダーと予定・タスクを同期します。', '初回利用時に OS 許可ダイアログを表示。'],
          ['<code>com.apple.security.device.audio-input</code>', '音声入力および会議メモの文字起こし入力に使用します。', '音声機能起動時のみ許可を要求。'],
          ['<code>com.apple.security.network.client</code>', 'ログイン、Supabase 増分同期、選択したクラウド/BYOK ルーティングに使用。ローカル実行時はオフライン動作可能。', '設定によりローカル専用運用が可能。']
        ]
      },
      legal: {
        summary: 'ATLAS デスクトップおよびモバイルアプリのご利用には、プライバシーポリシー、Apple EULA 条項、およびオンデバイス格納ポリシーが適用されます。',
        privacyLink: 'プライバシーポリシー & Apple Intelligence / Siri',
        termsLink: '利用規約 & Apple EULA',
        cookiesLink: 'オンデバイス格納仕様'
      },
      copied: 'クリップボードにコピーしました'
    },
    ko: {
      title: 'ATLAS 2.0 다운로드 - macOS 네이티브 및 iOS 출시 안내',
      description: 'Cloudflare Turnstile 사람 확인 보안 인증 후 ATLAS 2.0 macOS Universal 앱(.dmg)을 다운로드하세요. iPhone, iPhone Duo, iPad 심사 일정 안내 포함.',
      hero: {
        pill: 'ATLAS 2.0.1 (Build 201) · macOS Universal 준비 완료 · iOS 심사 대기',
        title: 'ATLAS 2.0 다운로드<br>네이티브 공간 워크스페이스',
        lead: 'Apple Silicon 및 Intel Mac을 지원하는 SwiftUI 네이티브 클라이언트를 다운로드하세요. 모든 설치 파일 요청은 Cloudflare Turnstile 사람 확인 보안 검증을 거칩니다. iPhone, iPhone Duo, iPad용 iOS 출시 일정은 Apple 공식 심사 승인 일정에 따라 결정됩니다.',
        primaryCta: '보안 인증 후 macOS (.dmg) 다운로드',
        primaryCtaUnlocked: 'ATLAS 2.0.1 지금 다운로드 (.dmg)',
        secondaryCta: 'iPhone · Duo · iPad 일정',
        tertiaryCta: 'SHA-256 무결성',
        metaArch: 'Universal arm64 + x86_64',
        metaGate: 'Cloudflare Turnstile Protected',
        windowTitle: 'ATLAS 2.0 — 공간 글래스 데스크톱 워크스페이스',
        phoneTag: 'iOS · 심사 일정 기준'
      },
      vault: {
        sectionTitle: '보안 검증 다운로드 채널 및 멀티 플랫폼 안내',
        sectionDesc: '오른쪽 Cloudflare Turnstile 사람 확인 검증과 Edge 서버 서명 확인을 완료하면 Universal DMG 설치 파일 다운로드가 즉시 잠금 해제됩니다.'
      },
      mac: {
        title: 'ATLAS for macOS',
        sub: '유니버설 DMG 디스크 이미지 (Apple Silicon & Intel)',
        badge: '인증 후 다운로드',
        kvPackage: '배포 파일',
        kvBundle: 'Bundle Identifier',
        kvExtensions: '내장 시스템 확장',
        kvSigning: '서명 및 샌드박스',
        kvSigningVal: 'Apple Development · App Sandbox',
        features: [
          '<strong>네이티브 성능 및 하이브리드 AI:</strong> macOS 14.0 이상을 지원하며 호환 Apple Silicon 환경에서 온디바이스 FoundationModels 연동을 지원합니다.',
          '<strong>시스템 통합:</strong> WidgetKit 위젯, Share Extension OCR, CoreSpotlight 검색 및 EventKit 캘린더 양방향 동기화를 포함합니다.',
          '<strong>데이터 주권:</strong> SwiftData 로컬 우선 저장과 선택형 Supabase 증분 동기화 및 JSON / Markdown / CSV / ICS 내보내기를 제공합니다.'
        ],
        shaFileBtn: 'SHA256SUMS.txt 보기'
      },
      gate: {
        title: '다운로드 전 사람 확인 보안 인증',
        badgeLocked: '인증 대기',
        badgeVerifying: '서버 확인 중…',
        badgeUnlocked: '인증 완료',
        sub: '자동화된 대량 크롤링을 방지하고 배포 안정성을 유지하기 위해 먼저 Cloudflare Turnstile 및 서버 서명 검증을 완료해 주세요.',
        step1: '1. 사람 확인',
        step2: '2. Edge 검증',
        step3: '3. 다운로드 해제',
        statusWaiting: '위 보안 인증을 완료하면 ATLAS-2.0.1-macOS-Universal.dmg (35.8 MB)가 잠금 해제됩니다.',
        statusVerifying: 'ATLAS Edge 서버에서 Turnstile 토큰을 검증하는 중…',
        statusUnlocked: '보안 인증이 완료되었습니다. 지금 안전하게 다운로드할 수 있습니다.',
        statusDownloading: '인증이 확인되어 ATLAS-2.0.1-macOS-Universal.dmg 다운로드를 시작합니다…',
        statusFileProto: '로컬 file:// 환경에서는 Turnstile 인증이 제한됩니다. https://wwwatlasai.com 또는 localhost에서 접속해 주세요.',
        statusUnconfigured: 'Turnstile 구성이 확인되지 않아 다운로드가 잠금 상태로 유지됩니다.',
        statusFailed: '인증에 실패했거나 만료되었습니다. 다시 시도해 주세요.',
        vaultBtnLocked: '인증 완료 후 다운로드 (.dmg)',
        vaultBtnUnlocked: '.dmg 지금 다운로드 (35.8 MB)',
        refreshBtn: '인증 다시 불러오기'
      },
      modal: {
        title: '보안 인증 완료 후 다운로드를 시작합니다',
        sub: 'Cloudflare Turnstile과 ATLAS Edge 검증이 완료되면 설치 파일이 자동으로 다운로드됩니다.',
        statusWaiting: '위의 보안 확인 위젯을 완료하면 다운로드가 즉시 시작됩니다.',
        downloadBtn: '인증 완료 대기 중',
        downloadBtnReady: '.dmg 지금 다운로드 (35.8 MB)'
      },
      ios: {
        title: 'ATLAS for iOS / iPadOS',
        sub: 'iPhone, 폴더블 iPhone Duo, iPad 네이티브 라인업',
        badge: 'Apple 심사 승인 대기',
        noticeHeading: 'iOS 출시 일정 안내',
        noticeBody: 'ATLAS iOS 버전은 iPhone, 폴더블 iPhone Duo, iPad를 모두 포함합니다. App Store 정식 출시 및 다운로드 오픈 시점은 Apple 공식 심사 승인 일정에 따라 결정되며, 승인 완료 즉시 이 페이지에 공식 링크를 제공합니다.',
        iphoneMeta: 'iOS 17.0+ · 심사 일정 기준',
        iphoneDesc: '다이나믹 아일랜드 집중 타이머, Siri AppIntents 음성 질의 및 Face ID 보호.',
        duoMeta: 'Foldable iOS · 심사 일정 기준',
        duoDesc: '접힌 외부 화면의 빠른 캡처와 펼친 대화면 분할 워크스페이스를 매끄럽게 전환합니다.',
        ipadMeta: 'iPadOS 17.0+ · 심사 일정 기준',
        ipadDesc: 'NavigationSplitView 3컬럼 워크스페이스, ⌘K 키보드 명령 및 스테이지 매니저 지원.',
        stageStatus: '출시 시점은 Apple 공식 심사 승인 일정에 따라 결정됩니다',
        stageNames: {
          iphone: 'iPhone — iOS 17.0+ 네이티브 앱',
          duo: 'iPhone Duo — 듀얼 폴더블 워크스페이스',
          ipad: 'iPad — iPadOS 17.0+ 3컬럼 워크스페이스'
        },
        footerNote: '심사 진행 중에는 브라우저 Web 워크스페이스에서 즉시 작업할 수 있습니다.',
        webBtn: 'Web 워크스페이스 열기',
        changelogBtn: '업데이트 기록 보기'
      },
      arch: {
        title: '네이티브 클라이언트 아키텍처',
        desc: '웹 환경의 한계를 넘어 macOS App Sandbox, 온디바이스 칩셋 연산 및 OS 확장을 직접 활용합니다.',
        c1Title: 'Apple Silicon 온디바이스 추론 및 FoundationModels',
        c1Desc: '지원 Mac에서 FoundationModels를 약결합 방식으로 연동해 민감한 개인 기억을 기기 내부에만 유지합니다.',
        c2Title: 'Liquid Glass 공간 UI 및 ⌘K 커맨드 허드',
        c2Desc: '멀티 윈도우 협업과 iPhone Duo 폴더블 자세 전환에 맞춰 설계된 네이티브 인터페이스를 제공합니다.',
        c3Title: 'WidgetKit · Share OCR · Siri AppIntents',
        c3Desc: '데스크톱 위젯, 시스템 공유 확장 및 Siri 단축어 구동을 기본 탑재했습니다.',
        c4Title: '로컬 우선 SwiftData 및 증분 동기화',
        c4Desc: '오프라인 환경에서도 완전하게 동작하며 계정 연결 시 멱등 커서 기반 동기화를 지원합니다.'
      },
      verify: {
        title: 'SHA-256 체크섬 및 첫 실행 안내',
        desc: '직접 배포되는 DMG 설치 파일은 Apple Development 인증서(Hardened Runtime 및 App Sandbox 활성화)로 서명되어 있으며 아직 Apple 공증(Notarization)을 거치지 않았습니다. 첫 실행 시 아래 절차를 따르세요.',
        hashTitle: '설치 파일 SHA-256 해시',
        hashSub: '설치 전 디스크 이미지 무결성 확인',
        copyHashBtn: 'SHA-256 복사',
        copyCmdBtn: '격리 속성 해제 명령 복사',
        guideTitle: 'macOS 3단계 설치 및 실행',
        guideSub: 'macOS 14.0 이상 지원',
        steps: [
          '<strong>DMG 마운트 및 응용 프로그램 복사:</strong> <code class="dl-inline-code">ATLAS-2.0.1-macOS-Universal.dmg</code>를 열고 <strong>ATLAS.app</strong>을 <code class="dl-inline-code">Applications</code> 폴더로 드래그합니다.',
          '<strong>Gatekeeper 보안 허용:</strong> 개발자를 확인할 수 없다는 경고가 표시되면 완료를 누른 뒤 <strong>시스템 설정 → 개인정보 보호 및 보안 → 확인 없이 열기</strong>를 클릭하세요.',
          '<strong>터미널 옵션(선택):</strong> 응용 프로그램 폴더로 복사한 후 <code class="dl-inline-code">xattr -rd com.apple.quarantine /Applications/ATLAS.app</code> 명령으로 격리 속성을 제거할 수 있습니다.'
        ]
      },
      matrix: {
        colDevice: '기기 플랫폼',
        colOs: '최소 OS',
        colMode: '배포 방식 및 출시 상태',
        rows: [
          ['<strong>Mac (macOS)</strong>', 'macOS 14.0+ (arm64 + x86_64)', 'Turnstile 사람 확인 인증 후 DMG (35.8 MB) 직접 다운로드'],
          ['<strong>iPhone</strong>', 'iOS 17.0+', 'App Store 심사 제출, 출시 일정은 Apple 승인 기준'],
          ['<strong>iPhone Duo</strong>', 'iOS (폴더블 듀얼 디스플레이)', 'iOS 통합 라인업 심사 제출, Apple 승인 일정 기준'],
          ['<strong>iPad</strong>', 'iPadOS 17.0+', '분할 워크스페이스 및 스테이지 매니저, Apple 승인 일정 기준']
        ]
      },
      perms: {
        title: '시스템 호환성 및 샌드박스 권한 내역',
        desc: '아래 플랫폼 요건과 권한 항목은 실제 빌드된 Release 바이너리 Entitlements와 일치합니다.',
        colPerm: '권한 키',
        colScope: '사용 목적',
        colControl: '사용자 제어',
        rows: [
          ['<code>com.apple.security.app-sandbox</code>', 'macOS App Sandbox 격리 및 Hardened Runtime 실행 보호를 적용합니다.', 'OS 수준에서 기본 강제 적용.'],
          ['<code>com.apple.security.files.user-selected.read-write</code>', '사용자가 파일 선택기로 직접 지정한 문서 또는 JSON/Markdown/CSV/ICS 내보내기 파일에만 접근합니다.', '파일 선택 시점마다 범위 제한.'],
          ['<code>com.apple.security.personal-information.calendars</code>', 'EventKit을 통해 워크스페이스 일정과 Apple 캘린더를 동기화합니다.', '첫 사용 시 시스템 권한 요청.'],
          ['<code>com.apple.security.device.audio-input</code>', '음성 질의 및 회의 전사 입력을 지원합니다.', '음성 기능 사용 시에만 요청.'],
          ['<code>com.apple.security.network.client</code>', '로그인, Supabase 증분 동기화 및 선택한 클라우드/BYOK 모델 연결에 사용되며 로컬 모드는 오프라인 작동 가능합니다.', '로컬 전용 라우팅 선택 가능.']
        ]
      },
      legal: {
        summary: 'ATLAS 데스크톱 및 모바일 앱 사용에는 개인정보 처리방침, Apple App Store EULA 약관 및 온디바이스 저장 정책이 적용됩니다.',
        privacyLink: '개인정보 처리방침 & Apple Intelligence / Siri',
        termsLink: '이용약관 & Apple EULA',
        cookiesLink: '온디바이스 저장 컨테이너'
      },
      copied: '클립보드에 복사되었습니다'
    }
  };

  const LEGAL_FILES = {
    'zh-cn': ['privacy-policy.html', 'terms.html', 'cookies.html'],
    'zh-hk': ['privacy-policy-hk.html', 'terms-hk.html', 'cookies-hk.html'],
    'zh-tw': ['privacy-policy-tw.html', 'terms-tw.html', 'cookies-tw.html'],
    en: ['privacy-policy-en.html', 'terms-en.html', 'cookies-en.html'],
    ja: ['privacy-policy-ja.html', 'terms-ja.html', 'cookies-ja.html'],
    ko: ['privacy-policy-ko.html', 'terms-ko.html', 'cookies-ko.html']
  };

  function getLocale() {
    const raw = (
      (window.ATLAS && window.ATLAS.Shell && window.ATLAS.Shell.currentLang) ||
      document.documentElement.lang ||
      'zh-cn'
    ).toLowerCase();
    if (raw.startsWith('zh-hk')) return 'zh-hk';
    if (raw.startsWith('zh-tw')) return 'zh-tw';
    if (raw.startsWith('en')) return 'en';
    if (raw.startsWith('ja')) return 'ja';
    if (raw.startsWith('ko')) return 'ko';
    return 'zh-cn';
  }

  function resolvePath(obj, path) {
    return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
  }

  const locale = getLocale();
  const dict = COPY[locale] || COPY['zh-cn'];

  if (dict) {
    document.title = dict.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', dict.description);

    document.querySelectorAll('[data-dl]').forEach((el) => {
      const value = resolvePath(dict, el.getAttribute('data-dl'));
      if (typeof value === 'string') {
        if (value.includes('<br>')) el.innerHTML = value;
        else el.textContent = value;
      }
    });

    document.querySelectorAll('[data-dl-list]').forEach((el) => {
      const items = resolvePath(dict, el.getAttribute('data-dl-list'));
      if (Array.isArray(items)) {
        el.innerHTML = items.map((html) => `<li>${html}</li>`).join('');
      }
    });

    const matrixTbody = document.querySelector('[data-dl-matrix]');
    if (matrixTbody && Array.isArray(dict.matrix && dict.matrix.rows)) {
      matrixTbody.innerHTML = dict.matrix.rows
        .map((row) => `<tr><td>${row[0]}</td><td>${row[1]}</td><td>${row[2]}</td></tr>`)
        .join('');
    }

    const permsTbody = document.querySelector('[data-dl-perms]');
    if (permsTbody && Array.isArray(dict.perms && dict.perms.rows)) {
      permsTbody.innerHTML = dict.perms.rows
        .map((row) => `<tr><td>${row[0]}</td><td>${row[1]}</td><td>${row[2]}</td></tr>`)
        .join('');
    }
  }

  const legalTarget = LEGAL_FILES[locale] || LEGAL_FILES['zh-cn'];
  const privacyLink = document.querySelector('[data-dl="legal.privacyLink"]');
  const termsLink = document.querySelector('[data-dl="legal.termsLink"]');
  const cookiesLink = document.querySelector('[data-dl="legal.cookiesLink"]');
  if (privacyLink) privacyLink.href = `${legalTarget[0]}#apple-intelligence-siri`;
  if (termsLink) termsLink.href = `${legalTarget[1]}#apple-eula`;
  if (cookiesLink) cookiesLink.href = `${legalTarget[2]}#apple-containers`;

  // ---------------- Interactive Device Preview Switcher ----------------
  const deviceTabs = Array.from(document.querySelectorAll('[data-device-target]'));
  const deviceCards = Array.from(document.querySelectorAll('[data-device-card]'));
  const stageNameEl = document.getElementById('dlStageName');
  const stageStatusEl = document.getElementById('dlStageStatus');

  function activateDevice(key) {
    deviceTabs.forEach((tab) => {
      const active = tab.getAttribute('data-device-target') === key;
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      const panelId = tab.getAttribute('aria-controls');
      const panel = panelId ? document.getElementById(panelId) : null;
      if (panel) panel.hidden = !active;
    });
    deviceCards.forEach((card) => {
      card.setAttribute('data-active', card.getAttribute('data-device-card') === key ? 'true' : 'false');
    });
    if (stageNameEl && dict.ios && dict.ios.stageNames && dict.ios.stageNames[key]) {
      stageNameEl.textContent = dict.ios.stageNames[key];
    }
    if (stageStatusEl && dict.ios && dict.ios.stageStatus) {
      stageStatusEl.textContent = dict.ios.stageStatus;
    }
  }

  deviceTabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => activateDevice(tab.getAttribute('data-device-target')));
    tab.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
        event.preventDefault();
        const next = deviceTabs[(idx + 1) % deviceTabs.length];
        next.focus();
        activateDevice(next.getAttribute('data-device-target'));
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
        event.preventDefault();
        const prev = deviceTabs[(idx - 1 + deviceTabs.length) % deviceTabs.length];
        prev.focus();
        activateDevice(prev.getAttribute('data-device-target'));
      }
    });
  });
  deviceCards.forEach((card) => {
    card.style.cursor = 'pointer';
    card.addEventListener('click', () => {
      const target = card.getAttribute('data-device-card');
      if (target) activateDevice(target);
    });
  });
  activateDevice('iphone');

  // ---------------- Copy Buttons ----------------
  const statusEl = document.querySelector('[data-copy-status]');
  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy-target') || '';
      if (!text) return;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        if (statusEl) statusEl.textContent = dict.copied;
      } catch (_) {
        if (statusEl) statusEl.textContent = text;
      }
    });
  });

  // ---------------- Cloudflare Turnstile Download Security Gate ----------------
  const heroBtn = document.getElementById('dlHeroBtn');
  const heroBtnText = heroBtn ? heroBtn.querySelector('[data-dl="hero.primaryCta"]') : null;
  const gateConsole = document.getElementById('dlGateConsole');
  const gateBadge = document.getElementById('dlGateBadge');
  const inlineSlot = document.getElementById('dlInlineTurnstile');
  const inlineStatus = document.getElementById('dlInlineStatus');
  const vaultBtn = document.getElementById('dlVaultBtn');
  const vaultBtnText = vaultBtn ? vaultBtn.querySelector('span') : null;
  const inlineResetBtn = document.getElementById('dlInlineResetBtn');
  const pipeSteps = Array.from(document.querySelectorAll('[data-pipe-step]'));

  const modal = document.getElementById('dlGateModal');
  const modalCloseBtn = document.getElementById('dlModalCloseBtn');
  const modalSlot = document.getElementById('dlModalTurnstile');
  const modalStatus = document.getElementById('dlModalStatus');
  const modalResetBtn = document.getElementById('dlModalResetBtn');
  const modalDownloadBtn = document.getElementById('dlModalDownloadBtn');

  const turnstileApi = window.AtlasTurnstile;
  const inlineController = turnstileApi && turnstileApi.createController ? turnstileApi.createController() : null;
  const modalController = turnstileApi && turnstileApi.createController ? turnstileApi.createController() : null;

  let verifiedGate = null;
  let lastTriggerEl = null;

  function isGateValidNow() {
    if (!verifiedGate || typeof verifiedGate.gateToken !== 'string' || !verifiedGate.gateToken) return false;
    const nowSec = Math.floor(Date.now() / 1000);
    return Number.isFinite(verifiedGate.expiresAt) && verifiedGate.expiresAt > nowSec + 10;
  }

  function setPipelineState(stepStates) {
    pipeSteps.forEach((stepEl, i) => {
      stepEl.setAttribute('data-state', stepStates[i] || 'pending');
    });
  }

  function setStatusBox(el, message, state) {
    if (!el) return;
    el.textContent = message;
    el.setAttribute('data-state', state || 'info');
  }

  function syncVerifiedUi(statusMsg, statusState) {
    const unlocked = isGateValidNow();
    if (gateConsole) gateConsole.setAttribute('data-verified', unlocked ? 'true' : 'false');

    if (gateBadge) {
      gateBadge.className = unlocked
        ? 'dl-status-tag dl-status-tag--ready'
        : 'dl-status-tag dl-status-tag--pending';
      gateBadge.textContent = unlocked ? dict.gate.badgeUnlocked : dict.gate.badgeLocked;
    }

    if (heroBtnText) {
      heroBtnText.textContent = unlocked ? dict.hero.primaryCtaUnlocked : dict.hero.primaryCta;
    }

    if (vaultBtn) {
      vaultBtn.setAttribute('data-locked', unlocked ? 'false' : 'true');
      if (vaultBtnText) {
        vaultBtnText.textContent = unlocked ? dict.gate.vaultBtnUnlocked : dict.gate.vaultBtnLocked;
      }
    }

    if (modalDownloadBtn) {
      modalDownloadBtn.disabled = !unlocked;
      modalDownloadBtn.setAttribute('data-locked', unlocked ? 'false' : 'true');
      modalDownloadBtn.textContent = unlocked ? dict.modal.downloadBtnReady : dict.modal.downloadBtn;
    }

    if (unlocked) {
      setPipelineState(['done', 'done', 'done']);
    } else {
      setPipelineState(['active', 'pending', 'pending']);
    }

    if (statusMsg) {
      setStatusBox(inlineStatus, statusMsg, statusState || (unlocked ? 'ok' : 'info'));
      setStatusBox(modalStatus, statusMsg, statusState || (unlocked ? 'ok' : 'info'));
    }
  }

  async function verifyTurnstileTokenWithEdge(token, pageAction) {
    const cfg = window.ATLAS_SUPABASE_CONFIG || {};
    if (!cfg.url || !cfg.publishableKey) {
      throw new Error(dict.gate.statusUnconfigured);
    }
    const fnName = (window.ATLAS_AI_CONFIG && window.ATLAS_AI_CONFIG.apiFunctionName) || 'atlas-os-api';
    const endpoint = `${String(cfg.url).replace(/\/+$/, '')}/functions/v1/${fnName}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.publishableKey
      },
      body: JSON.stringify({
        method: 'POST',
        path: '/api/security/verify-turnstile',
        payload: {
          turnstile_token: token,
          page: window.location.pathname || '/download.html',
          action: pageAction
        }
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.verified !== true || typeof data?.gate_token !== 'string' || !data.gate_token) {
      throw new Error((typeof data?.error === 'string' && data.error) || dict.gate.statusFailed);
    }
    return data;
  }

  function triggerVerifiedPackageDownload() {
    if (!isGateValidNow()) return false;
    const href = PKG_SEGMENTS.join('/');
    const link = document.createElement('a');
    link.href = href;
    link.setAttribute('download', PKG_NAME);
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    syncVerifiedUi(dict.gate.statusDownloading, 'ok');
    return true;
  }

  async function handleTurnstileToken(token, sourceCtrl, autoDownload) {
    if (gateBadge) gateBadge.textContent = dict.gate.badgeVerifying;
    setPipelineState(['done', 'active', 'pending']);
    setStatusBox(inlineStatus, dict.gate.statusVerifying, 'info');
    setStatusBox(modalStatus, dict.gate.statusVerifying, 'info');

    try {
      const result = await verifyTurnstileTokenWithEdge(token, sourceCtrl === modalController ? 'atlas_download_modal' : 'atlas_download');
      const nowSec = Math.floor(Date.now() / 1000);
      verifiedGate = {
        gateToken: result.gate_token,
        expiresAt: Number(result.expires_at) || (nowSec + 3600)
      };
      syncVerifiedUi(dict.gate.statusUnlocked, 'ok');
      if (autoDownload) {
        triggerVerifiedPackageDownload();
        closeModal();
      }
    } catch (err) {
      verifiedGate = null;
      const msg = err instanceof Error ? err.message : dict.gate.statusFailed;
      syncVerifiedUi(msg, 'error');
      if (sourceCtrl) sourceCtrl.reset();
    }
  }

  function mountGateController(controller, container, opts) {
    if (!container) return;
    if (window.location.protocol === 'file:') {
      container.innerHTML = '';
      const notice = document.createElement('div');
      notice.className = 'turnstile-notice';
      notice.dataset.state = 'error';
      notice.textContent = dict.gate.statusFileProto;
      container.appendChild(notice);
      syncVerifiedUi(dict.gate.statusFileProto, 'error');
      return;
    }

    if (!controller || !turnstileApi || !turnstileApi.isConfigured()) {
      syncVerifiedUi(dict.gate.statusUnconfigured, 'error');
      if (container) {
        container.innerHTML = '';
        const notice = document.createElement('div');
        notice.className = 'turnstile-notice';
        notice.dataset.state = 'error';
        notice.textContent = dict.gate.statusUnconfigured;
        container.appendChild(notice);
      }
      return;
    }

    controller.mount(container, {
      action: opts.action,
      requiredWhenMissing: true,
      unconfiguredHint: dict.gate.statusUnconfigured,
      onToken(token) {
        handleTurnstileToken(token, controller, opts.autoDownload);
      },
      onExpired() {
        verifiedGate = null;
        syncVerifiedUi(dict.gate.statusFailed, 'error');
      },
      onError(errMsg) {
        verifiedGate = null;
        const msg = typeof errMsg === 'string' && errMsg ? `${dict.gate.statusFailed} (${errMsg})` : dict.gate.statusFailed;
        syncVerifiedUi(msg, 'error');
      }
    });
  }

  function openModal(triggerEl) {
    if (!modal) return;
    lastTriggerEl = triggerEl || document.activeElement;
    modal.hidden = false;
    document.body.classList.add('dl-modal-open');
    if (isGateValidNow()) {
      syncVerifiedUi(dict.gate.statusUnlocked, 'ok');
    } else {
      syncVerifiedUi(dict.modal.statusWaiting, 'info');
      mountGateController(modalController, modalSlot, { action: 'atlas_download_modal', autoDownload: true });
    }
    if (modalCloseBtn) modalCloseBtn.focus();
  }

  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove('dl-modal-open');
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
  }

  if (heroBtn) {
    heroBtn.addEventListener('click', () => {
      if (isGateValidNow()) {
        triggerVerifiedPackageDownload();
      } else {
        openModal(heroBtn);
      }
    });
  }

  if (vaultBtn) {
    vaultBtn.addEventListener('click', () => {
      if (isGateValidNow()) {
        triggerVerifiedPackageDownload();
      } else {
        openModal(vaultBtn);
      }
    });
  }

  if (modalDownloadBtn) {
    modalDownloadBtn.addEventListener('click', () => {
      if (isGateValidNow()) {
        triggerVerifiedPackageDownload();
        closeModal();
      }
    });
  }

  if (inlineResetBtn) {
    inlineResetBtn.addEventListener('click', () => {
      verifiedGate = null;
      syncVerifiedUi(dict.gate.statusWaiting, 'info');
      mountGateController(inlineController, inlineSlot, { action: 'atlas_download', autoDownload: false });
    });
  }

  if (modalResetBtn) {
    modalResetBtn.addEventListener('click', () => {
      verifiedGate = null;
      syncVerifiedUi(dict.modal.statusWaiting, 'info');
      mountGateController(modalController, modalSlot, { action: 'atlas_download_modal', autoDownload: true });
    });
  }

  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
  if (modal) {
    modal.addEventListener('click', (event) => {
      if (event.target === modal) closeModal();
    });
  }
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal && !modal.hidden) {
      closeModal();
    }
  });

  // Boot initial inline verification console cleanly
  syncVerifiedUi(dict.gate.statusWaiting, 'info');
  mountGateController(inlineController, inlineSlot, { action: 'atlas_download', autoDownload: false });
})(window, document);
