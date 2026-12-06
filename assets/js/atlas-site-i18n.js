/**
 * ATLAS Universal Cross-Page Internationalization & Dynamic Runtime Translator
 * Supports zh-cn, zh-hk, zh-tw, en, ja, ko across all marketing, auth, docs,
 * pricing, legal, and dynamically rendered App UI modules.
 */
(function (window, document) {
  'use strict';

  function detectLocale() {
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

  const locale = detectLocale();

  if (locale === 'zh-cn') {
    window.ATLAS_I18N = {
      locale,
      t: (input) => (input == null ? '' : String(input)),
      apply: () => {}
    };
    return;
  }

  const LOCALE_IDX = { en: 1, ja: 2, ko: 3, 'zh-hk': 4, 'zh-tw': 5 };
  const targetIdx = LOCALE_IDX[locale] || 1;

  // Each row: [zh_cn, en, ja, ko, zh_hk, zh_tw]
  // When zh_hk or zh_tw is omitted (undefined), a smart regional Traditional converter derives it cleanly.
  const ENTRIES = [
    // Shared branding, navigation & common UI controls
    ['ATLAS 2.0 · 个人智能操作系统', 'ATLAS 2.0 · Personal Intelligence OS', 'ATLAS 2.0 · パーソナルインテリジェンス OS', 'ATLAS 2.0 · 개인 인텔리전스 OS', 'ATLAS 2.0 · 個人智能操作系統', 'ATLAS 2.0 · 個人智慧作業系統'],
    ['ATLAS 2.0 / 个人智能操作系统', 'ATLAS 2.0 / Personal Intelligence OS', 'ATLAS 2.0 / パーソナルインテリジェンス OS', 'ATLAS 2.0 / 개인 인텔리전스 OS', 'ATLAS 2.0 / 個人智能操作系統', 'ATLAS 2.0 / 個人智慧作業系統'],
    ['个人智能操作系统', 'Personal Intelligence OS', 'パーソナルインテリジェンス OS', '개인 인텔리전스 OS', '個人智能操作系統', '個人智慧作業系統'],
    ['ATLAS / 产品理念', 'ATLAS / Product Principles', 'ATLAS / プロダクト原則', 'ATLAS / 제품 원칙', 'ATLAS / 產品理念', 'ATLAS / 產品理念'],
    ['ATLAS 产品理念', 'ATLAS Product Principles', 'ATLAS プロダクト原則', 'ATLAS 제품 원칙', 'ATLAS 產品理念', 'ATLAS 產品理念'],
    ['ATLAS 设计原则', 'ATLAS Design Principles', 'ATLAS デザイン原則', 'ATLAS 디자인 원칙', 'ATLAS 設計原則', 'ATLAS 設計原則'],
    ['产品能力全景 - ATLAS 2.0', 'Capabilities Overview - ATLAS 2.0', '製品機能一覧 - ATLAS 2.0', '제품 기능 전체보기 - ATLAS 2.0', '產品能力全景 - ATLAS 2.0', '產品能力全景 - ATLAS 2.0'],
    ['返回首页', 'Back to Home', 'ホームへ戻る', '홈으로 돌아가기', '返回首頁', '返回首頁'],
    ['返回 ATLAS 首页', 'Back to ATLAS Home', 'ATLAS ホームへ戻る', 'ATLAS 홈으로 돌아가기', '返回 ATLAS 首頁', '返回 ATLAS 首頁'],
    ['返回工作台', 'Back to Dashboard', 'ダッシュボードへ戻る', '대시보드로 돌아가기', '返回工作台', '返回工作台'],
    ['打开工作台', 'Open Workspace', 'ワークスペースを開く', '워크스페이스 열기', '開啟工作台', '開啟工作台'],
    ['打开工作台 →', 'Open Workspace →', 'ワークスペースを開く →', '워크스페이스 열기 →', '開啟工作台 →', '開啟工作台 →'],
    ['立即打开工作台', 'Open Workspace Now', '今すぐワークスペースを開く', '지금 워크스페이스 열기', '立即開啟工作台', '立即開啟工作台'],
    ['进入轨道工作台', 'Enter Orbital Workspace', 'Orbital ワークスペースへ', 'Orbital 워크스페이스 열기', '進入軌道工作台', '進入軌道工作台'],
    ['前往工作台', 'Go to Dashboard', 'ダッシュボードへ移動', '대시보드로 이동', '前往工作台', '前往工作台'],
    ['前往对话页面', 'Open Chat', 'チャットを開く', '대화 열기', '前往對話頁面', '前往對話頁面'],
    ['立即体验 →', 'Try It Now →', '今すぐ体験 →', '지금 체험하기 →', '立即體驗 →', '立即體驗 →'],
    ['开始体验', 'Get Started', '利用を開始', '시작하기', '開始體驗', '開始體驗'],
    ['开始使用', 'Start Using ATLAS', '使い始める', '사용 시작하기', '開始使用', '開始使用'],
    ['了解更多', 'Learn More', '詳しく見る', '더 알아보기', '了解更多', '了解更多'],
    ['服务条款', 'Terms of Service', '利用規約', '이용약관', '服務條款', '服務條款'],
    ['隐私政策', 'Privacy Policy', 'プライバシーポリシー', '개인정보 처리방침', '私隱政策', '隱私政策'],
    ['Cookie 政策', 'Cookie Policy', 'Cookie ポリシー', '쿠키 정책', 'Cookie 政策', 'Cookie 政策'],
    ['版权声明', 'Copyright Notice', '著作権表示', '저작권 고지', '版權聲明', '版權聲明'],
    ['隐私政策', 'Privacy Policy', 'プライバシーポリシー', '개인정보 처리방침', '私隱政策', '隱私權政策'],
    ['阅读隐私政策 →', 'Read Privacy Policy →', 'プライバシーポリシーを読む →', '개인정보 처리방침 읽기 →', '閱讀私隱政策 →', '閱讀隱私權政策 →'],
    ['查看隐私政策', 'View Privacy Policy', 'プライバシーポリシーを見る', '개인정보 처리방침 보기', '查看私隱政策', '查看隱私權政策'],
    ['或', 'Or', 'または', '또는', '或', '或'],
    ['和', 'and', 'および', '및', '和', '與'],
    ['详见', 'See details in', '詳細は', '자세한 내용은', '詳見', '詳見'],
    ['必填', 'Required', '必須', '필수', '必填', '必填'],
    ['全部', 'All', 'すべて', '전체', '全部', '全部'],
    ['中文', 'Chinese', '中国語', '중국어', '中文', '中文'],
    ['用户', 'User', 'ユーザー', '사용자', '用戶', '使用者'],
    ['ATLAS 用户', 'ATLAS User', 'ATLAS ユーザー', 'ATLAS 사용자', 'ATLAS 用戶', 'ATLAS 使用者'],
    ['演示用户', 'Demo User', 'デモユーザー', '데모 사용자', '演示用戶', '示範使用者'],

    // Navigation & Footer links
    ['产品能力', 'Capabilities', '製品の特長', '제품 역량', '產品能力', '產品能力'],
    ['产品能力分类', 'Capability Categories', '製品機能カテゴリー', '제품 역량 분류', '產品能力分類', '產品能力分類'],
    ['智能体', 'Agents', 'エージェント', '에이전트', '智能體', '智慧體'],
    ['个人知识库', 'Personal Knowledge', 'パーソナルナレッジ', '개인 지식 기반', '個人知識庫', '個人知識庫'],
    ['产品体验', 'Experience', '製品体験', '제품 체험', '產品體驗', '產品體驗'],
    ['关于我们', 'About Us', '会社概要', '회사 소개', '關於我們', '關於我們'],
    ['加入我们', 'Careers', '採用情報', '채용 안내', '加入我們', '加入我們'],
    ['新闻动态', 'News', 'ニュース', '뉴스', '新聞動態', '新聞動態'],
    ['合作伙伴', 'Partners', 'パートナー', '파트너', '合作夥伴', '合作夥伴'],
    ['联系我们', 'Contact Us', 'お問い合わせ', '문의하기', '聯絡我們', '聯絡我們'],
    ['帮助中心', 'Help Center', 'ヘルプセンター', '고객센터', '幫助中心', '說明中心'],
    ['开发者文档', 'Developer Docs', '開発者ドキュメント', '개발자 문서', '開發者文件', '開發者文件'],
    ['API 接口', 'API Reference', 'API リファレンス', 'API 문서', 'API 介面', 'API 介面'],
    ['社区论坛', 'Community', 'コミュニティ', '커뮤니티', '社區論壇', '社群論壇'],
    ['更新日志', 'Changelog', '更新履歴', '업데이트 기록', '更新日誌', '更新日誌'],
    ['博客', 'Blog', 'ブログ', '블로그', '博客', '部落格'],

    // product.html & Pricing overview
    ['专为掌控感而生的个人智能中枢。', 'A Personal Intelligence Hub Built for Clarity & Control.', '明快さと主導権のために設計されたパーソナルインテリジェンス・ハブ。', '명확함과 제어권을 위해 설계된 개인 인텔리전스 허브.', '專為掌控感而生的個人智能中樞。', '專為掌控感而生的個人智慧中樞。'],
    ['融合四层自研专属模型、6 档可调推理深度、工程级 Work 模式、Skills & MCP 多智能体协同与 11 维个人效率空间——从个人灵感捕抓到高复杂度工作流执行，全程清晰、可控、跨端同步。', 'Combining four purpose-built models, 6 adjustable reasoning depths, engineering Work mode, Skills & MCP multi-agent orchestration, and an 11-module workspace — clear, controllable, and synced across devices.', '4つの専用モデル、6段階の推論深度、エンジニア向け Work モード、Skills & MCP マルチエージェント連携、11の生産性スペースを統合。直感的かつ安全にデバイス間で同期します。', '4종의 전용 모델, 6단계 추론 깊이, 엔지니어링 Work 모드, Skills & MCP 멀티 에이전트 협업, 11차원 생산성 공간을 통합해 기기 간 매끄럽게 동기화합니다.', '融合四層自研專屬模型、6 檔可調推理深度、工程級 Work 模式、Skills & MCP 多智能體協同與 11 維個人效率空間——從靈感捕捉到高複雜度工作流執行，全程清晰、可控、跨端同步。', '融合四層自研專屬模型、6 檔可調推理深度、工程級 Work 模式、Skills & MCP 多智慧體協同與 11 維個人效率空間——從靈感捕捉到高複雜度工作流執行，全程清晰、可控、跨裝置同步。'],
    ['查看 7 档订阅与配额', 'View 7 Tiers & Quotas', '7つのプランとクォータを見る', '7가지 요금제 및 할당량 보기', '查看 7 檔訂閱與配額', '查看 7 檔訂閱與配額'],
    ['五大革新能力', 'Five Core Capabilities', '5つの革新機能', '5가지 핵심 역량', '五大革新能力', '五大革新能力'],
    ['让复杂归于清晰，', 'Turn complexity into clarity,', '複雑さを明快さに変え、', '복잡함을 명확함으로,', '讓複雜歸於清晰，', '讓複雜歸於清晰，'],
    ['让每一步更有方向。', 'and give every step direction.', 'すべての次の一手に確かな指針を。', '모든 단계에 분명한 방향을.', '讓每一步更有方向。', '讓每一步更有方向。'],
    ['切换下方胶囊标签，查看模型路由、Work 代码模式、Skills & MCP 架构、Insights 遥测专注舱与 OCR / 会议纪要闭环。', 'Switch capsules below to explore model routing, Work code mode, Skills & MCP architecture, Insights telemetry, and OCR / meeting synthesis.', '下のタブを切り替えて、モデルルーティング、Work モード、Skills & MCP、Insights 集中ポッド、OCR・議事録ワークフローを確認できます。', '아래 탭을 전환해 모델 라우팅, Work 코드 모드, Skills & MCP 아키텍처, Insights 텔레메트리 및 OCR·회의록 워크플로를 살펴보세요.', '切換下方膠囊標籤，查看模型路由、Work 程式碼模式、Skills & MCP 架構、Insights 遙測專注艙與 OCR / 會議紀要閉環。', '切換下方膠囊標籤，查看模型路由、Work 程式碼模式、Skills & MCP 架構、Insights 遙測專注艙與 OCR / 會議紀要閉環。'],
    ['4 款模型与 6 档推理', '4 Models & 6 Depths', '4モデル・6段階推論', '4개 모델 & 6단계 추론', '4 款模型與 6 檔推理', '4 款模型與 6 檔推理'],
    ['Work 模式与 6 角色', 'Work Mode & 6 Personas', 'Work モード・6ロール', 'Work 모드 & 6가지 페르소나', 'Work 模式與 6 角色', 'Work 模式與 6 角色'],
    ['AGENT CENTER · 6 大全景视图', 'AGENT CENTER · 6 Full Views', 'AGENT CENTER · 6つの統合ビュー', 'AGENT CENTER · 6대 통합 뷰', 'AGENT CENTER · 6 大全景視圖', 'AGENT CENTER · 6 大全景視圖'],
    ['Insights 遥测与专注', 'Insights Telemetry & Focus', 'Insights 分析と集中ポッド', 'Insights 텔레메트리 및 집중', 'Insights 遙測與專注', 'Insights 遙測與專注'],
    ['OCR/语音与多端设备', 'OCR / Voice & Devices', 'OCR・音声・マルチデバイス', 'OCR / 음성 및 다중 기기', 'OCR / 語音與多端裝置', 'OCR / 語音與多端裝置'],
    ['四款自研专属模型', 'Four Purpose-Built Models', '4つの専用設計モデル', '4종의 전용 맞춤 모델', '四款自研專屬模型', '四款自研專屬模型'],
    ['四档清晰分工：端侧 Apple Silicon MLX（Astryv / Kerovi）零云端消耗即时响应，云端高性能计算集群（Velqor / Orvynt）释放最高 1M 上下文与 Max 红队深思。', 'Clear four-tier specialization: on-device Apple Silicon MLX (Astryv / Kerovi) runs instantaneously with zero cloud quota, while cloud clusters (Velqor / Orvynt) unlock up to 1M context and Max red-team synthesis.', '明確な4階層設計：Apple Silicon MLX（Astryv / Kerovi）はクラウド消費ゼロで即応し、クラウド基盤（Velqor / Orvynt）が最大 1M コンテキストと Max 深層推論を解放します。', '명확한 4단계 분담: 온디바이스 Apple Silicon MLX(Astryv / Kerovi)는 클라우드 소모 없이 즉시 응답하고, 클라우드 클러스터(Velqor / Orvynt)는 최대 1M 컨텍스트와 Max 심층 추론을 제공합니다.', '四檔清晰分工：端側 Apple Silicon MLX（Astryv / Kerovi）零雲端消耗即時響應，雲端高效能運算叢集（Velqor / Orvynt）釋放最高 1M 上下文與 Max 紅隊深思。', '四檔清晰分工：端側 Apple Silicon MLX（Astryv / Kerovi）零雲端消耗即時回應，雲端高效能運算叢集（Velqor / Orvynt）釋放最高 1M 上下文與 Max 紅隊深思。'],
    ['立即在 Ask 中配置', 'Configure in Ask', 'Ask で設定する', 'Ask에서 설정하기', '立即在 Ask 中配置', '立即在 Ask 中設定'],
    ['6 档推理深度光谱体验', '6-Level Reasoning Depth Spectrum', '6段階の推論深度スペクトラム', '6단계 추론 깊이 스펙트럼', '6 檔推理深度光譜體驗', '6 檔推理深度光譜體驗'],
    ['Planner（规划者）、Curator（策展记忆）与 Guardian（安全守卫）各司其职；所有敏感外部操作自动暂停并进入人工审批队列，完整记录审计轨迹与成本预览。', 'Planner, Curator, and Guardian specialize cleanly; sensitive external operations automatically pause in your approval queue with full audit trails and cost previews.', 'Planner・Curator・Guardian が役割を分担。重要な外部操作は承認キューで一時停止し、監査ログとコスト見積もりを記録します。', 'Planner, Curator, Guardian이 역할을 분담하며 민감한 외부 작업은 승인 대기열에서 자동 일시 정지되어 감사 로그와 비용 예측을 남깁니다.', 'Planner（規劃者）、Curator（策展記憶）與 Guardian（安全守衛）各司其職；所有敏感外部操作自動暫停並進入人工審批隊列，完整記錄審計軌跡與成本預覽。', 'Planner（規劃者）、Curator（策展記憶）與 Guardian（安全守衛）各司其職；所有敏感外部操作自動暫停並進入人工審批佇列，完整記錄稽核軌跡與成本預覽。'],
    ['打开智能体架构台 →', 'Open Agent Architecture →', 'エージェント設計台を開く →', '에이전트 아키텍처 열기 →', '開啟智能體架構台 →', '開啟智慧體架構台 →'],
    ['打开 Ask 多模型对话', 'Open Multi-Model Ask', 'Ask マルチモデル対話へ', 'Ask 멀티 모델 대화 열기', '開啟 Ask 多模型對話', '開啟 Ask 多模型對話'],
    ['前往 Agents 控制台', 'Go to Agents Console', 'Agents コンソールへ', 'Agents 콘솔로 이동', '前往 Agents 控制台', '前往 Agents 控制台'],
    ['深专注计时器与程序化白噪音', 'Deep Focus Pod & Procedural Soundscapes', 'ディープフォーカス & 環境音エンジン', '딥 포커스 타이머 & 프로시저럴 사운드', '深專注計時器與程序化白噪音', '深專注計時器與程序化白噪音'],
    ['15/25/45/60 分钟专注舱，内置柔和细雨（Soft Rain）与专注暖噪（Warm Focus）声景，结束后实时写入专注记录并点亮热力图。', '15/25/45/60-minute focus sessions with Soft Rain and Warm Focus Web Audio soundscapes that log straight to your 90-day heatmap.', '15/25/45/60 分の集中ポッドに Soft Rain と Warm Focus サウンドを内蔵し、完了後に 90 日ヒートマップへ即時記録します。', '15/25/45/60분 집중 세션과 Soft Rain / Warm Focus 사운드스케이프를 내장해 완료 시 90일 히트맵에 즉시 기록됩니다.', '15/25/45/60 分鐘專注艙，內建柔和細雨（Soft Rain）與專注暖噪（Warm Focus）聲景，結束後即時寫入專注記錄並點亮熱力圖。', '15/25/45/60 分鐘專注艙，內建柔和細雨（Soft Rain）與專注暖噪（Warm Focus）聲景，結束後即時寫入專注記錄並點亮熱力圖。'],
    ['开启专注计时 →', 'Start Focus Timer →', '集中タイマーを開始 →', '집중 타이머 시작 →', '開啟專注計時 →', '開啟專注計時 →'],
    ['算力消耗透视 & 重复记忆检测', 'Telemetry & Memory Deduplication', '利用状況の可視化と重複メモリ検出', '연산 텔레메트리 & 중복 기억 탐지', '算力消耗透視 & 重複記憶檢測', '算力消耗透視 & 重複記憶檢測'],
    ['可视化柱状图展示各模型延迟、调用成功率与 90 天专注热力图；内置语义相似度去重提示，支持一键导出 CSV 报表。', 'Visual charts track model latency, success rates, and your 90-day streak alongside semantic deduplication and one-click CSV export.', 'モデル別の遅延・成功率・90 日集中記録を可視化し、意味類似度による重複検出と CSV エクスポートを備えます。', '모델별 지연 시간, 성공률, 90일 집중 히트맵을 시각화하며 의미 유사도 기반 중복 감지 및 원클릭 CSV 내보내기를 지원합니다.', '可視化柱狀圖展示各模型延遲、調用成功率與 90 天專注熱力圖；內建語義相似度去重提示，支援一鍵匯出 CSV 報表。', '視覺化柱狀圖展示各模型延遲、呼叫成功率與 90 天專注熱力圖；內建語意相似度去重提示，支援一鍵匯出 CSV 報表。'],
    ['查看遥测面板 →', 'Open Telemetry →', 'テレメトリを見る →', '텔레메트리 보기 →', '查看遙測面板 →', '查看遙測面板 →'],
    ['Vision OCR 与生活中枢', 'Vision OCR & Life Hub', 'Vision OCR と生活ハブ', 'Vision OCR 및 라이프 허브', 'Vision OCR 與生活中樞', 'Vision OCR 與生活中樞'],
    ['9 实体同步 · Face ID · 4 格式导出', '9-Entity Sync · Face ID · 4-Format Export', '9種エンティティ同期 · Face ID · 4形式出力', '9개 엔티티 동기화 · Face ID · 4종 내보내기', '9 實體同步 · Face ID · 4 格式匯出', '9 實體同步 · Face ID · 4 格式匯出'],
    ['零硬编码密钥与自动脱敏护栏；随时以 JSON 全量备份（含任务/项目/记忆/习惯/文档/行程）、Markdown、CSV 或 ICS 日历文件迁出。', 'Zero hardcoded secrets with automated redaction guardrails; export anytime as complete JSON backups, Markdown notes, CSV sheets, or ICS calendars.', 'シークレットの自動マスキングを備え、JSON 全量バックアップ・Markdown・CSV・ICS カレンダーへいつでも書き出せます。', '하드코딩 없는 자동 키 마스킹 가드레일을 제공하며 JSON 전체 백업, Markdown, CSV, ICS 캘린더 형식으로 언제든 내보낼 수 있습니다.', '零硬編碼金鑰與自動脫敏護欄；隨時以 JSON 全量備份（含任務/項目/記憶/習慣/文件/行程）、Markdown、CSV 或 ICS 日曆檔案匯出。', '零硬編碼金鑰與自動脫敏護欄；隨時以 JSON 全量備份（含任務/專案/記憶/習慣/文件/行程）、Markdown、CSV 或 ICS 行事曆檔案匯出。'],
    ['数据导出与同步 →', 'Export & Sync Data →', 'データ出力と同期 →', '데이터 내보내기 및 동기화 →', '資料匯出與同步 →', '資料匯出與同步 →'],
    ['DESIGN SYSTEM 2.0 · 主题与密度', 'DESIGN SYSTEM 2.0 · Themes & Density', 'DESIGN SYSTEM 2.0 · テーマと密度', 'DESIGN SYSTEM 2.0 · 테마 및 밀도', 'DESIGN SYSTEM 2.0 · 主題與密度', 'DESIGN SYSTEM 2.0 · 主題與密度'],
    ['Porcelain 浅色 × Obsidian 黑曜石 + 5 大强调色 + 3 种密度', 'Porcelain Light × Obsidian Dark + 5 Accents + 3 Densities', 'Porcelain ライト × Obsidian ダーク + 5アクセント + 3密度', 'Porcelain 라이트 × Obsidian 다크 + 5가지 강조색 + 3단계 밀도', 'Porcelain 淺色 × Obsidian 黑曜石 + 5 大強調色 + 3 種密度', 'Porcelain 淺色 × Obsidian 黑曜石 + 5 大強調色 + 3 種密度'],
    ['内置经典蓝、星云紫、遥测青、森林绿、琥珀橙五大主题强调色，与紧凑 / 标准 / 舒适三大信息密度预设，在浏览器与 iOS/macOS 之间实时同步偏好。', 'Five accent palettes paired with Compact, Standard, and Comfortable information densities, synced across Web, iOS, and macOS.', '5つのアクセントカラーと 3 種類の情報密度プリセットを備え、Web・iOS・macOS 間でリアルタイム同期します。', '5가지 강조 색상과 3가지 정보 밀도 프리셋을 웹, iOS, macOS 간 실시간으로 동기화합니다.', '內建經典藍、星雲紫、遙測青、森林綠、琥珀橙五大主題強調色，與緊湊 / 標準 / 舒適三大資訊密度預設，在瀏覽器與 iOS/macOS 之間即時同步偏好。', '內建經典藍、星雲紫、遙測青、森林綠、琥珀橙五大主題強調色，與緊湊 / 標準 / 舒適三大資訊密度預設，在瀏覽器與 iOS/macOS 之間即時同步偏好。'],
    ['自定义外观偏好 →', 'Customize Appearance →', '外観設定をカスタマイズ →', '화면 테마 사용자 지정 →', '自訂外觀偏好 →', '自訂外觀偏好 →'],
    ['一站式纵览', 'Unified Architecture', '統合アーキテクチャ', '통합 아키텍처 한눈에 보기', '一站式縱覽', '一站式縱覽'],
    ['端侧零延迟 × 1M 旗舰深思，', 'On-Device Speed × 1M Cloud Reasoning,', '端末の即時性 × 1M クラウド推論、', '온디바이스 속도 × 1M 클라우드 추론,', '端側零延遲 × 1M 旗艦深思，', '端側零延遲 × 1M 旗艦深思，'],
    ['从端侧隐私到跨端同步，', 'From On-Device Privacy to Multi-Device Sync,', '端末内プライバシーからクロスデバイス同期まで、', '온디바이스 개인정보 보호부터 크로스 디바이스 동기화까지,', '從端側私隱到跨端同步，', '從端側隱私到跨端同步，'],
    ['每一环都完整落地', 'Every Layer Engineered to Ship', 'すべてが実用レベルで連動', '모든 계층이 완성도 높게 연결됩니다', '每一環都完整落地', '每一環都完整落地'],
    ['对比 7 档订阅配额', 'Compare 7 Tiers & Quotas', '7プランを比較', '7개 요금제 비교하기', '對比 7 檔訂閱配額', '對比 7 檔訂閱配額'],
    ['增量 #syncSeq 同步', 'Incremental #syncSeq Sync', '差分 #syncSeq 同期', '증분 #syncSeq 동기화', '增量 #syncSeq 同步', '增量 #syncSeq 同步'],
    ['支持 iOS / macOS 原生硬件加速（Apple Silicon MLX、EventKit、CoreSpotlight、ActivityKit 灵动岛）与 Web 全功能云同步工作台。', 'Native iOS/macOS hardware acceleration (Apple Silicon MLX, EventKit, CoreSpotlight, ActivityKit Live Activities) paired with a full-featured Web workspace.', 'iOS / macOS のネイティブ機能（Apple Silicon MLX・EventKit・CoreSpotlight・Live Activities）と Web ワークスペースを連携。', 'iOS/macOS 네이티브 가속(Apple Silicon MLX, EventKit, CoreSpotlight, ActivityKit)과 웹 클라우드 워크스페이스를 함께 제공합니다.', '支援 iOS / macOS 原生硬體加速（Apple Silicon MLX、EventKit、CoreSpotlight、ActivityKit 動態島）與 Web 全功能雲同步工作台。', '支援 iOS / macOS 原生硬體加速（Apple Silicon MLX、EventKit、CoreSpotlight、ActivityKit 動態島）與 Web 全功能雲端同步工作台。'],
    ['ATLAS 2.0 工作台全景界面示意', 'ATLAS 2.0 Full Workspace Showcase', 'ATLAS 2.0 ワークスペース全体ビュー', 'ATLAS 2.0 전체 워크스페이스 뷰', 'ATLAS 2.0 工作台全景介面', 'ATLAS 2.0 工作台全景介面'],
    ['ATLAS 工作台界面示意', 'ATLAS Workspace Interface', 'ATLAS ワークスペース画面', 'ATLAS 워크스페이스 인터페이스', 'ATLAS 工作台介面', 'ATLAS 工作台介面'],
    ['下载 macOS 客户端 (.dmg)', 'Download for macOS (.dmg)', 'macOS 版をダウンロード (.dmg)', 'macOS용 다운로드 (.dmg)', '下載 macOS 用戶端 (.dmg)', '下載 macOS 用戶端 (.dmg)'],
    ['前往下载中心 (macOS / iOS 说明)', 'Open Download Center (macOS & iOS)', 'ダウンロードセンターへ (macOS / iOS)', '다운로드 센터로 이동 (macOS / iOS)', '前往下載中心 (macOS / iOS 說明)', '前往下載中心 (macOS / iOS 說明)'],
    ['前往下载中心 →', 'Visit Download Center →', 'ダウンロードセンターへ →', '다운로드 센터로 이동 →', '前往下載中心 →', '前往下載中心 →'],
    ['支持 macOS 原生客户端官网直接下载（Apple Silicon + Intel Universal `.dmg`）；iOS 端涵盖 iPhone、iPhone Duo 与 iPad，具体推出时间根据 Apple 官方审批时间而定；同步支持 Web 全功能云同步工作台。', 'Direct macOS Universal (.dmg) installer available now for Apple Silicon and Intel; iOS apps cover iPhone, iPhone Duo, and iPad with release timing subject to Apple approval; synced with our Web workspace.', 'macOS ネイティブ版（Apple Silicon・Intel 対応 Universal .dmg）を公式サイトから直接ダウンロード可能。iOS 版（iPhone・iPhone Duo・iPad）の公開時期は Apple の承認スケジュールに準じ、Web 版と同期します。', 'macOS 네이티브 앱(Apple Silicon·Intel Universal .dmg)을 지금 바로 다운로드할 수 있으며, iOS(iPhone, iPhone Duo, iPad) 출시 일정은 Apple 승인 일정에 따라 결정됩니다.', '支援 macOS 原生用戶端官網直接下載（Apple Silicon + Intel Universal `.dmg`）；iOS 端涵蓋 iPhone、iPhone Duo 與 iPad，具體推出時間視 Apple 官方審批時間而定；同步支援 Web 全功能雲同步工作台。', '支援 macOS 原生用戶端官網直接下載（Apple Silicon + Intel Universal `.dmg`）；iOS 端涵蓋 iPhone、iPhone Duo 與 iPad，正式推出時間依 Apple 官方審核進度而定；同步支援 Web 全功能雲端同步工作台。'],

    // pricing.html
    ['订阅与算力配额 - ATLAS 2.0', 'Plans & Quotas - ATLAS 2.0', 'プランと利用枠 - ATLAS 2.0', '요금제 및 할당량 - ATLAS 2.0', '訂閱與算力配額 - ATLAS 2.0', '訂閱與算力配額 - ATLAS 2.0'],
    ['查看 ATLAS 2.0 七档订阅计划与透明算力配额：Free 到 Enterprise，支持按月/按年、人民币与美元定价，端侧 Apple Silicon 与 BYOK 密钥永远消耗 0 云端 Token。', 'Explore ATLAS 2.0 seven-tier subscriptions and transparent AI quotas from Free to Enterprise with real-time currency conversion. On-device Apple Silicon & BYOK keys consume 0 cloud tokens.', 'ATLAS 2.0 の 7 プランと透明なトークン枠を確認。Apple Silicon 端末推論と BYOK キーはクラウド枠を一切消費しません。', 'Free부터 Enterprise까지 ATLAS 2.0의 7가지 요금제와 투명한 토큰 할당량을 확인하세요. Apple Silicon 온디바이스 및 BYOK 키는 클라우드 토큰을 소모하지 않습니다.', '查看 ATLAS 2.0 七檔訂閱計劃與透明算力配額：Free 至 Enterprise，支援即時匯率換算與透明結算，端側 Apple Silicon 與 BYOK 金鑰永遠消耗 0 雲端 Token。', '查看 ATLAS 2.0 七檔訂閱方案與透明算力配額：Free 至 Enterprise，支援即時匯率換算與透明結算，端側 Apple Silicon 與 BYOK 金鑰永遠消耗 0 雲端 Token。'],
    ['订阅价格', 'Pricing', '料金プラン', '요금제', '訂閱價格', '訂閱價格'],
    ['为真实推理深度与', 'Built for real reasoning depth &', '真の推論深度と', '진정한 추론 깊이와', '為真實推理深度與', '為真實推理深度與'],
    ['长程算力', 'long-context power', '長期コンテキストのために', '장기 컨텍스트 역량', '長程算力', '長程算力'],
    ['而生', '', '', '', '而生', '而生'],
    ['与 iOS / macOS 端 StoreKit 2 七档体系完全一致。无论选择哪种方案，', 'Aligned across Web, iOS, and macOS. Across every plan,', 'Web・iOS・macOS 共通の 7 プラン体系。どのプランを選んでも、', 'Web, iOS, macOS 전반에서 동일한 7단계 요금 체계를 제공합니다. 어떤 플랜을 선택하든', '與 iOS / macOS 端 StoreKit 2 七檔體系完全一致。無論選擇哪種方案，', '與 iOS / macOS 端 StoreKit 2 七檔體系完全一致。無論選擇哪種方案，'],
    ['Apple Silicon 本机 MLX 模型推理与个人 BYOK API Key 永远不消耗云端 Token 配额。', 'on-device Apple Silicon MLX inference and your personal BYOK API keys never consume cloud token quota.', 'Apple Silicon ローカル推論および BYOK API キーではクラウドトークン枠を消費しません。', 'Apple Silicon 로컬 추론 및 개인 BYOK API 키는 클라우드 토큰 할당량을 차감하지 않습니다.', 'Apple Silicon 本機 MLX 模型推理與個人 BYOK API Key 永遠不消耗雲端 Token 配額。', 'Apple Silicon 本機 MLX 模型推理與個人 BYOK API Key 永遠不消耗雲端 Token 配額。'],
    ['🔒 端侧 Apple Silicon 与 BYOK 自备密钥 · 永久 0 云端 Token 消耗', '🔒 On-Device Apple Silicon & BYOK · 0 Cloud Token Usage Forever', '🔒 Apple Silicon 端末推論・BYOK · クラウドトークン永久ゼロ消費', '🔒 온디바이스 Apple Silicon & BYOK · 클라우드 토큰 영구 0 소모', '🔒 端側 Apple Silicon 與 BYOK 自備金鑰 · 永久 0 雲端 Token 消耗', '🔒 端側 Apple Silicon 與 BYOK 自備金鑰 · 永久 0 雲端 Token 消耗'],
    ['按月付费', 'Monthly', '月払い', '월간 결제', '按月付費', '按月付費'],
    ['按年付费', 'Annual', '年払い', '연간 결제', '按年付費', '按年付費'],
    ['省 ~17%', 'Save ~17%', '約17%お得', '~17% 할인', '省 ~17%', '省 ~17%'],
    ['人民币 CNY (¥)', 'CNY (¥)', '人民元 CNY (¥)', '위안 CNY (¥)', '人民幣 CNY (¥)', '人民幣 CNY (¥)'],
    ['美元 USD ($)', 'USD ($)', '米ドル USD ($)', '미국 달러 USD ($)', '美元 USD ($)', '美元 USD ($)'],
    ['计费周期切换', 'Billing cycle toggle', '課金サイクル切替', '결제 주기 전환', '計費週期切換', '計費週期切換'],
    ['显示币种切换', 'Currency selector', '表示通貨切替', '표시 통화 전환', '顯示幣種切換', '顯示幣別切換'],
    ['七档会员配额全参数对比表', 'Full 7-Tier Quota Comparison', '全7プラン機能・クォータ比較表', '7가지 플랜 전체 할당량 비교표', '七檔會員配額全參數對比表', '七檔會員配額全參數對比表'],
    ['会员等级', 'Plan Tier', 'プラン', '플랜 등급', '會員等級', '會員等級'],
    ['月度 Token 池', 'Monthly Cloud Tokens', '月間トークン枠', '월간 토큰 풀', '月度 Token 池', '月度 Token 池'],
    ['月度对话次数', 'Monthly Cloud Chats', '月間クラウド対話回数', '월간 클라우드 대화', '月度對話次數', '月度對話次數'],
    ['推理深度上限', 'Max Reasoning Depth', '最大推論深度', '최대 추론 깊이', '推理深度上限', '推理深度上限'],
    ['记忆 / 文档上限', 'Memory & Docs Limit', 'メモリ・書類上限', '메모리 / 문서 한도', '記憶 / 文件上限', '記憶 / 文件上限'],
    ['Agent 执行额度', 'Agent Monthly Runs', 'Agent 月間実行枠', 'Agent 월간 실행 한도', 'Agent 執行額度', 'Agent 執行額度'],
    ['专属能力与保障', 'Included Features', '主な特典・サポート', '전용 기능 및 지원', '專屬能力與保障', '專屬能力與保障'],
    ['算力消耗规则：', 'Token Metering Policy:', 'トークン消費ルール：', '토큰 차감 원칙:', '算力消耗規則：', '算力消耗規則：'],
    ['运行本机 Astryv / Kerovi（Apple Silicon MLX 端侧模式）或填写个人 DeepSeek / OpenAI / Claude / Gemini / Kimi / GLM / Qwen / 火山方舟密钥时，不占用 ATLAS 月度配额池。', 'Running local Astryv / Kerovi via Apple Silicon MLX or using your own API keys (OpenAI, Claude, Gemini, DeepSeek, etc.) never deducts from your ATLAS monthly cloud quota.', 'ローカルの Astryv / Kerovi（Apple Silicon MLX）やご自身の BYOK キー利用時は、ATLAS 月間枠を消費しません。', '로컬 Astryv/Kerovi(Apple Silicon MLX) 또는 개인 BYOK API 키를 사용할 때는 ATLAS 월간 할당량이 차감되지 않습니다.', '執行本機 Astryv / Kerovi（Apple Silicon MLX 端側模式）或填寫個人 DeepSeek / OpenAI / Claude / Gemini / Kimi / GLM / Qwen / 火山方舟金鑰時，不佔用 ATLAS 月度配額池。', '執行本機 Astryv / Kerovi（Apple Silicon MLX 端側模式）或填寫個人 DeepSeek / OpenAI / Claude / Gemini / Kimi / GLM / Qwen / 火山方舟金鑰時，不佔用 ATLAS 月度配額池。'],
    ['实时 WebGL2 平面金属反射预览（320×500px · 圆角 24px · 弹簧 120/16 · ±12° 物理法线联动）。本通行证仅作交互工艺展示，不代表付费会员权益承诺。', 'Real-time WebGL2 planar metallic reflection card (320×500px · 24px radius · 120/16 spring · ±12° normal tilt). Interactive digital pass preview.', 'リアルタイム WebGL2 平面メタリック反射カード（320×500px · スプリング物理演算）。インタラクティブ会員パス。', '실시간 WebGL2 평면 금속 반사 디지털 패스(320×500px · 스프링 물리 기울기). 인터랙티브 패스 프리뷰.', '即時 WebGL2 平面金屬反射預覽（320×500px · 圓角 24px · 彈簧 120/16 · ±12° 物理法線聯動）。互動工藝數字憑證。', '即時 WebGL2 平面金屬反射預覽（320×500px · 圓角 24px · 彈簧 120/16 · ±12° 物理法線聯動）。互動工藝數位憑證。'],
    ['ATLAS PASS · 概念身份预览', 'ATLAS PASS · Member Pass', 'ATLAS PASS · メンバーパス', 'ATLAS PASS · 멤버 패스', 'ATLAS PASS · 會員數字憑證', 'ATLAS PASS · 會員數位憑證'],
    ['ATLAS 反射通行证 320×500 实时物理金属反射卡片，卡号 0001 2345 6789', 'ATLAS Reflective Pass 320×500 physical metallic card', 'ATLAS リフレクティブパス 320×500 物理メタリックカード', 'ATLAS 리플렉티브 패스 320×500 물리 금속 카드', 'ATLAS 反射通行證 320×500 即時物理金屬反射卡片', 'ATLAS 反射通行證 320×500 即時物理金屬反射卡片'],
    ['反射通行证', 'Reflective Pass', 'リフレクティブパス', '리플렉티브 패스', '反射通行證', '反射通行證'],

    // Auth pages: login.html, signup.html, reset-password.html, profile.html
    ['登录 - ATLAS', 'Sign In - ATLAS', 'ログイン - ATLAS', '로그인 - ATLAS', '登入 - ATLAS', '登入 - ATLAS'],
    ['登录 ATLAS', 'Sign In to ATLAS', 'ATLAS にログイン', 'ATLAS 로그인', '登入 ATLAS', '登入 ATLAS'],
    ['欢迎回来，继续你的智能工作流', 'Welcome back — continue your intelligent workflow', 'おかえりなさい。ワークフローを再開しましょう', '다시 오신 것을 환영합니다. 워크플로를 이어가세요', '歡迎回來，繼續你的智能工作流', '歡迎回來，繼續你的智慧工作流'],
    ['登录 ATLAS 演示界面。查看登录数据处理方式、会话保存选项和隐私说明。', 'Sign in to ATLAS. Review authentication methods, session storage, and privacy controls.', 'ATLAS アカウントにログインします。認証方式とプライバシー説明をご確認いただけます。', 'ATLAS 계정에 로그인하세요. 인증 방식과 개인정보 보호 안내를 확인할 수 있습니다.', '登入 ATLAS 帳戶。查看登入資料處理方式、會話保存選項與私隱說明。', '登入 ATLAS 帳戶。查看登入資料處理方式、會話保存選項與隱私說明。'],
    ['选择登录方式', 'Choose sign-in method', 'ログイン方法を選択', '로그인 방식 선택', '選擇登入方式', '選擇登入方式'],
    ['邮箱验证码', 'Email Code', 'メール認証コード', '이메일 인증 코드', '電郵驗證碼', '電子郵件驗證碼'],
    ['邮箱密码', 'Password', 'パスワード', '이메일 비밀번호', '電郵密碼', '電子郵件密碼'],
    ['手机号', 'Phone', '電話番号', '휴대폰 번호', '手提電話', '手機號碼'],
    ['邮箱地址', 'Email Address', 'メールアドレス', '이메일 주소', '電郵地址', '電子郵件地址'],
    ['我们会向该邮箱发送 6 位验证码；未注册邮箱验证后会自动创建账户。', 'We will send a 6-digit code to this email. New emails automatically create an account upon verification.', '6桁の確認コードを送信します。未登録のメールは認証時に自動作成されます。', '입력한 이메일로 6자리 인증 코드를 보냅니다. 미가입 이메일은 인증 시 계정이 자동 생성됩니다.', '我們會向該電郵發送 6 位驗證碼；未註冊電郵驗證後會自動建立帳戶。', '我們會向該電子郵件發送 6 位驗證碼；未註冊信箱驗證後會自動建立帳戶。'],
    ['输入邮件中的验证码', 'Enter code from email', 'メール内のコードを入力', '이메일 인증 코드 입력', '輸入電郵中的驗證碼', '輸入信件中的驗證碼'],
    ['发送验证码', 'Send Code', 'コードを送信', '인증 코드 받기', '發送驗證碼', '發送驗證碼'],
    ['验证并登录', 'Verify & Sign In', '確認してログイン', '확인 후 로그인', '驗證並登入', '驗證並登入'],
    ['中国大陆手机号', 'Mainland China Phone Number', '中国本土の携帯番号', '중국 본토 휴대폰 번호', '中國大陸手機號', '中國大陸手機號碼'],
    ['请使用 +86 开头的中国大陆手机号；未注册号码验证后会自动创建账户。', 'Use a +86 Mainland China mobile number. Unregistered numbers create an account after SMS verification.', '+86 で始まる携帯番号を入力してください。未登録の番号は SMS 認証時に自動作成されます。', '+86으로 시작하는 중국 본토 번호를 입력하세요. 미가입 번호는 인증 후 계정이 생성됩니다.', '請使用 +86 開頭的中國大陸手機號；未註冊號碼驗證後會自動建立帳戶。', '請使用 +86 開頭的中國大陸手機號碼；未註冊號碼驗證後會自動建立帳戶。'],
    ['短信验证码', 'SMS Code', 'SMS 認証コード', '문자 인증 코드', '短訊驗證碼', '簡訊驗證碼'],
    ['输入 6 位验证码', 'Enter 6-digit code', '6桁のコードを入力', '6자리 코드 입력', '輸入 6 位驗證碼', '輸入 6 位驗證碼'],
    ['密码', 'Password', 'パスワード', '비밀번호', '密碼', '密碼'],
    ['记住我', 'Remember me', 'ログイン状態を保持', '로그인 상태 유지', '記住我', '記住我'],
    ['忘记密码？', 'Forgot password?', 'パスワードをお忘れですか？', '비밀번호를 잊으셨나요?', '忘記密碼？', '忘記密碼？'],
    ['登录', 'Sign In', 'ログイン', '로그인', '登入', '登入'],
    ['立即登录', 'Sign In', '今すぐログイン', '지금 로그인', '立即登入', '立即登入'],
    ['还没有账户？', 'Don’t have an account?', 'アカウントをお持ちでないですか？', '계정이 없으신가요?', '還沒有帳戶？', '還沒有帳戶？'],
    ['立即注册', 'Create Account', '新規登録', '회원가입', '立即註冊', '立即註冊'],
    ['人机安全验证（Cloudflare Turnstile）', 'Human Verification (Cloudflare Turnstile)', '人間認証（Cloudflare Turnstile）', '사람 확인 보안 검증 (Cloudflare Turnstile)', '人機安全驗證（Cloudflare Turnstile）', '人機安全驗證（Cloudflare Turnstile）'],
    ['登录时的信息与权限', 'Sign-In Data & Permissions', 'ログイン時の情報と権限', '로그인 시 정보 및 권한 안내', '登入時的資訊與權限', '登入時的資訊與權限'],
    ['ATLAS 使用 Supabase Auth 处理账户验证。使用手机号时，手机号及验证码请求会发送至认证服务；短信发送服务由部署配置决定。请勿将验证码告知他人。', 'ATLAS processes authentication through Supabase Auth. Do not share one-time verification codes with anyone.', 'ATLAS は認証処理に Supabase Auth を使用します。確認コードは他人に共有しないでください。', 'ATLAS는 Supabase Auth를 통해 인증을 처리합니다. 일회용 인증 코드를 타인과 공유하지 마세요.', 'ATLAS 使用 Supabase Auth 處理帳戶驗證。使用手機號時，手機號及驗證碼請求會傳送至認證服務。切勿向他人透露驗證碼。', 'ATLAS 使用 Supabase Auth 處理帳戶驗證。使用手機號碼時，號碼及驗證碼請求會傳送至認證服務。請勿將驗證碼告知他人。'],
    ['账户信息：', 'Account info: ', 'アカウント情報：', '계정 정보: ', '帳戶資訊：', '帳戶資訊：'],
    ['邮箱或手机号用于身份验证；邮箱注册可能需要通过邮件确认。', 'Email or phone is used solely for identity verification; sign-ups may require confirmation.', 'メールアドレスまたは電話番号は本人確認に使用されます。', '이메일 또는 휴대폰 번호는 본인 확인에만 사용됩니다.', '電郵或手機號用於身份驗證；電郵註冊可能需要透過電郵確認。', '電子郵件或手機號碼用於身分驗證；註冊可能需要透過信件確認。'],
    ['会话：', 'Sessions: ', 'セッション：', '세션: ', '會話：', '工作階段：'],
    ['登录令牌由 Supabase 客户端保存在当前浏览器，以维持登录状态；退出登录或清除网站数据可结束本机会话。', 'Session tokens are stored locally in your browser by Supabase to keep you signed in; sign out or clear site data to end the session.', 'セッショントークンはブラウザー内に保持されます。ログアウトまたはサイトデータ削除で終了できます。', '세션 토큰은 로그인 유지를 위해 브라우저에 저장되며 로그아웃 또는 사이트 데이터 삭제로 종료할 수 있습니다.', '登入權杖由 Supabase 客戶端保存在目前瀏覽器，以維持登入狀態；登出或清除網站資料可結束本機會話。', '登入權杖由 Supabase 用戶端保存在目前瀏覽器，以維持登入狀態；登出或清除網站資料可結束本機工作階段。'],
    ['浏览器自动填充：', 'Autofill: ', '自動入力：', '자동 완성: ', '瀏覽器自動填寫：', '瀏覽器自動填入：'],
    ['邮箱、密码和验证码字段允许浏览器或密码管理器按你的设置自动填入；是否保存由你和浏览器控制。', 'Your browser or password manager may autofill credentials according to your own device settings.', 'パスワードマネージャー等による自動入力はお客様のブラウザー設定に従います。', '브라우저 또는 암호 관리자의 자동 완성 여부는 사용자 설정에 따릅니다.', '電郵、密碼和驗證碼欄位允許瀏覽器或密碼管理器按你的設定自動填入；是否保存由你與瀏覽器控制。', '電子郵件、密碼與驗證碼欄位允許瀏覽器或密碼管理員依您的設定自動填入。'],
    ['设备权限：', 'Device permissions: ', 'デバイス権限：', '기기 권한: ', '裝置權限：', '裝置權限：'],
    ['登录不请求摄像头、麦克风、位置、通讯录、照片或通知权限。', 'Signing in does not request camera, microphone, location, contacts, photos, or notification permissions.', 'ログイン時にカメラ・マイク・位置情報・連絡先などの権限は要求しません。', '로그인 시 카메라, 마이크, 위치, 연락처, 사진 또는 알림 권한을 요청하지 않습니다.', '登入不會要求鏡頭、麥克風、位置、通訊錄、相片或通知權限。', '登入不會請求相機、麥克風、位置、通訊錄、相片或通知權限。'],
    ['我已阅读', 'I have read and agree to the ', '私は ', '본인은 ', '我已閱讀', '我已閱讀'],
    ['，并知悉本次登录所需信息将按相关说明处理（必选）', ', and understand how sign-in data is processed (required).', ' を読み、認証データの取扱いに同意します（必須）。', '을(를) 읽었으며 로그인 정보 처리 방식에 동의합니다 (필수).', '，並知悉本次登入所需資訊將按相關說明處理（必選）', '，並知悉本次登入所需資訊將按相關說明處理（必選）'],
    ['我同意', 'I agree to the ', '私は ', '본인은 ', '我同意', '我同意'],

    // signup.html & reset-password.html
    ['注册 - ATLAS', 'Sign Up - ATLAS', '新規登録 - ATLAS', '회원가입 - ATLAS', '註冊 - ATLAS', '註冊 - ATLAS'],
    ['注册 ATLAS', 'Create Your ATLAS Account', 'ATLAS アカウント作成', 'ATLAS 회원가입', '註冊 ATLAS', '註冊 ATLAS'],
    ['创建你的个人智能操作系统', 'Create your Personal Intelligence OS', 'あなた専用のパーソナルインテリジェンス OS を始めましょう', '나만의 개인 인텔리전스 OS 만들기', '建立你的個人智能操作系統', '建立你的個人智慧作業系統'],
    ['使用 Google 注册', 'Continue with Google', 'Google で登録', 'Google로 가입하기', '使用 Google 註冊', '使用 Google 註冊'],
    ['使用 GitHub 注册', 'Continue with GitHub', 'GitHub で登録', 'GitHub로 가입하기', '使用 GitHub 註冊', '使用 GitHub 註冊'],
    ['姓名', 'Name', 'お名前', '이름', '姓名', '姓名'],
    ['你的姓名', 'Your name', 'お名前', '이름을 입력하세요', '你的姓名', '您的姓名'],
    ['你的称呼', 'Your name', 'お名前', '이름', '你的稱呼', '您的稱呼'],
    ['至少6个字符', 'At least 6 characters', '6文字以上', '최소 6자 이상', '至少 6 個字元', '至少 6 個字元'],
    ['确认密码', 'Confirm Password', 'パスワード確認', '비밀번호 확인', '確認密碼', '確認密碼'],
    ['再次输入密码', 'Re-enter password', 'パスワードを再入力', '비밀번호 다시 입력', '再次輸入密碼', '再次輸入密碼'],
    ['创建账户', 'Create Account', 'アカウントを作成', '계정 만들기', '建立帳戶', '建立帳戶'],
    ['已经有账户？', 'Already have an account?', 'すでにアカウントをお持ちですか？', '이미 계정이 있으신가요?', '已經有帳戶？', '已經有帳戶？'],
    ['重置密码 - ATLAS', 'Reset Password - ATLAS', 'パスワード再設定 - ATLAS', '비밀번호 재설정 - ATLAS', '重設密碼 - ATLAS', '重設密碼 - ATLAS'],
    ['重置 ATLAS 账户密码', 'Reset your ATLAS password', 'ATLAS パスワードを再設定', 'ATLAS 비밀번호 재설정', '重設 ATLAS 帳戶密碼', '重設 ATLAS 帳戶密碼'],
    ['重置密码', 'Reset Password', 'パスワード再設定', '비밀번호 재설정', '重設密碼', '重設密碼'],
    ['通过邮箱安全链接设置新密码', 'Set a new password via a secure email link', 'メールの安全リンクから新しいパスワードを設定します', '이메일 보안 링크를 통해 새 비밀번호를 설정하세요', '透過電郵安全連結設定新密碼', '透過電子郵件安全連結設定新密碼'],
    ['发送重置邮件', 'Send Reset Email', '再設定メールを送信', '재설정 이메일 보내기', '發送重設電郵', '寄送重設信件'],
    ['新密码', 'New Password', '新しいパスワード', '새 비밀번호', '新密碼', '新密碼'],
    ['确认新密码', 'Confirm New Password', '新しいパスワード確認', '새 비밀번호 확인', '確認新密碼', '確認新密碼'],
    ['再次输入新密码', 'Re-enter new password', '新しいパスワードを再入力', '새 비밀번호 다시 입력', '再次輸入新密碼', '再次輸入新密碼'],
    ['保存新密码', 'Save New Password', '新しいパスワードを保存', '새 비밀번호 저장', '儲存新密碼', '儲存新密碼'],
    ['想起密码了？', 'Remembered your password?', 'パスワードを思い出しましたか？', '비밀번호가 기억나셨나요?', '想起密碼了？', '想起密碼了？'],
    ['返回登录', 'Back to Sign In', 'ログインに戻る', '로그인으로 돌아가기', '返回登入', '返回登入'],

    // profile.html & account-profile.js
    ['编辑个人资料 - ATLAS', 'Edit Profile - ATLAS', 'プロフィール編集 - ATLAS', '프로필 편집 - ATLAS', '編輯個人資料 - ATLAS', '編輯個人資料 - ATLAS'],
    ['管理 ATLAS 账户昵称与头像。', 'Manage your ATLAS display name and avatar.', 'ATLAS アカウントの表示名とアイコンを管理します。', 'ATLAS 계정의 이름과 프로필 이미지를 관리합니다.', '管理 ATLAS 帳戶暱稱與頭像。', '管理 ATLAS 帳戶暱稱與頭像。'],
    ['编辑个人资料', 'Edit Profile', 'プロフィール編集', '프로필 편집', '編輯個人資料', '編輯個人資料'],
    ['更新头像和昵称，它们会显示在 ATLAS 导航栏与账户菜单中。', 'Update your avatar and display name shown across the navigation bar and account menu.', 'ナビゲーションバーやアカウントメニューに表示される名前と画像を更新します。', '탐색 모음과 계정 메뉴에 표시되는 프로필 이름과 아바타를 수정합니다.', '更新頭像和暱稱，它們會顯示在 ATLAS 導覽列與帳戶選單中。', '更新頭像和暱稱，它們會顯示在 ATLAS 導覽列與帳戶選單中。'],
    ['当前账户资料', 'Active Account Profile', '現在のプロフィール', '현재 계정 프로필', '目前帳戶資料', '目前帳戶資料'],
    ['基本信息', 'Basic Info', '基本情報', '기본 정보', '基本資訊', '基本資訊'],
    ['让你的账户更容易被识别。', 'Help identify your workspace account.', 'アカウントを識別しやすくします。', '계정을 쉽게 알아볼 수 있게 설정하세요.', '讓你的帳戶更容易被識別。', '讓您的帳戶更容易被識別。'],
    ['昵称', 'Display Name', '表示名', '닉네임', '暱稱', '暱稱'],
    ['输入你希望显示的名称', 'Enter your display name', '表示名を入力', '표시할 이름을 입력하세요', '輸入你希望顯示的名稱', '輸入您希望顯示的名稱'],
    ['昵称会同步显示在网站导航栏和账户菜单中。', 'Your display name syncs to the site header and account menu.', '表示名はナビゲーションバーとメニューに反映されます。', '닉네임은 웹사이트 상단과 계정 메뉴에 동기화됩니다.', '暱稱會同步顯示在網站導覽列和帳戶選單中。', '暱稱會同步顯示在網站導覽列和帳戶選單中。'],
    ['头像', 'Avatar', 'アバター', '프로필 이미지', '頭像', '頭像'],
    ['选择一张清晰、易辨认的图片。', 'Choose a clear, recognizable image.', '識別しやすい画像を選択してください。', '선명하고 알아보기 쉬운 이미지를 선택하세요.', '選擇一張清晰、易辨認的圖片。', '選擇一張清晰、易辨認的圖片。'],
    ['上传图片', 'Upload Image', '画像をアップロード', '이미지 업로드', '上傳圖片', '上傳圖片'],
    ['支持 JPG、PNG 或 WebP，最大 5 MB。上传需要启用 Supabase 头像存储。', 'JPG, PNG, or WebP up to 5 MB via Supabase Storage.', 'JPG・PNG・WebP（最大 5 MB）に対応。', 'JPG, PNG 또는 WebP 형식 (최대 5MB).', '支援 JPG、PNG 或 WebP，最大 5 MB。', '支援 JPG、PNG 或 WebP，最大 5 MB。'],
    ['或使用图片链接', 'Or use an image URL', 'または画像 URL を指定', '또는 이미지 URL 사용', '或使用圖片連結', '或使用圖片網址'],
    ['头像图片 HTTPS 地址', 'Avatar HTTPS URL', 'アバター HTTPS URL', '프로필 이미지 HTTPS URL', '頭像圖片 HTTPS 位址', '頭像圖片 HTTPS 網址'],
    ['图片需可公开访问。选择本地文件时，将优先使用上传的图片。', 'Image must be publicly accessible. Uploaded files take precedence over URLs.', '公開アクセス可能な URL を入力してください。ローカルファイルを選択した場合はそちらが優先されます。', '공개적으로 접근 가능한 URL이어야 하며 로컬 파일 업로드가 우선 적용됩니다.', '圖片需可公開存取。選擇本地檔案時，將優先使用上傳的圖片。', '圖片須可公開存取。選擇本機檔案時，將優先使用上傳的圖片。'],
    ['保存后将立即更新导航栏显示。', 'Updates appear in the navigation bar immediately after saving.', '保存するとすぐにナビゲーションバーへ反映されます。', '저장 후 상단 탐색 모음에 즉시 반영됩니다.', '儲存後將立即更新導覽列顯示。', '儲存後將立即更新導覽列顯示。'],
    ['保存资料', 'Save Profile', 'プロフィールを保存', '프로필 저장', '儲存資料', '儲存資料'],
    ['资料预览与说明', 'Profile Preview & Notes', 'プレビューと説明', '프로필 미리보기 및 안내', '資料預覽與說明', '資料預覽與說明'],
    ['导航栏预览', 'Navbar Preview', 'ナビゲーションプレビュー', '상단 메뉴 미리보기', '導覽列預覽', '導覽列預覽'],
    ['这是你的头像和昵称在网站导航栏中的显示效果。', 'Preview of how your name and avatar appear in the top navigation bar.', 'サイト上部のナビゲーションバーでの表示プレビューです。', '상단 탐색 모음에 이름과 아바타가 표시되는 모습입니다.', '這是你的頭像和暱稱在網站導覽列中的顯示效果。', '這是您的頭像和暱稱在網站導覽列中的顯示效果。'],
    ['昵称和头像保存在当前登录账户中。上传头像仅接受 JPG、PNG 或 WebP 格式，最大 5 MB。', 'Name and avatar are stored with your signed-in account. Uploads accept JPG, PNG, or WebP up to 5 MB.', '表示名と画像はアカウントに保存されます。アップロードは JPG・PNG・WebP（最大 5 MB）のみ対応しています。', '닉네임과 이미지는 로그인한 계정에 저장되며 JPG, PNG, WebP(최대 5MB)를 지원합니다.', '暱稱和頭像儲存在目前登入帳戶中。上傳頭像僅接受 JPG、PNG 或 WebP 格式，最大 5 MB。', '暱稱和頭像儲存在目前登入帳戶中。上傳頭像僅接受 JPG、PNG 或 WebP 格式，最大 5 MB。'],

    // contact.html & team.html & 404.html
    ['联系我们 - ATLAS', 'Contact Us - ATLAS', 'お問い合わせ - ATLAS', '문의하기 - ATLAS', '聯絡我們 - ATLAS', '聯絡我們 - ATLAS'],
    ['联系 ATLAS 团队：产品反馈、企业合作与加入我们。', 'Contact the ATLAS team for product support, enterprise partnerships, or careers.', '製品サポート・協業・採用について ATLAS チームへお問い合わせください。', '제품 지원, 기업 제휴 및 채용 관련 ATLAS 팀 문의.', '聯絡 ATLAS 團隊：產品回饋、企業合作與加入我們。', '聯絡 ATLAS 團隊：產品回饋、企業合作與加入我們。'],
    ['联系', 'Contact', 'お問い合わせ', '문의', '聯絡', '聯絡'],
    ['我们随时准备听取你的意见与合作建议', 'We’re ready to hear your feedback, support requests, and partnership ideas', 'ご意見・サポート・パートナーシップのご相談をお待ちしています', '제품 피드백, 지원 문의 및 파트너십 제안을 환영합니다', '我們隨時準備聽取你的意見與合作建議', '我們隨時準備聽取您的意見與合作建議'],
    ['发送消息', 'Send Message', 'メッセージを送信', '메시지 보내기', '傳送訊息', '傳送訊息'],
    ['邮箱', 'Email', 'メールアドレス', '이메일', '電郵', '電子郵件'],
    ['消息', 'Message', 'メッセージ', '메시지', '訊息', '訊息'],
    ['请描述你的需求、职位申请或问题详情…', 'Describe your inquiry, role interest, or issue details…', 'お問い合わせ内容・応募職種・詳細をご記入ください…', '문의 내용, 지원 직무 또는 문제 상세 내용을 입력해 주세요…', '請描述你的需求、職位申請或問題詳情…', '請描述您的需求、應徵職位或問題詳情…'],
    ['其他联系方式', 'Other Ways to Reach Us', 'その他のお問い合わせ先', '기타 연락처', '其他聯絡方式', '其他聯絡方式'],
    ['支持与合作邮箱', 'Support & Partnerships', 'サポート・提携窓口', '지원 및 제휴 이메일', '支援與合作電郵', '支援與合作信箱'],
    ['运营地址', 'Operating Address', '所在地', '운영 주소', '營運地址', '營運地址'],
    ['上海市闵行区金领古科技产业园区', 'Jinlinggu Science & Tech Park, Minhang District, Shanghai', '中国上海市閔行区金領谷科技産業園', '중국 상하이시 민항구 진링구 과학기술단지', '上海市閔行區金領谷科技產業園區', '上海市閔行區金領谷科技產業園區'],
    ['服务时段与帮助中心', 'Support Hours & Help Center', 'サポート時間・ヘルプセンター', '운영 시간 및 고객센터', '服務時段與幫助中心', '服務時段與說明中心'],
    ['周一至周五 09:00–18:00 (GMT+8)', 'Mon–Fri 09:00–18:00 (GMT+8)', '月〜金 09:00〜18:00 (GMT+8)', '월–금 09:00–18:00 (GMT+8)', '星期一至五 09:00–18:00 (GMT+8)', '週一至週五 09:00–18:00 (GMT+8)'],
    ['访问帮助中心与常见问题 →', 'Visit Help Center & FAQs →', 'ヘルプセンター・FAQ を見る →', '고객센터 및 FAQ 보기 →', '瀏覽幫助中心與常見問題 →', '前往說明中心與常見問題 →'],
    ['开源与社区反馈', 'Open Source & Community Feedback', 'オープンソースとフィードバック', '오픈소스 및 커뮤니티 피드백', '開源與社區回饋', '開源與社群回饋'],
    ['关于 ATLAS — 个人智能操作系统', 'About ATLAS — Personal Intelligence OS', 'ATLAS について — パーソナルインテリジェンス OS', 'ATLAS 소개 — 개인 인텔리전스 OS', '關於 ATLAS — 個人智能操作系統', '關於 ATLAS — 個人智慧作業系統'],
    ['了解 ATLAS 的产品愿景、设计原则与个人智能操作系统方向。', 'Explore ATLAS product vision, design principles, and Personal Intelligence OS direction.', 'ATLAS の製品ビジョン、設計原則、パーソナルインテリジェンス OS の方向性をご紹介します。', 'ATLAS의 제품 비전, 디자인 원칙 및 개인 인텔리전스 OS 방향을 알아보세요.', '了解 ATLAS 的產品願景、設計原則與個人智能操作系統方向。', '了解 ATLAS 的產品願景、設計原則與個人智慧作業系統方向。'],
    ['找不到您访问的页面', 'Page Not Found', 'ページが見つかりません', '페이지를 찾을 수 없습니다', '找不到你瀏覽的頁面', '找不到您造訪的頁面'],
    ['页面未找到 - ATLAS', 'Page Not Found - ATLAS', 'ページが見つかりません - ATLAS', '페이지를 찾을 수 없습니다 - ATLAS', '找不到頁面 - ATLAS', '找不到頁面 - ATLAS'],
    ['您请求的链接可能已更新或移除。您可以返回 ATLAS 首页或直接进入工作台继续使用。', 'The link may have moved or been removed. Return to the ATLAS homepage or open your workspace.', 'お探しの URL は移動または削除された可能性があります。ホームページまたはワークスペースにお戻りください。', '요청하신 링크가 변경되었거나 삭제되었을 수 있습니다. ATLAS 홈으로 돌아가거나 워크스페이스를 열어주세요.', '你請求的連結可能已更新或移除。你可以返回 ATLAS 首頁或直接進入工作台繼續使用。', '您請求的連結可能已更新或移除。您可以返回 ATLAS 首頁或直接進入工作台繼續使用。'],

    // help-center.html, blog.html, developers.html, api.html, community.html, changelog.html, careers.html, news.html, partners.html
    ['资源导航', 'Resources', 'リソースナビ', '리소스 탐색', '資源導覽', '資源導覽'],
    ['帮助中心 - ATLAS', 'Help Center - ATLAS', 'ヘルプセンター - ATLAS', '고객센터 - ATLAS', '幫助中心 - ATLAS', '說明中心 - ATLAS'],
    ['ATLAS 帮助中心：查找入门指引、AI 对话、隐私和账户常见问题。', 'ATLAS Help Center: onboarding, AI chat, privacy, and account FAQs.', 'ATLAS ヘルプセンター：初期設定・AI 対話・プライバシー・アカウントに関するよくある質問。', 'ATLAS 고객센터: 시작 가이드, AI 대화, 개인정보 및 계정 관련 자주 묻는 질문.', 'ATLAS 幫助中心：尋找入門指引、AI 對話、私隱和帳戶常見問題。', 'ATLAS 說明中心：尋找入門指引、AI 對話、隱私與帳戶常見問題。'],
    ['从这里找到答案。', 'Find clarity here.', '答えをここから。', '여기에서 답을 찾으세요.', '從這裡找到答案。', '從這裡找到答案。'],
    ['浏览常见问题、了解目前可用的功能，或通过邮件与 ATLAS 团队联系。', 'Browse frequently asked questions, explore current capabilities, or reach the ATLAS team by email.', 'よくある質問を確認し、現在の提供機能やお問い合わせ窓口をご案内します。', '자주 묻는 질문을 확인하고 현재 기능과 지원 이메일을 안내받으세요.', '瀏覽常見問題、了解目前可用的功能，或透過電郵與 ATLAS 團隊聯絡。', '瀏覽常見問題、了解目前可用的功能，或透過電子郵件與 ATLAS 團隊聯絡。'],
    ['搜索帮助主题', 'Search help topics', 'ヘルプトピックを検索', '도움말 주제 검색', '搜尋幫助主題', '搜尋說明主題'],
    ['例如：AI、隐私、数据', 'e.g. AI, privacy, data', '例：AI、プライバシー、データ', '예: AI, 개인정보, 데이터', '例如：AI、私隱、資料', '例如：AI、隱私、資料'],
    ['常见问题', 'Frequently Asked Questions', 'よくある質問', '자주 묻는 질문', '常見問題', '常見問題'],
    ['你可以先从这里开始', 'Start With These Guides', 'まずはここから', '여기서 시작하세요', '你可以先從這裡開始', '您可以先從這裡開始'],
    ['从工作台、AI 对话和设置页面认识 ATLAS 当前提供的界面与功能。', 'Explore ATLAS capabilities across the dashboard, AI Ask, and Settings.', 'ダッシュボード・AI チャット・設定画面から現在の機能を確認できます。', '대시보드, AI 대화 및 설정 화면에서 ATLAS의 기능을 살펴보세요.', '從工作台、AI 對話和設定頁面認識 ATLAS 目前提供的介面與功能。', '從工作台、AI 對話與設定頁面認識 ATLAS 目前提供的介面與功能。'],
    ['了解可能处理的信息、第三方模型以及如何提交隐私请求。', 'Understand how data is handled, third-party models work, and how to submit privacy requests.', '処理されるデータ・外部モデル・プライバシー請求の方法について確認できます。', '처리되는 정보, 서드파티 모델, 개인정보 권리 행사 방법을 확인하세요.', '了解可能處理的資訊、第三方模型以及如何提交私隱請求。', '了解可能處理的資訊、第三方模型以及如何提出隱私請求。'],
    ['查看 ATLAS 更新日志，或前往帮助中心查找常见问题。', 'Check the ATLAS changelog or browse Help Center FAQs.', '更新履歴またはヘルプセンターをご確認ください。', '업데이트 기록을 확인하거나 고객센터에서 FAQ를 찾아보세요.', '查看 ATLAS 更新日誌，或前往幫助中心尋找常見問題。', '查看 ATLAS 更新日誌，或前往說明中心尋找常見問題。'],
    ['探索 ATLAS 的开发者说明、接口设计示例和集成注意事项。当前页面不代表线上 API 已经开放。', 'Explore developer notes, interface examples, and integration prerequisites. Examples shown do not indicate public API endpoints are active.', '開発者向けの仕様例と統合の前提事項をご案内します（公開 API の稼働保証ではありません）。', '개발자 가이드, API 설계 예시 및 통합 유의사항을 확인하세요. 현재 공개 API 엔드포인트는 개방되지 않았습니다.', '探索 ATLAS 的開發者說明、介面設計示例與整合注意事項。目前頁面不代表線上 API 已經開放。', '探索 ATLAS 的開發者說明、介面設計範例與整合注意事項。目前頁面不代表線上 API 已經開放。'],
    ['查看当前是否开放以及如何寻求帮助。', 'Check current availability and support channels.', '提供状況とサポート窓口を確認します。', '현재 개방 여부와 문의 방법을 확인하세요.', '查看目前是否開放以及如何尋求協助。', '查看目前是否開放以及如何尋求協助。'],
    ['查看近期迭代细节。', 'See detailed release notes.', '最近の変更内容を見る。', '최근 업데이트 세부 내역 보기.', '查看近期迭代細節。', '查看近期迭代細節。'],
    ['隐私与数据', 'Privacy & Data', 'プライバシーとデータ', '개인정보 및 데이터', '私隱與資料', '隱私與資料'],
    ['AI 与隐私', 'AI & Privacy', 'AI とプライバシー', 'AI 및 개인정보', 'AI 與私隱', 'AI 與隱私'],
    ['API 常见问题', 'API FAQs', 'API に関する FAQ', 'API FAQ', 'API 常見問題', 'API 常見問題'],
    ['没有找到相关问题。请尝试其他关键词。', 'No matching topics found. Try another keyword.', '一致する項目が見つかりませんでした。別のキーワードをお試しください。', '일치하는 항목이 없습니다. 다른 키워드로 검색해 보세요.', '找不到相關問題。請嘗試其他關鍵詞。', '找不到相關問題。請嘗試其他關鍵字。'],
    ['还需要帮助？', 'Still Need Help?', '他にご不明点はありますか？', '추가 도움이 필요하신가요?', '還需要協助？', '還需要協助？'],
    ['告诉我们你尝试了什么、预期是什么，以及实际发生了什么。请勿附带密码或个人敏感信息。', 'Tell us what you tried, what you expected, and what happened. Never include passwords or sensitive credentials.', '実施内容・期待結果・実際の挙動をお知らせください。パスワードや機密情報は含めないでください。', '시도한 작업, 예상 결과, 실제 현상을 알려주세요. 비밀번호나 민감한 정보는 포함하지 마세요.', '告訴我們你嘗試了什麼、預期是什麼，以及實際發生了什麼。請勿附帶密碼或個人敏感資訊。', '告訴我們您嘗試了什麼、預期是什麼，以及實際發生了什麼。請勿附帶密碼或個人敏感資訊。'],
    ['发送邮件联系支持', 'Email Support', 'サポートへメール送信', '지원팀에 이메일 보내기', '傳送電郵聯絡支援', '寄信聯絡支援'],
    ['ATLAS 目前是完整上线的在线服务吗？', 'What features are currently live on ATLAS?', 'ATLAS の現在の提供範囲はどうなっていますか？', '현재 ATLAS에서 제공되는 서비스 범위는 어떻게 되나요?', 'ATLAS 目前上線服務與產品體驗範圍如何？', 'ATLAS 目前上線服務與產品體驗範圍如何？'],
    ['本网站包含可浏览的产品界面与部分本地演示交互。除页面明确说明外，不应将演示状态视为已连接真实账户、后台数据或生产 API。具体功能以实际部署和页面提示为准。', 'wwwatlasai.com provides interactive web workspaces, Supabase-backed accounts & sync, Creem subscriptions, and client previews. Specific connected tools depend on your active configuration.', '本サイトには対話型インターフェースとアカウント同期・サブスクリプション機能があります。外部連携は各画面と設定に応じて動作します。', '이 웹사이트는 인터랙티브 워크스페이스, 계정 동기화 및 구독 기능을 제공합니다. 실제 외부 연동 범위는 활성 설정 및 화면 안내에 따릅니다.', '本網站包含可瀏覽的產品介面與本地/雲端同步功能。除頁面明確說明外，具體功能與外部權限以實際部署和設定為準。', '本網站包含可瀏覽的產品介面與本機/雲端同步功能。除頁面明確說明外，具體功能與外部權限以實際部署和設定為準。'],
    ['AI 对话内容会发送到哪里？', 'Where are AI chat prompts sent?', 'AI チャットの内容はどこに送信されますか？', 'AI 대화 내용은 어디로 전송되나요?', 'AI 對話內容會傳送到哪裡？', 'AI 對話內容會傳送到哪裡？'],
    ['取决于你选择的模型和实际部署。AI 请求可能传送给相应模型服务商。提交敏感内容前请查看该服务商的处理地点、保存期限、训练用途及退出选项。详细说明见', 'Depending on the selected model and mode (on-device MLX, ATLAS Cloud, or BYOK), requests may be routed to your chosen model provider. Review provider retention & training terms before submitting sensitive information. See', '選択したモデルやモード（ローカル MLX・クラウド・BYOK）によって送信先が異なります。機密情報の入力前に各プロバイダーの規約をご確認ください。詳細：', '선택한 모델 및 모드(로컬 MLX, 클라우드, BYOK)에 따라 요청이 해당 모델 제공사로 전달될 수 있습니다. 민감한 정보 전송 전 제공사의 보관/학습 정책을 확인하세요. 자세한 내용:', '視乎你選擇的模型與模式。AI 請求可能傳送給對應模型服務商；在提供敏感內容前請先查閱該服務商的處理地點、保存期限與訓練用途。詳見', '視乎您選擇的模型與模式。AI 請求可能傳送給對應模型服務商；在送出敏感內容前請先查閱該服務商的處理地點、保存期限與訓練用途。詳見'],
    ['隐私政策的 AI 章节', 'AI section of our Privacy Policy', 'プライバシーポリシーの AI 規定', '개인정보 처리방침의 AI 조항', '私隱政策的 AI 章節', '隱私政策的 AI 章節'],
    ['怎样管理本地保存的偏好？', 'How do I manage locally saved preferences?', 'ローカル保存された設定を管理するには？', '로컬에 저장된 환경설정은 어떻게 관리하나요?', '怎樣管理本地保存的偏好？', '如何管理本機儲存的偏好設定？'],
    ['部分外观偏好仅保存在当前浏览器。清除网站数据、切换浏览器或设备可能会移除这些偏好。页面上的本地设置不代表服务器账户资料已更改。', 'UI preferences such as theme, density, and language are stored in your browser. Clearing site data removes local preferences; signed-in Supabase profile sync is managed separately.', 'テーマや言語などの設定はブラウザーに保存され、サイトデータを削除するとリセットされます。サーバー上のアカウント情報とは別に管理されます。', '테마, 밀도, 언어 등 일부 UI 환경설정은 브라우저에 저장되며 사이트 데이터를 삭제하면 초기화됩니다.', '部分外觀偏好僅保存在目前瀏覽器。清除網站資料、切換瀏覽器或裝置可能會移除這些偏好；伺服器帳戶同步需另行登入設定。', '部分外觀偏好僅儲存在目前瀏覽器。清除網站資料、切換瀏覽器或裝置可能會移除這些偏好；伺服器帳戶同步需另行登入設定。'],
    ['如何请求访问、更正或删除个人信息？', 'How do I request access, correction, or deletion of personal data?', '個人情報の開示・訂正・削除を請求するには？', '개인정보 열람, 정정 또는 삭제는 어떻게 요청하나요?', '如何請求存取、更正或刪除個人資訊？', '如何請求存取、更正或刪除個人資訊？'],
    ['请通过隐私政策列出的联系邮箱提交请求，并说明涉及的功能。运营方可能需要核验身份后处理；若数据保存在第三方服务中，也可能需要直接向该服务商提出请求。', 'Email yexufeng888@gmail.com as listed in our Privacy Policy specifying your request and relevant features. Identity verification may be required before processing.', 'プライバシーポリシー記載の窓口（yexufeng888@gmail.com）へ該当機能を添えてご連絡ください。本人確認のうえ対応いたします。', '개인정보 처리방침에 안내된 이메일(yexufeng888@gmail.com)로 관련 기능과 함께 요청해 주세요. 본인 확인 후 처리해 드립니다.', '請透過私隱政策列出的聯絡電郵提交請求，並說明涉及的功能。我們可能需要核驗身份後處理。', '請透過隱私政策列出的聯絡信箱提交請求，並說明涉及的功能。我們可能需要核驗身分後處理。'],
    ['API 和开发者集成已经开放了吗？', 'Is the public developer API open yet?', '公開開発者 API はすでに提供されていますか？', '공개 개발자 API가 이미 개방되어 있나요?', 'API 和開發者整合已經開放了嗎？', 'API 與開發者整合已經開放了嗎？'],
    ['目前没有可加入的 Discord、社交媒体群组或公开论坛。我们不会用无效入口假装社区已经上线。开放后会在此页公布真实地址和社区规则。', 'There is no public Discord, forum, or open developer API portal yet. Verified community channels and live API endpoints will be published here once open.', '現在、一般公開されている Discord・フォーラム・外部開発者 API はありません。正式公開時にこのページで案内します。', '현재 공개 Discord, 포럼 또는 외부 개발자 API 포털은 운영 중이지 않습니다. 정식 개방 시 이 페이지에 공지됩니다.', '目前尚未開放公開開發者 API 門戶或外部討論區。正式開放後會在此頁面公布真實地址與規則。', '目前尚未開放公開開發者 API 入口或外部討論區。正式開放後會於此頁面公布真實網址與規範。'],
    ['请勿把上述示例当作真实端点规范。准备集成时，请先查阅', 'Do not treat the conceptual examples above as live production endpoints. Review ', '上記の設計例を本番 API 仕様として送信しないでください。導入前に ', '위 개념 예시를 실제 운영 엔드포인트로 사용하지 마세요. 통합 전 ', '請勿將上述示例視作真實端點規範。準備整合時請先查閱', '請勿將上述範例視作真實端點規範。準備整合時請先查閱'],
    ['并确认正式发布状态。', ' and confirm release status.', ' を確認し、公開状況をお確かめください。', '을 확인하고 정식 출시 여부를 먼저 점검해 주세요.', '並確認正式發佈狀態。', '並確認正式發布狀態。'],

    // blog.html
    ['博客 - ATLAS', 'Blog - ATLAS', 'ブログ - ATLAS', '블로그 - ATLAS', '博客 - ATLAS', '部落格 - ATLAS'],
    ['ATLAS 博客：关于个人智能、清晰设计和负责任 AI 的实践与思考。', 'ATLAS Blog: Essays on personal intelligence, calm interfaces, and responsible AI.', 'ATLAS ブログ：パーソナルインテリジェンス・明快なデザイン・責任ある AI の実践。', 'ATLAS 블로그: 개인 인텔리전스, 차분한 디자인, 책임감 있는 AI에 대한 기록.', 'ATLAS 博客：關於個人智能、清晰設計與負責任 AI 的實踐與思考。', 'ATLAS 部落格：關於個人智慧、清晰設計與負責任 AI 的實踐與思考。'],
    ['想法，慢慢展开。', 'Ideas, Unfolded Calmly.', '思考を、静かにひらく。', '차분히 펼쳐지는 생각들.', '想法，慢慢展開。', '想法，慢慢展開。'],
    ['关于个人智能、专注工作与更克制的技术体验。这里分享产品思考与实用指南，不夸大功能，也不替你做决定。', 'Reflections on personal intelligence, focused work, and restrained software that assists without overreaching.', '集中できる仕事環境と控えめで誠実な AI 体験についてのプロダクトノートと実用ガイドです。', '집중된 작업과 절제된 AI 경험에 관한 제품 철학과 실용 가이드를 나눕니다.', '關於個人智能、專注工作與更克制技術體驗的產品思考與實用指南，不誇大功能，也不替你作決定。', '關於個人智慧、專注工作與更克制技術體驗的產品思考與實用指南，不誇大功能，也不替您做決定。'],
    ['按主题筛选文章', 'Filter articles by topic', 'トピックで絞り込み', '주제별 글 필터링', '按主題篩選文章', '依主題篩選文章'],
    ['产品设计', 'Product Design', 'プロダクト設計', '제품 디자인', '產品設計', '產品設計'],
    ['使用实践', 'Practical Workflows', '実践ガイド', '실전 워크플로', '使用實踐', '使用實踐'],
    ['AI 与隐私 · 5 分钟', 'AI & Privacy · 5 min read', 'AI とプライバシー · 読了 5分', 'AI 및 개인정보 · 5분 읽기', 'AI 與私隱 · 5 分鐘', 'AI 與隱私 · 5 分鐘'],
    ['产品设计 · 6 分钟', 'Product Design · 6 min read', 'プロダクト設計 · 読了 6分', '제품 디자인 · 6분 읽기', '產品設計 · 6 分鐘', '產品設計 · 6 分鐘'],
    ['使用实践 · 4 分钟', 'Practical Workflows · 4 min read', '実践ガイド · 読了 4分', '실전 워크플로 · 4분 읽기', '使用實踐 · 4 分鐘', '使用實踐 · 4 分鐘'],
    ['精选文章', 'Featured Essays', '注目の記事', '주요 아티클', '精選文章', '精選文章'],
    ['阅读文章', 'Read Essay', '記事を読む', '글 읽기', '閱讀文章', '閱讀文章'],
    ['文章正文', 'Article Content', '記事本文', '글 본문', '文章正文', '文章正文'],
    ['使用 AI 前，先想清楚哪些内容该分享', 'Think Before Sharing Sensitive Data with AI', 'AI に送信する前に共有範囲を見極める', 'AI 사용 전 공유할 정보의 경계 정하기', '使用 AI 前，先想清楚哪些內容該分享', '使用 AI 前，先想清楚哪些內容該分享'],
    ['让复杂工具，回到清晰与安静', 'Returning Complex Tools to Clarity & Quiet', '複雑なツールを、静かで明快な道具へ戻す', '복잡한 도구를 다시 명확하고 고요하게', '讓複雜工具，回到清晰與安靜', '讓複雜工具，回到清晰與安靜'],
    ['把一周的计划，变成可以开始的一步', 'Turning Weekly Plans Into One Concrete First Step', '1週間の計画を、すぐ始められる一歩へ', '한 주 계획을 바로 시작할 수 있는 한 걸음으로', '把一週的計劃，變成可以開始的一步', '把一週的計畫，變成可以開始的一步'],
    ['提示词也可能包含个人或敏感信息。了解模型服务商、数据用途和退出方式，是负责任使用的一部分。', 'Prompts often contain personal context. Understanding providers, data retention, and opt-outs is foundational.', 'プロンプトには機密情報が含まれ得ます。モデル提供元のデータ利用方針を把握することが重要です。', '프롬프트에는 민감한 개인 맥락이 포함될 수 있으므로 제공사의 데이터 처리 방식을 확인해야 합니다.', '提示詞也可能包含個人或敏感資訊。了解模型服務商、資料用途與退出方式，是負責任使用的一部分。', '提示詞也可能包含個人或敏感資訊。了解模型服務商、資料用途與退出方式，是負責任使用的一部分。'],
    ['好的界面不只是好看。它应该让重要的事情更容易发现，让次要的细节恰好退到背景里。', 'Good UI makes what matters obvious and lets secondary mechanics recede quietly into the background.', '優れた UI は重要事項をすぐに見つけやすくし、補助的な要素を背景へと退かせます。', '좋은 인터페이스는 중요한 것을 쉽게 찾게 하고 부차적인 디테일은 조용히 물러나게 합니다.', '好的介面不只是好看。它應該讓重要的事情更容易發現，讓次要的細節恰好退到背景裡。', '好的介面不只是好看。它應該讓重要的事情更容易發現，讓次要的細節恰好退到背景裡。'],
    ['从清空脑中的待办，到挑出一个具体动作：一套轻量的计划方法，帮助减少切换与犹豫。', 'From brain-dumping tasks to picking one next action: a lightweight method to reduce context switching.', '頭の中を整理し、最初の1アクションを選び出すためのシンプルな計画メソッド。', '머릿속 할 일을 비우고 즉시 실행 가능한 첫 행동 하나를 고르는 가벼운 계획법.', '從清空腦中的待辦，到挑出一個具體動作：一套輕量的計劃方法，幫助減少切換與猶豫。', '從清空腦中的待辦，到挑出一個具體動作：一套輕量的計畫方法，幫助減少切換與猶豫。'],
    ['尽量避免输入密码、访问令牌、商业机密或无权分享的他人信息。使用新集成前，先查看隐私政策与服务设置；不确定时，先用去标识化的示例描述问题。更多内容见', 'Avoid pasting passwords, access tokens, trade secrets, or private third-party records. Review privacy controls first or redact identifying context. Learn more in our ', 'パスワード・API トークン・機密情報・他人の個人情報の入力は避け、必要に応じて匿名化した例をご活用ください。詳細：', '비밀번호, API 토큰, 기밀 또는 타인의 개인정보는 입력하지 말고 필요 시 비식별화된 예시를 사용하세요. 자세한 내용:', '盡量避免輸入密碼、存取權杖、商業機密或無權分享的他人資訊。使用新整合前，先查看私隱政策與服務設定。更多內容見', '盡量避免輸入密碼、存取權杖、商業機密或無權分享的他人資訊。使用新整合前，先查看隱私政策與服務設定。更多內容見'],
    ['当产品能做越来越多事情，界面的职责就不只是展示全部能力，而是帮助人判断“现在最值得做什么”。清楚的层级、可预测的操作和适度留白，往往比不断增加提示更有用。', 'As software grows more capable, the job of the interface is to help you decide what deserves focus right now through hierarchy and calm whitespace.', '多機能になるほど、画面の役割は「今やるべきこと」を明確にすることです。明快な階層と余白が、過剰な通知よりも役立ちます。', '제품이 더 많은 일을 할수록 UI의 역할은 “지금 무엇을 할지” 판단하도록 명확한 위계와 여백을 제공하는 것입니다.', '當產品能做越來越多事情，介面的職責就不只是展示全部能力，而是幫助人判斷「現在最值得做什麼」。清楚的層級、可預測的操作與適度留白，往往比不斷增加提示更有用。', '當產品能做越來越多事情，介面的職責就不只是展示全部能力，而是幫助人判斷「現在最值得做什麼」。清楚的層級、可預測的操作與適度留白，往往比不斷增加提示更有用。'],
    ['先把想做的事情全部写下来，再按“今天必须完成”“本周推进”和“以后再看”分组。为今天选出少量优先项，并把每项改写成一个可以在十分钟内开始的动作。', 'Write everything down, bucket into Must Do Today, This Week, and Later, pick only a few essentials for today, and rewrite each into a 10-minute starter step.', 'やりたいことをすべて書き出し、「今日必須」「今週」「あとで」に分類。今日分を絞り込み、10分で始められる一歩に書き換えます。', '할 일을 모두 적은 뒤 “오늘 필수”, “이번 주”, “나중에”로 분류하고, 오늘의 핵심 항목만 추려 10분 내 시작 가능한 행동으로 쪼개세요.', '先把想做的事情全部寫下來，再按「今天必須完成」「本週推進」和「以後再看」分組。為今天選出少量優先項，並把每項改寫成一個可以在十分鐘內開始的動作。', '先把想做的事情全部寫下來，再依「今天必須完成」「本週推進」和「以後再看」分組。為今天選出少量優先項，並把每項改寫成一個可以在十分鐘內開始的動作。'],
    ['想了解产品理念？', 'Want the Vision?', '製品思想を知る', '제품 철학이 궁금하신가요?', '想了解產品理念？', '想了解產品理念？'],
    ['浏览博客', 'Read Blog', 'ブログを読む', '블로그 보기', '瀏覽博客', '瀏覽部落格'],
    ['获取使用帮助', 'Get Help', 'サポートを見る', '도움말 보기', '獲取使用協助', '取得使用協助'],
    ['此主题下暂时没有文章。', 'No articles under this topic yet.', 'このトピックの記事はまだありません。', '이 주제에 등록된 글이 없습니다.', '此主題下暫時沒有文章。', '此主題下暫時沒有文章。'],

    // developers.html & api.html
    ['开发者文档 - ATLAS', 'Developer Docs - ATLAS', '開発者ドキュメント - ATLAS', '개발자 문서 - ATLAS', '開發者文件 - ATLAS', '開發者文件 - ATLAS'],
    ['ATLAS 开发者文档：了解当前示例范围、API 设计说明和集成准备事项。', 'ATLAS Developer Docs: architecture scope, interface shapes, and integration checklist.', 'ATLAS 開発者ドキュメント：現在の範囲・API 設計例・統合前チェックリスト。', 'ATLAS 개발자 문서: 현재 지원 범위, API 설계 예시 및 통합 체크리스트.', 'ATLAS 開發者文件：了解目前示例範圍、API 設計說明與整合準備事項。', 'ATLAS 開發者文件：了解目前範例範圍、API 設計說明與整合準備事項。'],
    ['为构建而准备。', 'Built for Integration Readiness.', '安全な連携を見据えた設計。', '안전한 연동을 위한 설계.', '為構建而準備。', '為建構而準備。'],
    ['集成前检查清单', 'Pre-Integration Checklist', '統合前チェックリスト', '통합 전 체크리스트', '整合前檢查清單', '整合前檢查清單'],
    ['确认访问权限', 'Verify Permissions', 'アクセス権限の確認', '접근 권한 확인', '確認存取權限', '確認存取權限'],
    ['确认你已获准使用目标环境和数据，且不会在客户端代码或公开仓库中嵌入秘密。', 'Verify authorization for target environments and never embed private secrets in client code or public repositories.', '対象環境とデータの利用許可を確認し、クライアントコードや公開リポジトリに秘密鍵を埋め込まないでください。', '대상 환경에 대한 권한을 확인하고 클라이언트 코드나 공개 저장소에 비밀 키를 포함하지 마세요.', '確認你已獲准使用目標環境與資料，且不會在客戶端程式碼或公開倉庫中嵌入金鑰。', '確認您已獲准使用目標環境與資料，且不會在用戶端程式碼或公開倉庫中嵌入金鑰。'],
    ['最小化数据', 'Minimize Payloads', 'データの最小化', '데이터 최소화', '最小化資料', '最小化資料'],
    ['只发送完成请求所需的信息。避免传递密码、令牌、敏感个人信息或未授权的第三方内容。', 'Send only fields required to complete the request; omit credentials and unrelated personal records.', '処理に必要な最小限の情報のみを送信し、認証情報や不要な個人データは含めないでください。', '요청 수행에 필요한 최소한의 데이터만 전송하고 불필요한 자격 증명이나 개인정보는 제외하세요.', '只傳送完成請求所需的資訊。避免傳遞密碼、權杖、敏感個人資訊或未授權的第三方內容。', '只傳送完成請求所需的資訊。避免傳遞密碼、權杖、敏感個人資訊或未授權的第三方內容。'],
    ['处理失败情况', 'Handle Failures Explicitly', 'エラーの明示的処理', '실패 상황 명시적 처리', '處理失敗情況', '處理失敗情況'],
    ['正式集成应显式处理认证失败、限流、网络中断与服务端错误，不应把失败伪装成成功。', 'Handle authentication failures, rate limits, offline drops, and server errors explicitly without masking errors.', '認証エラー・レート制限・通信断・サーバーエラーを隠蔽せず明示的にハンドリングしてください。', '인증 실패, 속도 제한, 네트워크 오류 및 서버 오류를 성공으로 가장하지 말고 명시적으로 처리해야 합니다.', '正式整合應顯式處理認證失敗、限流、網絡中斷與伺服器錯誤，不應將失敗偽裝成成功。', '正式整合應明確處理認證失敗、限流、網路中斷與伺服器錯誤，不應將失敗偽裝成成功。'],
    ['请求格式示意', 'Conceptual Request Format', 'リクエスト形式例', '요청 형식 예시', '請求格式示例', '請求格式範例'],
    ['以下仅用于展示 JSON 请求的表达方式。接口路径和字段并非现行可用的服务契约。', 'Illustrative JSON payload shape only; paths and fields shown here do not represent active public APIs.', 'JSON 構造の表現例であり、稼働中の公開 API 契約ではありません。', 'JSON 요청 구조를 설명하기 위한 예시이며 실제 공개 API 계약은 아닙니다.', '以下僅用於展示 JSON 請求的表達方式。介面路徑和欄位並非現行可用的服務契約。', '以下僅用於展示 JSON 請求的表達方式。介面路徑與欄位並非現行可用的服務契約。'],
    ['以下示例为概念说明，不是已部署的 API 契约。', 'Conceptual specification only — not an active public contract.', 'コンセプト設計例であり、公開稼働中の API 契約ではありません。', '개념 설명용 예시이며 실제 배포된 공개 API 계약은 아닙니다.', '以下示例為概念說明，並非已部署的 API 契約。', '以下範例為概念說明，並非已部署的 API 契約。'],
    ['快速入口', 'Quick Links', 'クイックリンク', '빠른 링크', '快速入口', '快速入口'],
    ['查看 API 设计示例', 'View API Design Examples', 'API 設計例を見る', 'API 설계 예시 보기', '查看 API 設計示例', '查看 API 設計範例'],
    ['阅读开发者文档 →', 'Read Developer Docs →', '開発者ドキュメントを読む →', '개발자 문서 읽기 →', '閱讀開發者文件 →', '閱讀開發者文件 →'],
    ['开发者资源', 'Developer Resources', '開発者向けリソース', '개발자 리소스', '開發者資源', '開發者資源'],
    ['需要开发者支持？', 'Need Developer Support?', '開発サポートが必要ですか？', '개발자 지원이 필요하신가요?', '需要開發者支援？', '需要開發者支援？'],
    ['联系开发者支持', 'Contact Developer Support', '開発サポートに連絡', '개발자 지원 문의', '聯絡開發者支援', '聯絡開發者支援'],
    ['描述你的集成场景和所需能力。请先移除邮件中的访问令牌、真实用户数据与其他机密信息。', 'Describe your integration scenario and required capabilities. Remove any access tokens or customer records before emailing.', '連携要件や必要な機能をお知らせください。送信前にトークンや実データは必ず削除してください。', '통합 시나리오와 필요한 기능을 설명해 주세요. 메일 발송 전 액세스 토큰이나 실제 사용자 데이터는 반드시 제거해 주세요.', '描述你的整合場景與所需能力。請先移除電郵中的存取權杖、真實用戶資料與其他機密資訊。', '描述您的整合情境與所需能力。請先移除信件中的存取權杖、真實使用者資料與其他機密資訊。'],
    ['API 接口 - ATLAS', 'API Reference - ATLAS', 'API リファレンス - ATLAS', 'API 참조 - ATLAS', 'API 介面 - ATLAS', 'API 介面 - ATLAS'],
    ['ATLAS API 页面：查看接口形态示意与发布状态。', 'ATLAS API Reference: conceptual schema illustrations and release status.', 'ATLAS API ページ：インターフェース設計例と公開ステータス。', 'ATLAS API 페이지: 인터페이스 형태 예시 및 공개 현황.', 'ATLAS API 頁面：查看介面形態示例與發佈狀態。', 'ATLAS API 頁面：查看介面形態範例與發布狀態。'],
    ['接口，有据可依。', 'Interfaces, Clearly Documented.', '明確な基準に基づく API 設計。', '명확한 기준을 따르는 인터페이스.', '介面，有據可依。', '介面，有據可依。'],
    ['当前状态：公开 API 尚未在此页面提供', 'Current Status: Public Developer API Not Yet Open', '現在のステータス：公開 API はまだ提供されていません', '현재 상태: 공개 개발자 API 미개방', '目前狀態：公開 API 尚未在此頁面提供', '目前狀態：公開 API 尚未於此頁面提供'],
    ['这里介绍 API 的概念与设计示例。请注意：本页没有提供可调用的生产 API 或 API 密钥申请流程。', 'This page outlines conceptual API design patterns. No public REST keys or third-party endpoints are provisioned from this page yet.', 'ここでは API 設計の考え方を紹介しています。本番用 API キーの発行はまだ開始されていません。', '이 페이지는 API 개념과 설계 예시를 소개합니다. 공개 API 호출 및 키 발급은 아직 제공되지 않습니다.', '這裡介紹 API 的概念與設計示例。請注意：本頁暫未提供公開調用的外部 API 或金鑰申請流程。', '這裡介紹 API 的概念與設計範例。請注意：本頁尚未提供公開呼叫的外部 API 或金鑰申請流程。'],
    ['尚未开放线上 API', 'Public API Not Open', '公開 API 未提供', '공개 API 미개방', '尚未開放線上 API', '尚未開放線上 API'],
    ['本页面展示的 URL 与示例体仅供阅读参考，开放前', 'Paths and bodies on this page are for reading reference only,', 'このページの URL と例は参考用です。公開前は', '이 페이지의 URL과 예시는 참고용이며 정식 개방 전에는', '本頁面展示的 URL 與示例僅供參考，開放前', '本頁面展示的 URL 與範例僅供參考，開放前'],
    ['，按设计不可解析，避免误调用真实服务。', ' is intentionally non-routable to prevent accidental requests.', ' は意図的に名前解決されない設計です。', ' 도메인은 의도적으로 연결되지 않도록 설계되었습니다.', '，按設計不可解析，避免誤調用真實服務。', '，依設計不可解析，避免誤呼叫真實服務。'],
    ['API 说明', 'API Notes', 'API 解説', 'API 설명', 'API 說明', 'API 說明'],
    ['接口形态示例', 'Interface Examples', 'API 設計例', '인터페이스 예시', '介面形態示例', '介面形態範例'],
    ['下方路径、请求体和命令均为静态文档示例，不要将它们用于生产数据，也不要向示例地址发送凭据。开放使用前，运营方需发布正式 API 基础地址、认证方式、版本政策、速率限制和服务条款。', 'Paths, payloads, and commands below are static design examples. Do not send real user data or credentials to placeholder hosts.', '以下のパスやコマンドは静的な参考例です。本番データや認証情報を送信しないでください。', '아래 경로와 요청 예시는 정적 문서용 예시이므로 실제 데이터나 자격 증명을 전송하지 마세요.', '下方路徑、請求體與命令均為靜態文件示例，請勿用於真實資料或發送憑證。', '下方路徑、請求體與指令均為靜態文件範例，請勿用於真實資料或傳送憑證。'],
    ['本网站展示的 API 路径和代码目前仅用于说明 API 设计形式，不是可调用的线上端点。只有在正式发布开放说明、真实端点和认证方式后，才可据此进行集成。', 'API paths shown here illustrate conceptual design only. Integrations are supported only after official production base URLs and auth terms are announced.', '掲載されている API パスは設計形式の説明用です。正式なエンドポイントと認証方式の公開後にご利用いただけます。', '여기에 표시된 API 경로는 설계 형식 설명용이며, 정식 베이스 URL과 인증 방식이 공지된 후 통합할 수 있습니다.', '本網站展示的 API 路徑與程式碼目前僅用於說明介面設計形式。只有在正式發佈開放說明、真實端點與認證方式後，方可進行整合。', '本網站展示的 API 路徑與程式碼目前僅用於說明介面設計形式。只有在正式發布開放說明、真實端點與認證方式後，方可進行整合。'],
    ['本页面的资源路径和请求样例只用于说明接口形态，不对应可访问的服务。请勿向任何猜测的域名或路径发送用户信息或凭据。若 API 正式开放，将在此公布真实基础地址、认证方式、版本与使用限制。', 'Endpoints below do not map to public developer endpoints. Never send credentials to guessed domains; official base URLs and rate limits will be announced here upon launch.', '本ページのパス例は外部公開エンドポイントではありません。公開時には正式な URL・認証・制限事項をここに掲載します。', '본 페이지의 경로 예시는 외부 공개 서비스에 대응하지 않습니다. 정식 개방 시 공식 주소와 사용 제한이 이곳에 게시됩니다.', '本頁面的資源路徑與請求範例僅用於說明介面形態。若 API 正式開放，將在此公佈真實基礎位址、認證方式與使用限制。', '本頁面的資源路徑與請求範例僅用於說明介面形態。若 API 正式開放，將在此公布真實基礎網址、認證方式與使用限制。'],
    ['命令使用保留域名', 'Uses RFC-reserved placeholder domain', 'RFC 予約ドメインを使用', 'RFC 예약 도메인 사용', '命令使用保留域名', '指令使用保留網域'],
    ['请求结构示意', 'Payload Example', 'リクエスト例', '요청 구조 예시', '請求結構示例', '請求結構範例'],
    ['复制示例', 'Copy Example', '例をコピー', '예시 복사', '複製示例', '複製範例'],
    ['示意：创建任务。真实字段校验、权限和幂等行为尚未在此定义。', 'Example: create task schema (validation & idempotency details finalized at GA).', '例：タスク作成スキーマ。', '예시: 작업 생성 요청 구조.', '示例：建立任務結構定義。', '範例：建立任務結構定義。'],
    ['示意：读取当前授权范围内的任务集合。真实分页、筛选和返回字段需以正式接口文档为准。', 'Example: list authorized tasks (pagination & filter schemas finalized at GA).', '例：認可範囲内のタスク取得スキーマ。', '예시: 권한 범위 내 작업 목록 조회.', '示例：讀取目前授權範圍內的任務集合。', '範例：讀取目前授權範圍內的任務集合。'],

    // community, changelog, careers, news, partners
    ['社区论坛 - ATLAS', 'Community - ATLAS', 'コミュニティ - ATLAS', '커뮤니티 - ATLAS', '社區論壇 - ATLAS', '社群論壇 - ATLAS'],
    ['了解 ATLAS 社区计划、参与方式与当前开放状态。', 'Learn about ATLAS community plans, participation, and current status.', 'ATLAS コミュニティの予定と参加方法のご案内。', 'ATLAS 커뮤니티 계획, 참여 방식 및 현재 운영 상태를 알아보세요.', '了解 ATLAS 社區計劃、參與方式與目前開放狀態。', '了解 ATLAS 社群計畫、參與方式與目前開放狀態。'],
    ['一起把想法变好。', 'Refining Ideas Together.', 'アイデアを、ともに磨く。', '함께 더 나은 아이디어로.', '一起把想法變好。', '一起把想法變好。'],
    ['社区应当是分享经验、提出问题和相互启发的空间。我们正在整理合适的参与方式。', 'A calm space to share workflows, ask questions, and improve together.', '知見の共有や質問ができる場を整えています。', '경험을 공유하고 질문하며 함께 발전하는 공간을 준비하고 있습니다.', '社區應是分享經驗、提出問題與互相啟發的空間。我們正在整理合適的參與方式。', '社群應是分享經驗、提出問題與互相啟發的空間。我們正在整理合適的參與方式。'],
    ['论坛尚未开放', 'Public Forum Opening Soon', 'フォーラムは準備中です', '포럼 준비 중', '論壇尚未開放', '論壇尚未開放'],
    ['分享产品反馈', 'Share Product Feedback', '製品フィードバックを送る', '제품 피드백 공유', '分享產品回饋', '分享產品回饋'],
    ['发送社区建议', 'Send Community Feedback', 'フィードバックを送る', '커뮤니티 제안 보내기', '傳送社區建議', '傳送社群建議'],
    ['前往帮助中心 →', 'Visit Help Center →', 'ヘルプセンターへ →', '고객센터로 이동 →', '前往幫助中心 →', '前往說明中心 →'],
    ['查看更新日志 →', 'View Changelog →', '更新履歴を見る →', '업데이트 기록 보기 →', '查看更新日誌 →', '查看更新日誌 →'],
    ['更新日志 - ATLAS', 'Changelog - ATLAS', '更新履歴 - ATLAS', '업데이트 기록 - ATLAS', '更新日誌 - ATLAS', '更新日誌 - ATLAS'],
    ['查看 ATLAS 客户端与产品体验的近期更新记录。', 'Recent updates across ATLAS clients and product experience.', 'ATLAS クライアントおよび製品の最近の更新履歴。', 'ATLAS 앱 및 제품 경험의 최근 업데이트 내역.', '查看 ATLAS 用戶端與產品體驗的近期更新記錄。', '查看 ATLAS 用戶端與產品體驗的近期更新記錄。'],
    ['一点一滴，持续改进。', 'Crafted Incrementally, Every Release.', '一歩ずつ、着実に改善。', '작은 디테일까지 끊임없는 개선.', '一點一滴，持續改進。', '一點一滴，持續改進。'],
    ['记录 ATLAS 客户端发布、核心功能演进与产品更新日志。', 'A factual record of ATLAS client releases, architecture updates, and experience improvements.', 'ATLAS クライアントのリリースと主要機能の改善履歴を掲載しています。', 'ATLAS 앱 출시와 주요 기능 개선 내역을 기록합니다.', '記錄 ATLAS 用戶端發佈與產品功能演進歷程。', '記錄 ATLAS 用戶端發布與產品功能演進歷程。'],
    ['跟进产品变化', 'Follow Updates', '更新情報', '제품 변경 내역', '跟進產品變化', '追蹤產品變化'],
    ['近期更新', 'Recent Releases', '最近のアップデート', '최근 업데이트', '近期更新', '近期更新'],
    ['公开记录重要页面和体验调整，社区开放状态也会在这里更新。', 'Documenting important page, sync, and compliance improvements across releases.', '主要なアップデートと公開状況をここで共有します。', '주요 페이지 및 경험 개선 내역을 이곳에서 투명하게 공유합니다.', '公開記錄重要頁面與體驗調整，開放狀態亦會於此更新。', '公開記錄重要頁面與體驗調整，開放狀態亦會於此更新。'],
    ['加入我们 - ATLAS', 'Careers - ATLAS', '採用情報 - ATLAS', '채용 안내 - ATLAS', '加入我們 - ATLAS', '加入我們 - ATLAS'],
    ['加入 Atlas Intelligence (Shanghai) Inc.，打造下一代个人智能操作系统 ATLAS', 'Join Atlas Intelligence (Shanghai) Inc. to build the next-generation Personal Intelligence OS.', 'Atlas Intelligence とともに、次世代パーソナルインテリジェンス OS を創りましょう。', 'Atlas Intelligence와 함께 차세대 개인 인텔리전스 OS를 만들어 가세요.', '加入 Atlas Intelligence (Shanghai) Inc.，打造下一代個人智能操作系統 ATLAS', '加入 Atlas Intelligence (Shanghai) Inc.，打造下一代個人智慧作業系統 ATLAS'],
    ['一起创造未来', 'Build the Future of Personal Intelligence', '未来の知的基盤を、ともに。', '개인 지능의 미래를 함께 만듭니다', '一起創造未來', '一起創造未來'],
    ['加入 Atlas Intelligence (Shanghai) Inc.，共同打造新一代个人智能操作系统 ATLAS。', 'Join Atlas Intelligence (Shanghai) Inc. in building ATLAS for iOS, macOS, and the Web.', 'iOS・macOS・Web にわたる ATLAS を一緒に形にする仲間を募集しています。', 'iOS, macOS, 웹 전반에 걸친 ATLAS를 함께 구축할 인재를 찾습니다.', '加入 Atlas Intelligence (Shanghai) Inc.，共同打造新一代個人智能操作系統 ATLAS。', '加入 Atlas Intelligence (Shanghai) Inc.，共同打造新一代個人智慧作業系統 ATLAS。'],
    ['开放职位', 'Open Roles', '募集職種', '채용 중인 포지션', '開放職位', '開放職位'],
    ['招聘', 'Careers', '採用', '채용', '招聘', '招募'],
    ['为什么加入我们？', 'Why Join ATLAS?', 'ATLAS で働く魅力', '왜 ATLAS인가요?', '為何加入我們？', '為何加入我們？'],
    ['前沿技术', 'Frontier Engineering', '先端技術への挑戦', '프론티어 기술', '前沿技術', '前沿技術'],
    ['深耕端侧模型、SwiftUI 全平台与可控 Agent 工作流', 'On-device MLX models, SwiftUI Apple ecosystem apps, and controllable Agent workflows.', 'オンデバイス推論・SwiftUI・制御可能なエージェント設計を深く追求。', '온디바이스 MLX 모델, SwiftUI 생태계, 제어 가능한 에이전트 워크플로에 집중합니다.', '深耕端側模型、SwiftUI 全平台與可控 Agent 工作流', '深耕端側模型、SwiftUI 全平台與可控 Agent 工作流'],
    ['远程优先', 'Flexible & Async-Friendly', 'リモートフレンドリー', '유연한 협업 문화', '遙距優先', '遠距優先'],
    ['灵活协作机制，面向结果与代码质量', 'Flexible collaboration focused on clarity, autonomy, and engineering quality.', '成果とコード品質を重視した柔軟なチーム体制。', '결과와 코드 품질 중심의 유연한 협업 환경.', '靈活協作機制，面向結果與程式碼質素', '靈活協作機制，重視成果與程式碼品質'],
    ['有竞争力的回报', 'Aligned Compensation', '競争力のある報酬', '경쟁력 있는 보상', '具競爭力的回報', '具競爭力的報酬'],
    ['透明激励与核心成员长期期权计划', 'Transparent compensation and meaningful long-term equity for core builders.', '透明性の高い報酬体系と長期インセンティブ。', '투명한 보상 체계와 핵심 구성원을 위한 장기 스톡옵션.', '透明激勵與核心成員長期期權計劃', '透明激勵與核心成員長期股權計畫'],
    ['全职 · 上海 / 远程', 'Full-Time · Shanghai / Remote', '正社員 · 上海 / リモート', '정규직 · 상하이 / 원격', '全職 · 上海 / 遙距', '全職 · 上海 / 遠距'],
    ['高级前端 / Web 交互工程师', 'Senior Frontend / Interaction Engineer', 'シニアフロントエンド / インタラクションエンジニア', '시니어 프론트엔드 / 인터랙션 엔지니어', '高級前端 / Web 互動工程師', '資深前端 / Web 互動工程師'],
    ['AI 研究与 Agent 工程师', 'AI Research & Agent Systems Engineer', 'AI リサーチ・エージェントエンジニア', 'AI 리서치 및 에이전트 엔지니어', 'AI 研究與 Agent 工程師', 'AI 研究與 Agent 工程師'],
    ['Apple 平台产品设计师', 'Apple Platform Product Designer', 'Apple プラットフォーム プロダクトデザイナー', 'Apple 플랫폼 프로덕트 디자이너', 'Apple 平台產品設計師', 'Apple 平台產品設計師'],
    ['申请', 'Apply', '応募する', '지원하기', '申請', '應徵'],
    ['新闻动态 - ATLAS', 'Newsroom - ATLAS', 'ニュースルーム - ATLAS', '뉴스룸 - ATLAS', '新聞動態 - ATLAS', '新聞動態 - ATLAS'],
    ['ATLAS 新闻动态与重大版本里程碑。', 'ATLAS announcements and major release milestones.', 'ATLAS の最新ニュースと主要なマイルストーン。', 'ATLAS의 최신 소식과 주요 마일스톤.', 'ATLAS 新聞動態與重大版本里程碑。', 'ATLAS 新聞動態與重大版本里程碑。'],
    ['ATLAS 新闻', 'ATLAS Newsroom', 'ATLAS ニュース', 'ATLAS 뉴스', 'ATLAS 新聞', 'ATLAS 新聞'],
    ['最新的公司动态和产品更新', 'Latest announcements and product milestones', '最新の会社情報とプロダクト更新', '최신 소식 및 제품 업데이트', '最新的公司動態與產品更新', '最新的公司動態與產品更新'],
    ['展开完整公告 →', 'Expand Full Announcement →', '全文を読む →', '전체 발표 보기 →', '展開完整公告 →', '展開完整公告 →'],
    ['展开技术说明 →', 'Expand Technical Notes →', '技術解説を読む →', '기술 노트 보기 →', '展開技術說明 →', '展開技術說明 →'],
    ['ATLAS 正式发布', 'ATLAS Official Launch', 'ATLAS 正式リリース', 'ATLAS 정식 출시', 'ATLAS 正式發佈', 'ATLAS 正式發布'],
    ['Atlas Intelligence 完成阶段性产品与架构升级', 'Atlas Intelligence Completes Core Platform & Security Upgrade', 'Atlas Intelligence が基盤アーキテクチャを刷新', 'Atlas Intelligence, 핵심 플랫폼 및 보안 아키텍처 업그레이드 완료', 'Atlas Intelligence 完成階段性產品與架構升級', 'Atlas Intelligence 完成階段性產品與架構升級'],
    ['合作伙伴 - ATLAS', 'Partners - ATLAS', 'パートナー - ATLAS', '파트너 - ATLAS', '合作夥伴 - ATLAS', '合作夥伴 - ATLAS'],
    ['与优秀的公司一起创造价值', 'Partnering With Industry Leaders', '優れたパートナーとともに価値を創る', '탁월한 파트너와 함께 가치를 만듭니다', '與優秀的公司一起創造價值', '與優秀的企業一起創造價值'],
    ['与我们一起创造更大的价值', 'Co-create lasting value with ATLAS', 'ともに新たな価値を創造', '함께 더 큰 가치를 만들어 갑니다', '與我們一起創造更大的價值', '與我們一起創造更大的價值'],
    ['我们的合作伙伴', 'Our Ecosystem', 'パートナーネットワーク', '파트너 생태계', '我們的合作夥伴', '我們的合作夥伴'],
    ['我们与全球领先的技术公司合作，为用户提供最佳体验', 'Collaborating with leading technology platforms to deliver seamless experiences', '先端テクノロジー企業との連携により最良の体験を実現します', '글로벌 선도 기술 기업과 협력해 최상의 사용자 경험을 제공합니다', '我們與全球領先的技術公司合作，為用戶提供最佳體驗', '我們與全球領先的技術公司合作，為使用者提供最佳體驗'],
    ['技术合作伙伴', 'Technology Partners', 'テクノロジーパートナー', '기술 파트너', '技術合作夥伴', '技術合作夥伴'],
    ['战略合作伙伴', 'Strategic Partners', '戦略パートナー', '전략 파트너', '策略合作夥伴', '策略合作夥伴'],
    ['生态合作伙伴', 'Ecosystem Partners', 'エコシステムパートナー', '생태계 파트너', '生態合作夥伴', '生態合作夥伴'],
    ['成为合作伙伴', 'Become a Partner', 'パートナーになる', '파트너 신청하기', '成為合作夥伴', '成為合作夥伴'],

    // Additional dates & App missing strings (from agents-capabilities, memory, home, ask, life, settings)
    ['能力与边界', 'Capabilities & Boundaries', '機能と動作境界', '역량 및 작동 경계', '能力與邊界', '能力與邊界'],
    ['受控协作', 'Controlled Assistance', '制御された協調動作', '통제된 협업', '受控協作', '受控協作'],
    ['ATLAS 2.0 多智能体协同架构 · Planner · Curator · Guardian', 'ATLAS 2.0 Multi-Agent Architecture · Planner · Curator · Guardian', 'ATLAS 2.0 マルチエージェント設計 · Planner · Curator · Guardian', 'ATLAS 2.0 멀티 에이전트 아키텍처 · Planner · Curator · Guardian', 'ATLAS 2.0 多智能體協同架構 · Planner · Curator · Guardian', 'ATLAS 2.0 多智慧體協同架構 · Planner · Curator · Guardian'],
    ['ATLAS 2.0 多智能体编排拓扑、Skills 与 MCP 架构台', 'ATLAS 2.0 Multi-Agent Topologies, Skills & MCP Studio', 'ATLAS 2.0 オーケストレーション・Skills・MCP スタジオ', 'ATLAS 2.0 멀티 에이전트 토폴로지·Skills·MCP 스튜디오', 'ATLAS 2.0 多智能體編排拓撲、Skills 與 MCP 架構台', 'ATLAS 2.0 多智慧體編排拓撲、Skills 與 MCP 架構台'],
    ['结合 ReAct、Plan & Verify、Supervisor Handoff 与 Evaluator-Critic 四大编排拓扑，搭配 PreToolUse Secret 脱敏、Approval Gate 与 MCP 安全边界控制。', 'Combining ReAct, Plan & Verify, Supervisor Handoff, and Evaluator-Critic topologies with PreToolUse redaction, Approval Gates, and MCP safety controls.', 'ReAct・Plan & Verify・Supervisor・Evaluator-Critic の4設計に加え、シークレット自動マスキングと承認ゲートを統合。', 'ReAct, Plan & Verify, Supervisor Handoff, Evaluator-Critic 토폴로지에 시크릿 자동 마스킹과 승인 게이트를 결합했습니다.', '結合 ReAct、Plan & Verify、Supervisor Handoff 與 Evaluator-Critic 四大編排拓撲，搭配 PreToolUse Secret 脫敏、Approval Gate 與 MCP 安全邊界控制。', '結合 ReAct、Plan & Verify、Supervisor Handoff 與 Evaluator-Critic 四大編排拓撲，搭配 PreToolUse Secret 脫敏、Approval Gate 與 MCP 安全邊界控制。'],
    ['管理 Skills (SKILL.md)、MCP 与 Hooks →', 'Manage Skills (SKILL.md), MCP & Hooks →', 'Skills (SKILL.md)・MCP・Hooks を管理 →', 'Skills (SKILL.md), MCP 및 Hooks 관리 →', '管理 Skills (SKILL.md)、MCP 與 Hooks →', '管理 Skills (SKILL.md)、MCP 與 Hooks →'],
    ['管理 MCP 与 SKILL.md', 'Manage MCP & SKILL.md', 'MCP と SKILL.md を管理', 'MCP 및 SKILL.md 관리', '管理 MCP 與 SKILL.md', '管理 MCP 與 SKILL.md'],
    ['权限与安全边界', 'Permissions & Safety Boundaries', '権限とセキュリティ境界', '권한 및 보안 경계', '權限與安全邊界', '權限與安全邊界'],
    ['外部操作是否可用，取决于当前接入、权限设置与具体确认提示。', 'External actions depend on enabled connectors, explicit authorization, and approval prompts.', '外部操作の可否は有効な連携・権限設定・確認プロンプトに依存します。', '외부 작업 가능 여부는 활성 연동, 권한 설정 및 승인 확인에 따라 결정됩니다.', '外部操作是否可用，取決於目前接入、權限設定與具體確認提示。', '外部操作是否可用，取決於目前介接、權限設定與具體確認提示。'],
    ['查看日程', 'View Schedule', 'スケジュールを見る', '일정 보기', '查看行程', '檢視行事曆'],
    ['仅限明确授权的范围', 'Explicitly Authorized Scope Only', '明示的に認可された範囲のみ', '명시적으로 승인된 범위만 허용', '僅限明確授權的範圍', '僅限明確授權的範圍'],
    ['Agent / Work 工程', 'Agent / Work Mode', 'Agent / Work モード', 'Agent / Work 엔지니어링', 'Agent / Work 工程', 'Agent / Work 工程'],
    ['HUMAN-IN-THE-LOOP · 实时智能体审批控制台', 'HUMAN-IN-THE-LOOP · Live Agent Approval Console', 'HUMAN-IN-THE-LOOP · エージェント承認コンソール', 'HUMAN-IN-THE-LOOP · 실시간 에이전트 승인 콘솔', 'HUMAN-IN-THE-LOOP · 即時智能體審批控制台', 'HUMAN-IN-THE-LOOP · 即時智慧體審批控制台'],
    ['LIVE NEURAL GRAPH · 实时物理记忆星图', 'LIVE NEURAL GRAPH · Force-Directed Memory Constellation', 'LIVE NEURAL GRAPH · リアルタイム記憶スターマップ', 'LIVE NEURAL GRAPH · 실시간 기억 성좌 그래프', 'LIVE NEURAL GRAPH · 即時物理記憶星圖', 'LIVE NEURAL GRAPH · 即時物理記憶星圖'],
    ['派发目标并审批智能体行动队列', 'Dispatch Goals & Approve Agent Actions', '目標を指示して実行キューを承認', '목표 전달 및 에이전트 실행 대기열 승인', '派發目標並審批智能體行動隊列', '派發目標並審批智慧體行動佇列'],
    ['输入目标交由智能体拆解（如：下周三上午与林峰对齐折叠屏工作台交互方案）...', 'Describe a goal to break down (e.g., Prepare review checklist for Friday)…', 'エージェントに分解させたい目標を入力…', '에이전트에게 분해할 목표를 입력하세요…', '輸入目標交由智能體拆解（如：下週三上午與林峰對齊摺疊屏工作台互動方案）…', '輸入目標交由智慧體拆解（如：下週三上午與林峰對齊摺疊螢幕工作台互動方案）…'],
    ['拆解并加入审批队列 →', 'Decompose & Queue for Approval →', '分解して承認キューへ追加 →', '분해 후 승인 대기열 추가 →', '拆解並加入審批隊列 →', '拆解並加入審批佇列 →'],
    ['+ 点亮新记忆星点', '+ Add Memory Node', '+ 新しい記憶ノードを追加', '+ 새 기억 노드 추가', '+ 點亮新記憶星點', '+ 點亮新記憶星點'],
    ['拖拽星点探索你的个人长期上下文', 'Drag constellations to explore your long-term context', 'ノードをドラッグして長期コンテキストを探索', '노드를 드래그하여 장기 기억 맥락을 탐색하세요', '拖曳星點探索你的個人長期上下文', '拖曳星點探索您的個人長期上下文'],
    ['可拖拽个人记忆力导向知识星图', 'Interactive force-directed personal knowledge constellation', 'インタラクティブなフォース指向メモリマップ', '드래그 가능한 개인 지식 그래프 성좌', '可拖曳個人記憶力導向知識星圖', '可拖曳個人記憶力導向知識星圖'],
    ['全部节点', 'All Nodes', 'すべて', '전체 노드', '全部節點', '全部節點'],
    ['工作与项目', 'Work & Projects', '仕事・プロジェクト', '업무 및 프로젝트', '工作與項目', '工作與專案'],
    ['偏好与习惯', 'Preferences & Habits', '好み・習慣', '선호 및 습관', '偏好與習慣', '偏好與習慣'],
    ['关系网络', 'Relationships', '人間関係', '관계 네트워크', '關係網絡', '關係網路'],
    ['个人信息', 'Personal Profile', '個人情報', '개인 정보', '個人資訊', '個人資訊'],
    ['关联待办任务', 'Linked Tasks', '関連タスク', '연결된 작업', '關聯待辦任務', '關聯待辦任務'],
    ['个人上下文中枢', 'Personal Context Hub', '個人コンテキストハブ', '개인 컨텍스트 허브', '個人上下文中樞', '個人上下文中樞'],
    ['ATLAS 核心图谱', 'ATLAS Core Graph', 'ATLAS コアグラフ', 'ATLAS 핵심 그래프', 'ATLAS 核心圖譜', 'ATLAS 核心圖譜'],
    ['个人长期记忆与上下文中枢', 'Long-Term Memory & Context Hub', '長期メモリ＆コンテキスト中枢', '장기 기억 및 컨텍스트 허브', '個人長期記憶與上下文中樞', '個人長期記憶與上下文中樞'],
    ['所有长期记忆、偏好与活跃任务在此实时汇聚并供 AI 问询与智能体检索。', 'All long-term memories, preferences, and active tasks converge here for AI Ask & Agents.', 'すべての記憶・設定・アクティブタスクがここに集約され、Ask とエージェントから参照されます。', '모든 장기 기억, 선호도, 활성 작업이 이곳에 실시간 연결되어 AI 대화와 에이전트가 참조합니다.', '所有長期記憶、偏好與活躍任務在此即時匯聚並供 AI 問詢與智能體檢索。', '所有長期記憶、偏好與活躍任務在此即時匯聚並供 AI 問詢與智慧體檢索。'],
    ['点击左侧星图中的任意节点查看详情，或直接拖拽节点感受引力突触关联。', 'Click any node to inspect details, or drag nodes to feel live synaptic connections.', '左のノードをクリックすると詳細を表示します。ドラッグで関連の引力も体験できます。', '왼쪽 노드를 클릭해 세부 정보를 보거나 드래그해 연결 관계를 확인하세요.', '點擊左側星圖中的任意節點查看詳情，或直接拖曳節點感受引力突觸關聯。', '點擊左側星圖中的任意節點檢視詳情，或直接拖曳節點感受引力突觸關聯。'],
    ['录入一条新的长期记忆（如：偏好把复杂评审拆成 30 分钟异步文档预读）...', 'Capture a new long-term memory (e.g., Prefer async pre-reads before design reviews)…', '新しい長期記憶を入力…', '새 장기 기억을 입력하세요…', '錄入一條新的長期記憶…', '錄入一條新的長期記憶…'],
    ['新记忆分类', 'New memory category', '新規記憶カテゴリ', '새 기억 분류', '新記憶分類', '新記憶分類'],
    ['移除此记忆', 'Remove Memory', 'この記憶を削除', '이 기억 삭제', '移除此記憶', '移除此記憶'],
    ['正在推进 ATLAS V2 产品架构评审', 'Advancing ATLAS V2 Architecture Review', 'ATLAS V2 アーキテクチャレビューを進行中', 'ATLAS V2 제품 아키텍처 리뷰 진행 중', '正在推進 ATLAS V2 產品架構評審', '正在推進 ATLAS V2 產品架構評審'],
    ['工作与项目 · WORK', 'Work & Projects · WORK', '仕事・プロジェクト · WORK', '업무 및 프로젝트 · WORK', '工作與項目 · WORK', '工作與專案 · WORK'],
    ['记忆节点', 'Memory Node', '記憶ノード', '기억 노드', '記憶節點', '記憶節點'],
    ['高优待办', 'High Priority', '優先タスク', '높은 우선순위', '高優待辦', '高優待辦'],
    ['待办', 'To Do', 'タスク', '할 일', '待辦', '待辦'],
    ['实时同步', 'Real-Time Sync', 'リアルタイム同期', '실시간 동기화', '即時同步', '即時同步'],
    ['本地优先', 'Local-First', 'ローカルファースト', '로컬 우선', '本地優先', '本機優先'],
    ['端到端关联', 'End-to-End Linked', 'エンドツーエンド連携', '종단 간 연결', '端到端關聯', '端到端關聯'],
    ['90 天专注与习惯热力图', '90-Day Focus & Habit Heatmap', '90日 集中・習慣ヒートマップ', '90일 집중 및 습관 히트맵', '90 天專注與習慣熱力圖', '90 天專注與習慣熱力圖'],
    ['深度专注时间', 'Deep Focus Timer', 'ディープフォーカス', '딥 포커스 시간', '深度專注時間', '深度專注時間'],
    ['个人节律与恢复', 'Personal Cadence & Recovery', 'リズムとリカバリー', '개인 리듬 및 회복', '個人節律與恢復', '個人節律與恢復'],
    ['今日简报', 'Daily Brief', '今日のブリーフィング', '오늘의 브리핑', '今日摘要', '今日摘要'],
    ['每日简报', 'DAILY BRIEF', 'デイリーブリーフ', '데일리 브리핑', '每日摘要', '每日摘要'],
    ['优先任务', 'Priority Task', '優先タスク', '우선 작업', '優先任務', '優先任務'],
    ['下一项安排', 'Up Next', '次の予定', '다음 일정', '下一項安排', '下一項安排'],
    ['查看任务 →', 'View Tasks →', 'タスクを見る →', '작업 보기 →', '查看任務 →', '檢視任務 →'],
    ['查看日程 →', 'View Calendar →', '予定を見る →', '일정 보기 →', '查看日程 →', '檢視行事曆 →'],
    ['专注 0 分钟', '0 min Focus', '集中 0 分', '집중 0분', '專注 0 分鐘', '專注 0 分鐘'],
    ['习惯打卡 0 次', '0 Habit Check-ins', '習慣記録 0 回', '습관 체크 0회', '習慣打卡 0 次', '習慣打卡 0 次'],
    ['活跃 0 天', '0 Active Days', 'アクティブ 0 日', '활동 0일', '活躍 0 天', '活躍 0 天'],
    ['连续 0 天', '0-Day Streak', '連続 0 日', '연속 0일', '連續 0 天', '連續 0 天'],
    ['列表视图', 'List View', 'リスト表示', '목록 보기', '列表檢視', '列表檢視'],
    ['看板视图 Kanban', 'Kanban Board', 'カンバン表示', '칸반 보드', '看板檢視 Kanban', '看板檢視 Kanban'],
    ['+ 新建任务', '+ New Task', '+ 新規タスク', '+ 새 작업', '+ 新增任務', '+ 新增任務'],
    ['标记完成', 'Mark Complete', '完了にする', '완료 표시', '標記完成', '標記完成'],
    ['✓ 已完成', '✓ Completed', '✓ 完了済み', '✓ 완료됨', '✓ 已完成', '✓ 已完成'],
    ['加入收集箱', 'Save to Inbox', 'インボックスへ', '수신함에 추가', '加入收集箱', '加入收集箱'],
    ['记下一件事', 'Quick Capture', 'クイックメモ', '빠른 메모', '記下一件事', '記下一件事'],
    ['先记下来，稍后再整理。', 'Capture now, organize later.', 'まず書き留めて後で整理します。', '먼저 기록해 두고 나중에 정리하세요.', '先記下來，稍後再整理。', '先記下來，稍後再整理。'],
    ['收集箱还是空的。先记下想法，稍后再整理。', 'Your inbox is clear. Jot down an idea anytime.', '受信箱は空です。思いついたことをメモしましょう。', '수신함이 비어 있습니다. 생각을 먼저 기록해 보세요.', '收集箱還是空的。先記下想法，稍後再整理。', '收集箱還是空的。先記下想法，稍後再整理。'],
    ['收集箱智能分诊与每日简报', 'Inbox Smart Triage & Daily Brief', '受信箱トリアージとデイリーブリーフ', '수신함 스마트 분류 및 일일 브리핑', '收集箱智能分診與每日摘要', '收集箱智慧分診與每日摘要'],
    ['生成晨间简报', 'Generate Morning Brief', '朝のブリーフを生成', '모닝 브리핑 생성', '生成晨間簡報', '產生晨間簡報'],
    ['分诊收集箱 → 生成待审提案', 'Triage Inbox → Proposal', '受信箱整理 → 提案作成', '수신함 분류 → 제안 생성', '分診收集箱 → 生成待審提案', '分診收集箱 → 產生待審提案'],
    ['🎮 演示配置', '🎮 Demo Settings', '🎮 デモ設定', '🎮 데모 구성', '🎮 演示設定', '🎮 示範設定'],
    ['本地模式', 'Local Mode', 'ローカルモード', '로컬 모드', '本機模式', '本機模式'],
    ['命令中心', 'Command Center', 'コマンドセンター', '명령 센터', '命令中心', '指令中心'],
    ['已同步', 'Synced', '同期済み', '동기화됨', '已同步', '已同步'],
    ['同步中…', 'Syncing…', '同期中…', '동기화 중…', '同步中…', '同步中…'],
    ['离线队列', 'Offline Queue', 'オフライン待機', '오프라인 대기열', '離線隊列', '離線佇列'],
    ['待同步', 'Pending Sync', '同期待ち', '동기화 대기', '待同步', '待同步'],
    ['同步冲突', 'Sync Conflict', '同期競合', '동기화 충돌', '同步衝突', '同步衝突'],
    ['需重新登录', 'Sign In Required', '再ログインが必要', '재로그인 필요', '需重新登入', '需重新登入'],
    ['同步受阻', 'Sync Blocked', '同期エラー', '동기화 차단됨', '同步受阻', '同步受阻'],
    ['混合就绪', 'Hybrid Ready', 'ハイブリッド対応', '하이브리드 준비 완료', '混合就緒', '混合就緒'],
    ['退出登录', 'Sign Out', 'ログアウト', '로그아웃', '登出', '登出'],

    // ask.js, Work mode, reasoning levels, slash skills, personas
    ['6 档推理深度', '6-Level Reasoning Depth', '6段階推論深度', '6단계 추론 깊이', '6 檔推理深度', '6 檔推理深度'],
    ['Fast · 极速', 'Fast · Instant', 'Fast · 超高速', 'Fast · 초고속', 'Fast · 極速', 'Fast · 極速'],
    ['Medium · 均衡', 'Medium · Balanced', 'Medium · 標準', 'Medium · 균형', 'Medium · 均衡', 'Medium · 均衡'],
    ['High · 高', 'High · Thorough', 'High · 詳細', 'High · 높음', 'High · 高', 'High · 高'],
    ['Extra · 极高', 'Extra · Engineering', 'Extra · エンジニアリング', 'Extra · 초고정밀', 'Extra · 極高', 'Extra · 極高'],
    ['Ultra · 超强', 'Ultra · Deep Synthesis', 'Ultra · 深層統合', 'Ultra · 초강력 통합', 'Ultra · 超強', 'Ultra · 超強'],
    ['Max · 极限', 'Max · Red-Team Frontier', 'Max · 限界推論', 'Max · 한계 추론', 'Max · 極限', 'Max · 極限'],
    ['对话角色人格', 'Chat Persona', 'ペルソナ設定', '대화 페르소나', '對話角色人格', '對話角色人格'],
    ['切换 6 大角色人格', 'Switch 6 Personas', '6つのペルソナを切替', '6가지 페르소나 전환', '切換 6 大角色人格', '切換 6 大角色人格'],
    ['角色：通用助理', 'Persona: General Assistant', 'ロール：汎用アシスタント', '역할: 범용 어시스턴트', '角色：通用助理', '角色：通用助理'],
    ['角色：代码审查', 'Persona: Code Reviewer', 'ロール：コードレビュー', '역할: 코드 리뷰어', '角色：程式碼審查', '角色：程式碼審查'],
    ['角色：架构设计', 'Persona: System Architect', 'ロール：システム設計', '역할: 시스템 아키텍트', '角色：架構設計', '角色：架構設計'],
    ['角色：表达精炼', 'Persona: Crisp Editor', 'ロール：文章編集', '역할: 문장 다듬기', '角色：表達精煉', '角色：表達精煉'],
    ['角色：双语互译', 'Persona: Bilingual Translator', 'ロール：日中英翻訳', '역할: 전문 번역가', '角色：雙語互譯', '角色：雙語互譯'],
    ['角色：行动拆解', 'Persona: Action Planner', 'ロール：行動計画', '역할: 실행 계획가', '角色：行動拆解', '角色：行動拆解'],
    ['Work 审批策略', 'Work Approval Policy', 'Work 承認ポリシー', 'Work 승인 정책', 'Work 審批策略', 'Work 審批策略'],
    ['策略：Ask First (确认写入)', 'Policy: Ask First (Confirm Writes)', 'ポリシー：Ask First (確認後書込)', '정책: Ask First (확인 후 쓰기)', '策略：Ask First (確認寫入)', '策略：Ask First (確認寫入)'],
    ['策略：Read-Only (只读审查)', 'Policy: Read-Only (Inspect Only)', 'ポリシー：Read-Only (参照のみ)', '정책: Read-Only (읽기 전용)', '策略：Read-Only (唯讀審查)', '策略：Read-Only (唯讀審查)'],
    ['策略：Auto Apply (自动应用)', 'Policy: Auto Apply (Trusted Flow)', 'ポリシー：Auto Apply (自動適用)', '정책: Auto Apply (자동 적용)', '策略：Auto Apply (自動套用)', '策略：Auto Apply (自動套用)'],
    ['内置斜杠技能捷径 (SKILL.md)', 'Built-In Slash Skills (SKILL.md)', '内蔵スラッシュスキル (SKILL.md)', '내장 슬래시 스킬 (SKILL.md)', '內建斜線技能捷徑 (SKILL.md)', '內建斜線技能捷徑 (SKILL.md)'],
    ['/triage 分诊', '/triage Triage', '/triage 仕分け', '/triage 분류', '/triage 分診', '/triage 分診'],
    ['/review 代码审查', '/review Review', '/review コード監査', '/review 코드 리뷰', '/review 程式碼審查', '/review 程式碼審查'],
    ['/research 深度调研', '/research Research', '/research 深層調査', '/research 심층 조사', '/research 深度調研', '/research 深度調研'],
    ['/architect 架构', '/architect Architect', '/architect 設計', '/architect 아키텍처', '/architect 架構', '/architect 架構'],
    ['/distill 提炼记忆', '/distill Distill', '/distill 要約保存', '/distill 기억 정제', '/distill 提煉記憶', '/distill 提煉記憶'],
    ['/audit 风险审计', '/audit Audit', '/audit セキュリティ監査', '/audit 보안 감사', '/audit 風險審計', '/audit 風險稽核'],
    ['/brief 每日晨报', '/brief Morning Brief', '/brief 朝ブリーフ', '/brief 모닝 브리프', '/brief 每日晨報', '/brief 每日晨報'],
    ['/handoff 交接摘要', '/handoff Handoff', '/handoff 引継ぎ要約', '/handoff 인수인계 요약', '/handoff 交接摘要', '/handoff 交接摘要'],
    ['Context X-Ray · 个人长期记忆与活跃任务已就绪', 'Context X-Ray · Long-term memories & active tasks ready', 'Context X-Ray · 長期記憶とタスクを接続可能', 'Context X-Ray · 장기 기억 및 활성 작업 준비됨', 'Context X-Ray · 個人長期記憶與活躍任務已就緒', 'Context X-Ray · 個人長期記憶與活躍任務已就緒'],
    ['查看推理上下文 ▾', 'Inspect Context X-Ray ▾', '推論コンテキストを表示 ▾', '추론 컨텍스트 보기 ▾', '查看推理上下文 ▾', '檢視推理上下文 ▾'],
    ['Atlas Astryv · 128K 轻量极速 (0 云端Token)', 'Atlas Astryv · 128K Instant (0 Cloud Tokens)', 'Atlas Astryv · 128K 高速端末推論 (消費ゼロ)', 'Atlas Astryv · 128K 초고속 온디바이스 (클라우드 0)', 'Atlas Astryv · 128K 輕量極速 (0 雲端Token)', 'Atlas Astryv · 128K 輕量極速 (0 雲端Token)'],
    ['Atlas Kerovi · 256K 专业推理 (0 云端Token)', 'Atlas Kerovi · 256K Engineering (0 Cloud Tokens)', 'Atlas Kerovi · 256K エンジニア推論 (消費ゼロ)', 'Atlas Kerovi · 256K 전문 온디바이스 (클라우드 0)', 'Atlas Kerovi · 256K 專業推理 (0 雲端Token)', 'Atlas Kerovi · 256K 專業推理 (0 雲端Token)'],
    ['Atlas Velqor · 512K 深度智能', 'Atlas Velqor · 512K Deep Intelligence', 'Atlas Velqor · 512K 深層クラウド', 'Atlas Velqor · 512K 심층 클라우드', 'Atlas Velqor · 512K 深度智能', 'Atlas Velqor · 512K 深度智慧'],
    ['Atlas Orvynt · 1M 旗舰智能', 'Atlas Orvynt · 1M Flagship Reasoning', 'Atlas Orvynt · 1M フラッグシップ推論', 'Atlas Orvynt · 1M 플래그십 추론', 'Atlas Orvynt · 1M 旗艦智能', 'Atlas Orvynt · 1M 旗艦智慧'],
    ['ATLAS 本地模型网关', 'ATLAS Local Model Gateway', 'ATLAS ローカルゲートウェイ', 'ATLAS 로컬 모델 게이트웨이', 'ATLAS 本地模型閘道', 'ATLAS 本機模型閘道'],
    ['本地 OpenAI 兼容网关地址 (Apple Silicon MLX / Cloud)', 'Local OpenAI-compatible Endpoint (Apple Silicon MLX / Cloud)', 'ローカル OpenAI 互換エンドポイント (Apple Silicon MLX)', '로컬 OpenAI 호환 게이트웨이 (Apple Silicon MLX)', '本地 OpenAI 相容閘道位址 (Apple Silicon MLX / Cloud)', '本機 OpenAI 相容閘道網址 (Apple Silicon MLX / Cloud)'],
    ['输入消息... (Shift + Enter 换行，Enter 发送)', 'Message ATLAS… (Shift + Enter for newline, Enter to send)', 'メッセージを入力… (Shift+Enter で改行 / Enter で送信)', '메시지를 입력하세요… (Shift+Enter 줄바꿈, Enter 전송)', '輸入訊息… (Shift + Enter 換行，Enter 傳送)', '輸入訊息… (Shift + Enter 換行，Enter 傳送)'],
    ['描述要完成的工作，Agent 会整理成待确认建议…', 'Describe work to delegate; Agents will prepare a proposal for your approval…', 'エージェントに依頼したい作業内容を入力してください…', '수행할 작업을 입력하면 에이전트가 승인용 제안을 작성합니다…', '描述要完成的工作，Agent 會整理成待確認建議…', '描述要完成的工作，Agent 會整理成待確認建議…'],
    ['今天想聊些什么？', 'What’s on your mind today?', '今日は何から始めましょうか？', '오늘 어떤 이야기를 나눌까요?', '今天想聊些什麼？', '今天想聊些什麼？'],
    ['想把什么交给 Agent？', 'What should Agents handle?', 'エージェントに何を任せますか？', '에이전트에게 무엇을 맡길까요?', '想把什麼交給 Agent？', '想把什麼交給 Agent？'],
    ['选择一个 AI 模型开始对话', 'Select an AI model to start', 'AI モデルを選んで会話を開始', '대화를 시작할 AI 모델을 선택하세요', '選擇一個 AI 模型開始對話', '選擇一個 AI 模型開始對話'],
    ['描述一个目标，Planner 会拆解并提交待确认动作。', 'Describe a goal; Planner breaks it down and queues actions for your approval.', '目標を入力すると Planner が計画と承認アクションを生成します。', '목표를 입력하면 Planner가 분해해 승인 대기 작업을 생성합니다.', '描述一個目標，Planner 會拆解並提交待確認動作。', '描述一個目標，Planner 會拆解並提交待確認動作。'],
    ['AI 建议 · 可加入工作台', 'AI Suggestion · Save to Workspace', 'AI の提案 · ワークスペースへ保存可', 'AI 제안 · 워크스페이스에 추가 가능', 'AI 建議 · 可加入工作台', 'AI 建議 · 可加入工作台'],
    ['添加到工作台', 'Add to Workspace', 'ワークスペースへ追加', '워크스페이스에 추가', '新增至工作台', '新增至工作台'],
    ['✓ 已添加到工作台', '✓ Added to Workspace', '✓ ワークスペースに追加済み', '✓ 워크스페이스에 추가됨', '✓ 已新增至工作台', '✓ 已新增至工作台'],
    ['确认并执行', 'Approve & Execute', '承認して実行', '승인 및 실행', '確認並執行', '確認並執行'],
    ['暂不执行', 'Defer Action', '保留する', '보류하기', '暫不執行', '暫不執行'],
    ['待确认', 'Pending Approval', '承認待ち', '승인 대기', '待確認', '待確認'],
    ['等待确认', 'Pending Approval', '承認待ち', '승인 대기', '等待確認', '等待確認'],
    ['已执行', 'Executed', '実行済み', '실행됨', '已執行', '已執行'],
    ['已暂缓', 'Deferred', '保留', '보류됨', '已暫緩', '已暫緩'],
    ['✓ 已批准并写入工作台', '✓ Approved & Synced', '✓ 承認して反映済み', '✓ 승인 및 동기화 완료', '✓ 已批准並寫入工作台', '✓ 已核准並寫入工作台'],
    ['生成一份可检查的准备清单', 'Generate a review checklist for Friday', 'レビュー用準備チェックリストを作成', '금요일 리뷰 준비 체크리스트 생성', '產生一份可檢查的準備清單', '產生一份可檢查的準備清單'],
    ['整理评审目标和待讨论问题', 'Summarize review objectives and open questions', 'レビュー目標と論点を整理', '리뷰 목표 및 논의 사항 정리', '整理評審目標與待討論問題', '整理評審目標與待討論問題'],

    // atlas-agent-architecture.js
    ['ReAct 工具循环', 'ReAct Tool Loop', 'ReAct ツールループ', 'ReAct 도구 루프', 'ReAct 工具循環', 'ReAct 工具循環'],
    ['即时检索 · 工具调用 · 动态调整', 'Instant Search · Tool Calls · Dynamic Loop', '即時検索・ツール呼び出し・動的調整', '즉각 검색 · 도구 호출 · 동적 조정', '即時檢索 · 工具調用 · 動態調整', '即時檢索 · 工具呼叫 · 動態調整'],
    ['规划与验证 (Codex/Work)', 'Plan & Verify (Codex / Work)', '計画と検証 (Codex / Work)', '계획 및 검증 (Codex / Work)', '規劃與驗證 (Codex / Work)', '規劃與驗證 (Codex / Work)'],
    ['工程编码 · 文档重构 · 高可靠交付', 'Engineering · Docs Refactor · Verified Delivery', 'エンジニアリング・設計検証・安全な反映', '엔지니어링 · 문서 재구성 · 검증된 전달', '工程編碼 · 文件重構 · 高可靠交付', '工程編碼 · 文件重構 · 高可靠交付'],
    ['主控协调分发 (Swarm)', 'Supervisor Handoff (Swarm)', 'スーパーバイザー連携 (Swarm)', '슈퍼바이저 조율 (Swarm)', '主控協調分發 (Swarm)', '主控協調分發 (Swarm)'],
    ['跨领域调研 · 多智能体并行', 'Cross-Domain Research · Multi-Agent Parallel', '領域横断リサーチ・並列オーケストレーション', '도메인 횡단 조사 · 멀티 에이전트 병렬 실행', '跨領域調研 · 多智能體並行', '跨領域調研 · 多智慧體並行'],
    ['双智能体红队互评', 'Dual-Agent Evaluator-Critic', '生成・批評デュアル評価', '이중 에이전트 레드팀 상호 평가', '雙智能體紅隊互評', '雙智慧體紅隊互評'],
    ['复杂架构 · 战略决策 · 安全审计', 'Complex Architecture · Strategy · Security Audit', '複雑設計・戦略判断・セキュリティ監査', '복잡한 아키텍처 · 전략 결정 · 보안 감사', '複雜架構 · 策略決策 · 安全審計', '複雜架構 · 策略決策 · 安全稽核'],
    ['收件箱智能分诊', 'Smart Inbox Triage', '受信箱スマート仕分け', '수신함 스마트 분류', '收集箱智能分診', '收集箱智慧分診'],
    ['工程代码审查', 'Engineering Code Review', 'コード監査・レビュー', '엔지니어링 코드 리뷰', '工程程式碼審查', '工程程式碼審查'],
    ['跨源深度调研', 'Cross-Source Deep Research', 'ソース横断ディープリサーチ', '다중 소스 심층 조사', '跨源深度調研', '跨源深度調研'],
    ['系统架构设计', 'System Architecture Design', 'システム設計', '시스템 아키텍처 설계', '系統架構設計', '系統架構設計'],
    ['长上下文记忆提炼', 'Long-Context Memory Distillation', '長期コンテキスト要約抽出', '장문 맥락 기억 정제', '長上下文記憶提煉', '長上下文記憶提煉'],
    ['权限与密钥安全审计', 'Permissions & Secrets Audit', '権限・秘密鍵セキュリティ監査', '권한 및 키 보안 감사', '權限與金鑰安全審計', '權限與金鑰安全稽核'],
    ['每日晨报汇总', 'Morning Brief Synthesis', 'デイリーモーニングブリーフ', '일일 모닝 브리핑 요약', '每日晨報匯總', '每日晨報彙整'],
    ['项目上下文交接', 'Project Context Handoff', 'プロジェクト引継ぎパッケージ', '프로젝트 컨텍스트 인계', '項目上下文交接', '專案上下文交接'],
    ['只读 Read-Only', 'Read-Only', '読み取り専用', '읽기 전용', '唯讀 Read-Only', '唯讀 Read-Only'],
    ['需审批 R/W', 'Approval Gated R/W', '承認制 R/W', '승인 필요 R/W', '需審批 R/W', '需審批 R/W'],
    ['已启用', 'Enabled', '有効', '활성화됨', '已啟用', '已啟用'],
    ['已停用', 'Disabled', '無効', '비활성화됨', '已停用', '已停用'],
    ['已开启', 'On', 'オン', '켜짐', '已開啟', '已開啟'],
    ['已关闭', 'Off', 'オフ', '꺼짐', '已關閉', '已關閉'],
    ['强制锁定启用', 'Locked On (Security Policy)', '強制有効（セキュリティポリシー）', '강제 잠금 활성', '強制鎖定啟用', '強制鎖定啟用'],
    ['已挂载 · 点击卸载', 'Mounted · Click to Unmount', '接続済み · クリックで解除', '연결됨 · 클릭하여 해제', '已掛載 · 點擊卸載', '已掛載 · 點擊卸載'],
    ['未挂载 · 点击启用', 'Unmounted · Click to Enable', '未接続 · クリックで有効化', '미연결 · 클릭하여 활성', '未掛載 · 點擊啟用', '未掛載 · 點擊啟用'],
    ['PHASE 10 · 主动智能体与简报', 'PHASE 10 · Proactive Agents & Briefings', 'PHASE 10 · プロアクティブ・エージェント', 'PHASE 10 · 능동형 에이전트 및 브리핑', 'PHASE 10 · 主動智能體與摘要', 'PHASE 10 · 主動智慧體與摘要'],
    ['PHASE 11 · 外部连接器网关（零私钥持久化 / 审批门控）', 'PHASE 11 · External Connectors Gateway (Zero Secret Persistence)', 'PHASE 11 · 外部コネクターゲートウェイ（承認ゲート付き）', 'PHASE 11 · 외부 커넥터 게이트웨이 (비밀 키 미저장 / 승인 제어)', 'PHASE 11 · 外部連接器閘道（零私鑰持久化 / 審批門控）', 'PHASE 11 · 外部連接器閘道（零私鑰持久化 / 審批門控）'],
    ['注册连接器', 'Register Connector', 'コネクター登録', '커넥터 등록', '註冊連接器', '註冊連接器'],
    ['只读检索与受控 Webhook 连接器', 'Read-Only Connectors & Approval-Gated Webhooks', '参照コネクターと承認制 Webhook', '읽기 전용 검색 및 승인 기반 Webhook 커넥터', '唯讀檢索與受控 Webhook 連接器', '唯讀檢索與受控 Webhook 連接器'],
    ['登录后可生成服务端简报或将收集箱转化为待审批提案（严格须经确认）。', 'Sign in to generate server-side briefings or convert inbox notes into approval-gated proposals.', 'ログインするとサーバー側ブリーフィングや承認制提案の生成が利用できます。', '로그인 후 서버 브리핑을 생성하거나 수신함 메모를 승인 대기 제안으로 변환할 수 있습니다.', '登入後可生成伺服器端簡報或將收集箱轉化為待審批提案（嚴格須經確認）。', '登入後可產生伺服器端簡報或將收集箱轉化為待審批提案（嚴格須經確認）。'],
    ['同步中心 · 跨端状态', 'Cross-Device Sync & Conflict Center', 'マルチデバイス同期・競合センター', '기기 간 동기화 및 충돌 센터', '同步中心 · 跨端狀態', '同步中心 · 跨裝置狀態'],
    ['跨端同步状态与冲突中心', 'Cross-Platform Sync & Conflict Center', '同期ステータス・競合解消センター', '크로스 플랫폼 동기화 및 충돌 해결 센터', '跨端同步狀態與衝突中心', '跨裝置同步狀態與衝突中心'],
    ['查看跨端同步状态与冲突中心', 'Inspect Cross-Device Sync & Conflict Center', '同期センターを開く', '동기화 및 충돌 센터 보기', '查看跨端同步狀態與衝突中心', '檢視跨裝置同步狀態與衝突中心'],
    ['iPhone · iPad · Web · 权威数据库增量协同', 'iPhone · iPad · Web · Incremental Authoritative Sync', 'iPhone · iPad · Web · 権威データベース差分同期', 'iPhone · iPad · Web · 권위 데이터베이스 증분 동기화', 'iPhone · iPad · Web · 權威資料庫增量協同', 'iPhone · iPad · Web · 權威資料庫增量協同'],
    ['当前无未解决的跨端编辑冲突。', 'No unresolved cross-device sync conflicts.', '未解消の同期競合はありません。', '해결되지 않은 동기화 충돌이 없습니다.', '目前無未解決的跨端編輯衝突。', '目前無未解決的跨裝置編輯衝突。'],
    ['待同步操作队列为空。', 'Pending sync queue is empty.', '同期待ちキューは空です。', '동기화 대기열이 비어 있습니다.', '待同步操作隊列為空。', '待同步操作佇列為空。'],
    ['同时保留两份', 'Keep Both Versions', '両方を保持', '양쪽 모두 유지', '同時保留兩份', '同時保留兩份'],
    ['登录 / 续期会话', 'Sign In / Renew Session', 'ログイン / セッション更新', '로그인 / 세션 갱신', '登入 / 續期會話', '登入 / 續期工作階段'],

    // Settings, Legal pointers & Seed labels
    ['隐私法规说明', 'Regional Privacy Laws Overview', '適用プライバシー法規について', '지역별 개인정보 보호 법규 안내', '私隱法規說明', '隱私法規說明'],
    ['适用的隐私法规取决于实际服务范围和用户所在地。本页面不构成法律合规结论或认证声明。', 'Applicable privacy laws depend on user jurisdiction and service scope; review regional policies below for statutory disclosures.', '適用法令は居住地域や利用サービスにより異なります。各地域の法務文書もあわせてご確認ください。', '적용되는 개인정보 보호 법규는 거주 지역 및 서비스 범위에 따라 달라집니다. 지역별 정식 문서를 확인하세요.', '適用的私隱法規取決於實際服務範圍及用戶所在地，詳情請查閱各地區正式私隱政策。', '適用的隱私法規取決於實際服務範圍及使用者所在地，詳情請查閱各地區正式隱私政策。'],
    ['本页展示的状态、保存期限、授权数量和安全选项为界面示例，不代表后台实际配置或服务端数据状态。当前页面未连接账户、授权、数据保留、安全审计或认证后台；本地偏好（如有）仅保存在当前浏览器。', 'Statuses, retention intervals, and counts shown here are interactive UI controls backed by your local browser state unless signed in to cloud sync.', 'ここに表示されるステータスや保存期間は、クラウド同期を有効にしない限りブラウザーのローカル設定として保持されます。', '여기에 표시된 상태와 보관 기간은 클라우드 동기화에 로그인하지 않은 경우 브라우저 로컬 상태로 유지됩니다.', '本頁展示的狀態、保存期限與安全選項可即時儲存於本機瀏覽器；登入後與雲端賬戶同步。', '本頁展示的狀態、保存期限與安全選項可即時儲存於本機瀏覽器；登入後與雲端帳戶同步。'],
    ['规划智能体 · Planner', 'Planner Agent', 'Planner エージェント', 'Planner 에이전트', '規劃智能體 · Planner', '規劃智慧體 · Planner'],
    ['记忆整理智能体 · Curator', 'Curator Agent', 'Curator エージェント', 'Curator 에이전트', '記憶整理智能體 · Curator', '記憶整理智慧體 · Curator'],
    ['安全守卫智能体 · Guardian', 'Guardian Agent', 'Guardian エージェント', 'Guardian 에이전트', '安全守衛智能體 · Guardian', '安全守衛智慧體 · Guardian'],
    ['产品评审', 'Product Review', '製品レビュー', '제품 리뷰', '產品評審', '產品評審'],
    ['智能记忆', 'Smart Memory', 'スマートメモリ', '스마트 메모리', '智能記憶', '智慧記憶'],
    ['个人工作台', 'Personal Workspace', '個人ワークスペース', '개인 워크스페이스', '個人工作台', '個人工作台'],
    ['深度专注', 'Deep Focus', 'ディープフォーカス', '딥 포커스', '深度專注', '深度專注'],
    ['静音', 'Muted', 'ミュート', '음소거', '靜音', '靜音'],
    ['🌧 柔和细雨', '🌧 Soft Rain', '🌧 Soft Rain', '🌧 부드러운 빗소리', '🌧 柔和細雨', '🌧 柔和細雨'],
    ['🔥 专注暖噪', '🔥 Warm Focus', '🔥 Warm Focus', '🔥 따뜻한 집중음', '🔥 專注暖噪', '🔥 專注暖噪'],
    ['准备就绪', 'Ready', '準備完了', '준비 완료', '準備就緒', '準備就緒'],
    ['专注进行中', 'Focus Active', '集中セッション中', '집중 진행 중', '專注進行中', '專注進行中'],
    ['开始专注', 'Start Focus', '集中を開始', '집중 시작', '開始專注', '開始專注'],
    ['暂停计时', 'Pause Timer', '一時停止', '일시정지', '暫停計時', '暫停計時'],
    ['本周', 'This Week', '今週', '이번 주', '本週', '本週'],
    ['本周内', 'This Week', '今週中', '이번 주 내', '本週內', '本週內'],
    ['单次', 'One-time', '単発', '1회', '單次', '單次'],
    ['本周五', 'This Friday', '今週金曜', '이번 주 금요일', '本週五', '本週五'],
    ['周五 14:00', 'Fri 14:00', '金曜 14:00', '금요일 14:00', '週五 14:00', '週五 14:00'],
    ['暂无待办', 'No open tasks', '未完了タスクなし', '대기 중인 작업 없음', '暫無待辦', '暫無待辦'],
    ['暂无已完成项', 'No completed tasks', '完了タスクなし', '완료된 작업 없음', '暫無已完成項', '暫無已完成項'],
    ['习惯', 'Habits', '習慣', '습관', '習慣', '習慣'],
    ['打卡', 'Check In', '記録する', '체크인', '打卡', '打卡'],
    ['✓ 今日已完成', '✓ Done Today', '✓ 本日完了', '✓ 오늘 완료', '✓ 今日已完成', '✓ 今日已完成'],
    ['晨报归档', 'Archive Brief', 'ブリーフをアーカイブ', '브리핑 보관', '晨報歸檔', '晨報歸檔'],
    ['当前记忆星图无高相似度冗余条目。', 'No high-similarity duplicate memories detected in your graph.', '記憶グラフに高類似度の重複項目はありません。', '기억 그래프에 높은 유사도의 중복 항목이 없습니다.', '目前記憶星圖無高相似度冗餘條目。', '目前記憶星圖無高相似度冗餘條目。'],
    ['点击右上角添加一个每日习惯（如“晨间规划 10 分钟”），打卡后自动点亮 90 天热力图。', 'Add a daily habit (e.g. “10-min Morning Plan”) and check in to light up your 90-day heatmap.', '右上のボタンから毎日の習慣を追加すると、チェックインで 90 日ヒートマップが更新されます。', '오른쪽 위에서 일일 습관을 추가하고 체크인해 90일 히트맵을 채워보세요.', '點擊右上角新增一個每日習慣，打卡後自動點亮 90 天熱力圖。', '點擊右上角新增一個每日習慣，打卡後自動點亮 90 天熱力圖。'],
    ['当前暂无任务，点击“+ 新建任务”立即创建并与 ⌘K / Workspace 实时同步。', 'No tasks yet. Click “+ New Task” to create one synced live across Workspace & ⌘K.', 'タスクがありません。「+ 新規タスク」から追加してワークスペースと同期できます。', '작업이 없습니다. “+ 새 작업”을 눌러 Workspace 및 ⌘K와 실시간 동기화하세요.', '目前暫無任務，點擊「+ 新增任務」立即建立並與 ⌘K / Workspace 即時同步。', '目前暫無任務，點擊「+ 新增任務」立即建立並與 ⌘K / Workspace 即時同步。'],

    // Default seeded workspace items (so even unseeded Chinese storage renders cleanly in any language)
    ['确认 ATLAS V2 用户核心流程与评审材料', 'Confirm ATLAS V2 Core User Flow & Review Deck', 'ATLAS V2 コアフローとレビュー資料を確認', 'ATLAS V2 핵심 사용자 흐름 및 리뷰 자료 확인', '確認 ATLAS V2 用戶核心流程與評審材料', '確認 ATLAS V2 使用者核心流程與評審材料'],
    ['复核知识图谱节点关联与隐私边界说明', 'Audit Knowledge Graph Links & Privacy Disclosures', '知識グラフの関連付けとプライバシー説明を監査', '지식 그래프 노드 연결 및 개인정보 고지 점검', '覆核知識圖譜節點關聯與私隱邊界說明', '複核知識圖譜節點關聯與隱私邊界說明'],
    ['完成 Supabase Edge Sync 压测与冲突验证', 'Complete Supabase Edge Sync Stress & Conflict Tests', 'Supabase Edge 同期・競合テストを完了', 'Supabase Edge 동기화 부하 및 충돌 테스트 완료', '完成 Supabase Edge Sync 壓測與衝突驗證', '完成 Supabase Edge Sync 壓測與衝突驗證'],
    ['生成周五产品评审会前准备清单', 'Prepare Friday Product Review Pre-Read Checklist', '金曜プロダクトレビューの事前準備リストを作成', '금요일 제품 리뷰 사전 준비 체크리스트 생성', '生成週五產品評審會前準備清單', '產生週五產品評審會前準備清單'],
    ['归档本周用户访谈关键结论到长期记忆', 'Archive Key User Interview Takeaways to Memory Vault', '今週のユーザーインタビュー要点を長期記憶へ保存', '이번 주 사용자 인터뷰 핵심 결론을 장기 기억에 보관', '歸檔本週用戶訪談關鍵結論到長期記憶', '歸檔本週使用者訪談關鍵結論到長期記憶'],
    ['偏好结构化、结论先行的沟通方式', 'Prefer Structured, Conclusion-First Communication', '結論ファーストで構造化された対話を好む', '결론 우선의 구조화된 커뮤니케이션 선호', '偏好結構化、結論先行的溝通方式', '偏好結構化、結論先行的溝通方式'],
    ['深度工作时段集中在上午 09:30 – 11:30', 'Deep Focus Peak Window: 09:30 – 11:30 AM', 'ディープワーク集中時間帯：09:30 – 11:30', '딥 포커스 집중 시간대: 오전 09:30 – 11:30', '深度工作時段集中於上午 09:30 – 11:30', '深度工作時段集中於上午 09:30 – 11:30'],
    ['产品评审核心协作人：林峰（设计）、陈晨（研发）', 'Core Review Collaborators: Lin Feng (Design), Chen Chen (Eng)', 'コア協力メンバー：Lin Feng (設計)・Chen Chen (開発)', '핵심 리뷰 협업자: Lin Feng (디자인), Chen Chen (개발)', '產品評審核心協作人：林峰（設計）、陳晨（研發）', '產品評審核心協作人：林峰（設計）、陳晨（研發）'],
    ['根据记忆中的协作人（林峰、陈晨）与当前重点任务，自动拆解 1 项高优会前同步任务。', 'Automatically synthesized 1 pre-review sync task from linked collaborators and priorities.', '関連メンバーと優先タスクからレビュー前準備タスクを 1 件生成しました。', '연결된 협업자와 우선 작업에서 리뷰 사전 동기화 작업 1건을 도출했습니다.', '根據記憶中的協作人（林峰、陳晨）與目前重點任務，自動拆解 1 項高優會前同步任務。', '根據記憶中的協作人（林峰、陳晨）與目前重點任務，自動拆解 1 項高優會前同步任務。'],

    // Additional product / legal / auth runtime messages
    ['登录成功，正在进入工作台…', 'Signed in — opening workspace…', 'ログインしました。ワークスペースに移動します…', '로그인 성공! 워크스페이스로 이동합니다…', '登入成功，正在進入工作台…', '登入成功，正在進入工作台…'],
    ['验证成功，正在进入工作台…', 'Verified — opening workspace…', '認証成功。ワークスペースに移動します…', '인증 성공! 워크스페이스로 이동합니다…', '驗證成功，正在進入工作台…', '驗證成功，正在進入工作台…'],
    ['账户已创建，正在进入工作台…', 'Account created — opening workspace…', 'アカウントを作成しました。ワークスペースに移動します…', '계정이 생성되었습니다. 워크스페이스로 이동합니다…', '帳戶已建立，正在進入工作台…', '帳戶已建立，正在進入工作台…'],
    ['注册请求已提交。请查收验证邮件，完成邮箱验证后再登录。', 'Sign-up submitted! Check your email inbox for a confirmation link before signing in.', '登録を受け付けました。確認メール内のリンクをクリックしてからログインしてください。', '가입 요청이 접수되었습니다. 이메일 확인 링크를 완료한 후 로그인해 주세요.', '註冊請求已提交。請查收驗證電郵，完成確認後再登入。', '註冊請求已提交。請查收驗證電子郵件，完成確認後再登入。'],
    ['请先阅读并确认服务条款与隐私政策。', 'Please read and confirm the Terms of Service and Privacy Policy first.', '利用規約とプライバシーポリシーをお読みのうえ同意してください。', '이용약관 및 개인정보 처리방침을 읽고 동의해 주세요.', '請先閱讀並確認服務條款與私隱政策。', '請先閱讀並確認服務條款與隱私政策。'],
    ['请先阅读并同意服务条款与隐私政策。', 'Please read and agree to the Terms of Service and Privacy Policy first.', '利用規約とプライバシーポリシーへの同意が必要です。', '이용약관 및 개인정보 처리방침에 먼저 동의해 주세요.', '請先閱讀並同意服務條款與私隱政策。', '請先閱讀並同意服務條款與隱私政策。'],
    ['请先完成人机安全验证。', 'Please complete the Cloudflare Turnstile verification first.', 'Cloudflare Turnstile の人間認証を完了してください。', 'Cloudflare Turnstile 보안 인증을 먼저 완료해 주세요.', '請先完成人機安全驗證。', '請先完成人機安全驗證。'],
    ['正在发送…', 'Sending…', '送信中…', '전송 중…', '正在傳送…', '正在傳送…'],
    ['重新发送验证码', 'Resend Code', 'コードを再送', '인증 코드 재전송', '重新傳送驗證碼', '重新傳送驗證碼'],
    ['验证码已发送，请查收邮件（含垃圾箱）。验证码有有效期，请勿告知他人。', 'Verification code sent — check your inbox (and spam folder). Keep codes private.', '確認コードを送信しました（迷惑メールフォルダもご確認ください）。コードは他人に共有しないでください。', '인증 코드가 전송되었습니다. 받은편지함 및 스팸함을 확인해 주세요.', '驗證碼已傳送，請查收電郵（含垃圾郵件匣）。請勿向他人透露驗證碼。', '驗證碼已傳送，請查收電子郵件（含垃圾郵件匣）。請勿向他人透露驗證碼。'],
    ['两次输入的密码不一致。', 'The two passwords do not match.', '入力されたパスワードが一致しません。', '입력한 두 비밀번호가 일치하지 않습니다.', '兩次輸入的密碼不一致。', '兩次輸入的密碼不一致。'],
    ['如果该邮箱已注册，系统会发送密码重置邮件，请检查收件箱及垃圾邮件。', 'If that email is registered, a password reset link has been sent. Check your inbox and spam folder.', '登録済みのメールアドレスであれば再設定メールを送信しました。受信箱と迷惑メールをご確認ください。', '가입된 이메일인 경우 비밀번호 재설정 안내 메일이 발송되었습니다.', '如果該電郵已註冊，系統會發送密碼重設電郵，請檢查收件匣及垃圾郵件。', '如果該電子郵件已註冊，系統會寄送密碼重設信件，請檢查收件匣及垃圾郵件。'],
    ['请填写昵称。', 'Please enter a display name.', '表示名を入力してください。', '닉네임을 입력해 주세요.', '請填寫暱稱。', '請填寫暱稱。'],
    ['正在保存资料…', 'Saving profile…', '保存中…', '저장 중…', '正在儲存資料…', '正在儲存資料…'],
    ['正在上传头像并保存资料…', 'Uploading avatar & saving profile…', '画像をアップロードして保存中…', '이미지 업로드 및 프로필 저장 중…', '正在上傳頭像並儲存資料…', '正在上傳頭像並儲存資料…'],
    ['昵称和头像已保存，并会显示在导航栏。', 'Display name and avatar saved and synced to navigation.', 'プロフィールを更新しました。ナビゲーションバーにも反映されます。', '프로필과 아바타가 저장되어 상단 메뉴에 반영되었습니다.', '暱稱和頭像已儲存，並會顯示在導覽列。', '暱稱和頭像已儲存，並會顯示在導覽列。'],
    ['确定要登出吗？', 'Are you sure you want to sign out?', 'ログアウトしてもよろしいですか？', '로그아웃하시겠습니까?', '確定要登出嗎？', '確定要登出嗎？'],
    ['请求未能完成，请稍后重试。', 'Request could not be completed. Please try again shortly.', 'リクエストを完了できませんでした。しばらくして再試行してください。', '요청을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.', '請求未能完成，請稍後重試。', '請求未能完成，請稍後重試。'],

    // Additional static marketing, docs, blog, news, pricing, team, and changelog strings
    ['6 档推理深度选择', 'Select Reasoning Depth (6 Levels)', '6段階の推論深度を選択', '6단계 추론 깊이 선택', '6 檔推理深度選擇', '6 檔推理深度選擇'],
    ['深度推理 Reasoning', 'Deep Reasoning', '深層推論 Reasoning', '심층 추론 Reasoning', '深度推理 Reasoning', '深度推理 Reasoning'],
    ['知识综合 Synthesis', 'Knowledge Synthesis', '知識統合 Synthesis', '지식 종합 Synthesis', '知識綜合 Synthesis', '知識綜合 Synthesis'],
    ['响应速度 Speed', 'Response Speed', '応答速度 Speed', '응답 속도 Speed', '響應速度 Speed', '回應速度 Speed'],
    ['ATLAS 2.0 · Porcelain & Obsidian 双态设计语言', 'ATLAS 2.0 · Porcelain & Obsidian Design Language', 'ATLAS 2.0 · Porcelain & Obsidian デザイン言語', 'ATLAS 2.0 · Porcelain & Obsidian 디자인 언어', 'ATLAS 2.0 · Porcelain & Obsidian 雙態設計語言', 'ATLAS 2.0 · Porcelain & Obsidian 雙態設計語言'],
    ['全面了解 ATLAS 2.0 个人智能操作系统：Astryv/Kerovi/Velqor/Orvynt 四模型矩阵、6 档推理深度、Work 工程模式、Skills & MCP 架构、90 天专注遥测与 11 维生活管理中心。', 'Explore ATLAS 2.0: Astryv/Kerovi/Velqor/Orvynt 4-model matrix, 6 reasoning depths, Work engineering mode, Skills & MCP, 90-day focus telemetry, and Life Hub.', 'ATLAS 2.0 の全体像：4モデル構成・6段階推論・Work モード・Skills & MCP・90日テレメトリ・11機能ハブ。', 'ATLAS 2.0 전체 역량: 4개 모델 매트릭스, 6단계 추론, Work 모드, Skills & MCP, 90일 집중 텔레메트리 및 라이프 허브.', '全面了解 ATLAS 2.0 個人智能操作系統：Astryv/Kerovi/Velqor/Orvynt 四模型矩陣、6 檔推理深度、Work 工程模式、Skills & MCP 架構、90 天專注遙測與 11 維生活管理中心。', '全面了解 ATLAS 2.0 個人智慧作業系統：Astryv/Kerovi/Velqor/Orvynt 四模型矩陣、6 檔推理深度、Work 工程模式、Skills & MCP 架構、90 天專注遙測與 11 維生活管理中心。'],
    ['ATLAS 1.0 带来统一个人工作台、长期记忆图谱（个人 / 工作 / 偏好 / 关系）、以及「先确认后执行」的受控 AI 智能体动作系统。你也可以前往', 'ATLAS 1.0 introduced the unified Personal Workspace, Long-Term Memory Graph (Personal / Work / Preferences / Relationships), and approval-first AI Agents. Explore ', 'ATLAS 1.0 では統合ワークスペース、長期記憶グラフ、承認制エージェントシステムを提供しました。あわせて ', 'ATLAS 1.0은 통합 워크스페이스, 장기 기억 그래프 및 승인 기반 AI 에이전트 시스템을 선보였습니다. 함께 ', 'ATLAS 1.0 帶來統一個人工作台、長期記憶圖譜與「先確認後執行」的受控智能體動作系統。你亦可前往', 'ATLAS 1.0 帶來統一個人工作台、長期記憶圖譜與「先確認後執行」的受控智慧體動作系統。您亦可前往'],
    ['今天，我们很高兴地宣布 ATLAS 个人智能操作系统正式面向 iOS、macOS 与 Web 端开放体验，帮助用户将记忆、任务、日程与 AI 智能体整合到统一工作台。', 'Today, we are pleased to announce ATLAS Personal Intelligence OS across iOS, macOS, and the Web — unifying memories, tasks, schedules, and controllable AI agents.', '本日、iOS・macOS・Web 向けに ATLAS パーソナルインテリジェンス OS を公開し、記憶・タスク・予定・エージェントを統合しました。', '오늘 iOS, macOS 및 웹 전반에 걸쳐 기억, 작업, 일정, 제어 가능한 AI 에이전트를 통합한 ATLAS 개인 인텔리ジェンス OS를 공개합니다.', '今天，我們很高興宣佈 ATLAS 個人智能操作系統正式面向 iOS、macOS 與 Web 端開放體驗，幫助用戶將記憶、任務、日程與 AI 智能體整合至統一工作台。', '今天，我們很高興宣布 ATLAS 個人智慧作業系統正式面向 iOS、macOS 與 Web 端開放體驗，協助使用者將記憶、任務、行事曆與 AI 智慧體整合至統一工作台。'],
    ['Atlas Intelligence (Shanghai) Inc. 正式推出端云协同智能引擎，支持 Apple Silicon 本地模型与多模型统一接入。', 'Atlas Intelligence launches its hybrid edge-cloud intelligence engine, uniting local Apple Silicon inference with unified multi-model routing.', 'Atlas Intelligence は Apple Silicon ローカル推論とマルチモデル統合ルーティングを融合した次世代エンジンを発表しました。', 'Atlas Intelligence가 Apple Silicon 온디바이스 추론과 멀티 모델 라우팅을 결합한 하이브리드 지능 엔진을 출시했습니다.', 'Atlas Intelligence (Shanghai) Inc. 正式推出端雲協同智能引擎，支援 Apple Silicon 本地模型與多模型統一接入。', 'Atlas Intelligence (Shanghai) Inc. 正式推出端雲協同智慧引擎，支援 Apple Silicon 本機模型與多模型統一接入。'],
    ['此次升级将端侧语义排序、本地 Keychain 密钥加密与可控自动化边界合为一体，确保用户数据在跨设备同步时始终保持清晰权限控制。详情见', 'This release integrates on-device semantic ranking, local Keychain encryption, and strict approval guardrails across synchronized devices. Details in ', '本アップデートでは端末内の意味ランキング、Keychain 暗号化、承認境界を統合し、同期時の権限管理を明確化しました。詳細：', '이번 업그레이드는 온디바이스 시맨틱 정렬, 로컬 Keychain 암호화, 엄격한 승인 경계를 결합해 동기화 보안성을 강화했습니다. 세부 내용:', '是次升級將端側語義排序、本地 Keychain 金鑰加密與可控自動化邊界合為一體，確保跨裝置同步時維持清晰權限控制。詳情見', '本次升級將端側語意排序、本機 Keychain 金鑰加密與可控自動化邊界合為一體，確保跨裝置同步時維持清晰權限控制。詳情見'],
    ['AI 助手需要读取你提交的内容才能回应。根据产品部署，提示词和必要上下文也可能被发送给模型服务商；处理地点、保存期限和训练用途应以具体服务商说明为准。', 'Your assistant reads submitted messages to respond. Prompts and attached context may be sent to the selected model provider under that provider’s retention and processing policies.', 'AI アシスタントは入力された文脈を処理して応答します。選択したモデルにより、プロンプトは各プロバイダーの規約に従って送信されます。', 'AI 어시스턴트는 입력한 내용을 바탕으로 응답합니다. 선택한 모델에 따라 프롬프트는 해당 모델 제공사의 처리·보관 정책에 따라 처리됩니다.', 'AI 助手需要讀取你提交的內容才能回應。視乎選擇的模式，提示詞與必要上下文亦可能傳送予相應模型服務商；處理地點、保存期限與訓練用途以該服務商說明為準。', 'AI 助手需要讀取您提交的內容才能回應。視乎選擇的模式，提示詞與必要上下文亦可能傳送予相應模型服務商；處理地點、保存期限與訓練用途以該服務商說明為準。'],
    ['Atlas 产品理念', 'ATLAS Product Principles', 'ATLAS プロダクト原則', 'ATLAS 제품 원칙', 'ATLAS 產品理念', 'ATLAS 產品理念'],
    ['ATLAS 隐私政策', 'ATLAS Privacy Policy', 'ATLAS プライバシーポリシー', 'ATLAS 개인정보 처리방침', 'ATLAS 私隱政策', 'ATLAS 隱私政策'],
    ['了解集成准备事项和安全边界。', 'Review integration readiness and security guardrails.', '統合準備とセキュリティ境界をご確認ください。', '통합 준비 사항과 보안 경계를 확인하세요.', '了解整合準備事項與安全邊界。', '了解整合準備事項與安全邊界。'],
    ['先浏览常见问题和隐私说明，了解演示界面及数据处理边界。', 'Start with common FAQs and privacy disclosures to understand active features and data handling.', 'まずはよくある質問とプライバシー説明でデータ処理の仕組みをご確認いただけます。', '자주 묻는 질문과 개인정보 안내를 먼저 살펴보고 데이터 처리 범위를 확인하세요.', '先瀏覽常見問題與私隱說明，了解介面功能及資料處理邊界。', '先瀏覽常見問題與隱私說明，了解介面功能及資料處理邊界。'],
    ['发送反馈邮件 →', 'Email Feedback →', 'フィードバックを送る →', '피드백 이메일 보내기 →', '傳送回饋電郵 →', '寄送回饋信件 →'],
    ['合作', 'Partnerships', 'パートナーシップ', '파트너십', '合作', '合作'],
    ['在博客阅读设计思考，或前往帮助中心查看使用说明。', 'Read design essays on our Blog or explore usage guides in the Help Center.', 'ブログで設計思想を読むか、ヘルプセンターで使い方をご覧ください。', '블로그에서 제품 철학을 읽거나 고객센터에서 가이드를 확인하세요.', '在博客閱讀設計思考，或前往幫助中心查看使用說明。', '在部落格閱讀設計思考，或前往說明中心查看使用說明。'],
    ['在正式接入任何账户或数据前，请先核验服务可用性与安全边界。', 'Verify active availability and authorization boundaries before connecting production accounts or data.', '本番アカウントやデータを接続する前に、利用可否と権限境界を必ずご確認ください。', '운영 계정이나 데이터를 연결하기 전에 서비스 활성 상태와 보안 경계를 먼저 확인하세요.', '在正式接入任何帳戶或資料前，請先核驗服務可用性與安全邊界。', '在正式介接任何帳戶或資料前，請先核驗服務可用性與安全邊界。'],
    ['你的账户资料', 'Your Account Profile', 'アカウントプロフィール', '내 계정 프로필', '你的帳戶資料', '您的帳戶資料'],
    ['修改时实时预览，保存后同步到全站', 'Live preview as you edit — changes sync site-wide after saving', '編集と同時にプレビューされ、保存後にサイト全体へ同期されます', '수정 사항이 실시간으로 미리보기에 반영되며 저장 시 전체 사이트에 동기화됩니다', '修改時即時預覽，儲存後同步至全站', '修改時即時預覽，儲存後同步至全站'],
    ['新闻', 'News', 'ニュース', '뉴스', '新聞', '新聞'],
    ['打开帮助中心 →', 'Open Help Center →', 'ヘルプセンターを開く →', '고객센터 열기 →', '開啟幫助中心 →', '開啟說明中心 →'],
    ['描述你遇到的问题、所在页面和浏览器类型。请不要在邮件中发送密码或访问令牌。', 'Describe the issue, affected page, and your browser. Never include passwords or access tokens in emails.', '発生した事象・該当ページ・ご利用ブラウザーをお知らせください。パスワードやトークンは絶対に記載しないでください。', '발생한 문제, 페이지 및 브라우저 종류를 알려주세요. 비밀번호나 토큰은 절대 포함하지 마세요.', '描述你遇到的問題、所在頁面與瀏覽器類型。請勿在電郵中傳送密碼或存取權杖。', '描述您遇到的問題、所在頁面與瀏覽器類型。請勿在信件中傳送密碼或存取權杖。'],
    ['想了解最近有哪些变化？', 'Want to see what changed recently?', '最近のアップデートを見る', '최근 변경 내역이 궁금하신가요?', '想了解最近有哪些變化？', '想了解最近有哪些變化？'],
    ['我们是一个专注端云 AI、Apple 生态设计与严谨工程文化的团队', 'A team dedicated to edge-cloud AI, Apple ecosystem craft, and disciplined systems engineering', 'オンデバイス＆クラウド AI、Apple エコシステム設計、堅実なエンジニアリングに注力するチームです', '온디바이스·클라우드 AI, Apple 생태계 디자인, 탄탄한 엔지니어링 문화를 지향하는 팀입니다', '我們是一個專注端雲 AI、Apple 生態設計與嚴謹工程文化的團隊', '我們是一個專注端雲 AI、Apple 生態設計與嚴謹工程文化的團隊'],
    ['我们希望 ATLAS 的体验把注意力留给内容本身：常用入口容易找到，状态表达足够清晰，重要操作也不会伪装成已经完成。细节可以丰富，路径应该简单。', 'We design ATLAS so attention stays on your work: primary actions remain obvious, system status stays honest, and confirmations never spoof completion.', 'ATLAS は作業そのものに集中できるよう、主要導線を明確にし、状態を正直に保ち、手順をシンプルに設計しています。', 'ATLAS는 사용자가 본업에 집중할 수 있도록 핵심 진입점을 단순하게 유지하고 시스템 상태를 투명하게 전달합니다.', '我們希望 ATLAS 的體驗將注意力留給內容本身：常用入口清晰易找、狀態表達明確，細節豐富而路徑簡單。', '我們希望 ATLAS 的體驗將注意力留給內容本身：常用入口清晰易找、狀態表達明確，細節豐富而路徑簡單。'],
    ['查看开发者说明与 API 页面。示例内容不代表生产服务已开放。', 'Review Developer Docs and API conceptual schemas. Examples shown do not indicate open public developer endpoints.', '開発者ドキュメントと API 設計例をご覧いただけます（本番公開 API の提供を意味するものではありません）。', '개발자 문서 및 API 설계 예시를 확인하세요. 예시는 공개 운영 API 개방을 의미하지 않습니다.', '查看開發者說明與 API 頁面，了解介面設計示例與準備事項。', '查看開發者說明與 API 頁面，了解介面設計範例與準備事項。'],
    ['查看更新日志', 'View Changelog', '更新履歴を見る', '업데이트 기록 보기', '查看更新日誌', '查看更新日誌'],
    ['计划的目的不是填满每个小时，而是给注意力一个方向。预留休息和意外空间，结束一天时再回顾：哪些安排有帮助，哪些需要调整。', 'Good planning directs attention rather than packing every minute. Leave room to breathe, review at dusk, and adapt intentionally.', '優れた計画とは時間を埋め尽くすことではなく、意識の向き先を定めることです。余白を残し、一日の終わりに振り返りましょう。', '계획의 목적은 매시간을 채우는 것이 아니라 집중의 방향을 정하는 것입니다. 여백을 남기고 하루를 마무리하며 회고하세요.', '計劃的目的不是填滿每個小時，而是為注意力指引方向。預留休息與彈性空間，並在一天結束時回顧調整。', '計畫的目的不是填滿每個小時，而是為注意力指引方向。預留休息與彈性空間，並在一天結束時回顧調整。'],
    ['资源中心重新整理', 'Unified Resource Hub', 'リソースハブを再構成', '리소스 허브 통합 개편', '資源中心重新整理', '資源中心重新整理'],
    ['统一博客、帮助、开发者、API、社区和更新日志的视觉与资源导航。', 'Unified visual system and navigation across Blog, Help Center, Docs, API, Community, and Changelog.', 'ブログ・ヘルプ・開発者・API・コミュニティ・更新履歴のナビゲーションと UI を統一しました。', '블로그, 고객센터, 개발자 문서, API, 커뮤니티, 업데이트 기록의 디자인과 탐색 구조를 통합했습니다.', '統一博客、幫助中心、開發者、API、社區與更新日誌的視覺與資源導覽。', '統一部落格、說明中心、開發者、API、社群與更新日誌的視覺與資源導覽。'],
    ['修复无效入口，明确标识尚未开放的论坛和 API 示例。', 'Removed placeholder links and clearly labeled upcoming community forums and conceptual API schemas.', '無効なリンクを整理し、未公開のコミュニティ・API 仕様を明示しました。', '유효하지 않은 진입점을 정리하고 미개방 포럼 및 개념용 API 예시를 명확히 표시했습니다.', '修復無效入口，清晰標示尚未開放的論壇與 API 示例。', '修復無效入口，清楚標示尚未開放的論壇與 API 範例。'],
    ['为帮助中心增加可搜索的问题列表，为 API 代码示例增加复制操作。', 'Added live search to Help Center FAQs and one-click copy actions to API code examples.', 'ヘルプセンターの検索機能と API サンプルコードのコピー機能を追加しました。', '고객센터 FAQ 검색 기능과 API 코드 예시 복사 버튼을 추가했습니다.', '為幫助中心加入可搜尋的問題列表，為 API 程式碼示例增加複製操作。', '為說明中心加入可搜尋的問題清單，為 API 程式碼範例增加複製操作。'],
    ['在隐私控制页加入完整政策入口，并说明演示状态与实际后台配置的区别。', 'Added direct policy links in Privacy Settings and clarified local browser state vs. cloud sync.', 'プライバシー設定に正式ポリシーへの導線を追加し、ローカル設定とクラウド同期の違いを明記しました。', '개인정보 설정에 정식 정책 링크를 추가하고 로컬 상태와 클라우드 설정의 차이를 안내했습니다.', '於私隱控制頁加入完整政策入口，並說明本機偏好與雲端設定之區別。', '於隱私控制頁加入完整政策入口，並說明本機偏好與雲端設定之差異。'],
    ['隐私说明完善', 'Expanded Privacy Disclosures', 'プライバシー開示の拡充', '개인정보 고지 강화', '私隱說明完善', '隱私說明完善'],
    ['扩展隐私政策，补充 AI 服务、数据权利、免责声明和环境责任说明。', 'Expanded Privacy Policy with AI processing disclosures, user rights, disclaimers, and sustainability notes.', 'プライバシーポリシーを拡充し、AI 処理・データ権利・免責事項・環境配慮を追記しました。', 'AI 처리 고지, 정보주체 권리, 면책 및 환경 책임 조항을 포함해 개인정보 처리방침을 확충했습니다.', '擴展私隱政策，補充 AI 服務、資料權利、免責聲明與環境責任說明。', '擴充隱私政策，補充 AI 服務、資料權利、免責聲明與環境責任說明。'],
    ['关于 ATLAS / 愿景与原则', 'ABOUT ATLAS / VISION & PRINCIPLES', 'ATLAS について / ビジョンと原則', 'ATLAS 소개 / 비전과 원칙', '關於 ATLAS / 願景與原則', '關於 ATLAS / 願景與原則'],
    ['让 AI 真正理解、组织并协助管理你的数字生活。', 'AI that understands, organizes, and assists your digital life.', 'デジタルライフを理解し、整理し、支える AI。', '디지털 생활을 이해하고 정리하며 돕는 AI.', '讓 AI 真正理解、整理並協助管理你的數碼生活。', '讓 AI 真正理解、整理並協助管理您的數位生活。'],
    ['让信息形成上下文，让上下文帮助你做出更好的决定。', 'Turn information into context, and let context guide better decisions.', '情報を文脈に変え、より確かな判断へとつなげる。', '정보를 맥락으로 엮어 더 나은 결정을 이끌어 냅니다.', '讓資訊形成脈絡，讓脈絡幫助你作出更好的決定。', '讓資訊形成脈絡，讓脈絡幫助您做出更好的決定。'],
    ['连接个人上下文', 'Connect Personal Context', '個人の文脈をつなぐ', '개인 맥락 연결', '連結個人脈絡', '連結個人脈絡'],
    ['让任务、资料与长期记忆彼此关联，方便回看和理解。', 'Keep tasks, notes, and long-term memories linked so everything stays easy to recall.', 'タスク・資料・長期記憶を関連付け、後から見返しやすくします。', '작업, 문서, 장기 기억을 서로 연결해 쉽게 회고하고 이해할 수 있게 합니다.', '讓任務、資料與長期記憶彼此關聯，方便回看和理解。', '讓任務、資料與長期記憶彼此關聯，方便回看和理解。'],
    ['建议，而非替你决定', 'Suggest, Never Decide For You', '提案し、最終判断は委ねる', '제안하되 대신 결정하지 않습니다', '建議，而非替你決定', '建議，而非替您決定'],
    ['把复杂事务整理成可检查的建议，由你判断如何继续。', 'Distill complex work into reviewable proposals — you stay in final control.', '複雑なタスクを確認できる提案にまとめ、次の実行はあなた自身が選びます。', '복잡한 일을 검토 가능한 제안으로 정리하며 최종 선택은 사용자가 내립니다.', '把複雜事務整理成可檢查的建議，由你判斷如何繼續。', '把複雜事務整理成可檢查的建議，由您判斷如何繼續。'],
    ['边界清晰，持续迭代', 'Clear Boundaries, Steady Iteration', '明確な境界と継続的改善', '명확한 경계와 꾸준한 개선', '界線清晰，持續迭代', '界線清晰，持續迭代'],
    ['功能和数据处理以实际配置为准，不把演示能力包装成承诺。', 'Capabilities and data handling follow active configuration — never packaging demos as false promises.', '機能とデータ処理は実設定に従い、誇大な表現を行いません。', '기능과 데이터 처리는 실제 설정에 따르며 데모를 과장된 약속으로 포장하지 않습니다.', '功能與資料處理以實際配置為準，不把示範能力包裝成承諾。', '功能與資料處理以實際配置為準，不把示範能力包裝成承諾。'],
    ['产品逻辑', 'Product Philosophy', 'プロダクトロジック', '제품 논리', '產品邏輯', '產品邏輯'],
    ['理解 → 组织 → 决策 → 行动', 'Understand → Organize → Decide → Act', '理解 → 整理 → 判断 → 行動', '이해 → 정리 → 결정 → 실행', '理解 → 整理 → 決策 → 行動', '理解 → 組織 → 決策 → 行動'],
    ['这是 ATLAS 持续探索的产品方向。每一步都应让信息来源和操作边界保持清楚。', 'This is ATLAS’s continuous direction — keeping sources transparent and boundaries explicit at every step.', 'これが ATLAS の設計指針です。情報元と実行境界を常に明確に保ちます。', 'ATLAS가 지속적으로 추구하는 제품 방향입니다. 모든 단계에서 출처와 권한 경계를 명확히 유지합니다.', '這是 ATLAS 持續探索的產品方向。每一步都應讓資訊來源與操作界線保持清楚。', '這是 ATLAS 持續探索的產品方向。每一步都應讓資訊來源與操作界線保持清楚。'],

    // App subpages missing strings (agents*, memory*, home*, life*, ask*, settings*)
    ['AI 智能体 - ATLAS', 'AI Agents - ATLAS', 'AI エージェント - ATLAS', 'AI 에이전트 - ATLAS', 'AI 智能體 - ATLAS', 'AI 智慧體 - ATLAS'],
    ['待确认操作 - ATLAS', 'Pending Actions - ATLAS', '確認待ちアクション - ATLAS', '승인 대기 작업 - ATLAS', '待確認操作 - ATLAS', '待確認操作 - ATLAS'],
    ['智能体相关页面', 'Agent Sections', '関連エージェント画面', '에이전트 관련 페이지', '智能體相關頁面', '智慧體相關頁面'],
    ['智能体能力说明 - ATLAS', 'Agent Capabilities - ATLAS', 'エージェント機能説明 - ATLAS', '에이전트 역량 안내 - ATLAS', '智能體能力說明 - ATLAS', '智慧體能力說明 - ATLAS'],
    ['智能体运行记录示例 - ATLAS', 'Agent Activity & Runs - ATLAS', 'エージェント実行履歴 - ATLAS', '에이전트 실행 기록 - ATLAS', '智能體運行記錄 - ATLAS', '智慧體執行記錄 - ATLAS'],
    ['旅行规划示例 - ATLAS', 'Travel Planning - ATLAS', '旅行計画アシスタント - ATLAS', '여행 계획 어시스턴트 - ATLAS', '旅行規劃 - ATLAS', '旅行規劃 - ATLAS'],
    ['个人知识库 - ATLAS', 'Personal Knowledge - ATLAS', 'パーソナルナレッジ - ATLAS', '개인 지식 기반 - ATLAS', '個人知識庫 - ATLAS', '個人知識庫 - ATLAS'],
    ['工作相关 - ATLAS', 'Work Knowledge - ATLAS', '業務ナレッジ - ATLAS', '업무 지식 - ATLAS', '工作相關 - ATLAS', '工作相關 - ATLAS'],
    ['偏好设置 - ATLAS', 'Preferences - ATLAS', '嗜好設定 - ATLAS', '선호도 설정 - ATLAS', '偏好設定 - ATLAS', '偏好設定 - ATLAS'],
    ['关系网络 - ATLAS', 'Relationships - ATLAS', '人間関係ネットワーク - ATLAS', '인맥 네트워크 - ATLAS', '關係網絡 - ATLAS', '關係網路 - ATLAS'],
    ['个人信息 - ATLAS', 'Personal Profile - ATLAS', '個人情報 - ATLAS', '개인 정보 - ATLAS', '個人資訊 - ATLAS', '個人資訊 - ATLAS'],
    ['ATLAS 本地模型网关地址', 'ATLAS Local Gateway Endpoint', 'ATLAS ローカルゲートウェイ URL', 'ATLAS 로컬 게이트웨이 주소', 'ATLAS 本地模型閘道位址', 'ATLAS 本機模型閘道網址'],
    ['当你在 Mac 运行 ATLAS 本地网关时自动直连 Astryv / Kerovi / Velqor / Orvynt；离线时仍可基于个人 AtlasOS 上下文进行结构化推理预览。', 'Connects automatically to local Astryv/Kerovi/Velqor/Orvynt on Apple Silicon Mac; offline fallback runs structured local AtlasOS reasoning.', 'Mac 上でローカルゲートウェイを起動すると自動接続し、オフライン時でも構造化されたローカル推論が可能です。', 'Mac에서 ATLAS 로컬 게이트웨이를 실행하면 자동 연결되며 오프라인 상태에서도 로컬 AtlasOS 추론을 제공합니다.', '當你在 Mac 執行 ATLAS 本地閘道時自動直連 Astryv / Kerovi / Velqor / Orvynt；離線時仍可基於個人 AtlasOS 上下文進行結構化推理預覽。', '當您在 Mac 執行 ATLAS 本機閘道時自動直連 Astryv / Kerovi / Velqor / Orvynt；離線時仍可基於個人 AtlasOS 上下文進行結構化推理預覽。'],
    ['Astryv 上限 High · Kerovi 上限 Extra · Velqor 上限 Ultra · Orvynt 完整解锁 Max 红队深度。', 'Depth limits: Astryv up to High · Kerovi up to Extra · Velqor up to Ultra · Orvynt unlocks full Max red-team depth.', '上限：Astryv=High · Kerovi=Extra · Velqor=Ultra · Orvynt=Max レッドチーム推論。', '추론 한도: Astryv(High) · Kerovi(Extra) · Velqor(Ultra) · Orvynt(Max 레드팀 심층 추론).', 'Astryv 上限 High · Kerovi 上限 Extra · Velqor 上限 Ultra · Orvynt 完整解鎖 Max 紅隊深度。', 'Astryv 上限 High · Kerovi 上限 Extra · Velqor 上限 Ultra · Orvynt 完整解鎖 Max 紅隊深度。'],
    ['与 AI 问询及工作台实时同步', 'Synced Live With Ask & Workspace', 'Ask とワークスペースにリアルタイム同期', 'Ask 및 워크스페이스와 실시간 동기화', '與 AI 問詢及工作台即時同步', '與 AI 問詢及工作台即時同步'],
    ['与 ATLAS 对话，或将目标交给 Agent 工作流处理。', 'Chat with ATLAS or dispatch goals to the controlled Agent workflow.', 'ATLAS と対話するか、目標をエージェントワークフローへ送信します。', 'ATLAS와 대화하거나 제어된 에이전트 워크플로에 목표를 전달하세요.', '與 ATLAS 對話，或將目標交給 Agent 工作流處理。', '與 ATLAS 對話，或將目標交給 Agent 工作流處理。'],
    ['与原生端同步', 'Sync With Native Apps', 'ネイティブアプリと同期', '네이티브 앱과 동기화', '與原生端同步', '與原生端同步'],
    ['GitHub 只读仓库', 'GitHub Read-Only Repo', 'GitHub 読み取り専用リポジトリ', 'GitHub 읽기 전용 저장소', 'GitHub 唯讀倉庫', 'GitHub 唯讀儲存庫'],
    ['仓库名 owner/repo 或 https://...', 'owner/repo or https://...', 'owner/repo または https://...', 'owner/repo 또는 https://...', '倉庫名 owner/repo 或 https://...', '儲存庫名稱 owner/repo 或 https://...'],
    ['只读网页检索', 'Sanitized Web Fetch', 'Web 読み取り検索', '읽기 전용 웹 검색', '唯讀網頁檢索', '唯讀網頁檢索'],
    ['出站 Webhook（需审批）', 'Outbound Webhook (Approval Required)', '外部 Webhook（承認必須）', '외부 Webhook (승인 필요)', '出站 Webhook（需審批）', '出站 Webhook（需審批）'],
    ['连接器名称（如：ATLAS Core）', 'Connector Name (e.g. ATLAS Core)', 'コネクター名（例：ATLAS Core）', '커넥터 이름 (예: ATLAS Core)', '連接器名稱（如：ATLAS Core）', '連接器名稱（如：ATLAS Core）'],
    ['操作边界与 Lifecycle Hooks', 'Guardrails & Lifecycle Hooks', '実行境界とライフサイクルフック', '실행 경계 및 라이프사이클 훅', '操作邊界與 Lifecycle Hooks', '操作邊界與 Lifecycle Hooks'],
    ['外部操作遵循 PreToolUse（AtlasSecurityRedactor 自动脱敏 + Approval Gate）与 PostPlan 风险评估，所有写操作与外发 Webhook 确认前均保持挂起状态。', 'External calls enforce PreToolUse secret redaction, Approval Gates, and PostPlan risk scoring; writes and webhooks stay queued until approved.', '外部操作は機密マスキング・承認ゲート・PostPlan 評価を通過し、承認されるまで実行を保留します。', '외부 작업은 PreToolUse 키 마스킹, 승인 게이트, PostPlan 위험 평가를 거치며 승인 전까지 실행이 보류됩니다.', '外部操作遵循 PreToolUse（AtlasSecurityRedactor 自動脫敏 + Approval Gate）與 PostPlan 風險評估，所有寫操作與外發 Webhook 確認前均保持掛起狀態。', '外部操作遵循 PreToolUse（AtlasSecurityRedactor 自動脫敏 + Approval Gate）與 PostPlan 風險評估，所有寫入操作與外發 Webhook 確認前均保持掛起狀態。'],
    ['支持 Web Search / GitHub 只读元数据检索；任何出站 Webhook 均严格先生成待确认提案。', 'Supports sanitized web fetch & GitHub read-only metadata; any outbound webhook queues an explicit approval proposal first.', 'Web 取得・GitHub 参照に対応。外部 Webhook は必ず承認制の提案として登録されます。', '웹 검색 및 GitHub 읽기 전용 메타데이터 조회를 지원하며 외부 Webhook은 반드시 승인 제안으로 등록됩니다.', '支援 Web Search / GitHub 唯讀元資料檢索；任何出站 Webhook 均嚴格先生成待確認提案。', '支援 Web Search / GitHub 唯讀中繼資料檢索；任何出站 Webhook 均嚴格先產生待確認提案。'],
    ['加载队列中…', 'Loading queue…', 'キューを読み込み中…', '대기열 불러오는 중…', '載入隊列中…', '載入佇列中…'],
    ['设置 Work 模式写入权限', 'Configure Work Write Policy', 'Work 書き込み権限を設定', 'Work 쓰기 권한 설정', '設定 Work 模式寫入權限', '設定 Work 模式寫入權限'],
    ['查看执行规则与 Hooks', 'Inspect Hooks & Guardrails', '実行ルールとフックを見る', '실행 규칙 및 Hooks 보기', '查看執行規則與 Hooks', '檢視執行規則與 Hooks'],
    ['让信息之间的联系看得见', 'See How Your Context Connects', '情報のつながりを可視化する', '정보 간의 연결 고리를 한눈에', '讓資訊之間的聯繫看得見', '讓資訊之間的關聯看得見'],
    ['长期记忆节点', 'Long-Term Memory Nodes', '長期記憶ノード', '장기 기억 노드', '長期記憶節點', '長期記憶節點'],
    ['按记忆分类筛选', 'Filter by category', 'カテゴリで絞り込み', '카테고리별 필터링', '按記憶分類篩選', '依記憶分類篩選'],
    ['搜索示例节点', 'Search memory nodes', 'ノードを検索', '노드 검색', '搜尋節點', '搜尋節點'],
    ['输入项目、访谈或偏好', 'Filter projects, interviews, or preferences', 'プロジェクト・面談・設定を入力', '프로젝트, 인터뷰 또는 선호 입력', '輸入項目、訪談或偏好', '輸入專案、訪談或偏好'],
    ['显示 5 个示例节点', 'Showing 5 sample nodes', '5件のノードを表示', '5개 노드 표시 중', '顯示 5 個示例節點', '顯示 5 個範例節點'],
    ['关联内容', 'Linked Context', '関連コンテキスト', '연결된 컨텍스트', '關聯內容', '關聯內容'],
    ['查看相关项目资料与会议记录', 'Inspect linked project notes and meeting records', '関連する資料や議事録を確認', '관련 프로젝트 자료 및 회의록 보기', '查看相關項目資料與會議記錄', '檢視相關專案資料與會議記錄'],
    ['其他示例记录', 'Additional Records', 'その他の記録', '기타 기록', '其他示例記錄', '其他範例記錄'],
    ['选择节点查看关联内容。图谱中的资料均为示例，不代表真实用户信息。', 'Select any node to inspect its links. Sample data is shown until signed in to cloud sync.', 'ノードを選択して関連情報を確認できます（未ログイン時はサンプルデータを表示します）。', '노드를 선택해 연결된 맥락을 확인하세요 (비로그인 시 예시 데이터 표시).', '選擇節點查看關聯內容。未登入時顯示示例資料。', '選擇節點檢視關聯內容。未登入時顯示範例資料。'],
    ['整理个人资料、偏好、经历与项目背景，并查看它们之间的关联。', 'Organize your profile, preferences, history, and projects with clear relationship mapping.', 'プロフィール・設定・経歴・プロジェクト背景を整理し、関連性を俯瞰できます。', '프로필, 선호도, 경험, 프로젝트 배경을 체계적으로 정리하고 연결 관계를 파악하세요.', '整理個人資料、偏好、經歷與項目背景，並查看它們之間的關聯。', '整理個人資料、偏好、經歷與專案背景，並檢視它們之間的關聯。'],
    ['配置模型 API 密钥。对话将由你选择的服务商直接处理；Agent 工作流与个人状态由 Supabase 承载。', 'Configure personal BYOK API keys for direct model routing, while Agent workflows and account state sync through Supabase.', 'ご自身の BYOK API キーを設定すると対象プロバイダーへ直接送信されます。ワークフロー同期は Supabase が担います。', '직접 모델 라우팅을 위한 BYOK API 키를 구성합니다. 에이전트 워크플로와 상태는 Supabase에 안전하게 동기화됩니다.', '配置模型 API 金鑰。對話將由你選擇的服務商直接處理；Agent 工作流與個人狀態由 Supabase 承載。', '設定模型 API 金鑰。對話將由您選擇的服務商直接處理；Agent 工作流與個人狀態由 Supabase 承載。'],
    ['查看隐私设置示例与数据处理说明', 'Review privacy controls and data handling disclosures', 'プライバシー設定とデータ取扱説明を確認', '개인정보 보호 설정 및 데이터 처리 안내 보기', '查看私隱設定與資料處理說明', '檢視隱私設定與資料處理說明'],
    ['查看关于信息收集、AI 服务、数据保存、你的权利及环境责任的详细说明。', 'Read full disclosures on collection, AI processing, retention, user rights, and sustainability.', '収集データ・AI 利用・保存期間・権利・環境配慮の詳細をご確認いただけます。', '정보 수집, AI 서비스, 보관 기간, 권리 및 환경 책임에 대한 상세 안내를 확인하세요.', '查看關於資訊收集、AI 服務、資料保存、你的權利及環境責任的詳細說明。', '檢視關於資訊收集、AI 服務、資料保存、您的權利及環境責任的詳細說明。'],
    ['🔒 数据安全与权利说明', '🔒 Data Security & Rights', '🔒 データ保護と権利', '🔒 데이터 보안 및 권리 안내', '🔒 資料安全與權利說明', '🔒 資料安全與權利說明'],
    ['• ATLAS 不以出售个人信息为目的', '• ATLAS never sells personal information.', '• ATLAS は個人情報を販売しません。', '• ATLAS는 개인정보를 판매하지 않습니다.', '• ATLAS 不以出售個人資訊為目的', '• ATLAS 不以出售個人資訊為目的'],
    ['• 您可按适用法律提出访问、更正、导出或删除请求', '• You may request access, correction, export, or deletion under applicable privacy laws.', '• 適用法に基づき開示・訂正・エクスポート・削除を請求できます。', '• 관련 법령에 따라 열람, 정정, 내보내기 또는 삭제를 요청할 수 있습니다.', '• 你可按適用法律提出存取、更正、匯出或刪除請求', '• 您可依適用法律提出存取、更正、匯出或刪除請求'],
    ['• 具体处理方式、保存期限和联系渠道请查看完整隐私政策', '• Review our full regional Privacy Policy for statutory retention schedules and contact details.', '• 保存期間や連絡先は各地域のプライバシーポリシーをご確認ください。', '• 구체적인 처리 방법 및 보관 기간은 지역별 개인정보 처리방침을 확인하세요.', '• 具體處理方式、保存期限與聯絡渠道請查看完整私隱政策', '• 具體處理方式、保存期限與聯絡管道請檢視完整隱私政策'],
    ['仅保存在当前浏览器，不会同步；本设备的其他用户也可能看到，请勿保存密码等敏感信息。', 'Stored only in this browser without cloud sync. Avoid entering passwords or sensitive credentials on shared devices.', 'このブラウザー内にのみ保存され同期されません。共用端末では機密情報を入力しないでください。', '이 브라우저에만 저장되며 동기화되지 않습니다. 공용 기기에서는 민감한 정보를 입력하지 마세요.', '僅保存在目前瀏覽器，不會同步；本裝置的其他用戶亦可能看到，請勿儲存密碼等敏感資訊。', '僅儲存在目前瀏覽器，不會同步；本裝置的其他使用者亦可能看見，請勿儲存密碼等敏感資訊。'],
    ['不要在演示表单中填写密码、支付凭据等敏感信息。', 'Never enter passwords, card numbers, or private tokens inside local preference forms.', 'デモ・設定フォームにはパスワードや決済情報を入力しないでください。', '설정 폼에 비밀번호나 결제 정보를 입력하지 마세요.', '切勿在演示表單填寫密碼、支付憑證等敏感資訊。', '切勿於示範表單填寫密碼、付款憑證等敏感資訊。'],
    ['智谱清言 (GLM)', 'Zhipu AI (GLM)', 'Zhipu AI (GLM)', 'Zhipu AI (GLM)', '智譜清言 (GLM)', '智譜清言 (GLM)'],
    ['智谱清言 GLM', 'Zhipu GLM', 'Zhipu GLM', 'Zhipu GLM', '智譜清言 GLM', '智譜清言 GLM'],
    ['智谱 GLM', 'Zhipu GLM', 'Zhipu GLM', 'Zhipu GLM', '智譜 GLM', '智譜 GLM'],
    ['智谱 API Key', 'Zhipu API Key', 'Zhipu API Key', 'Zhipu API Key', '智譜 API Key', '智譜 API Key'],
    ['智谱 GLM API Key', 'Zhipu GLM API Key', 'Zhipu GLM API Key', 'Zhipu GLM API Key', '智譜 GLM API Key', '智譜 GLM API Key'],
    ['智谱模型 ID', 'Zhipu Model ID', 'Zhipu モデル ID', 'Zhipu 모델 ID', '智譜模型 ID', '智譜模型 ID'],
    ['• 安全措施以实际部署为准；互联网传输和电子存储无法保证绝对安全', '• Safeguards depend on deployment; no electronic transmission or storage guarantees absolute security.', '• セキュリティ対策は実環境に依存し、絶対的な安全性を保証するものではありません。', '• 보안 조치는 실제 배포 환경에 따르며 인터넷 전송은 절대적 보안을 보장할 수 없습니다.', '• 安全措施以實際部署為準；互聯網傳輸與電子儲存無法保證絕對安全', '• 安全措施以實際部署為準；網際網路傳輸與電子儲存無法保證絕對安全'],
    ['• 实际访问范围取决于已启用的集成与账户权限', '• Access scope depends on enabled integrations and account permissions.', '• 実際のアクセス範囲は有効な連携とアカウント権限に従います。', '• 실제 접근 범위는 활성화된 연동 및 계정 권한에 따릅니다.', '• 實際存取範圍取決於已啟用的整合與帳戶權限', '• 實際存取範圍取決於已啟用的整合與帳戶權限'],
    ['• 异常处理方式以实际产品实现与部署配置为准', '• Error handling follows active product deployment and runtime rules.', '• エラー処理は実環境の動作設定に従います。', '• 오류 처리 방식은 실제 서비스 구현 및 설정에 따릅니다.', '• 異常處理方式以實際產品實現與部署配置為準', '• 異常處理方式以實際產品實作與部署設定為準'],
    ['• 此演示页未连接运行记录或审计服务', '• Local preview runs stay in browser memory unless linked to cloud Workspace sync.', '• 監査ログ連携を有効にしない限り履歴はブラウザー内で動作します。', '• 감사 서비스 연동 전까지는 브라우저 내 로컬 예시 기록만 표시됩니다.', '• 本地示例狀態僅於目前瀏覽器保留', '• 本機範例狀態僅於目前瀏覽器保留'],
    ['• 涉及外部服务、敏感信息或不可逆操作时，应在执行前明确请求用户确认', '• External services, sensitive records, and irreversible changes always require explicit confirmation first.', '• 外部サービス・機密情報・不可逆な操作の前には必ずユーザー確認を求めます。', '• 외부 서비스, 민감 정보 또는 되돌릴 수 없는 작업 전에는 항상 명시적 확인을 요청합니다.', '• 涉及外部服務、敏感資訊或不可逆操作時，應在執行前明確請求用戶確認', '• 涉及外部服務、敏感資訊或不可逆操作時，應在執行前明確請求使用者確認'],
    ['• 页面中的演示操作不代表服务器端数据已被修改或删除', '• Interactive preview toggles do not alter production server state unless executed while signed in.', '• プレビュー操作はログイン後の明示的実行を除きサーバーデータを変更しません。', '• 미리보기 토글은 로그인 후 실제 동기화 실행 전까지 서버 데이터를 변경하지 않습니다.', '• 頁面示範操作不會在未授權時修改伺服器端資料', '• 頁面示範操作不會在未授權時修改伺服器端資料'],
    ['访问记录、保存期限与安全措施以实际部署说明为准。', 'Audit access, retention intervals, and safeguards follow active service configuration.', 'アクセス履歴や保存期間の詳細は本番設定・プライバシーポリシーに従います。', '접근 기록, 보관 기간 및 보안 조치는 실제 서비스 구성 안내를 따릅니다.', '存取記錄、保存期限與安全措施以實際部署說明為準。', '存取記錄、保存期限與安全措施以實際部署說明為準。'],

    // Agents actions / travel / home assistant demo items
    ['了解 ATLAS 智能体如何理解任务、拆解计划、展示状态，并在执行前等待确认。', 'See how ATLAS Agents interpret goals, structure steps, show live state, and pause for your confirmation.', 'ATLAS エージェントが目標を分解し、承認待ち状態で安全に進める仕組みを体験できます。', 'ATLAS 에이전트가 목표를 이해하고 계획을 세우며 실행 전 승인을 요청하는 과정을 살펴보세요.', '了解 ATLAS 智能體如何理解任務、拆解計劃、展示狀態，並在執行前等待確認。', '了解 ATLAS 智慧體如何理解任務、拆解計畫、展示狀態，並在執行前等待確認。'],
    ['了解智能体能力范围、权限条件与需要用户确认的操作边界。', 'Understand agent capability scope, permission preconditions, and approval guardrails.', 'エージェントの実行範囲、権限条件、承認が必要な操作境界を確認できます。', '에이전트 역량 범위, 권한 조건 및 사용자 승인이 필요한 경계를 확인하세요.', '了解智能體能力範圍、權限條件與需要用戶確認的操作邊界。', '了解智慧體能力範圍、權限條件與需要使用者確認的操作邊界。'],
    ['了解能力范围、确认方式与执行边界。', 'Understand capability scope, approval steps, and safety boundaries.', '機能範囲・承認方式・安全境界をご案内します。', '기능 범위, 확인 절차 및 실행 경계를 안내합니다.', '了解能力範圍、確認方式與執行邊界。', '了解能力範圍、確認方式與執行邊界。'],
    ['通过交互式示例了解 ATLAS 智能体的建议、用户确认与执行边界。', 'Interactive walkthrough of ATLAS Agent proposals, confirmation flows, and execution guardrails.', '対話型の例を通じてエージェントの提案・承認・実行境界を確認できます。', '인터랙티브 예시를 통해 ATLAS 에이전트 제안, 사용자 확인 및 실행 경계를 체험하세요.', '透過互動示例了解 ATLAS 智能體的建議、用戶確認與執行邊界。', '透過互動範例了解 ATLAS 智慧體的建議、使用者確認與執行邊界。'],
    ['从理解目标到生成计划，先展示过程，再由你决定是否继续。', 'From understanding goals to drafting plans — see the reasoning first, then decide whether to proceed.', '目標理解から計画立案までの過程を示し、続行するかをユーザーが判断します。', '목표 이해부터 계획 수립까지 과정을 먼저 투명하게 보여주고 사용자가 계속 여부를 결정합니다.', '從理解目標到生成計劃，先展示過程，再由你決定是否繼續。', '從理解目標到產生計畫，先展示過程，再由您決定是否繼續。'],
    ['先整理背景，再列出待确认事项。', 'Summarize background context first, then list items requiring confirmation.', '背景を整理してから確認事項を提示します。', '먼저 배경을 정리한 뒤 확인이 필요한 항목을 나열합니다.', '先整理背景，再列出待確認事項。', '先整理背景，再列出待確認事項。'],
    ['先检查建议内容与执行范围，再决定是否继续。', 'Inspect the proposed scope carefully before deciding whether to proceed.', '提案内容と実行範囲を確認してから続行をご判断ください。', '제안 내용과 실행 범위를 먼저 확인한 후 진행 여부를 결정하세요.', '先檢查建議內容與執行範圍，再決定是否繼續。', '先檢查建議內容與執行範圍，再決定是否繼續。'],
    ['先看重点', 'Highlights First', '重要ポイント', '핵심 먼저 보기', '先看重點', '先看重點'],
    ['准备产品评审清单', 'Prepare Product Review Checklist', '製品レビュー準備リスト', '제품 리뷰 체크리스트 준비', '準備產品評審清單', '準備產品評審清單'],
    ['核对新版用户流程，并整理待确认问题。', 'Audit the updated onboarding flow and collect open questions.', '新版ユーザーフローを確認し、要確認事項を整理しました。', '신규 사용자 흐름을 점검하고 확인이 필요한 질문을 정리합니다.', '核對新版用戶流程，並整理待確認問題。', '核對新版使用者流程，並整理待確認問題。'],
    ['评审时间', 'Review Time', 'レビュー日時', '리뷰 일시', '評審時間', '評審時間'],
    ['线上会议 · 协同评审', 'Online Meeting · Joint Review', 'オンライン会議 · 合同レビュー', '온라인 회의 · 합동 리뷰', '線上會議 · 協同評審', '線上會議 · 協同評審'],
    ['任务结构优化', 'Task Structure Optimization', 'タスク構造の最適化', '작업 구조 최적화', '任務結構優化', '任務結構優化'],
    ['可交互示例', 'Interactive Preview', '対話型プレビュー', '인터랙티브 예시', '可互動示例', '可互動範例'],
    ['演示范围', 'Scope Notice', '表示範囲', '안내 범위', '示範範圍', '示範範圍'],
    ['演示状态说明：', 'Preview Notice:', 'プレビュー注記：', '안내:', '示範狀態說明：', '示範狀態說明：'],
    ['演示体验 · 用户确认', 'Interactive Walkthrough · User Confirmation', 'ユーザー承認フロー体験', '사용자 승인 절차 체험', '互動體驗 · 用戶確認', '互動體驗 · 使用者確認'],
    ['选择如何处理此示例建议', 'Choose how to handle this proposal', 'この提案の処理方法を選択してください', '이 제안을 어떻게 처리할지 선택하세요', '選擇如何處理此建議', '選擇如何處理此建議'],
    ['等待你的选择。当前操作只更新此页面的演示状态。', 'Awaiting your choice. Preview actions update local view state only.', '選択待ちです（現在の画面状態のみ更新されます）。', '선택 대기 중입니다. 현재 작업은 화면 상태만 업데이트합니다.', '等待你的選擇。目前操作僅更新本頁預覽狀態。', '等待您的選擇。目前操作僅更新本頁預覽狀態。'],
    ['示例计划已确认。', 'Sample plan confirmed.', 'プランを確認しました。', '예시 계획이 확인되었습니다.', '示例計劃已確認。', '範例計畫已確認。'],
    ['示例计划暂不采用。', 'Sample plan deferred.', 'プランを保留しました。', '예시 계획이 보류되었습니다.', '示例計劃暫不採用。', '範例計畫暫不採用。'],
    ['这里只更新演示状态，没有创建任务或执行外部操作。', 'Only preview state was updated — no external commands or side effects were triggered.', '画面上の状態のみ更新され、外部操作は実行されていません。', '미리보기 상태만 변경되었으며 실제 외부 작업은 실행되지 않았습니다.', '此處僅更新預覽狀態，沒有建立任務或執行外部操作。', '此處僅更新預覽狀態，沒有建立任務或執行外部操作。'],
    ['等待用户确认', 'Awaiting User Approval', '承認待ち', '사용자 승인 대기', '等待用戶確認', '等待使用者確認'],
    ['拆解为计划', 'Decompose Plan', '計画へ分解', '계획으로 분해', '拆解為計劃', '拆解為計畫'],
    ['保存到演示', 'Save Locally', 'ローカル保存', '로컬 저장', '儲存至本機', '儲存至本機'],
    ['修改建议', 'Edit Proposal', '提案を編集', '제안 수정', '修改建議', '修改建議'],
    ['修改建议内容', 'Proposal Details', '提案内容の編集', '제안 내용 수정', '修改建議內容', '修改建議內容'],
    ['建议依据', 'Rationale', '提案の根拠', '제안 근거', '建議依據', '建議依據'],
    ['建议需由你检查和调整', 'Please review and tailor before proceeding', '内容を確認・調整のうえお進めください', '진행 전 내용을 검토하고 조정해 주세요', '建議須由你檢查及調整', '建議須由您檢查及調整'],
    ['依据本次提供的条件整理', 'Synthesized from provided inputs & active context', '指定された条件に基づき整理', '입력된 조건을 바탕으로 정리됨', '依據本次提供的條件整理', '依據本次提供的條件整理'],
    ['示例任务', 'Sample Task', 'サンプルタスク', '예시 작업', '示例任務', '範例任務'],
    ['示例日期', 'Sample Date', 'サンプル日付', '예시 날짜', '示例日期', '範例日期'],
    ['示例项目 · 需要用户确认', 'Project Proposal · Requires Approval', 'プロジェクト提案 · 要承認', '예시 프로젝트 · 승인 필요', '示例項目 · 需用戶確認', '範例專案 · 需使用者確認'],
    ['示例项目，与访谈记录、设计原则和日程安排相关。', 'Relates interview takeaways, product principles, and upcoming schedule.', '面談メモ・設計原則・予定を関連付けたプロジェクト例です。', '사용자 인터뷰, 디자인 원칙 및 일정과 연결된 프로젝트 예시입니다.', '關聯訪談記錄、設計原則與日程安排。', '關聯訪談記錄、設計原則與行事曆安排。'],
    ['示例关联：用户访谈摘录、项目目标与待确认事项。采取行动前，请核对资料来源。', 'Context sources: user interview notes, project goals, and pending questions. Verify sources before acting.', '関連ソース：インタビュー記録・目標・懸案事項。実行前に出典をご確認ください。', '연결 출처: 인터뷰 발췌, 목표 및 미결 사항. 실행 전 출처를 확인하세요.', '關聯來源：用戶訪談摘錄、項目目標與待確認事項，採取行動前請核對資料來源。', '關聯來源：使用者訪談摘錄、專案目標與待確認事項，採取行動前請核對資料來源。'],
    ['备注', 'Notes', 'メモ', '메모', '備註', '備註'],
    ['收集的内容', 'Captured Items', '収集済みアイテム', '수집된 항목', '收集的內容', '收集的內容'],
    ['查看个人知识库示例，了解个人资料、偏好、项目与关联信息如何组织。', 'Explore how ATLAS organizes personal profiles, preferences, projects, and linked context.', '個人情報・好み・プロジェクトの関連付け例をご覧いただけます。', '개인 정보, 선호도, 프로젝트 및 연결 정보가 어떻게 구조화되는지 살펴보세요.', '查看個人知識庫，了解個人資料、偏好、項目與關聯資訊如何組織。', '檢視個人知識庫，了解個人資料、偏好、專案與關聯資訊如何組織。'],
    ['记忆置信度为界面示意', 'Confidence scores reflect semantic certainty', '信頼度スコアは関連性の目安を示します', '신뢰도 점수는 의미적 연관도를 나타냅니다', '記憶置信度反映語義關聯度', '記憶信心度反映語意關聯度'],
    ['交互仅用于浏览示例关系，不会保存或修改账户资料。', 'Interactive graph browsing updates local view state without altering saved server profile unless synced.', 'グラフ閲覧操作のみではサーバーのプロフィールは変更されません。', '그래프 탐색 동작은 동기화 전까지 계정 프로필을 수정하지 않습니다.', '互動瀏覽不會在未授權時更改雲端帳戶資料。', '互動瀏覽不會在未授權時更改雲端帳戶資料。'],
    ['查看智能体运行记录的示例结构；页面内容不代表真实执行日志或统计。', 'Inspect structured Agent execution traces, safety checkpoints, and state transitions.', 'エージェントの実行履歴・チェックポイント構造を確認できます。', '에이전트 실행 기록 및 안전 체크포인트 구조를 살펴보세요.', '查看智能體運行記錄結構、安全檢查點與狀態轉移。', '檢視智慧體執行記錄結構、安全檢查點與狀態轉移。'],
    ['演示说明：以下资料和操作均为示例。当前页面只模拟状态变化，不会写入工作台、预订服务、发送邮件或调用外部操作。', 'Preview mode: sample actions below demonstrate state transitions without sending external emails or bookings.', 'プレビュー表示：外部メール送信や予約は行わず、画面上の承認フローを確認できます。', '미리보기 안내: 아래 예시는 실제 예약이나 이메일 전송 없이 승인 흐름을 보여줍니다.', '示例說明：下方操作僅模擬狀態變化，不會自動傳送外部電郵或執行預訂。', '範例說明：下方操作僅模擬狀態變化，不會自動傳送外部信件或執行預訂。'],
    ['演示中不会连接日历、发送邮件或修改任务。真实可执行操作取决于当前接入能力和权限。', 'Interactive walkthrough only — external actions depend on connected permissions and explicit confirmation.', '外部連携は接続設定と明示的な承認がある場合のみ実行されます。', '실제 외부 작업은 연결된 권한과 명시적 승인이 있을 때만 실행됩니다.', '真實可執行操作取決於目前接入能力與明確授權。', '真實可執行操作取決於目前介接能力與明確授權。'],
    ['日程接入需单独授权', 'Calendar access requires explicit authorization', 'カレンダー連携には別途認可が必要です', '캘린더 연동에는 별도 승인이 필요합니다', '行程存取須單獨授權', '行事曆存取須單獨授權'],
    ['演示页面不代表已连接邮件、日历、票务或支付服务。', 'Connectors remain isolated unless explicitly authorized in Settings.', 'メール・カレンダー・決済サービスは明示的な許可なしに接続されません。', '이메일, 캘린더 및 결제 서비스는 명시적 승인 없이 연결되지 않습니다.', '未明確授權前，電郵、日曆與支付服務均保持隔離。', '未明確授權前，信件、行事曆與付款服務均保持隔離。'],
    ['出行要求请以官方信息为准', 'Verify travel & entry requirements with official carriers', '渡航・運行情報は公式発表をご確認ください', '여행 및 출입국 요건은 공식 안내를 확인하세요', '出行要求請以官方資訊為準', '出行要求請以官方資訊為準'],
    ['本演示不提供实时价格', 'Live carrier pricing & availability depend on booking partners', 'リアルタイム料金検索は連携先 API に依存します', '실시간 요금 및 예약 가능 여부는 공식 제휴 채널 기준입니다', '請透過正式預訂夥伴確認即時價格', '請透過正式預訂夥伴確認即時價格'],
    ['价格信息', 'Fare & Cost Notes', '料金メモ', '요금 참고', '價格資訊', '價格資訊'],
    ['先列出目的地与时间', 'List destinations & dates first', '目的地と日程を先に整理', '목적지와 일정 먼저 정리', '先列出目的地與時間', '先列出目的地與時間'],
    ['整理候选地点供你筛选', 'Organize candidate spots for your review', '候補スポットを一覧化', '후보 장소 비교 목록 정리', '整理候選地點供你篩選', '整理候選地點供您篩選'],
    ['标出需要进一步核对的交通安排', 'Flag transit legs needing double-checking', '確認が必要な移動区間を強調表示', '추후 확인이 필요한 교통편 표시', '標出需要進一步核對的交通安排', '標出需要進一步核對的交通安排'],
    ['生成可调整的行程草案', 'Draft an adjustable itinerary', '調整可能な旅程ドラフトを生成', '조정 가능한 일정 초안 생성', '生成可調整的行程草案', '產生可調整的行程草案'],
    ['检查生成的行程草案', 'Review drafted itinerary', '生成された旅程案を確認', '생성된 일정 초안 검토', '檢查生成的行程草案', '檢查產生的行程草案'],
    ['✈️ 旅行规划 · 整理行程草案', '✈️ Travel Planner · Draft Itinerary', '✈️ 旅行プランナー · 旅程ドラフト', '✈️ 여행 플래너 · 일정 초안 정리', '✈️ 旅行規劃 · 整理行程草案', '✈️ 旅行規劃 · 整理行程草案'],
    ['旅行规划交互方向示例：整理目的地、日期和偏好，形成需要用户核对的计划草案。', 'Travel planning workflow: synthesize destination, dates, and preferences into a reviewable itinerary.', '目的地・日程・好みをまとめ、確認可能な旅程ドラフトを作成します。', '목적지, 날짜, 선호도를 정리해 검토 가능한 여행 일정 초안을 만듭니다.', '旅行規劃互動流程：整理目的地、日期與偏好，形成可供核對的計劃草案。', '旅行規劃互動流程：整理目的地、日期與偏好，形成可供核對的計畫草案。'],
    ['“帮我规划一个上海三日游” · “推荐北京周边周末游” · “去成都前要核对哪些事项”', '“Plan a 3-day trip to Tokyo” · “Weekend escape ideas” · “Checklist before flying to Kyoto”', '「東京3日間の旅を計画して」・「週末の小旅行」・「京都旅行前の確認リスト」', '“도쿄 3일 여행 계획 세워줘” · “주말 근교 여행 추천” · “교토 여행 전 체크리스트”', '「幫我規劃一個香港/澳門週末遊」·「東京三日遊建議」·「出行前核對事項」', '「幫我規劃一個京都三日遊」·「週末輕旅行推薦」·「出發前核對事項」'],
    ['“我想去上海”', '“3 days in Kyoto”', '「京都に 3日間行きたい」', '“교토로 3일 여행 가고 싶어”', '「我想去東京三日遊」', '「我想去京都三日遊」'],
    ['“计划停留三天”', '“Weekend getaway”', '「週末 2泊3日」', '“주말 2박 3일 일정”', '「計劃停留三天」', '「計畫停留三天」'],
    ['📧 邮件助手 · 生成会议纪要草稿', '📧 Mail Assistant · Draft Meeting Summary', '📧 メール支援 · 議事録ドラフト', '📧 이메일 어시스턴트 · 회의록 초안', '📧 電郵助手 · 生成會議紀要草稿', '📧 信件助手 · 產生會議紀要草稿'],
    ['📅 日程助手 · 建议可选会议时间', '📅 Schedule Assistant · Suggest Meeting Slots', '📅 予定支援 · 会議候補時間を提案', '📅 일정 어시스턴트 · 회의 시간 제안', '📅 日程助手 · 建議可選會議時間', '📅 行事曆助手 · 建議可選會議時間'],
    ['📊 信息整理助手 · 汇总项目资料', '📊 Research Synthesizer · Consolidate Docs', '📊 情報整理 · 資料サマリー作成', '📊 자료 정리 어시스턴트 · 문서 요약', '📊 資訊整理助手 · 匯總項目資料', '📊 資訊整理助手 · 彙整專案資料'],
    ['🔍 研究助手 · 整理竞品研究提纲', '🔍 Research Assistant · Competitive Brief', '🔍 リサーチ支援 · 競合調査アウトライン', '🔍 리서치 어시스턴트 · 경쟁 분석 개요', '🔍 研究助手 · 整理競品研究提綱', '🔍 研究助手 · 整理競品研究提綱'],
    ['📝 写作助手 · 整理文章提纲', '📝 Writing Assistant · Draft Outline', '📝 ライティング · 構成案を作成', '📝 글쓰기 어시스턴트 · 아웃라인 정리', '📝 寫作助手 · 整理文章提綱', '📝 寫作助手 · 整理文章大綱'],
    ['💡 创意助手 · 整理方案方向', '💡 Concept Partner · Brainstorm Angles', '💡 企画支援 · アイデア方向性を整理', '💡 아이디어 파트너 · 기획 방향 도출', '💡 創意助手 · 整理方案方向', '💡 創意助手 · 整理方案方向'],
    ['项目助理 · 演示任务', 'Project Assistant · Guided Task', 'プロジェクト支援 · タスク提案', '프로젝트 어시스턴트 · 작업 제안', '項目助理 · 引導任務', '專案助理 · 引導任務'],
    ['ATLAS 是围绕个人上下文、知识组织与行动协作构建的个人智能操作系统。我们希望技术不止回答问题，也能帮助你看清信息之间的联系与下一步。', 'ATLAS is a Personal Intelligence OS built around personal context, knowledge organization, and human-controlled action.', 'ATLAS は個人の文脈・知識整理・承認制アクションを統合したパーソナルインテリジェンス OS です。', 'ATLAS는 개인 맥락, 지식 정리, 제어 가능한 실행을 중심으로 구축된 개인 인텔리전스 OS입니다.', 'ATLAS 是圍繞個人脈絡、知識整理與行動協作構建的個人智能操作系統。', 'ATLAS 是圍繞個人脈絡、知識整理與行動協作構建的個人智慧作業系統。'],
    ['个人知识关联图', 'Personal Knowledge Graph', 'パーソナル知識グラフ', '개인 지식 연결 그래프', '個人知識關聯圖', '個人知識關聯圖'],
    ['真实产品中的任务或权限状态不会因这次演示而改变。', 'Account permissions and server tasks remain unchanged during local interactive previews.', 'プレビュー操作では実際のアカウント権限やサーバーデータは変更されません。', '미리보기 상호작용만으로는 계정 권한이나 서버 작업 상태가 변경되지 않습니다.', '僅互動預覽時不會變更帳戶權限或雲端任務狀態。', '僅互動預覽時不會變更帳戶權限或雲端任務狀態。'],
    ['已批准执行', 'Approved', '承認済み', '승인 실행됨', '已批准執行', '已核准執行'],
    ['同步状态', 'Sync Status', '同期ステータス', '동기화 상태', '同步狀態', '同步狀態'],
    ['增量游标 (seq)', 'Sync Cursor (seq)', '差分カーソル (seq)', '증분 커서 (seq)', '增量游標 (seq)', '增量游標 (seq)'],
    ['待上传队列', 'Pending Uploads', '送信待ちキュー', '업로드 대기열', '待上傳隊列', '待上傳佇列'],
    ['未解决冲突', 'Open Conflicts', '未解消の競合', '미해결 충돌', '未解決衝突', '未解決衝突'],
    ['立即增量同步', 'Sync Now', '今すぐ同期', '지금 증분 동기화', '立即增量同步', '立即增量同步'],
    ['重试待上传队列', 'Retry Pending Queue', '待機キューを再試行', '대기열 다시 시도', '重試待上傳隊列', '重試待上傳佇列'],
    ['尚未完成云端同步', 'Not synced with cloud yet', '未同期', '아직 클라우드 동기화 안 됨', '尚未完成雲端同步', '尚未完成雲端同步'],
    ['本机 (Web) 编辑', 'Local (Web) Draft', 'ローカル (Web) 編集', '로컬 (Web) 편집', '本機 (Web) 編輯', '本機 (Web) 編輯'],
    ['服务端权威版本', 'Authoritative Server Version', 'サーバー最新バージョン', '서버 최신 버전', '伺服器權威版本', '伺服器權威版本'],
    ['保留本机覆盖云端', 'Keep Local & Overwrite', 'ローカルを優先して上書き', '로컬 버전으로 덮어쓰기', '保留本機覆蓋雲端', '保留本機覆蓋雲端'],
    ['采用云端版本', 'Use Server Version', 'サーバー版を採用', '서버 버전 사용', '採用雲端版本', '採用雲端版本'],
    ['Offline capability boundary', 'Offline Capabilities', 'オフライン動作範囲', '오프라인 기능 경계', '離線能力邊界說明', '離線能力邊界說明'],
    ['离线能力边界说明', 'Offline Capabilities', 'オフライン動作範囲', '오프라인 기능 경계', '離線能力邊界說明', '離線能力邊界說明'],
    ['支持离线：查看缓存的工作台任务、项目、长期记忆与偏好设置，并可离线创建/编辑/删除（自动持久化入队列并幂等重放）。', 'Offline supported: view cached tasks, projects, memories, and preferences, and queue offline edits for idempotent replay.', 'オフライン対応：キャッシュ済みデータの閲覧および追加・編集・削除をキューに保存して自動再同期します。', '오프라인 지원: 캐시된 작업, 프로젝트, 기억, 설정을 조회하고 변경 사항을 대기열에 저장해 자동 재동기화합니다.', '支援離線：瀏覽快取任務、項目、長期記憶與偏好，並離線排隊等待自動冪等同步。', '支援離線：瀏覽快取任務、專案、長期記憶與偏好，並離線排隊等待自動冪等同步。'],
    ['需联网服务端：云端 AI 对话与智能体动作派发/审批执行（', 'Online required: cloud AI inference and Agent dispatch/approval endpoints (', 'オンライン必須：クラウド AI 対話およびエージェント承認実行（', '온라인 필요: 클라우드 AI 대화 및 에이전트 승인 실행 (', '需聯網伺服器端：雲端 AI 對話與智能體動作派發/審批執行（', '需聯網伺服器端：雲端 AI 對話與智慧體動作派發/審批執行（'],
    ['）依赖服务端鉴权与权限校验，离线时不可执行。', ') require server authentication and authorization checks.', '）はサーバー認証が必要です。', ')은 서버 인증 및 권한 확인이 필요합니다.', '）依賴伺服器端鑑權與權限校驗，離線時不可執行。', '）依賴伺服器端鑑權與權限校驗，離線時不可執行。'],
    ['批准并执行', 'Approve & Execute', '承認して実行', '승인 및 실행', '批准並執行', '核准並執行'],
    ['暂缓', 'Defer', '保留', '보류', '暫緩', '暫緩'],
    ['暂无智能体提议，在上方输入任意目标即可生成可审批计划。', 'No pending proposals yet. Enter a goal above to generate an approval-gated plan.', '保留中の提案はありません。上の入力欄から目標を指定して計画を生成できます。', '대기 중인 제안이 없습니다. 위 입력창에 목표를 입력해 승인용 계획을 생성하세요.', '暫無智能體提議，在上方輸入任意目標即可生成可審批計劃。', '暫無智慧體提議，於上方輸入任意目標即可產生可審批計畫。'],
    ['ATLAS PASS · 会员数字凭证', 'ATLAS PASS · Member Pass', 'ATLAS PASS · メンバーパス', 'ATLAS PASS · 멤버 패스', 'ATLAS PASS · 會員數字憑證', 'ATLAS PASS · 會員數位憑證'],
    ['核心目标是打通长期记忆、今日工作台与智能体动作确认闭环，消除静态页面割裂感。', 'Unifying long-term memory, daily workspace focus, and approval-gated Agent actions across platforms.', '長期記憶・ワークスペース・承認制エージェント操作を端末間でシームレスに統合します。', '장기 기억, 일일 워크스페이스 및 승인 기반 에이전트 작업을 크로스 플랫폼으로 연결합니다.', '核心目標是打通長期記憶、今日工作台與智能體動作確認閉環，消除靜態頁面割裂感。', '核心目標是打通長期記憶、今日工作台與智慧體動作確認閉環，消除靜態頁面割裂感。'],
    ['将访谈中高频出现的“希望直接在首页体验动态拆解”提炼为产品工作记忆。', 'Distilled top user interview insight into working memory for interactive onboarding flows.', 'インタビューで最も要望の多かった即時インタラクティブ体験を作業記憶へ集約しました。', '사용자 인터뷰에서 가장 많이 요청된 즉각적 인터랙티브 체험을 작업 기억에 반영했습니다.', '將訪談中高頻出現的體驗意見提煉為產品工作記憶。', '將訪談中高頻出現的體驗意見提煉為產品工作記憶。'],
    ['架构', 'Architecture', 'アーキテクチャ', '아키텍처', '架構', '架構'],
    ['设计', 'Design', 'デザイン', '디자인', '設計', '設計'],
    ['研发', 'Engineering', '開発', '엔지니어링', '研發', '研發'],
    ['沟通偏好', 'Communication', '対話スタイル', '커뮤니케이션 선호', '溝通偏好', '溝通偏好'],
    ['效率', 'Efficiency', '効率', '효율성', '效率', '效率'],
    ['工作流', 'Workflow', 'ワークフロー', '워크플로', '工作流', '工作流'],
    ['已完成', 'Done', '完了', '완료', '已完成', '已完成'],
    ['NEXT-GEN AGENT ARCHITECTURE · 对标 6 大开源智能体标准', 'NEXT-GEN AGENT ARCHITECTURE · Aligned With 6 Open Standards', 'NEXT-GEN AGENT ARCHITECTURE · 6つのオープン標準に準拠', 'NEXT-GEN AGENT ARCHITECTURE · 6대 오픈 표준 에이전트 규격', 'NEXT-GEN AGENT ARCHITECTURE · 對標 6 大開源智能體標準', 'NEXT-GEN AGENT ARCHITECTURE · 對標 6 大開源智慧體標準'],
    ['编排拓扑 · Skills (SKILL.md) · MCP 服务 · Lifecycle Hooks', 'Orchestration Topologies · Skills (SKILL.md) · MCP Servers · Lifecycle Hooks', 'オーケストレーション · Skills (SKILL.md) · MCP · ライフサイクルフック', '오케스트레이션 토폴로지 · Skills (SKILL.md) · MCP 서버 · 훅', '編排拓撲 · Skills (SKILL.md) · MCP 服務 · Lifecycle Hooks', '編排拓撲 · Skills (SKILL.md) · MCP 服務 · Lifecycle Hooks'],
    ['+ 新增自定义 SKILL.md', '+ New Custom SKILL.md', '+ カスタム SKILL.md 追加', '+ 커스텀 SKILL.md 추가', '+ 新增自訂 SKILL.md', '+ 新增自訂 SKILL.md'],
    ['导出全部 SKILL.md Bundle', 'Export All SKILL.md Bundles', 'SKILL.md 一括エクスポート', '전체 SKILL.md 번들 내보내기', '匯出全部 SKILL.md Bundle', '匯出全部 SKILL.md Bundle'],
    ['派发到审批队列 →', 'Dispatch to Approval Queue →', '承認キューへ送信 →', '승인 대기열에 전달 →', '派發到審批隊列 →', '派發到審批佇列 →'],
    ['+ 注册 MCP Bridge（零凭据持久化）', '+ Register MCP Bridge (Zero Secret Persistence)', '+ MCP Bridge 登録（シークレット不保存）', '+ MCP 브리지 등록 (자격 증명 미저장)', '+ 註冊 MCP Bridge（零憑證持久化）', '+ 註冊 MCP Bridge（零憑證持久化）'],
    ['标准化 SKILL.md 前置元数据与按需渐进加载，兼容自定义技能导入导出。', 'Standardized SKILL.md frontmatter and progressive loading with custom bundle import/export.', '標準化された SKILL.md メタデータと段階的読み込み・インポート/エクスポートに対応。', '표준 SKILL.md 프런트매터와 점진적 로딩, 커스텀 스킬 가져오기/내보내기를 지원합니다.', '標準化 SKILL.md 前置元資料與按需漸進載入，相容自訂技能匯入匯出。', '標準化 SKILL.md 前置中繼資料與按需漸進載入，相容自訂技能匯入匯出。'],
    ['统一工具、资源与提示模板契约，支持 Streamable HTTP 与本地 Stdio Bridge。', 'Unified tool, resource, and prompt contracts across Streamable HTTP and local Stdio bridges.', 'Streamable HTTP とローカル Stdio Bridge を統合する共通ツール契約。', 'Streamable HTTP 및 로컬 Stdio 브리지 전반에 걸친 통합 도구·리소스 계약.', '統一工具、資源與提示範本契約，支援 Streamable HTTP 與本地 Stdio Bridge。', '統一工具、資源與提示範本契約，支援 Streamable HTTP 與本機 Stdio Bridge。'],
    ['显式状态图与中断检查点（Human-in-the-loop Checkpoint），随时暂停审阅再恢复。', 'Explicit stateful graph with human-in-the-loop checkpoints to pause, review, and resume anytime.', '一時停止して人間のレビュー後に再開できる明示的ステートグラフ。', '언제든 일시정지 후 검토하고 재개할 수 있는 상태 그래프 및 체크포인트.', '顯式狀態圖與中斷檢查點，隨時暫停審閱再恢復。', '顯式狀態圖與中斷檢查點，隨時暫停審閱再恢復。'],
    ['轻量交接 Handoff 原语，让 Planner / Curator / Guardian 无缝移交对话控制权。', 'Lightweight Handoff primitives for seamless control transfer across Planner, Curator, and Guardian.', 'Planner・Curator・Guardian 間で制御をシームレスに引き継ぐハンドオフ設計。', 'Planner, Curator, Guardian 간 제어권을 매끄럽게 이양하는 경량 Handoff.', '輕量交接 Handoff 原語，讓 Planner / Curator / Guardian 無縫移交控制權。', '輕量交接 Handoff 原語，讓 Planner / Curator / Guardian 無縫移交控制權。'],
    ['Inspect → Plan → Diff → Verify 工程流与 Read-Only / Ask-First 安全权限梯度。', 'Inspect → Plan → Diff → Verify workflow paired with Read-Only & Ask-First safety boundaries.', 'Inspect → Plan → Diff → Verify の開発フローと段階的承認ガード。', 'Inspect → Plan → Diff → Verify 엔지니어링 흐름 및 읽기/승인 권한 계층.', 'Inspect → Plan → Diff → Verify 工程流與 Read-Only / Ask-First 安全權限梯度。', 'Inspect → Plan → Diff → Verify 工程流與 Read-Only / Ask-First 安全權限梯度。'],
    ['明确角色职责边界、记忆共享规范与阶段产出品结构化校验。', 'Explicit agent role scopes, shared memory contracts, and structured stage output verification.', '役割分担・記憶共有規約・成果物の構造化検証を明確に定義。', '명확한 역할 경계, 기억 공유 규약 및 단계별 산출물 구조화 검증.', '明確角色職責邊界、記憶共享規範與階段產出品結構化校驗。', '明確角色職責邊界、記憶共享規範與階段產出品結構化校驗。'],
    ['轻量敏捷模式，适合常规记忆检索、日历冲突排查与快速多工具协作。', 'Lightweight agile loop suited for memory search, schedule checks, and multi-tool runs.', '日常的な検索・スケジュール確認・複数ツール連携に適した軽量ループ。', '일상적인 기억 검색, 일정 충돌 점검 및 빠른 다중 도구 협업에 적합한 경량 루프.', '輕量敏捷模式，適合常規記憶檢索、日曆衝突排查與快速多工具協作。', '輕量敏捷模式，適合常規記憶檢索、行事曆衝突排查與快速多工具協作。'],
    ['先制定全局方案再进入写入确认阶段，天然隔离破坏性变更，支持逐项审阅。', 'Plans end-to-end changes before entering approval review, isolating destructive mutations safely.', '全体計画を立ててから承認フェーズへ進み、破壊的な変更を安全に隔離・レビューできます。', '전체 계획을 먼저 수립한 뒤 승인 검토 단계로 진입해 위험한 변경을 안전하게 격리합니다.', '先制定全局方案再進入寫入確認階段，天然隔離破壞性變更，支援逐項審閱。', '先制定全局方案再進入寫入確認階段，天然隔離破壞性變更，支援逐項審閱。'],
    ['主协调器按专长路由给 Planner、Curator 与 Guardian，分别处理日程、记忆与审批边界。', 'Routes specialized tasks to Planner (schedules), Curator (memory), and Guardian (approval gates).', 'Planner（予定）・Curator（記憶）・Guardian（承認境界）へ専門別にルーティングします。', '전담 역할에 따라 Planner(일정), Curator(기억), Guardian(승인 경계)에게 작업을 라우팅합니다.', '主協調器按專長路由予 Planner、Curator 與 Guardian，分別處理行程、記憶與審批邊界。', '主協調器依專長路由給 Planner、Curator 與 Guardian，分別處理行事曆、記憶與審批邊界。'],
    ['搭配 Max 推理深度使用，让生成者与批判者反复博弈消除幻觉与疏漏。', 'Pairs with Max depth for adversarial Generator-vs-Critic verification eliminating edge-case misses.', 'Max 推論深度と組み合わせて生成と批評を往復させ、見落としや幻覚を除去します。', 'Max 추론 깊이와 함께 생성기와 비평가의 교차 검증으로 환각과 누락을 제거합니다.', '搭配 Max 推理深度使用，讓生成者與批判者反覆博弈消除幻覺與疏漏。', '搭配 Max 推理深度使用，讓生成者與批判者反覆博弈消除幻覺與疏漏。'],
    ['Thought 推理意图', 'Thought: Infer Intent', 'Thought 意図推論', 'Thought 의도 추론', 'Thought 推理意圖', 'Thought 推理意圖'],
    ['Action 触发 MCP 工具', 'Action: Invoke MCP Tool', 'Action MCP ツール呼出', 'Action MCP 도구 호출', 'Action 觸發 MCP 工具', 'Action 觸發 MCP 工具'],
    ['Observation 检查结果', 'Observation: Inspect Result', 'Observation 結果検証', 'Observation 결과 점검', 'Observation 檢查結果', 'Observation 檢查結果'],
    ['Synthesize 产出回答', 'Synthesize Response', 'Synthesize 応答生成', 'Synthesize 응답 생성', 'Synthesize 產出回答', 'Synthesize 產出回答'],
    ['Inspecting 只读扫描', 'Inspecting (Read-Only)', 'Inspecting 読取検査', 'Inspecting 읽기 스캔', 'Inspecting 唯讀掃描', 'Inspecting 唯讀掃描'],
    ['Planning 拆解计划', 'Planning Roadmap', 'Planning 計画立案', 'Planning 계획 분해', 'Planning 拆解計劃', 'Planning 拆解計畫'],
    ['Pending Diff 确认队列', 'Pending Diff Queue', 'Pending Diff 承認待機', 'Pending Diff 승인 대기열', 'Pending Diff 確認隊列', 'Pending Diff 確認佇列'],
    ['Verified 回滚快照', 'Verified Snapshot', 'Verified スナップショット', 'Verified 롤백 스냅샷', 'Verified 回滾快照', 'Verified 回滾快照'],
    ['Supervisor 分析目标', 'Supervisor Analyzes Goal', 'Supervisor 目標解析', 'Supervisor 목표 분석', 'Supervisor 分析目標', 'Supervisor 分析目標'],
    ['Planner 排期任务', 'Planner Schedules Tasks', 'Planner タスク計画', 'Planner 작업 일정 수립', 'Planner 排期任務', 'Planner 排期任務'],
    ['Curator 关联知识', 'Curator Links Context', 'Curator 知識関連付け', 'Curator 지식 연결', 'Curator 關聯知識', 'Curator 關聯知識'],
    ['Guardian 合规把关', 'Guardian Policy Gate', 'Guardian 安全監査', 'Guardian 보안 정책 검토', 'Guardian 合規把關', 'Guardian 合規把關'],
    ['Generator 起草方案', 'Generator Drafts Plan', 'Generator 案の作成', 'Generator 초안 작성', 'Generator 起草方案', 'Generator 起草方案'],
    ['Critic 红队挑刺', 'Critic Adversarial Review', 'Critic レッドチーム検証', 'Critic 레드팀 검증', 'Critic 紅隊審查', 'Critic 紅隊審查'],
    ['Refine 闭环修正', 'Refine Loop Fix', 'Refine 反復修正', 'Refine 순환 보완', 'Refine 閉環修正', 'Refine 閉環修正'],
    ['Final Guardrail 放行', 'Final Guardrail Pass', 'Final Guardrail 承認', 'Final Guardrail 통과', 'Final Guardrail 放行', 'Final Guardrail 放行'],
    ['执行状态', 'Execution Status', '実行ステータス', '실행 상태', '執行狀態', '執行狀態']
  ];

  // Build O(1) lookup table + smart Zh-Hant regional converter fallback
  const exactMap = Object.create(null);
  for (let i = 0; i < ENTRIES.length; i += 1) {
    const row = ENTRIES[i];
    exactMap[row[0]] = row[targetIdx] != null ? row[targetIdx] : row[1];
  }

  // Regex rules for dynamic template strings containing variable IDs, numbers, dates, or inline values
  const PATTERNS = [
    [
      /^(\d{4})年(\d{1,2})月(\d{1,2})日$/,
      (m) => {
        if (locale === 'en') {
          const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
          return `${months[Number(m[2]) - 1] || m[2]} ${m[3]}, ${m[1]}`;
        }
        if (locale === 'ko') return `${m[1]}년 ${m[2]}월 ${m[3]}일`;
        return m[0];
      }
    ],
    [
      /^真实同步任务与项目（进行中 (\d+) · 已完成 (\d+) · 项目 (\d+)）$/,
      (m) => ({
        en: `Synced Tasks & Projects (Active ${m[1]} · Done ${m[2]} · Projects ${m[3]})`,
        ja: `同期済みタスク・プロジェクト（進行中 ${m[1]} · 完了 ${m[2]} · プロジェクト ${m[3]}）`,
        ko: `동기화된 작업 및 프로젝트 (진행 중 ${m[1]} · 완료 ${m[2]} · 프로젝트 ${m[3]})`,
        'zh-hk': `真實同步任務與項目（進行中 ${m[1]} · 已完成 ${m[2]} · 項目 ${m[3]}）`,
        'zh-tw': `真實同步任務與專案（進行中 ${m[1]} · 已完成 ${m[2]} · 專案 ${m[3]}）`
      }[locale])
    ],
    [
      /^待你确认 (\d+) 项 · 已批准执行 (\d+) 项$/,
      (m) => ({
        en: `${m[1]} Pending Your Approval · ${m[2]} Approved`,
        ja: `承認待ち ${m[1]} 件 · 承認済み ${m[2]} 件`,
        ko: `승인 대기 ${m[1]}건 · 승인 완료 ${m[2]}건`,
        'zh-hk': `待你確認 ${m[1]} 項 · 已批准執行 ${m[2]} 項`,
        'zh-tw': `待您確認 ${m[1]} 項 · 已核准執行 ${m[2]} 項`
      }[locale])
    ],
    [
      /^所属项目：(.+?) · 截止：(.+?) · 状态：(进行中|已完成)$/,
      (m) => {
        const proj = translateString(m[1]);
        const due = translateString(m[2]);
        const st = m[3] === '已完成'
          ? { en: 'Completed', ja: '完了', ko: '완료', 'zh-hk': '已完成', 'zh-tw': '已完成' }[locale]
          : { en: 'In Progress', ja: '進行中', ko: '진행 중', 'zh-hk': '進行中', 'zh-tw': '進行中' }[locale];
        return ({
          en: `Project: ${proj} · Due: ${due} · Status: ${st}`,
          ja: `プロジェクト：${proj} · 期限：${due} · 状態：${st}`,
          ko: `프로젝트: ${proj} · 마감: ${due} · 상태: ${st}`,
          'zh-hk': `所屬項目：${proj} · 截止：${due} · 狀態：${st}`,
          'zh-tw': `所屬專案：${proj} · 截止：${due} · 狀態：${st}`
        }[locale]);
      }
    ],
    [
      /^(.+?)\s+(周五 14:00|本周内|周五 11:00|本周|单次)(?:\s*·\s*(单次|本周))?$/,
      (m) => {
        const prefix = translateString(m[1]);
        const p2 = translateString(m[2]);
        const p3 = m[3] ? translateString(m[3]) : '';
        return p3 ? `${prefix} ${p2} · ${p3}` : `${prefix} ${p2}`;
      }
    ],
    [
      /^置信度 (\d+)%$/,
      (m) => ({
        en: `Confidence ${m[1]}%`,
        ja: `信頼度 ${m[1]}%`,
        ko: `신뢰도 ${m[1]}%`,
        'zh-hk': `置信度 ${m[1]}%`,
        'zh-tw': `信心度 ${m[1]}%`
      }[locale])
    ],
    [
      /^深专注舱 \((\d+)m · (柔和细雨|专注暖噪|静音)\)$/,
      (m) => {
        const sound = translateString(m[2]);
        return ({
          en: `Deep Focus Pod (${m[1]}m · ${sound})`,
          ja: `ディープフォーカス (${m[1]}m · ${sound})`,
          ko: `딥 포커스 (${m[1]}m · ${sound})`,
          'zh-hk': `深專注艙 (${m[1]}m · ${sound})`,
          'zh-tw': `深專注艙 (${m[1]}m · ${sound})`
        }[locale]);
      }
    ],
    [
      /^活跃任务 (\d+) 项 · 累计记忆 (\d+) 条$/,
      (m) => ({
        en: `${m[1]} Active Tasks · ${m[2]} Stored Memories`,
        ja: `アクティブタスク ${m[1]} 件 · 保存済みメモリ ${m[2]} 件`,
        ko: `활성 작업 ${m[1]}건 · 누적 기억 ${m[2]}건`,
        'zh-hk': `活躍任務 ${m[1]} 項 · 累計記憶 ${m[2]} 條`,
        'zh-tw': `活躍任務 ${m[1]} 項 · 累計記憶 ${m[2]} 筆`
      }[locale])
    ],
    [
      /^活跃任务 (\d+) 项$/,
      (m) => ({
        en: `${m[1]} Active Tasks`,
        ja: `アクティブタスク ${m[1]} 件`,
        ko: `활성 작업 ${m[1]}건`,
        'zh-hk': `活躍任務 ${m[1]} 項`,
        'zh-tw': `活躍任務 ${m[1]} 項`
      }[locale])
    ],
    [
      /^专注 (\d+) 分钟$/,
      (m) => ({
        en: `${m[1]} min Focus`,
        ja: `集中 ${m[1]} 分`,
        ko: `집중 ${m[1]}분`,
        'zh-hk': `專注 ${m[1]} 分鐘`,
        'zh-tw': `專注 ${m[1]} 分鐘`
      }[locale])
    ],
    [
      /^习惯打卡 (\d+) 次$/,
      (m) => ({
        en: `${m[1]} Habit Check-ins`,
        ja: `習慣記録 ${m[1]} 回`,
        ko: `습관 체크 ${m[1]}회`,
        'zh-hk': `習慣打卡 ${m[1]} 次`,
        'zh-tw': `習慣打卡 ${m[1]} 次`
      }[locale])
    ],
    [
      /^活跃 (\d+) 天$/,
      (m) => ({
        en: `${m[1]} Active Days`,
        ja: `アクティブ ${m[1]} 日`,
        ko: `활동 ${m[1]}일`,
        'zh-hk': `活躍 ${m[1]} 天`,
        'zh-tw': `活躍 ${m[1]} 天`
      }[locale])
    ],
    [
      /^连续 (\d+) 天$/,
      (m) => ({
        en: `${m[1]}-Day Streak`,
        ja: `連続 ${m[1]} 日`,
        ko: `연속 ${m[1]}일`,
        'zh-hk': `連續 ${m[1]} 天`,
        'zh-tw': `連續 ${m[1]} 天`
      }[locale])
    ],
    [
      /^Context X-Ray \(([^)]+)\) · 已挂载 (\d+) 条记忆与 (\d+) 项任务$/,
      (m) => ({
        en: `Context X-Ray (${m[1]}) · Mounted ${m[2]} Memories & ${m[3]} Tasks`,
        ja: `Context X-Ray (${m[1]}) · メモリ ${m[2]} 件・タスク ${m[3]} 件を接続`,
        ko: `Context X-Ray (${m[1]}) · 기억 ${m[2]}건·작업 ${m[3]}건 연결됨`,
        'zh-hk': `Context X-Ray (${m[1]}) · 已掛載 ${m[2]} 條記憶與 ${m[3]} 項任務`,
        'zh-tw': `Context X-Ray (${m[1]}) · 已掛載 ${m[2]} 筆記憶與 ${m[3]} 項任務`
      }[locale])
    ],
    [
      /^已连接记忆 (\d+) · 任务 (\d+)$/,
      (m) => ({
        en: `Linked Memories ${m[1]} · Tasks ${m[2]}`,
        ja: `連携メモリ ${m[1]} · タスク ${m[2]}`,
        ko: `연결된 기억 ${m[1]} · 작업 ${m[2]}`,
        'zh-hk': `已連接記憶 ${m[1]} · 任務 ${m[2]}`,
        'zh-tw': `已連接記憶 ${m[1]} · 任務 ${m[2]}`
      }[locale])
    ],
    [
      /^重新发送[（(](\d+)s[）)]$/,
      (m) => ({
        en: `Resend (${m[1]}s)`,
        ja: `再送 (${m[1]}s)`,
        ko: `재전송 (${m[1]}s)`,
        'zh-hk': `重新傳送 (${m[1]}s)`,
        'zh-tw': `重新傳送 (${m[1]}s)`
      }[locale])
    ],
    [
      /^人机验证异常[:：]\s*(.+)$/,
      (m) => ({
        en: `Turnstile verification check: ${m[1]}`,
        ja: `人間認証エラー：${m[1]}`,
        ko: `보안 인증 확인: ${m[1]}`,
        'zh-hk': `人機驗證異常：${m[1]}`,
        'zh-tw': `人機驗證異常：${m[1]}`
      }[locale])
    ],
    [
      /^#(?!\s)([\s\S]+)$/,
      (m) => {
        const inner = translateString(m[1]);
        return inner !== m[1] ? `#${inner}` : m[0];
      }
    ],
    [
      /^(周五 14:00|本周内|已完成|本周五|周五 11:00|本周)\s*·\s*(.+)$/,
      (m) => `${translateString(m[1])} · ${translateString(m[2])}`
    ],
    [
      /^(编排拓扑|Skills 目录|MCP 服务器|安全 Hooks)\s*\((\d+)\)$/,
      (m) => {
        const map = {
          '编排拓扑': { en: 'Topologies', ja: 'トポロジー', ko: '토폴로지', 'zh-hk': '編排拓撲', 'zh-tw': '編排拓撲' },
          'Skills 目录': { en: 'Skills Catalog', ja: 'Skills 一覧', ko: 'Skills 카탈로그', 'zh-hk': 'Skills 目錄', 'zh-tw': 'Skills 目錄' },
          'MCP 服务器': { en: 'MCP Servers', ja: 'MCP サーバー', ko: 'MCP 서버', 'zh-hk': 'MCP 伺服器', 'zh-tw': 'MCP 伺服器' },
          '安全 Hooks': { en: 'Safety Hooks', ja: '安全フック', ko: '보안 Hooks', 'zh-hk': '安全 Hooks', 'zh-tw': '安全 Hooks' }
        };
        const label = (map[m[1]] && map[m[1]][locale]) || m[1];
        return `${label} (${m[2]})`;
      }
    ],
    [
      /^当前激活拓扑：(.+?)\s*\(([^)]+)\)$/,
      (m) => ({
        en: `Active Topology: ${translateString(m[1])} (${m[2]})`,
        ja: `現在のアクティブトポロジー：${translateString(m[1])} (${m[2]})`,
        ko: `현재 활성 토폴로지: ${translateString(m[1])} (${m[2]})`,
        'zh-hk': `目前啟用拓撲：${translateString(m[1])} (${m[2]})`,
        'zh-tw': `目前啟用拓撲：${translateString(m[1])} (${m[2]})`
      }[locale])
    ],
    [
      /^SKILL\.md 规范预览\s*\(([^)]+)\)$/,
      (m) => ({
        en: `SKILL.md Spec Preview (${m[1]})`,
        ja: `SKILL.md 仕様プレビュー (${m[1]})`,
        ko: `SKILL.md 규격 미리보기 (${m[1]})`,
        'zh-hk': `SKILL.md 規範預覽 (${m[1]})`,
        'zh-tw': `SKILL.md 規範預覽 (${m[1]})`
      }[locale])
    ],
    [
      /^主理：(.+?)\s*·\s*(.+)$/,
      (m) => ({
        en: `Owner: ${m[1]} · ${translateString(m[2])}`,
        ja: `担当：${m[1]} · ${translateString(m[2])}`,
        ko: `담당: ${m[1]} · ${translateString(m[2])}`,
        'zh-hk': `主理：${m[1]} · ${translateString(m[2])}`,
        'zh-tw': `主理：${m[1]} · ${translateString(m[2])}`
      }[locale])
    ],
    [
      /^Step (\d+):\s*(.+)$/,
      (m) => `Step ${m[1]}: ${translateString(m[2])}`
    ]
  ];

  function translateString(raw) {
    if (typeof raw !== 'string' || !raw) return raw;
    const trimmed = raw.trim();
    if (!trimmed) return raw;
    let out = exactMap[trimmed];
    if (out === undefined) {
      const squashed = trimmed.replace(/\s+/g, ' ');
      out = exactMap[squashed];
    }
    if (out === undefined) {
      for (let i = 0; i < PATTERNS.length; i += 1) {
        const match = trimmed.match(PATTERNS[i][0]);
        if (match) {
          out = PATTERNS[i][1](match);
          break;
        }
      }
    }
    if (out === undefined) return raw;
    const lead = raw.match(/^\s*/)[0];
    const trail = raw.match(/\s*$/)[0];
    return `${lead}${out}${trail}`;
  }

  let isApplying = false;

  function applyTranslations(root) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    if (!scope || isApplying) return;
    isApplying = true;
    try {
      if (scope === document) {
        if (document.title) {
          const nextTitle = translateString(document.title);
          if (nextTitle !== document.title) document.title = nextTitle;
        }
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc) {
          const content = metaDesc.getAttribute('content');
          if (content) {
            const nextDesc = translateString(content);
            if (nextDesc !== content) metaDesc.setAttribute('content', nextDesc);
          }
        }
      }

      const walkerRoot = scope === document ? document.body : scope;
      if (walkerRoot) {
        const walker = document.createTreeWalker(walkerRoot, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const parent = node.parentElement;
          if (!parent) continue;
          const tag = parent.tagName;
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'CODE' || tag === 'PRE') {
            continue;
          }
          if (node._atlasAppliedLang === locale && node._atlasLastOut === node.nodeValue) {
            continue;
          }
          const orig = node.nodeValue;
          const next = translateString(orig);
          if (next !== orig) {
            node.nodeValue = next;
          }
          node._atlasAppliedLang = locale;
          node._atlasLastOut = node.nodeValue;
        }

        const attrList = ['placeholder', 'title', 'aria-label', 'alt', 'data-prompt', 'data-loading-label'];
        const elements = scope.querySelectorAll ? [scope, ...scope.querySelectorAll('*')] : [];
        for (let i = 0; i < elements.length; i += 1) {
          const el = elements[i];
          if (!el || typeof el.getAttribute !== 'function') continue;
          if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
          for (let j = 0; j < attrList.length; j += 1) {
            const attr = attrList[j];
            const val = el.getAttribute(attr);
            if (!val) continue;
            const translated = translateString(val);
            if (translated !== val) {
              el.setAttribute(attr, translated);
            }
          }
        }
      }
    } finally {
      isApplying = false;
    }
  }

  // Initial synchronous + post-DOMContentLoaded translation pass + lightweight MutationObserver
  let rafScheduled = false;
  let pendingRoots = new Set();

  function scheduleApply(target) {
    if (target) pendingRoots.add(target);
    if (rafScheduled) return;
    rafScheduled = true;
    const raf = window.requestAnimationFrame || ((fn) => window.setTimeout(fn, 16));
    raf(() => {
      rafScheduled = false;
      const targets = Array.from(pendingRoots);
      pendingRoots.clear();
      if (targets.length === 0) {
        applyTranslations(document);
        return;
      }
      for (let i = 0; i < targets.length; i += 1) {
        applyTranslations(targets[i]);
      }
    });
  }

  function startObserver() {
    applyTranslations(document);
    if (typeof window.MutationObserver !== 'function' || !document.body) return;
    const observer = new window.MutationObserver((mutations) => {
      if (isApplying) return;
      for (let i = 0; i < mutations.length; i += 1) {
        const m = mutations[i];
        if (m.type === 'childList' && m.addedNodes.length) {
          for (let k = 0; k < m.addedNodes.length; k += 1) {
            const added = m.addedNodes[k];
            if (added.nodeType === 1) scheduleApply(added);
            else if (added.nodeType === 3 && added.parentElement) scheduleApply(added.parentElement);
          }
        } else if (m.type === 'characterData' && m.target.parentElement) {
          scheduleApply(m.target.parentElement);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startObserver);
  } else {
    startObserver();
  }

  window.ATLAS_I18N = {
    locale,
    t: translateString,
    apply: applyTranslations
  };
})(window, document);
