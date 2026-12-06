/**
 * ATLAS 2.0 Interactive Google-Style Showcase & App-Spec Catalog
 * Powers index.html, product.html, and pricing.html interactive widgets.
 */
(function () {
  'use strict';

  const ATLAS_MODELS = [
    {
      id: 'atlas-astryv',
      name: 'Atlas Astryv',
      tagline: '轻量极速 · Apple Silicon MLX',
      logo: 'assets/img/atlas-astryv-logo.png',
      runtime: 'Apple Silicon 端侧高速引擎 · 零联网延迟',
      context: '128K',
      latency: '~0.4s',
      maxReasoning: 'high',
      maxReasoningLabel: 'High (高)',
      speed: 100,
      reasoning: 58,
      synthesis: 55,
      quotaCost: '0 云端 Token（端侧免费）',
      tags: ['即时问答', '摘要翻译', '收集箱分诊', '轻量代码'],
      desc: '为 iPhone / Mac Apple Silicon 芯片深度优化的端侧轻量极速模型，0 云端流量、零等待响应日常速记与信息分诊。',
      samplePrompt: '将刚才 4 条碎片语音整理为今天可执行的行动清单',
      sampleTrace: [
        '[MLX Local] 载入端侧高速量化权重（内存常驻）',
        '[NLEmbedding] 检索近 24h 记忆碎片 · 0ms 网络往返',
        '生成结构化优先级任务 3 项，自动附带估计耗时'
      ]
    },
    {
      id: 'atlas-kerovi',
      name: 'Atlas Kerovi',
      tagline: '专业推理 · 工程均衡首选',
      logo: 'assets/img/atlas-kerovi-logo.png',
      runtime: 'Apple Silicon 端侧专业引擎 · 结构化工程推理',
      context: '256K',
      latency: '~0.9s',
      maxReasoning: 'extra',
      maxReasoningLabel: 'Extra (极高)',
      speed: 82,
      reasoning: 76,
      synthesis: 74,
      quotaCost: '0 云端 Token（端侧免费）',
      tags: ['工程开发', '逻辑拆解', '调试排错', '结构化规划'],
      desc: '兼具高速吞吐与代码工程级逻辑链的专业推理模型，256K 上下文覆盖整套工程模块与技术文档分析。',
      samplePrompt: '审查 SyncEngine 冲突合并逻辑并指出潜在并发竞态',
      sampleTrace: [
        '[MLX Local Pro] 开启 Extra 深度链式验证',
        '[Work/Code Mode] 扫描 SwiftUI Actor 隔离边界与 #syncSeq 游标',
        '输出 2 处幂等重试修复 Diff 与回滚快照点'
      ]
    },
    {
      id: 'atlas-velqor',
      name: 'Atlas Velqor',
      tagline: '深度智能 · 长文档与跨源综合',
      logo: 'assets/img/atlas-velqor-logo.png',
      runtime: 'ATLAS 云端深度智能集群 · 跨文档长程综合',
      context: '512K',
      latency: '~1.8s',
      maxReasoning: 'ultra',
      maxReasoningLabel: 'Ultra (超强)',
      speed: 62,
      reasoning: 90,
      synthesis: 92,
      quotaCost: '计入云端 Token 配额（Pro 起畅享）',
      tags: ['深度调研', '跨文件分析', '方案撰写', '知识综合'],
      desc: '面向长文档精读（最高 40 页 PDF + Vision OCR）、跨项目综合分析与高可读性执行方案打造的深度推理引擎。',
      samplePrompt: '综合 3 份竞品 PDF 报告与我的历史笔记，输出 Q3 产品路线对比',
      sampleTrace: [
        '[ATLAS Cloud Deep] 注入 512K 上下文 · 启用 Ultra 多跳交叉检索',
        '[PDFKit + Vision OCR] 对齐 40 页图文表格数据与记忆星图实体',
        '输出带来源引用的战略对比矩阵与 4 项可执行里程碑'
      ]
    },
    {
      id: 'atlas-orvynt',
      name: 'Atlas Orvynt',
      tagline: '旗舰智能 · 1M 上下文多智能体总控',
      logo: 'assets/img/atlas-orvynt-logo.png',
      runtime: 'ATLAS 云端旗舰智能核心 · 超长上下文架构推演',
      context: '1M',
      latency: '~2.6s',
      maxReasoning: 'max',
      maxReasoningLabel: 'Max (极限)',
      speed: 54,
      reasoning: 100,
      synthesis: 100,
      quotaCost: 'VIP 高优先级通道（Max / Ultra / Enterprise 解锁 Max 深度）',
      tags: ['旗舰架构', '红队审计', '多智能体编排', '科研推演'],
      desc: 'ATLAS 旗舰模型，支持完整 1M 上下文与最高 Max 级红队反思推演，专为多智能体编排、架构审计与复杂研究设计。',
      samplePrompt: '/architect 设计跨 iOS / macOS / Web 的离线优先协同同步架构并红队审查',
      sampleTrace: [
        '[Supervisor + Evaluator-Critic] 启动 1M 上下文与 Max 深度红队模式',
        '[Lifecycle Hooks] PreDispatch 配额校验 · PreToolUse Secret 脱敏',
        '完成三阶段状态机设计、边界压测清单与回滚保障方案'
      ]
    }
  ];

  const REASONING_LEVELS = [
    { id: 'fast', label: 'Fast · 极速', budget: '低延迟直出', note: '毫秒级触发，适合 /triage 速记整理与即时改写。', minTier: 'Free' },
    { id: 'medium', label: 'Medium · 均衡', budget: '轻量校验链', note: '速度与条理兼顾，日常对话、日程排期与常规任务拆解默认档。', minTier: 'Free' },
    { id: 'high', label: 'High · 高', budget: '多步逻辑推理', note: '显著提升代码、表格及多条件约束任务的准确度。', minTier: 'Free (Astryv 上限)' },
    { id: 'extra', label: 'Extra · 极高', budget: '工程级验证', note: 'Plus 起解锁，适合跨文件调试与结构化长方案推演。', minTier: 'Plus (Kerovi 上限)' },
    { id: 'ultra', label: 'Ultra · 超强', budget: '深度交叉综合', note: 'Pro 起解锁，适合跨文档调研、长期记忆关联分析与复杂规划。', minTier: 'Pro (Velqor 上限)' },
    { id: 'max', label: 'Max · 极限', budget: '旗舰红队与全局审计', note: 'Max / Ultra / Enterprise 专属 + Atlas Orvynt，执行 Evaluator-Critic 多轮自检。', minTier: 'Max / Orvynt' }
  ];

  const STAGE_TABS = {
    models: {
      kicker: 'FOUR-TIER MODEL MATRIX & 6-LEVEL REASONING',
      title: '四款自研专属模型，兼顾端侧零延迟与 1M 旗舰深思',
      desc: '在 ATLAS 中，模型选择与推理强度解耦。轻量化任务交给本机 Apple Silicon MLX 驱动的 Astryv 与 Kerovi（零联网、不消耗云端 Token），复杂综合与多智能体红队审计无缝路由至 Velqor（512K）与 Orvynt（1M）。',
      bullets: [
        '4 款专属模型：Astryv (128K) · Kerovi (256K) · Velqor (512K) · Orvynt (1M)',
        '6 档推理深度光谱滑块：Fast / Medium / High / Extra / Ultra / Max',
        '10 大 AI 渠道自由切换：内置 Apple Silicon 与 ATLAS 模型 + DeepSeek / OpenAI / Claude / Gemini / Kimi / 豆包 / 智谱 GLM / Qwen BYOK'
      ],
      ctaLabel: '立即在 Ask 工作台切换模型',
      ctaHref: 'ask.html',
      windowTitle: 'AtlasModelExperience · 实时路由器',
      windowBadge: '0 云端密钥开箱可用',
      previewCode: `// AtlasModelSettings.swift · 智能混合路由示例
router.select(task: "审计多端增量同步状态机")
├─ 本地轻量候选: atlas-kerovi (Apple Silicon MLX · 256K · 0 Cloud Token)
├─ 深度推演路由: atlas-orvynt (ATLAS Flagship Engine · 1M · Reasoning: Max)
└─ 安全守卫 PreToolUse: 自动脱敏 Bearer / API Key / Private Token`
    },
    workmode: {
      kicker: 'WORK / CODE ENGINEERING MODE & 6 PERSONAS',
      title: '内置工程级 Work 模式，Plan 清晰、Diff 可审、变更可回滚',
      desc: '将聊天框直接升级为可控的执行工作区。支持 6 种专家角色人格与多阶段 Codex 工作流引擎，每一次文件变更先进入审阅队列，完全由你拍板生效。',
      bullets: [
        '多阶段状态机：Inspecting → Planning → Clarification → Applying → Verified',
        '3 级审批策略：Read-Only 只读分析 / Ask First 确认后写入 / Auto Apply 自动化流',
        '6 大专业角色（通用助理 / 代码审查 / 架构设计 / 表达精炼 / 双语互译 / 行动拆解）与 Context X-Ray 上下文透视'
      ],
      ctaLabel: '体验 Ask 工程模式',
      ctaHref: 'ask.html',
      windowTitle: 'CodexWorkflowEngine · Work Mode',
      windowBadge: 'Approval: Ask First',
      previewCode: `[Stage 1 · Inspecting] 读取目标模块与相关 Memory Vault 上下文
[Stage 2 · Planning]   拆解 3 步变更方案，估算风险等级：Low
[Stage 3 · Diff Queue] PendingFileChange #18 · SyncEngine.swift (+42 / -11)
  ✓ Git 快照已建立 · 一键确认写入或一键回滚到修改前状态`
    },
    skills: {
      kicker: 'SKILLS (SKILL.MD) · MCP SERVERS · LIFECYCLE HOOKS',
      title: '对标 Anthropic Agent Skills 与 MCP 的开放智能体架构',
      desc: '告别单一黑盒问答。ATLAS 智能体核心由 4 种编排拓扑、8 个内置 SKILL.md、6 类安全 MCP 服务器以及 5 条确定性生命周期 Hook 组成，透明且可自定义扩展。',
      bullets: [
        '4 种编排拓扑：ReAct 工具循环 · Plan & Verify · Supervisor 分发 · Evaluator-Critic 互评',
        '8 个内置斜杠技能：/triage /review /research /architect /distill /audit /brief /handoff，支持导入/导出 SKILL.md',
        '6 大 MCP 服务（Workspace / Memory Vault / GitHub Read-Only / Sequential Thinking / Web Fetch / Guardian Policy）与自定义 HTTP/Stdio Bridge'
      ],
      ctaLabel: '进入 Agents 生态控制台',
      ctaHref: 'agents.html',
      windowTitle: 'AtlasAgentArchitectureService · 编排总览',
      windowBadge: '4 Topologies · 8 Skills · 6 MCP',
      previewCode: `> /audit 检视上周任务完成率与记忆冲突，并触发 Morning Brief
[PreDispatch Hook]  校验配额与模型上限 · Ceiling OK
[Supervisor]        分派 Planner + Curator + Guardian 并行协作
[MCP: MemoryVault]  NLEmbedding 余弦相似度去重完成 (2 条合并建议)
[Guardian Policy]   待审批外部 Webhook 已排队至 Approval Queue`
    },
    focus: {
      kicker: 'ORBITAL WORKSPACE · INSIGHTS TELEMETRY · DEEP FOCUS',
      title: '90 天节律热力图、实时算力洞察与沉浸白噪音专注舱',
      desc: 'Workspace 不只是待办清单。它把 90 天专注热力图、真实 API 延迟与 Token 统计、习惯连续打卡和 Web Audio / AVAudioEngine 沉浸声景融于一体。',
      bullets: [
        'Insights 真实遥测：按模型分布统计 Token 消耗、平均延迟、调用成功率并支持 CSV 一键导出',
        'Deep Focus 专注模式：15/25/45/60 分钟计时器 + 子任务检查清单 + 柔和细雨 / 专注暖噪白噪音',
        '全生命周期管理：90 天 Activity Heatmap、Habit 打卡连击、Morning Brief 每日晨报一键归档至记忆库'
      ],
      ctaLabel: '前往 Workspace 体验专注与热力图',
      ctaHref: 'home.html',
      windowTitle: 'AtlasInsights + AtlasFocusEngine · 实时遥测',
      windowBadge: 'Heatmap · Telemetry · Audio',
      previewCode: `25:00 Focus Session 完成 · 声景: Soft Rain (柔和细雨)
├─ 今日专注累计: +25 min · 连续打卡 Streak: 14 Days
├─ Insights Telemetry: 平均响应 0.84s · 端侧零消耗占比 68%
└─ AtlasOS Sync: 90 天热力图已实时点亮 · syncSeq #1428`
    },
    life: {
      kicker: 'VISION OCR · MEETING NOTES · 11-MODULE LIFE OS',
      title: '40 页 PDF 与 Vision OCR 解析、语音会议纪要与全景生活中心',
      desc: '把散落的非结构化资料秒变可执行的知识。支持长达 40 页 PDF 图文提取、扫描件 OCR 识别、音频会议转录生成带行动建议的纪要，与 11 个原生子视图无缝打通。',
      bullets: [
        '文档解析与 OCR：PDFKit（至多 40 页）+ Apple Vision 图文识别 + Share Extension 一键抓取分享内容',
        '会议纪要工作流：SFSpeechRecognizer 语音转录 → 结构化 Markdown 摘要 → 自动投递 AgentProposal 行动项',
        '11 合一生活矩阵：任务看板/列表 · 日历 · 统一时间线 · 项目 · 习惯 · 行程 · 收件箱 · 文档 · 归档'
      ],
      ctaLabel: '浏览 11 维生活管理中心',
      ctaHref: 'life.html',
      windowTitle: 'LifeSpace + DocumentParser + MeetingNoteService',
      windowBadge: '40p PDF · OCR · Speech-to-Task',
      previewCode: `[PDFKit + Vision OCR] 已解析 "Q4产品发布会资料.pdf" (32 页)
[MeetingNoteService] 转录 18 分钟语音纪要 → 生成 4 项可执行任务草案
  1. [Propose Task] 周五前确认视觉主稿与定价矩阵 (截止: 本周五 18:00)
  2. [Memory Link]  自动关联项目 "ATLAS 2.0 发布" 知识图谱节点`
    }
  };

  const PRICING_TIERS = [
    {
      id: 'free',
      name: 'Free',
      tagline: '轻度个人助手与体验端侧隐私 AI',
      badge: '',
      monthlyCNY: '¥0',
      annualCNY: '¥0',
      monthlyUSD: '$0',
      annualUSD: '$0',
      tokens: '1M Tokens / 月',
      chats: '150 次对话 / 月',
      agents: '30 次 Agent 调度 / 月',
      reasoning: '最高 High (高)',
      memoryLimit: '500 条记忆 · 120 份文档',
      ocrLimit: '30 次 OCR/语音/日 · 3 台设备',
      extras: '端侧 Apple Silicon & BYOK 零云端消耗',
      highlights: [
        'Apple Silicon 本机推理 & 4 模型体验',
        '每月 1M 云端 Token（免费即享高质量回答）',
        '最多 3 台设备实时增量同步'
      ]
    },
    {
      id: 'plus',
      name: 'Plus',
      tagline: '高频生产力与全能效率工具',
      badge: '',
      monthlyCNY: '¥29',
      annualCNY: '¥298',
      monthlyUSD: '$4.99',
      annualUSD: '$49.99',
      tokens: '8M Tokens / 月',
      chats: '1,000 次对话 / 月',
      agents: '180 次 Agent 调度 / 月',
      reasoning: '最高 Extra (极高)',
      memoryLimit: '5,000 条记忆 · 1,200 份文档',
      ocrLimit: '200 次 OCR/语音/日 · 6 台设备',
      extras: '解锁 Work 工程模式与语音/OCR 解析',
      highlights: [
        '8M 云端 Token + 180 次 Agent 自动任务',
        '解锁 Extra 级工程推理与 Work 代码 diff 模式',
        '开放语音会议纪要与每日 200 次视觉 OCR'
      ]
    },
    {
      id: 'pro',
      name: 'Pro',
      tagline: '全栈个人智能中枢（推荐首选）',
      badge: '最受欢迎',
      featured: true,
      monthlyCNY: '¥79',
      annualCNY: '¥798',
      monthlyUSD: '$11.99',
      annualUSD: '$119.99',
      tokens: '30M Tokens / 月',
      chats: '4,000 次对话 / 月',
      agents: '800 次 Agent 调度 / 月',
      reasoning: '最高 Ultra (超强)',
      memoryLimit: '25,000 条记忆 · 6,000 份文档',
      ocrLimit: '无限 OCR/语音 · 15 台设备',
      extras: '完整 Work 模式 · 自动化简报 · 外部连接器',
      highlights: [
        '30M 云端 Token + 解锁 Ultra 超强长程推演',
        '每日晨报自动生成 + GitHub / Webhook 连接器',
        '无限 OCR 识别、语音转录与 15 台设备全量同步'
      ]
    },
    {
      id: 'pro_plus',
      name: 'Pro+',
      tagline: '重度开发者、设计师与创作者',
      badge: '3.3x Pro 算力',
      monthlyCNY: '¥169',
      annualCNY: '¥1,698',
      monthlyUSD: '$24.99',
      annualUSD: '$249.99',
      tokens: '100M Tokens / 月',
      chats: '12,000 次对话 / 月',
      agents: '3,000 次 Agent 调度 / 月',
      reasoning: '最高 Ultra (超强)',
      memoryLimit: '100,000 条记忆 · 30,000 份文档',
      ocrLimit: '无限 OCR/语音 · 无限设备',
      extras: '大规模知识库检索与高并发智能体队列',
      highlights: [
        '100M 月度 Token 池（3.3 倍于 Pro）',
        '3,000 次自主 Agent 执行与跨设备无限制接入',
        '100,000 条知识星图实体容量'
      ]
    },
    {
      id: 'max',
      name: 'Max',
      tagline: '研究专家与大型复杂工程工作流',
      badge: '解锁 Max 推理',
      monthlyCNY: '¥499',
      annualCNY: '¥4,998',
      monthlyUSD: '$69.99',
      annualUSD: '$699.99',
      tokens: '300M Tokens / 月',
      chats: '40,000 次对话 / 月',
      agents: '10,000 次 Agent 调度 / 月',
      reasoning: '最高 Max (极限)',
      memoryLimit: '无限记忆 · 无限文档',
      ocrLimit: '无限 OCR/语音 · 无限设备',
      extras: '解锁 Pro Studio 多维红队研判与并行编排',
      highlights: [
        '完整解锁 Max 级深度推演与 Atlas Orvynt (1M)',
        'Pro Studio：多智能体并行编排与红队反思验证',
        '无限记忆条数、无限文档与高优先级并发队列'
      ]
    },
    {
      id: 'ultra',
      name: 'Ultra',
      tagline: '前沿探索者 · VIP 独占高速算力',
      badge: '旗舰十亿 · VIP',
      monthlyCNY: '¥1,099',
      annualCNY: '¥10,988',
      monthlyUSD: '$159.99',
      annualUSD: '$1,599.99',
      tokens: '十亿 (1,000M) Tokens / 月',
      chats: '150,000 次对话 / 月',
      agents: '30,000 次 Agent 调度 / 月',
      reasoning: '最高 Max (VIP 通道)',
      memoryLimit: '无限记忆 · 无限文档',
      ocrLimit: '无限 OCR/语音 · 无限设备',
      extras: 'VIP Compute Lane 独占算力 + 1v1 技术顾问',
      highlights: [
        '每月十亿 (1,000M) Token 旗舰配额 + VIP 低延迟通道',
        '30,000 次高并发 Agent 工作流与长上下文科研支持',
        '优先体验内测模型与专属 1v1 客户成功支持'
      ]
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      tagline: '企业组织协作 · 私有部署与审计合规模板',
      badge: '组织合作',
      monthlyCNY: '¥2,999 起',
      annualCNY: '¥29,988 起',
      monthlyUSD: '$399.99+',
      annualUSD: '$3,999.99+',
      tokens: '三十亿+ 组织共享池 / 月',
      chats: '500,000+ 对话 / 月',
      agents: '100,000+ Agent 执行 / 月',
      reasoning: '最高 Max + 组织自定义',
      memoryLimit: '无限组织共享知识空间',
      ocrLimit: '企业定制设备数与私有化网关',
      extras: 'SSO / RBAC 审计日志 / 专属私有网关与 SLA',
      highlights: [
        '独立部署网关、组织级 Secret 脱敏与全链路审计',
        '团队共享记忆星图、自定义 SKILL.md 与 MCP 目录',
        '专属 SLA 保障与定制企业级专属模型微调支持'
      ]
    }
  ];

  function resolveShowcaseLocale() {
    const raw = (document.documentElement.lang || 'zh-CN').toLowerCase();
    if (raw.startsWith('zh-hk')) return 'zh-HK';
    if (raw.startsWith('zh-tw')) return 'zh-TW';
    if (raw.startsWith('en')) return 'en';
    if (raw.startsWith('ja')) return 'ja';
    if (raw.startsWith('ko')) return 'ko';
    return 'zh-CN';
  }

  const SHOWCASE_TRANSLATIONS = {
    'zh-HK': {
      strings: {
        ctxUnit: '上下文',
        ceilingWarn: (name, max) => `（現時所選模型 ${name} 推理上限為 ${max}；切換至更強模型即可解鎖此深度）`,
        traceHeader: (m, l) => `Model: ${m.name} | Reasoning: ${l.label} | Tier: ${l.minTier}`,
        perMonth: ' / 月',
        perYear: ' / 年',
        freeCta: '免費開始使用',
        enterpriseCta: '聯絡團隊合作',
        subscribeCta: (n) => `認證並訂閱 ${n}`
      },
      models: {
        'atlas-astryv': {
          tagline: '輕量極速 · Apple Silicon MLX',
          runtime: 'Apple Silicon 端側高速引擎 · 零聯網延遲',
          maxReasoningLabel: 'High (高)',
          quotaCost: '0 雲端 Token（端側免費）',
          tags: ['即時問答', '摘要翻譯', '收件匣分診', '輕量程式碼'],
          desc: '專為 iPhone / Mac Apple Silicon 晶片深度優化的端側輕量極速模型，0 雲端流量、零等待回應日常速記與資訊分診。',
          samplePrompt: '將剛才 4 條語音碎片整理成今日可執行的行動清單',
          sampleTrace: [
            '[MLX Local] 載入端側高速量化權重（記憶體常駐）',
            '[NLEmbedding] 檢索近 24 小時記憶碎片 · 0ms 網絡往返',
            '生成結構化優先級任務 3 項，自動附帶預估耗時'
          ]
        },
        'atlas-kerovi': {
          tagline: '專業推理 · 工程均衡首選',
          runtime: 'Apple Silicon 端側專業引擎 · 結構化工程推理',
          maxReasoningLabel: 'Extra (極高)',
          quotaCost: '0 雲端 Token（端側免費）',
          tags: ['工程開發', '邏輯拆解', '除錯排查', '結構化規劃'],
          desc: '兼具高速吞吐與程式碼工程級邏輯鏈的專業推理模型，256K 上下文覆蓋整套工程模組與技術文件分析。',
          samplePrompt: '審查 SyncEngine 衝突合併邏輯並指出潛在併發競態',
          sampleTrace: [
            '[MLX Local Pro] 開啟 Extra 深度鏈式驗證',
            '[Work/Code Mode] 掃描 SwiftUI Actor 隔離邊界與 #syncSeq 游標',
            '輸出 2 處冪等重試修復 Diff 與回滾快照點'
          ]
        },
        'atlas-velqor': {
          tagline: '深度智能 · 長文件與跨源綜合',
          runtime: 'ATLAS 雲端深度智能叢集 · 跨文件長程綜合',
          maxReasoningLabel: 'Ultra (超強)',
          quotaCost: '計入雲端 Token 配額（Pro 起暢享）',
          tags: ['深度調研', '跨檔案分析', '方案撰寫', '知識綜合'],
          desc: '面向長文件精讀（最高 40 頁 PDF + Vision OCR）、跨項目綜合分析與高可讀性執行方案打造的深度推理引擎。',
          samplePrompt: '綜合 3 份競品 PDF 報告與我的歷史筆記，輸出 Q3 產品路線對比',
          sampleTrace: [
            '[ATLAS Cloud Deep] 注入 512K 上下文 · 啟用 Ultra 多跳交叉檢索',
            '[PDFKit + Vision OCR] 對齊 40 頁圖文表格數據與記憶星圖實體',
            '輸出帶來源引用的戰略對比矩陣與 4 項可執行里程碑'
          ]
        },
        'atlas-orvynt': {
          tagline: '旗艦智能 · 1M 上下文多智能體總控',
          runtime: 'ATLAS 雲端旗艦智能核心 · 超長上下文架構推演',
          maxReasoningLabel: 'Max (極限)',
          quotaCost: 'VIP 高優先級通道（Max / Ultra / Enterprise 解鎖 Max 深度）',
          tags: ['旗艦架構', '紅隊審計', '多智能體編排', '科研推演'],
          desc: 'ATLAS 旗艦模型，支援完整 1M 上下文與最高 Max 級紅隊反思推演，專為多智能體編排、架構審計與複雜研究設計。',
          samplePrompt: '/architect 設計跨 iOS / macOS / Web 的離線優先協同同步架構並紅隊審查',
          sampleTrace: [
            '[Supervisor + Evaluator-Critic] 啟動 1M 上下文與 Max 深度紅隊模式',
            '[Lifecycle Hooks] PreDispatch 配額校驗 · PreToolUse Secret 脫敏',
            '完成三階段狀態機設計、邊界壓測清單與回滾保障方案'
          ]
        }
      },
      levels: {
        fast: { label: 'Fast · 極速', budget: '低延遲直出', note: '毫秒級觸發，適合 /triage 速記整理與即時改寫。', minTier: 'Free' },
        medium: { label: 'Medium · 均衡', budget: '輕量校驗鏈', note: '速度與條理兼顧，日常對話、日程排程與常規任務拆解預設檔。', minTier: 'Free' },
        high: { label: 'High · 高', budget: '多步邏輯推理', note: '顯著提升程式碼、表格及多條件約束任務的準確度。', minTier: 'Free (Astryv 上限)' },
        extra: { label: 'Extra · 極高', budget: '工程級驗證', note: 'Plus 起解鎖，適合跨檔案除錯與結構化長方案推演。', minTier: 'Plus (Kerovi 上限)' },
        ultra: { label: 'Ultra · 超強', budget: '深度交叉綜合', note: 'Pro 起解鎖，適合跨文件調研、長期記憶關聯分析與複雜規劃。', minTier: 'Pro (Velqor 上限)' },
        max: { label: 'Max · 極限', budget: '旗艦紅隊與全域審計', note: 'Max / Ultra / Enterprise 專屬 + Atlas Orvynt，執行 Evaluator-Critic 多輪自檢。', minTier: 'Max / Orvynt' }
      },
      tabs: {
        models: {
          kicker: 'FOUR-TIER MODEL MATRIX & 6-LEVEL REASONING',
          title: '四款自研專屬模型，兼顧端側零延遲與 1M 旗艦深思',
          desc: '在 ATLAS 中，模型選擇與推理強度解耦。輕量化任務交給本機 Apple Silicon MLX 驅動的 Astryv 與 Kerovi（零聯網、不消耗雲端 Token），複雜綜合與多智能體紅隊審計無縫路由至 Velqor（512K）與 Orvynt（1M）。',
          bullets: [
            '4 款專屬模型：Astryv (128K) · Kerovi (256K) · Velqor (512K) · Orvynt (1M)',
            '6 檔推理深度光譜滑桿：Fast / Medium / High / Extra / Ultra / Max',
            '10 大 AI 渠道自由切換：內置 Apple Silicon 與 ATLAS 模型 + DeepSeek / OpenAI / Claude / Gemini / Kimi / 豆包 / 智譜 GLM / Qwen BYOK'
          ],
          ctaLabel: '立即在 Ask 工作台切換模型',
          windowTitle: 'AtlasModelExperience · 即時路由器',
          windowBadge: '0 雲端金鑰開箱可用',
          previewCode: `// AtlasModelSettings.swift · 智能混合路由示例
router.select(task: "審計多端增量同步狀態機")
├─ 本機輕量候選: atlas-kerovi (Apple Silicon MLX · 256K · 0 Cloud Token)
├─ 深度推演路由: atlas-orvynt (ATLAS Flagship Engine · 1M · Reasoning: Max)
└─ 安全守衛 PreToolUse: 自動脫敏 Bearer / API Key / Private Token`
        },
        workmode: {
          kicker: 'WORK / CODE ENGINEERING MODE & 6 PERSONAS',
          title: '內置工程級 Work 模式，Plan 清晰、Diff 可審、變更可回滾',
          desc: '將對話框直接升級為可控的執行工作區。支援 6 種專家角色人格與多階段 Codex 工作流引擎，每一次檔案變更先進入審閱隊列，完全由你拍板生效。',
          bullets: [
            '多階段狀態機：Inspecting → Planning → Clarification → Applying → Verified',
            '3 級審批策略：Read-Only 唯讀分析 / Ask First 確認後寫入 / Auto Apply 自動化流',
            '6 大專業角色（通用助理 / 程式碼審查 / 架構設計 / 表達精煉 / 雙語互譯 / 行動拆解）與 Context X-Ray 上下文透視'
          ],
          ctaLabel: '體驗 Ask 工程模式',
          windowTitle: 'CodexWorkflowEngine · Work Mode',
          windowBadge: 'Approval: Ask First',
          previewCode: `[Stage 1 · Inspecting] 讀取目標模組與相關 Memory Vault 上下文
[Stage 2 · Planning]   拆解 3 步變更方案，估算風險等級：Low
[Stage 3 · Diff Queue] PendingFileChange #18 · SyncEngine.swift (+42 / -11)
  ✓ Git 快照已建立 · 一鍵確認寫入或一鍵回滾至修改前狀態`
        },
        skills: {
          kicker: 'SKILLS (SKILL.MD) · MCP SERVERS · LIFECYCLE HOOKS',
          title: '對標 Anthropic Agent Skills 與 MCP 的開放智能體架構',
          desc: '告別單一黑盒問答。ATLAS 智能體核心由 4 種編排拓撲、8 個內置 SKILL.md、6 類安全 MCP 伺服器以及 5 條確定性生命週期 Hook 組成，透明且可自訂擴展。',
          bullets: [
            '4 種編排拓撲：ReAct 工具循環 · Plan & Verify · Supervisor 分發 · Evaluator-Critic 互評',
            '8 個內置斜線技能：/triage /review /research /architect /distill /audit /brief /handoff，支援匯入/匯出 SKILL.md',
            '6 大 MCP 服務（Workspace / Memory Vault / GitHub Read-Only / Sequential Thinking / Web Fetch / Guardian Policy）與自訂 HTTP/Stdio Bridge'
          ],
          ctaLabel: '進入 Agents 生態控制台',
          windowTitle: 'AtlasAgentArchitectureService · 編排總覽',
          windowBadge: '4 Topologies · 8 Skills · 6 MCP',
          previewCode: `> /audit 檢視上週任務完成率與記憶衝突，並觸發 Morning Brief
[PreDispatch Hook]  校驗配額與模型上限 · Ceiling OK
[Supervisor]        分派 Planner + Curator + Guardian 並行協作
[MCP: MemoryVault]  NLEmbedding 餘弦相似度去重完成 (2 條合併建議)
[Guardian Policy]   待審批外部 Webhook 已排隊至 Approval Queue`
        },
        focus: {
          kicker: 'ORBITAL WORKSPACE · INSIGHTS TELEMETRY · DEEP FOCUS',
          title: '90 天節律熱力圖、即時算力洞察與沉浸白噪音專注艙',
          desc: 'Workspace 不只是待辦清單。它將 90 天專注熱力圖、真實 API 延遲與 Token 統計、習慣連續打卡與 Web Audio / AVAudioEngine 沉浸聲景融於一體。',
          bullets: [
            'Insights 真實遙測：按模型分佈統計 Token 消耗、平均延遲、調用成功率並支援 CSV 一鍵匯出',
            'Deep Focus 專注模式：15/25/45/60 分鐘計時器 + 子任務檢查清單 + 柔和細雨 / 專注暖噪白噪音',
            '全生命週期管理：90 天 Activity Heatmap、Habit 打卡連擊、Morning Brief 每日晨報一鍵歸檔至記憶庫'
          ],
          ctaLabel: '前往 Workspace 體驗專注與熱力圖',
          windowTitle: 'AtlasInsights + AtlasFocusEngine · 即時遙測',
          windowBadge: 'Heatmap · Telemetry · Audio',
          previewCode: `25:00 Focus Session 完成 · 聲景: Soft Rain (柔和細雨)
├─ 今日專注累計: +25 min · 連續打卡 Streak: 14 Days
├─ Insights Telemetry: 平均回應 0.84s · 端側零消耗佔比 68%
└─ AtlasOS Sync: 90 天熱力圖已即時點亮 · syncSeq #1428`
        },
        life: {
          kicker: 'VISION OCR · MEETING NOTES · 11-MODULE LIFE OS',
          title: '40 頁 PDF 與 Vision OCR 解析、語音會議紀要與全景生活中心',
          desc: '將散落的非結構化資料秒變可執行的知識。支援長達 40 頁 PDF 圖文提取、掃描件 OCR 識別、音訊會議轉錄生成帶行動建議的紀要，與 11 個原生子視圖無縫打通。',
          bullets: [
            '文件解析與 OCR：PDFKit（至多 40 頁）+ Apple Vision 圖文識別 + Share Extension 一鍵抓取分享內容',
            '會議紀要工作流：SFSpeechRecognizer 語音轉錄 → 結構化 Markdown 摘要 → 自動投遞 AgentProposal 行動項',
            '11 合一生活矩陣：任務看板/列表 · 行事曆 · 統一時間線 · 項目 · 習慣 · 行程 · 收件匣 · 文件 · 歸檔'
          ],
          ctaLabel: '瀏覽 11 維生活管理中心',
          windowTitle: 'LifeSpace + DocumentParser + MeetingNoteService',
          windowBadge: '40p PDF · OCR · Speech-to-Task',
          previewCode: `[PDFKit + Vision OCR] 已解析 "Q4產品發佈會資料.pdf" (32 頁)
[MeetingNoteService] 轉錄 18 分鐘語音紀要 → 生成 4 項可執行任務草案
  1. [Propose Task] 週五前確認視覺主稿與定價矩陣 (截止: 本週五 18:00)
  2. [Memory Link]  自動關聯項目 "ATLAS 2.0 發佈" 知識圖譜節點`
        }
      }
    },
    'zh-TW': {
      strings: {
        ctxUnit: '上下文',
        ceilingWarn: (name, max) => `（目前所選模型 ${name} 推理上限為 ${max}；切換至更強模型即可解鎖此深度）`,
        traceHeader: (m, l) => `Model: ${m.name} | Reasoning: ${l.label} | Tier: ${l.minTier}`,
        perMonth: ' / 月',
        perYear: ' / 年',
        freeCta: '免費開始使用',
        enterpriseCta: '聯繫團隊合作',
        subscribeCta: (n) => `驗證並訂閱 ${n}`
      },
      models: {
        'atlas-astryv': {
          tagline: '輕量極速 · Apple Silicon MLX',
          runtime: 'Apple Silicon 端側高速引擎 · 零連網延遲',
          maxReasoningLabel: 'High (高)',
          quotaCost: '0 雲端 Token（端側免費）',
          tags: ['即時問答', '摘要翻譯', '收件匣分診', '輕量程式碼'],
          desc: '專為 iPhone / Mac Apple Silicon 晶片深度最佳化的端側輕量極速模型，0 雲端流量、零等待回應日常速記與資訊分診。',
          samplePrompt: '將剛才 4 則語音碎片整理為今天可執行的行動清單',
          sampleTrace: [
            '[MLX Local] 載入端側高速量化權重（記憶體常駐）',
            '[NLEmbedding] 檢索近 24 小時記憶碎片 · 0ms 網路往返',
            '產生結構化優先順序任務 3 項，自動附帶預估耗時'
          ]
        },
        'atlas-kerovi': {
          tagline: '專業推理 · 工程均衡首選',
          runtime: 'Apple Silicon 端側專業引擎 · 結構化工程推理',
          maxReasoningLabel: 'Extra (極高)',
          quotaCost: '0 雲端 Token（端側免費）',
          tags: ['工程開發', '邏輯拆解', '除錯排查', '結構化規劃'],
          desc: '兼具高速吞吐與程式碼工程級邏輯鏈的專業推理模型，256K 上下文涵蓋整套工程模組與技術文件分析。',
          samplePrompt: '審查 SyncEngine 衝突合併邏輯並指出潛在併發競態',
          sampleTrace: [
            '[MLX Local Pro] 開啟 Extra 深度鏈式驗證',
            '[Work/Code Mode] 掃描 SwiftUI Actor 隔離邊界與 #syncSeq 游標',
            '輸出 2 處冪等重試修復 Diff 與回滾快照點'
          ]
        },
        'atlas-velqor': {
          tagline: '深度智慧 · 長文件與跨來源綜合',
          runtime: 'ATLAS 雲端深度智慧叢集 · 跨文件長程綜合',
          maxReasoningLabel: 'Ultra (超強)',
          quotaCost: '計入雲端 Token 配額（Pro 起暢享）',
          tags: ['深度調研', '跨檔案分析', '方案撰寫', '知識綜合'],
          desc: '專為長文件精讀（最高 40 頁 PDF + Vision OCR）、跨專案綜合分析與高可讀性執行方案打造的深度推理引擎。',
          samplePrompt: '綜合 3 份競品 PDF 報告與我的歷史筆記，輸出 Q3 產品路線對比',
          sampleTrace: [
            '[ATLAS Cloud Deep] 注入 512K 上下文 · 啟用 Ultra 多跳交叉檢索',
            '[PDFKit + Vision OCR] 對齊 40 頁圖文表格資料與記憶星圖實體',
            '輸出附來源引用的策略對比矩陣與 4 項可執行里程碑'
          ]
        },
        'atlas-orvynt': {
          tagline: '旗艦智慧 · 1M 上下文多智慧體總控',
          runtime: 'ATLAS 雲端旗艦智慧核心 · 超長上下文架構推演',
          maxReasoningLabel: 'Max (極限)',
          quotaCost: 'VIP 高優先級通道（Max / Ultra / Enterprise 解鎖 Max 深度）',
          tags: ['旗艦架構', '紅隊審計', '多智慧體編排', '科研推演'],
          desc: 'ATLAS 旗艦模型，支援完整 1M 上下文與最高 Max 級紅隊反思推演，專為多智慧體編排、架構審計與複雜研究設計。',
          samplePrompt: '/architect 設計跨 iOS / macOS / Web 的離線優先協同同步架構並紅隊審查',
          sampleTrace: [
            '[Supervisor + Evaluator-Critic] 啟動 1M 上下文與 Max 深度紅隊模式',
            '[Lifecycle Hooks] PreDispatch 配額校驗 · PreToolUse Secret 遮罩',
            '完成三階段狀態機設計、邊界壓測清單與回滾保障方案'
          ]
        }
      },
      levels: {
        fast: { label: 'Fast · 極速', budget: '低延遲直出', note: '毫秒級觸發，適合 /triage 速記整理與即時改寫。', minTier: 'Free' },
        medium: { label: 'Medium · 均衡', budget: '輕量校驗鏈', note: '速度與條理兼顧，日常對話、日程排程與常規任務拆解預設檔。', minTier: 'Free' },
        high: { label: 'High · 高', budget: '多步邏輯推理', note: '顯著提升程式碼、表格與多條件約束任務的準確度。', minTier: 'Free (Astryv 上限)' },
        extra: { label: 'Extra · 極高', budget: '工程級驗證', note: 'Plus 起解鎖，適合跨檔案除錯與結構化長方案推演。', minTier: 'Plus (Kerovi 上限)' },
        ultra: { label: 'Ultra · 超強', budget: '深度交叉綜合', note: 'Pro 起解鎖，適合跨文件調研、長期記憶關聯分析與複雜規劃。', minTier: 'Pro (Velqor 上限)' },
        max: { label: 'Max · 極限', budget: '旗艦紅隊與全域審計', note: 'Max / Ultra / Enterprise 專屬 + Atlas Orvynt，執行 Evaluator-Critic 多輪自檢。', minTier: 'Max / Orvynt' }
      },
      tabs: {
        models: {
          kicker: 'FOUR-TIER MODEL MATRIX & 6-LEVEL REASONING',
          title: '四款自研專屬模型，兼顧端側零延遲與 1M 旗艦深思',
          desc: '在 ATLAS 中，模型選擇與推理強度解耦。輕量化任務交由本機 Apple Silicon MLX 驅動的 Astryv 與 Kerovi（零連網、不消耗雲端 Token），複雜綜合與多智慧體紅隊審計無縫路由至 Velqor（512K）與 Orvynt（1M）。',
          bullets: [
            '4 款專屬模型：Astryv (128K) · Kerovi (256K) · Velqor (512K) · Orvynt (1M)',
            '6 檔推理深度光譜滑桿：Fast / Medium / High / Extra / Ultra / Max',
            '10 大 AI 通道自由切換：內建 Apple Silicon 與 ATLAS 模型 + DeepSeek / OpenAI / Claude / Gemini / Kimi / 豆包 / 智譜 GLM / Qwen BYOK'
          ],
          ctaLabel: '立即在 Ask 工作台切換模型',
          windowTitle: 'AtlasModelExperience · 即時路由器',
          windowBadge: '0 雲端金鑰開箱可用',
          previewCode: `// AtlasModelSettings.swift · 智慧混合路由範例
router.select(task: "審計多端增量同步狀態機")
├─ 本機輕量候選: atlas-kerovi (Apple Silicon MLX · 256K · 0 Cloud Token)
├─ 深度推演路由: atlas-orvynt (ATLAS Flagship Engine · 1M · Reasoning: Max)
└─ 安全守衛 PreToolUse: 自動遮罩 Bearer / API Key / Private Token`
        },
        workmode: {
          kicker: 'WORK / CODE ENGINEERING MODE & 6 PERSONAS',
          title: '內建工程級 Work 模式，Plan 清晰、Diff 可審、變更可回滾',
          desc: '將對話視窗直接升級為可控的執行工作區。支援 6 種專家角色人格與多階段 Codex 工作流程引擎，每一次檔案變更先進入審閱佇列，完全由您拍板生效。',
          bullets: [
            '多階段狀態機：Inspecting → Planning → Clarification → Applying → Verified',
            '3 級審批策略：Read-Only 唯讀分析 / Ask First 確認後寫入 / Auto Apply 自動化流',
            '6 大專業角色（通用助理 / 程式碼審查 / 架構設計 / 表達精煉 / 雙語互譯 / 行動拆解）與 Context X-Ray 上下文透視'
          ],
          ctaLabel: '體驗 Ask 工程模式',
          windowTitle: 'CodexWorkflowEngine · Work Mode',
          windowBadge: 'Approval: Ask First',
          previewCode: `[Stage 1 · Inspecting] 讀取目標模組與相關 Memory Vault 上下文
[Stage 2 · Planning]   拆解 3 步變更方案，估算風險等級：Low
[Stage 3 · Diff Queue] PendingFileChange #18 · SyncEngine.swift (+42 / -11)
  ✓ Git 快照已建立 · 一鍵確認寫入或一鍵回滾至修改前狀態`
        },
        skills: {
          kicker: 'SKILLS (SKILL.MD) · MCP SERVERS · LIFECYCLE HOOKS',
          title: '對標 Anthropic Agent Skills 與 MCP 的開放智慧體架構',
          desc: '告別單一黑盒問答。ATLAS 智慧體核心由 4 種編排拓撲、8 個內建 SKILL.md、6 類安全 MCP 伺服器以及 5 條確定性生命週期 Hook 組成，透明且可自訂擴充。',
          bullets: [
            '4 種編排拓撲：ReAct 工具循環 · Plan & Verify · Supervisor 分發 · Evaluator-Critic 互評',
            '8 個內建斜線技能：/triage /review /research /architect /distill /audit /brief /handoff，支援匯入/匯出 SKILL.md',
            '6 大 MCP 服務（Workspace / Memory Vault / GitHub Read-Only / Sequential Thinking / Web Fetch / Guardian Policy）與自訂 HTTP/Stdio Bridge'
          ],
          ctaLabel: '進入 Agents 生態控制台',
          windowTitle: 'AtlasAgentArchitectureService · 編排總覽',
          windowBadge: '4 Topologies · 8 Skills · 6 MCP',
          previewCode: `> /audit 檢視上週任務完成率與記憶衝突，並觸發 Morning Brief
[PreDispatch Hook]  校驗配額與模型上限 · Ceiling OK
[Supervisor]        分派 Planner + Curator + Guardian 平行協作
[MCP: MemoryVault]  NLEmbedding 餘弦相似度去重完成 (2 條合併建議)
[Guardian Policy]   待審批外部 Webhook 已排隊至 Approval Queue`
        },
        focus: {
          kicker: 'ORBITAL WORKSPACE · INSIGHTS TELEMETRY · DEEP FOCUS',
          title: '90 天節律熱力圖、即時算力洞察與沉浸白噪音專注艙',
          desc: 'Workspace 不只是待辦清單。它將 90 天專注熱力圖、真實 API 延遲與 Token 統計、習慣連續打卡與 Web Audio / AVAudioEngine 沉浸聲景融於一體。',
          bullets: [
            'Insights 真實遙測：依模型分佈統計 Token 消耗、平均延遲、呼叫成功率並支援 CSV 一鍵匯出',
            'Deep Focus 專注模式：15/25/45/60 分鐘計時器 + 子任務檢查清單 + 柔和細雨 / 專注暖噪白噪音',
            '全生命週期管理：90 天 Activity Heatmap、Habit 打卡連擊、Morning Brief 每日晨報一鍵歸檔至記憶庫'
          ],
          ctaLabel: '前往 Workspace 體驗專注與熱力圖',
          windowTitle: 'AtlasInsights + AtlasFocusEngine · 即時遙測',
          windowBadge: 'Heatmap · Telemetry · Audio',
          previewCode: `25:00 Focus Session 完成 · 聲景: Soft Rain (柔和細雨)
├─ 今日專注累計: +25 min · 連續打卡 Streak: 14 Days
├─ Insights Telemetry: 平均回應 0.84s · 端側零消耗佔比 68%
└─ AtlasOS Sync: 90 天熱力圖已即時點亮 · syncSeq #1428`
        },
        life: {
          kicker: 'VISION OCR · MEETING NOTES · 11-MODULE LIFE OS',
          title: '40 頁 PDF 與 Vision OCR 解析、語音會議紀要與全景生活中心',
          desc: '把散落的非結構化資料秒變可執行的知識。支援長達 40 頁 PDF 圖文擷取、掃描件 OCR 辨識、音訊會議轉錄產生帶行動建議的紀要，與 11 個原生子視圖無縫打通。',
          bullets: [
            '文件解析與 OCR：PDFKit（至多 40 頁）+ Apple Vision 圖文辨識 + Share Extension 一鍵擷取分享內容',
            '會議紀要工作流：SFSpeechRecognizer 語音轉錄 → 結構化 Markdown 摘要 → 自動投遞 AgentProposal 行動項',
            '11 合一生活矩陣：任務看板/列表 · 行事曆 · 統一時間軸 · 專案 · 習慣 · 行程 · 收件匣 · 文件 · 封存'
          ],
          ctaLabel: '瀏覽 11 維生活管理中心',
          windowTitle: 'LifeSpace + DocumentParser + MeetingNoteService',
          windowBadge: '40p PDF · OCR · Speech-to-Task',
          previewCode: `[PDFKit + Vision OCR] 已解析 "Q4產品發表會資料.pdf" (32 頁)
[MeetingNoteService] 轉錄 18 分鐘語音紀要 → 產生 4 項可執行任務草案
  1. [Propose Task] 週五前確認視覺主稿與定價矩陣 (截止: 本週五 18:00)
  2. [Memory Link]  自動關聯專案 "ATLAS 2.0 發表" 知識圖譜節點`
        }
      }
    },
    en: {
      strings: {
        ctxUnit: 'Context',
        ceilingWarn: (name, max) => `(${name} supports up to ${max} reasoning; switch to a higher tier model to unlock deeper reasoning)`,
        traceHeader: (m, l) => `Model: ${m.name} | Reasoning: ${l.label} | Tier: ${l.minTier}`,
        perMonth: ' / mo',
        perYear: ' / yr',
        freeCta: 'Start Free',
        enterpriseCta: 'Contact Sales',
        subscribeCta: (n) => `Sign in & Subscribe ${n}`
      },
      models: {
        'atlas-astryv': {
          tagline: 'Featherweight · Apple Silicon MLX',
          runtime: 'On-Device Apple Silicon Engine · Zero Network Latency',
          maxReasoningLabel: 'High',
          quotaCost: '0 Cloud Tokens (Free On-Device)',
          tags: ['Instant Q&A', 'Summaries', 'Inbox Triage', 'Light Code'],
          desc: 'Hardware-tuned on-device model for iPhone and Mac Apple Silicon. Zero cloud traffic and instant response for capture, summaries, and triage.',
          samplePrompt: 'Turn these 4 quick voice notes into a prioritized action checklist for today',
          sampleTrace: [
            '[MLX Local] Loaded resident on-device quantized weights',
            '[NLEmbedding] Queried last 24h memory fragments · 0ms network hop',
            'Generated 3 prioritized tasks with automatic duration estimates'
          ]
        },
        'atlas-kerovi': {
          tagline: 'Pro Reasoning · Engineering Balance',
          runtime: 'On-Device Apple Silicon Pro · Structured Logic',
          maxReasoningLabel: 'Extra',
          quotaCost: '0 Cloud Tokens (Free On-Device)',
          tags: ['Engineering', 'Logic Breakdown', 'Debugging', 'Structured Specs'],
          desc: 'Pairs high throughput with multi-step code & system reasoning. 256K context spans complete engineering modules and technical specs.',
          samplePrompt: 'Audit SyncEngine conflict merge logic and surface potential race conditions',
          sampleTrace: [
            '[MLX Local Pro] Enabled Extra multi-step verification chain',
            '[Work/Code Mode] Scanned SwiftUI Actor isolation and #syncSeq cursor boundaries',
            'Prepared 2 idempotent retry Diff patches with clean rollback snapshots'
          ]
        },
        'atlas-velqor': {
          tagline: 'Deep Intelligence · Cross-Source Synthesis',
          runtime: 'ATLAS Cloud Deep Cluster · Long-Horizon Synthesis',
          maxReasoningLabel: 'Ultra',
          quotaCost: 'Included in Cloud Token Quota (Pro+)',
          tags: ['Deep Research', 'Cross-Doc', 'Strategy Briefs', 'Synthesis'],
          desc: 'Engineered for deep reading (up to 40-page PDFs + Vision OCR), cross-project synthesis, and executive-ready roadmaps.',
          samplePrompt: 'Synthesize 3 competitor PDF briefs with my past notes into a Q3 product matrix',
          sampleTrace: [
            '[ATLAS Cloud Deep] Mounted 512K context · Ultra multi-hop retrieval',
            '[PDFKit + Vision OCR] Aligned 40-page visual tables with Memory Graph entities',
            'Output cited strategic comparison matrix with 4 actionable milestones'
          ]
        },
        'atlas-orvynt': {
          tagline: 'Flagship · 1M Context Multi-Agent Core',
          runtime: 'ATLAS Flagship Cloud Core · Full-Scale Architecture',
          maxReasoningLabel: 'Max',
          quotaCost: 'VIP Priority Lane (Max / Ultra / Enterprise)',
          tags: ['Flagship Arch', 'Red-Team Audit', 'Multi-Agent', 'Deep Research'],
          desc: 'ATLAS flagship engine with a full 1M context window and Max red-team reflection for multi-agent orchestration, audits, and complex synthesis.',
          samplePrompt: '/architect Design an offline-first multi-device sync state machine with red-team audit',
          sampleTrace: [
            '[Supervisor + Evaluator-Critic] Activated 1M context & Max red-team critique',
            '[Lifecycle Hooks] PreDispatch quota check · PreToolUse secret scrubbing',
            'Delivered 3-phase state machine, boundary stress tests, and rollback guarantees'
          ]
        }
      },
      levels: {
        fast: { label: 'Fast · Instant', budget: 'Low-latency pass', note: 'Sub-second triggers ideal for /triage captures and crisp rewrites.', minTier: 'Free' },
        medium: { label: 'Medium · Balanced', budget: 'Lightweight checks', note: 'Balanced speed and clarity for daily chat, scheduling, and task breakdowns.', minTier: 'Free' },
        high: { label: 'High · Analytical', budget: 'Multi-step logic', note: 'Sharply improves accuracy on code, tables, and constrained decisions.', minTier: 'Free (Astryv cap)' },
        extra: { label: 'Extra · Engineering', budget: 'Rigorous verification', note: 'Unlocks on Plus; built for multi-file debugging and structured specs.', minTier: 'Plus (Kerovi cap)' },
        ultra: { label: 'Ultra · Synthesis', budget: 'Cross-source depth', note: 'Unlocks on Pro; links multi-document research with long-term memory.', minTier: 'Pro (Velqor cap)' },
        max: { label: 'Max · Flagship', budget: 'Red-team & global audit', note: 'Max / Ultra / Enterprise + Atlas Orvynt running Evaluator-Critic reflection loops.', minTier: 'Max / Orvynt' }
      },
      tabs: {
        models: {
          kicker: 'FOUR-TIER MODEL MATRIX & 6-LEVEL REASONING',
          title: 'Four purpose-built models, from zero-latency on-device to 1M flagship',
          desc: 'ATLAS decouples model routing from reasoning depth. Lightweight triage stays on local Apple Silicon MLX (Astryv & Kerovi with zero network calls), while deep synthesis routes seamlessly to Velqor (512K) and Orvynt (1M).',
          bullets: [
            '4 dedicated engines: Astryv (128K) · Kerovi (256K) · Velqor (512K) · Orvynt (1M)',
            '6-level reasoning slider: Fast / Medium / High / Extra / Ultra / Max',
            '10 AI providers: Native Apple Silicon & ATLAS engines + OpenAI / Claude / Gemini / DeepSeek / Qwen / Kimi BYOK'
          ],
          ctaLabel: 'Switch models live in Ask',
          windowTitle: 'AtlasModelExperience · Live Router',
          windowBadge: 'Works Out-of-the-Box',
          previewCode: `// AtlasModelSettings.swift · Hybrid Local-Cloud Router
router.select(task: "Audit cross-device delta sync state machine")
├─ On-Device Candidate: atlas-kerovi (Apple Silicon MLX · 256K · 0 Cloud Token)
├─ Deep Reasoning Route: atlas-orvynt (ATLAS Flagship Engine · 1M · Max)
└─ Security Hook (PreToolUse): Masks Bearer / API Keys / Private Tokens`
        },
        workmode: {
          kicker: 'WORK / CODE ENGINEERING MODE & 6 PERSONAS',
          title: 'Controlled Work Mode with inspectable plans, diffs, and instant rollback',
          desc: 'Upgrade chat into a structured engineering workspace. Includes 6 specialist personas and a multi-stage workflow engine where every file diff waits for your explicit sign-off.',
          bullets: [
            'Multi-stage pipeline: Inspecting → Planning → Clarification → Applying → Verified',
            '3 approval policies: Read-Only / Ask First / Auto Apply',
            '6 personas (General / Code Review / Architect / Polish / Bilingual / Actionizer) + Context X-Ray'
          ],
          ctaLabel: 'Try Ask Work Mode',
          windowTitle: 'CodexWorkflowEngine · Work Mode',
          windowBadge: 'Approval: Ask First',
          previewCode: `[Stage 1 · Inspecting] Reading target modules & linked Memory Vault
[Stage 2 · Planning]   3-step change plan drafted · Risk level: Low
[Stage 3 · Diff Queue] PendingFileChange #18 · SyncEngine.swift (+42 / -11)
  ✓ Snapshot checkpoint saved · Approve write or roll back in 1 click`
        },
        skills: {
          kicker: 'SKILLS (SKILL.MD) · MCP SERVERS · LIFECYCLE HOOKS',
          title: 'Open Agent architecture aligned with Agent Skills & MCP',
          desc: 'Move beyond opaque prompts. Built with 4 orchestration topologies, 8 native SKILL.md workflows, 6 sandboxed MCP servers, and 5 deterministic lifecycle hooks.',
          bullets: [
            '4 topologies: ReAct Loop · Plan & Verify · Supervisor Dispatch · Evaluator-Critic',
            '8 built-in slash skills (/triage /review /research /architect /distill /audit /brief /handoff) with SKILL.md import/export',
            '6 MCP connectors (Workspace / Memory Vault / GitHub Read-Only / Sequential Thinking / Web Fetch / Guardian Policy)'
          ],
          ctaLabel: 'Open Agents Console',
          windowTitle: 'AtlasAgentArchitectureService · Orchestrator',
          windowBadge: '4 Topologies · 8 Skills · 6 MCP',
          previewCode: `> /audit Review weekly task velocity & memory conflicts, then build Morning Brief
[PreDispatch Hook]  Verified quota & ceiling · Ceiling OK
[Supervisor]        Dispatched Planner + Curator + Guardian in parallel
[MCP: MemoryVault]  Cosine dedupe completed (2 merge candidates)
[Guardian Policy]   External Webhook queued in Approval Gate`
        },
        focus: {
          kicker: 'ORBITAL WORKSPACE · INSIGHTS TELEMETRY · DEEP FOCUS',
          title: '90-day rhythm heatmap, live compute telemetry, and acoustic focus cabin',
          desc: 'More than a to-do list: combines a 90-day consistency heatmap, real token & latency telemetry, habit streaks, and Web Audio / AVAudioEngine ambient soundscapes.',
          bullets: [
            'Real Insights Telemetry: token spend, latency, and success rate by model with 1-click CSV export',
            'Deep Focus timers (15/25/45/60 min) + subtask checklists + Soft Rain & Warm Focus ambience',
            'Full rhythm tracking: 90-day Activity Heatmap, Habit streaks, and Morning Brief archiving'
          ],
          ctaLabel: 'Explore Workspace & Focus',
          windowTitle: 'AtlasInsights + AtlasFocusEngine · Live Telemetry',
          windowBadge: 'Heatmap · Telemetry · Audio',
          previewCode: `25:00 Focus Session Complete · Soundscape: Soft Rain
├─ Focused Today: +25 min · Active Habit Streak: 14 Days
├─ Insights Telemetry: Avg Latency 0.84s · On-Device Savings 68%
└─ AtlasOS Sync: 90-day heatmap updated · syncSeq #1428`
        },
        life: {
          kicker: 'VISION OCR · MEETING NOTES · 11-MODULE LIFE OS',
          title: '40-page PDF Vision OCR, voice meeting transcripts, and 11-module Life OS',
          desc: 'Turn unstructured files and recordings into clean, linked knowledge across 40-page PDF parsing, Apple Vision OCR, meeting notes, and 11 integrated Life views.',
          bullets: [
            'Document Intelligence: PDFKit (up to 40 pages) + Apple Vision OCR + iOS Share Extension capture',
            'Meeting Workflow: SFSpeechRecognizer transcription → Markdown brief → AgentProposal action items',
            '11-module Life Matrix: Kanban/List · Calendar · Timeline · Projects · Habits · Trips · Inbox · Docs · Archive'
          ],
          ctaLabel: 'Explore 11-Module Life OS',
          windowTitle: 'LifeSpace + DocumentParser + MeetingNoteService',
          windowBadge: '40p PDF · OCR · Speech-to-Task',
          previewCode: `[PDFKit + Vision OCR] Parsed "Q4-Launch-Brief.pdf" (32 pages)
[MeetingNoteService] Transcribed 18m recording → 4 actionable draft tasks
  1. [Propose Task] Finalize launch visuals & pricing matrix (Due: Fri 18:00)
  2. [Memory Link]  Linked to Knowledge Graph project "ATLAS 2.0 Launch"`
        }
      }
    },
    ja: {
      strings: {
        ctxUnit: 'コンテキスト',
        ceilingWarn: (name, max) => `（選択中の ${name} の推論上限は ${max} です。上位モデルに切り替えると解放されます）`,
        traceHeader: (m, l) => `Model: ${m.name} | Reasoning: ${l.label} | Tier: ${l.minTier}`,
        perMonth: ' / 月',
        perYear: ' / 年',
        freeCta: '無料で始める',
        enterpriseCta: '法人相談',
        subscribeCta: (n) => `${n} を契約する`
      },
      models: {
        'atlas-astryv': {
          tagline: '軽量・超高速 · Apple Silicon MLX',
          runtime: 'Apple Silicon ローカル高速エンジン · 通信遅延ゼロ',
          maxReasoningLabel: 'High (高)',
          quotaCost: 'クラウド Token 消費ゼロ（端末側無料）',
          tags: ['即時Q&A', '要約翻訳', '受信箱仕分け', '軽量コード'],
          desc: 'iPhone / Mac の Apple Silicon に最適化した端末内軽量高速モデル。通信なしで日常のメモや情報整理に即応します。',
          samplePrompt: 'さっきの 4 件の音声メモを今日実行するタスクリストに整理して',
          sampleTrace: [
            '[MLX Local] 端末内量子化ウェイトをメモリ展開',
            '[NLEmbedding] 直近24時間のメモリ断片を検索 · ネットワーク往復 0ms',
            '推定所要時間つきの優先タスク 3 件を構造化生成'
          ]
        },
        'atlas-kerovi': {
          tagline: '専門推論 · エンジニアリング最適',
          runtime: 'Apple Silicon 専門エンジン · 構造化コード推論',
          maxReasoningLabel: 'Extra (超高)',
          quotaCost: 'クラウド Token 消費ゼロ（端末側無料）',
          tags: ['設計開発', '論理分解', 'デバッグ', '構造化プラン'],
          desc: '高速処理と高度なエンジニアリング推論を両立。256K コンテキストでモジュール全体や仕様書をローカル解析します。',
          samplePrompt: 'SyncEngine の競合マージ処理を監査し、競合状態の懸念点を抽出して',
          sampleTrace: [
            '[MLX Local Pro] Extra 段階的検証チェーンを有効化',
            '[Work/Code Mode] SwiftUI Actor 境界と #syncSeq カーソルを走査',
            '冪等リトライ修正 Diff 2 箇所とロールバック基準点を出力'
          ]
        },
        'atlas-velqor': {
          tagline: 'ディープ知能 · 長文と複数ソース統合',
          runtime: 'ATLAS クラウド深層クラスタ · 複数文書統合',
          maxReasoningLabel: 'Ultra (超強)',
          quotaCost: 'クラウド枠使用（Pro 以上で利用可能）',
          tags: ['深層調査', '複数文書統合', '企画書作成', '知識統合'],
          desc: '最大 40 ページの PDF + Vision OCR 読解やプロジェクト横断の分析、実行可能な戦略ブリーフ生成に特化した深層エンジン。',
          samplePrompt: '競合 PDF 3 本と過去ノートを統合し、Q3 ロードマップ比較表を作成',
          sampleTrace: [
            '[ATLAS Cloud Deep] 512K コンテキスト展開 · Ultra マルチホップ検索',
            '[PDFKit + Vision OCR] 40ページの図表とメモリーノードを照合',
            '出典リンク付きの戦略比較マトリクスと 4 つのマイルストーンを生成'
          ]
        },
        'atlas-orvynt': {
          tagline: 'フラッグシップ · 1M 文脈マルチエージェント中枢',
          runtime: 'ATLAS クラウド最上位コア · 超長文アーキテクチャ推論',
          maxReasoningLabel: 'Max (極限)',
          quotaCost: 'VIP 優先レーン（Max / Ultra / Enterprise で Max 解放）',
          tags: ['最上位設計', 'レッドチーム監査', 'マルチエージェント', '研究開発'],
          desc: '1M コンテキストと Max レベルのレッドチーム検証に対応したフラッグシップエンジン。自律エージェントオーケストレーションに最適です。',
          samplePrompt: '/architect iOS/macOS/Web オフライン優先同期の設計とレッドチーム検証を実行',
          sampleTrace: [
            '[Supervisor + Evaluator-Critic] 1M 文脈と Max レッドチーム検証を起動',
            '[Lifecycle Hooks] PreDispatch クォータ検証 · PreToolUse 機密マスク',
            '3段階ステートマシン、負荷テスト項目、安全なロールバック手順を出力'
          ]
        }
      },
      levels: {
        fast: { label: 'Fast · 最速', budget: '低遅延即時', note: 'ミリ秒応答で /triage 仕分けや短い文章整形に最適。', minTier: 'Free' },
        medium: { label: 'Medium · バランス', budget: '軽量検証', note: '日常会話や予定整理、通常タスク分解の標準バランス。', minTier: 'Free' },
        high: { label: 'High · 高精度', budget: '多段階論理', note: 'コード、表形式データ、条件分岐タスクの精度を大幅に向上。', minTier: 'Free (Astryv 上限)' },
        extra: { label: 'Extra · 超高', budget: '設計レベル検証', note: 'Plus 以上で解放。複数ファイルのデバッグや仕様設計向け。', minTier: 'Plus (Kerovi 上限)' },
        ultra: { label: 'Ultra · 超強', budget: '文書横断統合', note: 'Pro 以上で解放。長期記憶と複数資料を横断して企画立案。', minTier: 'Pro (Velqor 上限)' },
        max: { label: 'Max · 極限', budget: '最上位レッドチーム監査', note: 'Max / Ultra / Enterprise + Orvynt 専用。多段階自己検証を実行。', minTier: 'Max / Orvynt' }
      },
      tabs: {
        models: {
          kicker: 'FOUR-TIER MODEL MATRIX & 6-LEVEL REASONING',
          title: '4つの専用モデルで、端末ゼロ遅延から 1M 最上位推論まで',
          desc: 'モデル選択と推論深度を分離。日常の軽量タスクは端末内の Apple Silicon MLX（Astryv / Kerovi）で通信ゼロ実行し、高度な統合分析は Velqor (512K) と Orvynt (1M) へシームレスに接続します。',
          bullets: [
            '4 専用エンジン：Astryv (128K) · Kerovi (256K) · Velqor (512K) · Orvynt (1M)',
            '6 段階推論深度スライダー：Fast / Medium / High / Extra / Ultra / Max',
            '10 種 AI チャネル切替：端末内 MLX + OpenAI / Claude / Gemini / DeepSeek / Qwen / Kimi BYOK'
          ],
          ctaLabel: 'Ask ワークスペースでモデルを切替',
          windowTitle: 'AtlasModelExperience · ルーター',
          windowBadge: 'API キー不要ですぐ使える',
          previewCode: `// AtlasModelSettings.swift · ハイブリッドルーティング例
router.select(task: "マルチ端末差分同期ステートマシンの監査")
├─ ローカル候補: atlas-kerovi (Apple Silicon MLX · 256K · 0 Cloud Token)
├─ 深層推論ルート: atlas-orvynt (ATLAS Flagship Engine · 1M · Max)
└─ 安全フック (PreToolUse): Bearer / API Key / Secret を自動マスク`
        },
        workmode: {
          kicker: 'WORK / CODE ENGINEERING MODE & 6 PERSONAS',
          title: 'Plan 明快・Diff 事前監査・即時ロールバック対応の Work モード',
          desc: 'チャット欄を制御可能な開発・作業空間へ拡張。6 種類の専門ペルソナと多段階ワークフローにより、すべてのファイル変更は承認キューで事前確認できます。',
          bullets: [
            '多段階ステートマシン：Inspecting → Planning → Clarification → Applying → Verified',
            '3 段階承認ポリシー：Read-Only（閲覧）/ Ask First（承認後反映）/ Auto Apply',
            '6 専門ロール（汎用 / コード監査 / 設計 / 文章洗練 / 翻訳 / 行動分解）+ Context X-Ray'
          ],
          ctaLabel: 'Ask エンジニアモードを試す',
          windowTitle: 'CodexWorkflowEngine · Work Mode',
          windowBadge: 'Approval: Ask First',
          previewCode: `[Stage 1 · Inspecting] 対象モジュールと関連 Memory Vault を読込
[Stage 2 · Planning]   3 ステップ変更案を作成 · リスク評価：Low
[Stage 3 · Diff Queue] PendingFileChange #18 · SyncEngine.swift (+42 / -11)
  ✓ スナップショット保存済み · ワンクリックで適用または復元`
        },
        skills: {
          kicker: 'SKILLS (SKILL.MD) · MCP SERVERS · LIFECYCLE HOOKS',
          title: 'Agent Skills と MCP に準拠したオープンなエージェント基盤',
          desc: 'ブラックボックスな応答から脱却。4 種のオーケストレーション、8 つの内蔵 SKILL.md、6 つの安全な MCP サーバー、5 つの確定フックで構成されます。',
          bullets: [
            '4 種トポロジー：ReAct ループ · Plan & Verify · Supervisor 分配 · Evaluator-Critic',
            '8 内蔵スラッシュスキル（/triage /review /research /architect /distill /audit /brief /handoff）',
            '6 種 MCP コネクタ（Workspace / Memory Vault / GitHub Read-Only / Sequential Thinking 等）'
          ],
          ctaLabel: 'Agents コンソールを開く',
          windowTitle: 'AtlasAgentArchitectureService · オーケストレーション',
          windowBadge: '4 Topologies · 8 Skills · 6 MCP',
          previewCode: `> /audit 先週の完了率とメモリ競合を点検し、Morning Brief を生成
[PreDispatch Hook]  クォータとモデル上限を検証 · Ceiling OK
[Supervisor]        Planner + Curator + Guardian を並列ディスパッチ
[MCP: MemoryVault]  コサイン類似度で重複候補 2 件を整理
[Guardian Policy]   外部 Webhook を Approval Queue に一時保留`
        },
        focus: {
          kicker: 'ORBITAL WORKSPACE · INSIGHTS TELEMETRY · DEEP FOCUS',
          title: '90 日リズムヒートマップ、計算統計、没入サウンド集中キャビン',
          desc: '単なる ToDo 管理ではなく、90 日の活動ヒートマップ、モデル別レイテンシ＆消費可視化、習慣連続記録、環境サウンド集中タイマーを統合。',
          bullets: [
            'Insights 実測テレメトリ：モデル別の Token 消費・応答速度・成功率を CSV エクスポート対応',
            'Deep Focus タイマー（15/25/45/60分）+ サブタスクチェック + 雨音 / ウォームノイズ環境音',
            '継続リズム管理：90 日ヒートマップ、習慣ストリーク、Morning Brief ワンクリック保存'
          ],
          ctaLabel: 'Workspace で集中モードを体験',
          windowTitle: 'AtlasInsights + AtlasFocusEngine · リアルタイム計測',
          windowBadge: 'Heatmap · Telemetry · Audio',
          previewCode: `25:00 Focus Session 完了 · サウンド: Soft Rain
├─ 本日の集中合計: +25 min · 連続記録 Streak: 14 Days
├─ Insights Telemetry: 平均応答 0.84s · ローカル実行節約率 68%
└─ AtlasOS Sync: 90日ヒートマップ即時反映 · syncSeq #1428`
        },
        life: {
          kicker: 'VISION OCR · MEETING NOTES · 11-MODULE LIFE OS',
          title: '40 ページ PDF + Vision OCR 解析、音声議事録、11 モジュール Life OS',
          desc: '散在する資料や会議録をそのまま実行可能な知識へ変換。最大 40 ページの PDF 図表解析、OCR 文字認識、音声議事録からタスク提案まで一貫して連携します。',
          bullets: [
            'ドキュメント解析：PDFKit（最大40ページ）+ Apple Vision OCR + iOS 共有シート取り込み',
            '音声議事録フロー：SFSpeechRecognizer 文字起こし → 要約生成 → AgentProposal タスク化',
            '11-in-1 ライフマトリクス：カンバン · カレンダー · タイムライン · 習慣 · 旅行 · 受信箱 · 文書'
          ],
          ctaLabel: '11 次元ライフセンターを見る',
          windowTitle: 'LifeSpace + DocumentParser + MeetingNoteService',
          windowBadge: '40p PDF · OCR · Speech-to-Task',
          previewCode: `[PDFKit + Vision OCR] "Q4製品発表資料.pdf" (32 ページ) を解析完了
[MeetingNoteService] 18 分の会議音声から 4 件のアクション草案を抽出
  1. [Propose Task] 金曜までにビジュアル最終案と料金表を確定 (期限: 金曜 18:00)
  2. [Memory Link]  ナレッジグラフ「ATLAS 2.0 公開」へ自動リンク`
        }
      }
    },
    ko: {
      strings: {
        ctxUnit: '컨텍스트',
        ceilingWarn: (name, max) => `(현재 ${name} 모델은 최대 ${max} 추론 깊이까지 지원합니다. 상위 모델로 전환해 잠금을 해제하세요)`,
        traceHeader: (m, l) => `Model: ${m.name} | Reasoning: ${l.label} | Tier: ${l.minTier}`,
        perMonth: ' / 월',
        perYear: ' / 년',
        freeCta: '무료로 시작하기',
        enterpriseCta: '도입 문의하기',
        subscribeCta: (n) => `${n} 구독하기`
      },
      models: {
        'atlas-astryv': {
          tagline: '초경량 · Apple Silicon MLX',
          runtime: 'Apple Silicon 온디바이스 고속 엔진 · 네트워크 지연 없음',
          maxReasoningLabel: 'High (높음)',
          quotaCost: '클라우드 토큰 0 소모 (온디바이스 무료)',
          tags: ['즉각 응답', '요약 번역', '수신함 분류', '가벼운 코드'],
          desc: 'iPhone · Mac Apple Silicon 칩에 최적화된 경량 온디바이스 모델입니다. 클라우드 사용량 없이 일상 메모와 분류를 즉시 처리합니다.',
          samplePrompt: '방금 남긴 4개 음성 메모를 오늘 실행할 체크리스트로 정리해 줘',
          sampleTrace: [
            '[MLX Local] 온디바이스 양자화 가중치 상주 로드 완료',
            '[NLEmbedding] 최근 24시간 기억 파편 조회 · 네트워크 지연 0ms',
            '예상 소요 시간이 포함된 우선순위 작업 3건 생성'
          ]
        },
        'atlas-kerovi': {
          tagline: '전문 추론 · 엔지니어링 균형',
          runtime: 'Apple Silicon 프로 엔진 · 구조화된 코드 추론',
          maxReasoningLabel: 'Extra (매우 높음)',
          quotaCost: '클라우드 토큰 0 소모 (온디바이스 무료)',
          tags: ['개발 엔지니어링', '논리 분해', '디버깅', '구조화 설계'],
          desc: '빠른 속도와 코드 엔지니어링 수준의 정교한 논리 체인을 결합한 모델로, 256K 컨텍스트로 전체 모듈과 기술 문서를 분석합니다.',
          samplePrompt: 'SyncEngine 충돌 병합 로직을 감사하고 잠재적 동시성 경합을 찾아줘',
          sampleTrace: [
            '[MLX Local Pro] Extra 다단계 검증 체인 활성화',
            '[Work/Code Mode] SwiftUI Actor 격리 경계 및 #syncSeq 커서 점검',
            '멱등성 재시도 Diff 패치 2건 및 롤백 스냅샷 제안'
          ]
        },
        'atlas-velqor': {
          tagline: '딥 인텔리전스 · 장문 & 교차 문서 종합',
          runtime: 'ATLAS 클라우드 딥 클러스터 · 장문 교차 분석',
          maxReasoningLabel: 'Ultra (울트라)',
          quotaCost: '클라우드 토큰 할당량 사용 (Pro 이상)',
          tags: ['심층 리서치', '교차 문서 분석', '전략 기획', '지식 종합'],
          desc: '최대 40페이지 PDF + Vision OCR 정독, 프로젝트 간 종합 분석, 실행 가능한 전략 기획서 작성에 최적화된 심층 엔진입니다.',
          samplePrompt: '경쟁사 PDF 리포트 3건과 내 노트를 종합해 Q3 제품 로드맵 비교표 작성',
          sampleTrace: [
            '[ATLAS Cloud Deep] 512K 컨텍스트 로드 · Ultra 다단계 교차 검색',
            '[PDFKit + Vision OCR] 40페이지 도표 데이터와 기억 그래프 엔티티 정렬',
            '출처 인용이 포함된 전략 비교 매트릭스 및 4대 마일스톤 생성'
          ]
        },
        'atlas-orvynt': {
          tagline: '플래그십 · 1M 컨텍스트 멀티 에이전트 총괄',
          runtime: 'ATLAS 플래그십 클라우드 코어 · 초대형 아키텍처 추론',
          maxReasoningLabel: 'Max (극한)',
          quotaCost: 'VIP 우선 레인 (Max / Ultra / Enterprise에서 Max 잠금 해제)',
          tags: ['플래그십 설계', '레드팀 감사', '멀티 에이전트', '심층 연구'],
          desc: '전체 1M 컨텍스트와 최고 Max 단계 레드팀 반성 추론을 지원하는 ATLAS 플래그십 모델로 멀티 에이전트 오케스트레이션에 최적화되어 있습니다.',
          samplePrompt: '/architect iOS · macOS · Web 오프라인 우선 동기화 아키텍처 설계 및 레드팀 감사',
          sampleTrace: [
            '[Supervisor + Evaluator-Critic] 1M 컨텍스트 & Max 레드팀 모드 가동',
            '[Lifecycle Hooks] PreDispatch 할당량 검증 · PreToolUse 시크릿 마스킹',
            '3단계 상태 머신 설계, 경계 부하 테스트 및 롤백 보장안 완성'
          ]
        }
      },
      levels: {
        fast: { label: 'Fast · 초고속', budget: '초저지연 응답', note: '/triage 메모 정리나 즉각적인 문장 다듬기에 적합한 즉시 응답 모드.', minTier: 'Free' },
        medium: { label: 'Medium · 균형', budget: '경량 검증 체인', note: '속도와 논리를 균형 있게 유지하는 일상 대화·일정 관리 기본 단계.', minTier: 'Free' },
        high: { label: 'High · 높음', budget: '다단계 논리', note: '코드, 표 데이터, 다중 제약 조건 작업의 정확도를 크게 높입니다.', minTier: 'Free (Astryv 한도)' },
        extra: { label: 'Extra · 매우 높음', budget: '엔지니어링 검증', note: 'Plus 이상 잠금 해제. 다중 파일 디버깅 및 구조화 기획에 적합합니다.', minTier: 'Plus (Kerovi 한도)' },
        ultra: { label: 'Ultra · 울트라', budget: '심층 교차 종합', note: 'Pro 이상 잠금 해제. 다중 문서 리서치와 장기 기억 연관 분석을 수행합니다.', minTier: 'Pro (Velqor 한도)' },
        max: { label: 'Max · 극한', budget: '플래그십 레드팀 감사', note: 'Max / Ultra / Enterprise + Orvynt 전용. 다중 자기 검증 루프를 실행합니다.', minTier: 'Max / Orvynt' }
      },
      tabs: {
        models: {
          kicker: 'FOUR-TIER MODEL MATRIX & 6-LEVEL REASONING',
          title: '온디바이스 제로 지연부터 1M 플래그십까지, 4종의 전용 AI 모델',
          desc: 'ATLAS는 모델 선택과 추론 깊이를 분리합니다. 가벼운 분류는 로컬 Apple Silicon MLX(Astryv · Kerovi)에서 오프라인으로 처리하고, 심층 종합과 레드팀 감사는 Velqor(512K)와 Orvynt(1M)로 자동 라우팅합니다.',
          bullets: [
            '4대 전용 모델: Astryv (128K) · Kerovi (256K) · Velqor (512K) · Orvynt (1M)',
            '6단계 추론 깊이 슬라이더: Fast / Medium / High / Extra / Ultra / Max',
            '10대 AI 채널 자유 전환: 온디바이스 MLX + OpenAI / Claude / Gemini / DeepSeek / Qwen / Kimi BYOK'
          ],
          ctaLabel: 'Ask에서 바로 모델 전환하기',
          windowTitle: 'AtlasModelExperience · 실시간 라우터',
          windowBadge: '별도 키 없이 즉시 사용',
          previewCode: `// AtlasModelSettings.swift · 하이브리드 라우팅 예시
router.select(task: "멀티 디바이스 증분 동기화 상태 머신 감사")
├─ 로컬 경량 후보: atlas-kerovi (Apple Silicon MLX · 256K · 0 Cloud Token)
├─ 심층 추론 경로: atlas-orvynt (ATLAS Flagship Engine · 1M · Max)
└─ 보안 훅 (PreToolUse): Bearer / API Key / Private Token 자동 마스킹`
        },
        workmode: {
          kicker: 'WORK / CODE ENGINEERING MODE & 6 PERSONAS',
          title: 'Plan은 명확하게, Diff는 감사 가능하게, 변경은 즉시 롤백 가능',
          desc: '채팅창을 제어 가능한 실행 워크스페이스로 확장합니다. 6가지 전문가 페르소나와 다단계 워크플로로 모든 파일 변경은 승인 큐를 거쳐 확정됩니다.',
          bullets: [
            '다단계 상태 머신: Inspecting → Planning → Clarification → Applying → Verified',
            '3단계 승인 정책: Read-Only(읽기 전용) / Ask First(확인 후 반영) / Auto Apply',
            '6대 전문가 역할(범용 / 코드 리뷰 / 아키텍처 / 표현 다듬기 / 번역 / 실행 분해) + Context X-Ray'
          ],
          ctaLabel: 'Ask 엔지니어링 모드 체험',
          windowTitle: 'CodexWorkflowEngine · Work Mode',
          windowBadge: 'Approval: Ask First',
          previewCode: `[Stage 1 · Inspecting] 대상 모듈 및 연관 Memory Vault 컨텍스트 로드
[Stage 2 · Planning]   3단계 변경 계획 수립 · 리스크 등급: Low
[Stage 3 · Diff Queue] PendingFileChange #18 · SyncEngine.swift (+42 / -11)
  ✓ 스냅샷 체크포인트 저장됨 · 원클릭 적용 또는 즉시 롤백`
        },
        skills: {
          kicker: 'SKILLS (SKILL.MD) · MCP SERVERS · LIFECYCLE HOOKS',
          title: 'Anthropic Agent Skills 및 MCP에 맞춘 개방형 에이전트 아키텍처',
          desc: '불투명한 단일 응답을 넘어 4가지 오케스트레이션 토폴로지, 8개 내장 SKILL.md, 6개 보안 MCP 서버, 5개 결정론적 라이프사이클 훅으로 구성됩니다.',
          bullets: [
            '4대 오케스트레이션: ReAct 루프 · Plan & Verify · Supervisor 분배 · Evaluator-Critic',
            '8대 내장 슬래시 스킬 (/triage /review /research /architect /distill /audit /brief /handoff)',
            '6대 MCP 커넥터 (Workspace / Memory Vault / GitHub Read-Only / Sequential Thinking 등)'
          ],
          ctaLabel: 'Agents 콘솔 열기',
          windowTitle: 'AtlasAgentArchitectureService · 오케스트레이션',
          windowBadge: '4 Topologies · 8 Skills · 6 MCP',
          previewCode: `> /audit 지난주 작업 완료율과 기억 충돌을 점검하고 Morning Brief 생성
[PreDispatch Hook]  할당량 및 모델 상한 검증 · Ceiling OK
[Supervisor]        Planner + Curator + Guardian 병렬 협업 실행
[MCP: MemoryVault]  코사인 유사도 기반 중복 제거 완료 (병합 제안 2건)
[Guardian Policy]   외부 Webhook 승인을 Approval Queue에 대기 등록`
        },
        focus: {
          kicker: 'ORBITAL WORKSPACE · INSIGHTS TELEMETRY · DEEP FOCUS',
          title: '90일 리듬 히트맵, 실시간 연산 텔레메트리 및 백색소음 집중 캡슐',
          desc: '단순 할 일 목록을 넘어 90일 집중 히트맵, 모델별 지연시간과 토큰 통계, 습관 연속 기록, Web Audio 사운드스케이프를 하나로 결합했습니다.',
          bullets: [
            'Insights 실측 텔레메트리: 모델별 토큰 소비·평균 지연시간·성공률 통계 및 CSV 내보내기',
            'Deep Focus 집중 타이머(15/25/45/60분) + 하위 체크리스트 + 빗소리/웜 노이즈 사운드',
            '전 생애주기 관리: 90일 활동 히트맵, 습관 스트릭, Morning Brief 원클릭 보관'
          ],
          ctaLabel: 'Workspace에서 집중 모드 체험',
          windowTitle: 'AtlasInsights + AtlasFocusEngine · 실시간 텔레메트리',
          windowBadge: 'Heatmap · Telemetry · Audio',
          previewCode: `25:00 Focus Session 완료 · 사운드: Soft Rain
├─ 오늘 집중 누적: +25 min · 연속 습관 Streak: 14 Days
├─ Insights Telemetry: 평균 응답 0.84s · 온디바이스 절감 비중 68%
└─ AtlasOS Sync: 90일 히트맵 실시간 반영 · syncSeq #1428`
        },
        life: {
          kicker: 'VISION OCR · MEETING NOTES · 11-MODULE LIFE OS',
          title: '40페이지 PDF · Vision OCR 분석, 음성 회의록 및 11모듈 라이프 허브',
          desc: '흩어진 비정형 문서를 즉시 실행 가능한 지식으로 전환합니다. 최대 40페이지 PDF 분석, Vision OCR, 음성 회의록 전사를 11개 라이프 뷰와 연결합니다.',
          bullets: [
            '문서 지능: PDFKit(최대 40p) + Apple Vision OCR + iOS 공유 시트 원클릭 저장',
            '회의록 워크플로: SFSpeechRecognizer 전사 → 마크다운 요약 → AgentProposal 할 일 생성',
            '11-in-1 라이프 매트릭스: 칸반 · 캘린더 · 타임라인 · 프로젝트 · 습관 · 여정 · 수신함 · 문서'
          ],
          ctaLabel: '11차원 라이프 센터 둘러보기',
          windowTitle: 'LifeSpace + DocumentParser + MeetingNoteService',
          windowBadge: '40p PDF · OCR · Speech-to-Task',
          previewCode: `[PDFKit + Vision OCR] "Q4-출시-브리프.pdf" (32페이지) 분석 완료
[MeetingNoteService] 18분 회의 음성 전사 → 실행 가능한 할 일 초안 4건 생성
  1. [Propose Task] 금요일까지 메인 비주얼 및 가격표 확정 (마감: 금 18:00)
  2. [Memory Link]  지식 그래프 프로젝트 "ATLAS 2.0 출시" 노드 자동 연결`
        }
      }
    }
  };

  const _showcaseLoc = resolveShowcaseLocale();
  const _tr = SHOWCASE_TRANSLATIONS[_showcaseLoc] || {};
  const _S = Object.assign({
    ctxUnit: '上下文',
    ceilingWarn: (name, max) => `（当前所选模型 ${name} 推理上限为 ${max}；切换到更强模型可解锁此深度）`,
    traceHeader: (m, l) => `Model: ${m.name} | Reasoning: ${l.label} | Tier: ${l.minTier}`,
    perMonth: ' / 月',
    perYear: ' / 年',
    freeCta: '免费开始使用',
    enterpriseCta: '联系团队合作',
    subscribeCta: (n) => `认证并订阅 ${n}`
  }, _tr.strings || {});

  const PRICING_TIER_OVERRIDES = {
    'zh-HK': {
      free: { tagline: '輕度個人助手與體驗端側私隱 AI', tokens: '1M Tokens / 月', chats: '150 次對話 / 月', agents: '30 次 Agent 調度 / 月', reasoning: '最高 High (高)', memoryLimit: '500 條記憶 · 120 份文件', ocrLimit: '每日 30 次 OCR/語音 · 3 部裝置', extras: '端側 Apple Silicon & BYOK 零雲端消耗', highlights: ['Apple Silicon 本機推論 & 4 模型體驗', '每月 1M 雲端 Token（免費即享高質回答）', '最多 3 部裝置即時增量同步'] },
      plus: { tagline: '高頻生產力與全能效率工具', tokens: '8M Tokens / 月', chats: '1,000 次對話 / 月', agents: '180 次 Agent 調度 / 月', reasoning: '最高 Extra (極高)', memoryLimit: '5,000 條記憶 · 1,200 份文件', ocrLimit: '每日 200 次 OCR/語音 · 6 部裝置', extras: '解鎖 Work 工程模式與語音/OCR 解析', highlights: ['8M 雲端 Token + 180 次 Agent 自動任務', '解鎖 Extra 級工程推論與 Work 程式碼 Diff', '開放語音會議紀要與每日 200 次視覺 OCR'] },
      pro: { tagline: '全棧個人智能中樞（推薦首選）', badge: '最受歡迎', tokens: '30M Tokens / 月', chats: '4,000 次對話 / 月', agents: '800 次 Agent 調度 / 月', reasoning: '最高 Ultra (超強)', memoryLimit: '25,000 條記憶 · 6,000 份文件', ocrLimit: '無限 OCR/語音 · 15 部裝置', extras: '完整 Work 模式 · 自動簡報 · 外部連接器', highlights: ['30M 雲端 Token + 解鎖 Ultra 長程推演', '每日晨報自動生成 + GitHub / Webhook 連接器', '無限 OCR 辨識、語音轉錄與 15 部裝置同步'] },
      pro_plus: { tagline: '重度開發者、設計師與創作者', badge: '3.3x Pro 算力', tokens: '100M Tokens / 月', chats: '12,000 次對話 / 月', agents: '3,000 次 Agent 調度 / 月', reasoning: '最高 Ultra (超強)', memoryLimit: '100,000 條記憶 · 30,000 份文件', ocrLimit: '無限 OCR/語音 · 無限裝置', extras: '大規模知識庫檢索與高併發智能體隊列', highlights: ['100M 月度 Token 池（Pro 之 3.3 倍）', '3,000 次自主 Agent 執行與不限裝置數量', '100,000 條知識星圖實體容量'] },
      max: { tagline: '研究專家與大型複雜工程工作流', badge: '解鎖 Max 推理', tokens: '300M Tokens / 月', chats: '40,000 次對話 / 月', agents: '10,000 次 Agent 調度 / 月', reasoning: '最高 Max (極限)', memoryLimit: '無限記憶 · 無限文件', ocrLimit: '無限 OCR/語音 · 無限裝置', extras: '解鎖 Pro Studio 多維紅隊研判與並行編排', highlights: ['完整解鎖 Max 級深度推演與 Atlas Orvynt (1M)', 'Pro Studio：多智能體並行編排與紅隊驗證', '無限記憶、無限文件與高優先級併發隊列'] },
      ultra: { tagline: '前沿探索者 · VIP 獨佔高速算力', badge: '旗艦十億 · VIP', tokens: '十億 (1,000M) Tokens / 月', chats: '150,000 次對話 / 月', agents: '30,000 次 Agent 調度 / 月', reasoning: '最高 Max (VIP 通道)', memoryLimit: '無限記憶 · 無限文件', ocrLimit: '無限 OCR/語音 · 無限裝置', extras: 'VIP Compute Lane 獨佔算力 + 1v1 顧問', highlights: ['每月 1,000M Token 旗艦配額 + VIP 低延遲通道', '30,000 次高併發工作流與長上下文科研支援', '搶先體驗內測模型與專屬 1v1 支援'] },
      enterprise: { tagline: '企業組織協作 · 私有部署與審計合規', badge: '組織合作', tokens: '3B+ 組織共享池 / 月', chats: '500,000+ 對話 / 月', agents: '100,000+ Agent 執行 / 月', reasoning: '最高 Max + 組織自訂', memoryLimit: '無限組織共享知識空間', ocrLimit: '企業客製裝置數與私有化閘道', extras: 'SSO / RBAC 審計日誌 / 專屬 SLA', highlights: ['獨立部署閘道、組織級脫敏與全鏈路審計', '團隊共享記憶星圖、自訂 SKILL.md 與 MCP', '專屬 SLA 保障與企業級模型微調支援'] }
    },
    'zh-TW': {
      free: { tagline: '輕度個人助手與體驗端側隱私 AI', tokens: '1M Tokens / 月', chats: '150 次對話 / 月', agents: '30 次 Agent 排程 / 月', reasoning: '最高 High (高)', memoryLimit: '500 條記憶 · 120 份文件', ocrLimit: '每日 30 次 OCR/語音 · 3 部裝置', extras: '端側 Apple Silicon & BYOK 零雲端消耗', highlights: ['Apple Silicon 本機推論 & 4 模型體驗', '每月 1M 雲端 Token（免費即享高質回答）', '最多 3 部裝置即時增量同步'] },
      plus: { tagline: '高頻生產力與全能效率工具', tokens: '8M Tokens / 月', chats: '1,000 次對話 / 月', agents: '180 次 Agent 排程 / 月', reasoning: '最高 Extra (極高)', memoryLimit: '5,000 條記憶 · 1,200 份文件', ocrLimit: '每日 200 次 OCR/語音 · 6 部裝置', extras: '解鎖 Work 工程模式與語音/OCR 解析', highlights: ['8M 雲端 Token + 180 次 Agent 自動任務', '解鎖 Extra 級工程推論與 Work 程式碼 Diff', '開放語音會議紀要與每日 200 次視覺 OCR'] },
      pro: { tagline: '全棧個人智慧中樞（推薦首選）', badge: '最受歡迎', tokens: '30M Tokens / 月', chats: '4,000 次對話 / 月', agents: '800 次 Agent 排程 / 月', reasoning: '最高 Ultra (超強)', memoryLimit: '25,000 條記憶 · 6,000 份文件', ocrLimit: '無限 OCR/語音 · 15 部裝置', extras: '完整 Work 模式 · 自動晨報 · 外部連接器', highlights: ['30M 雲端 Token + 解鎖 Ultra 長程推演', '每日晨報自動產生 + GitHub / Webhook 連接器', '無限 OCR 辨識、語音轉錄與 15 部裝置同步'] },
      pro_plus: { tagline: '重度開發者、設計師與創作者', badge: '3.3x Pro 算力', tokens: '100M Tokens / 月', chats: '12,000 次對話 / 月', agents: '3,000 次 Agent 排程 / 月', reasoning: '最高 Ultra (超強)', memoryLimit: '100,000 條記憶 · 30,000 份文件', ocrLimit: '無限 OCR/語音 · 無限裝置', extras: '大規模知識庫檢索與高併發智慧體佇列', highlights: ['100M 月度 Token 池（Pro 之 3.3 倍）', '3,000 次自主 Agent 執行與不限裝置數量', '100,000 條知識星圖實體容量'] },
      max: { tagline: '研究專家與大型複雜工程工作流', badge: '解鎖 Max 推論', tokens: '300M Tokens / 月', chats: '40,000 次對話 / 月', agents: '10,000 次 Agent 排程 / 月', reasoning: '最高 Max (極限)', memoryLimit: '無限記憶 · 無限文件', ocrLimit: '無限 OCR/語音 · 無限裝置', extras: '解鎖 Pro Studio 多維紅隊研判與平行編排', highlights: ['完整解鎖 Max 級深度推演與 Atlas Orvynt (1M)', 'Pro Studio：多智慧體平行編排與紅隊驗證', '無限記憶、無限文件與高優先級併發佇列'] },
      ultra: { tagline: '前沿探索者 · VIP 獨佔高速算力', badge: '旗艦十億 · VIP', tokens: '十億 (1,000M) Tokens / 月', chats: '150,000 次對話 / 月', agents: '30,000 次 Agent 排程 / 月', reasoning: '最高 Max (VIP 通道)', memoryLimit: '無限記憶 · 無限文件', ocrLimit: '無限 OCR/語音 · 無限裝置', extras: 'VIP Compute Lane 獨佔算力 + 1v1 顧問', highlights: ['每月 1,000M Token 旗艦配額 + VIP 低延遲通道', '30,000 次高併發工作流與長上下文科研支援', '搶先體驗內測模型與專屬 1v1 支援'] },
      enterprise: { tagline: '企業組織協作 · 私有部署與稽核合規', badge: '組織合作', tokens: '3B+ 組織共享池 / 月', chats: '500,000+ 對話 / 月', agents: '100,000+ Agent 執行 / 月', reasoning: '最高 Max + 組織自訂', memoryLimit: '無限組織共享知識空間', ocrLimit: '企業客製裝置數與私有化閘道', extras: 'SSO / RBAC 稽核日誌 / 專屬 SLA', highlights: ['獨立部署閘道、組織級脫敏與全鏈路稽核', '團隊共享記憶星圖、自訂 SKILL.md 與 MCP', '專屬 SLA 保障與企業級模型微調支援'] }
    },
    en: {
      free: { tagline: 'Everyday assistant & private on-device AI', tokens: '1M Tokens / mo', chats: '150 Chats / mo', agents: '30 Agent Runs / mo', reasoning: 'Up to High', memoryLimit: '500 Memories · 120 Docs', ocrLimit: '30 OCR/Voice per day · 3 Devices', extras: '0 cloud quota for local MLX & BYOK', highlights: ['Apple Silicon local MLX inference & 4 models', '1M monthly cloud tokens included free', 'Incremental sync across up to 3 devices'] },
      plus: { tagline: 'Daily productivity & power tools', tokens: '8M Tokens / mo', chats: '1,000 Chats / mo', agents: '180 Agent Runs / mo', reasoning: 'Up to Extra', memoryLimit: '5,000 Memories · 1,200 Docs', ocrLimit: '200 OCR/Voice per day · 6 Devices', extras: 'Unlocks Work engineering & OCR/Voice', highlights: ['8M cloud tokens + 180 autonomous agent runs', 'Extra engineering reasoning & Work diff review', 'Voice meeting notes & 200 daily Vision OCR'] },
      pro: { tagline: 'Full-stack Personal Intelligence OS (Recommended)', badge: 'Most Popular', tokens: '30M Tokens / mo', chats: '4,000 Chats / mo', agents: '800 Agent Runs / mo', reasoning: 'Up to Ultra', memoryLimit: '25,000 Memories · 6,000 Docs', ocrLimit: 'Unlimited OCR/Voice · 15 Devices', extras: 'Full Work Mode · Briefings · Connectors', highlights: ['30M cloud tokens + Ultra deep synthesis', 'Automated Daily Briefs + GitHub & Webhooks', 'Unlimited OCR/voice & 15-device sync'] },
      pro_plus: { tagline: 'Heavy builders, designers & researchers', badge: '3.3x Pro Compute', tokens: '100M Tokens / mo', chats: '12,000 Chats / mo', agents: '3,000 Agent Runs / mo', reasoning: 'Up to Ultra', memoryLimit: '100,000 Memories · 30,000 Docs', ocrLimit: 'Unlimited OCR/Voice · Unlimited Devices', extras: 'Large vault retrieval & high-concurrency queue', highlights: ['100M monthly token pool (3.3x Pro quota)', '3,000 agent workflows & unlimited devices', '100,000 knowledge graph nodes capacity'] },
      max: { tagline: 'Deep research & large engineering systems', badge: 'Unlocks Max Depth', tokens: '300M Tokens / mo', chats: '40,000 Chats / mo', agents: '10,000 Agent Runs / mo', reasoning: 'Full Max (1M Orvynt)', memoryLimit: 'Unlimited Memories · Unlimited Docs', ocrLimit: 'Unlimited OCR/Voice · Unlimited Devices', extras: 'Pro Studio multi-agent red-team orchestration', highlights: ['Full Max red-team reasoning & 1M Orvynt access', 'Pro Studio parallel Supervisor & Critic loops', 'Unlimited knowledge graph + priority lane'] },
      ultra: { tagline: 'Frontier builders · Dedicated VIP compute lane', badge: '1B Tokens · VIP', tokens: '1B (1,000M) Tokens / mo', chats: '150,000 Chats / mo', agents: '30,000 Agent Runs / mo', reasoning: 'Max Priority VIP Lane', memoryLimit: 'Unlimited Memories · Unlimited Docs', ocrLimit: 'Unlimited OCR/Voice · Unlimited Devices', extras: 'VIP Compute Lane + 1-on-1 Advisory', highlights: ['1 Billion monthly tokens + low-latency VIP lane', '30,000 concurrent agent runs & long-context', 'Early preview access + dedicated 1:1 onboarding'] },
      enterprise: { tagline: 'Teams & orgs · Private gateway & audit logs', badge: 'Enterprise', tokens: '3B+ Shared Pool / mo', chats: '500,000+ Chats / mo', agents: '100,000+ Runs / mo', reasoning: 'Max + Custom Org Policies', memoryLimit: 'Unlimited Org Knowledge Vault', ocrLimit: 'Custom Device Fleets & Private Gateway', extras: 'SSO / RBAC Audit Logs / Dedicated SLA', highlights: ['Private deployment, org-wide secret redaction & audit', 'Shared Memory Graph, custom SKILL.md & MCP', 'Contractual SLA & custom model fine-tuning'] }
    },
    ja: {
      free: { tagline: '日常のアシスタントとローカル完結 AI を体験', tokens: '1M トークン / 月', chats: '月間 150 回対話', agents: '月間 30 回 Agent 実行', reasoning: '最大 High', memoryLimit: '記憶 500件 · 書類 120件', ocrLimit: 'OCR・音声 30回/日 · 3台', extras: 'ローカル MLX・BYOK は枠消費ゼロ', highlights: ['Apple Silicon 端末推論・4モデル利用', '月 1M クラウドトークン無料付与', '最大 3 台のデバイス間で差分同期'] },
      plus: { tagline: '毎日の生産性向上と実務ワークフロー向け', tokens: '8M トークン / 月', chats: '月間 1,000 回対話', agents: '月間 180 回 Agent 実行', reasoning: '最大 Extra', memoryLimit: '記憶 5,000件 · 書類 1,200件', ocrLimit: 'OCR・音声 200回/日 · 6台', extras: 'Work モード・音声・OCR 解析を解放', highlights: ['8M トークン + 180 回自動タスク実行', 'Extra エンジニア推論・コード Diff 審査', '音声議事録と毎日 200 回 Vision OCR'] },
      pro: { tagline: 'フル機能パーソナル OS（一番人気）', badge: '一番人気', tokens: '30M トークン / 月', chats: '月間 4,000 回対話', agents: '月間 800 回 Agent 実行', reasoning: '最大 Ultra', memoryLimit: '記憶 25,000件 · 書類 6,000件', ocrLimit: 'OCR・音声 無制限 · 15台', extras: 'Work 完全版・自動ブリーフ・外部連携', highlights: ['30M トークン + Ultra 深層統合を解放', '毎朝の自動ブリーフィング + GitHub 連携', 'OCR 無制限・15 台デバイス完全同期'] },
      pro_plus: { tagline: 'ヘビー開発者・デザイナー・クリエイター向け', badge: 'Pro 比 3.3 倍', tokens: '100M トークン / 月', chats: '月間 12,000 回対話', agents: '月間 3,000 回 Agent 実行', reasoning: '最大 Ultra', memoryLimit: '記憶 100,000件 · 書類 30,000件', ocrLimit: 'OCR・音声 無制限 · 台数無制限', extras: '大規模ナレッジ検索・高並列エージェント', highlights: ['月 100M トークン（Pro の 3.3 倍）', '3,000 回自律エージェント実行・台数無制限', '10万ノードのナレッジグラフ容量'] },
      max: { tagline: '高度リサーチと大規模エンジニアリングに最適', badge: 'Max 推論を解放', tokens: '300M トークン / 月', chats: '月間 40,000 回対話', agents: '月間 10,000 回 Agent 実行', reasoning: '最大 Max (1M Orvynt)', memoryLimit: '記憶 無制限 · 書類 無制限', ocrLimit: 'OCR・音声 無制限 · 台数無制限', extras: 'Pro Studio マルチエージェント並列オーケストレーション', highlights: ['Max レッドチーム推論と Orvynt (1M) 完全解放', '並列 Supervisor・Critic 自己検証ループ', '無制限ナレッジ + 高優先キュー'] },
      ultra: { tagline: '先端研究者・VIP 専有ハイスピード演算レーン', badge: '10億トークン · VIP', tokens: '10億 (1,000M) / 月', chats: '月間 150,000 回対話', agents: '月間 30,000 回 Agent 実行', reasoning: 'Max VIP 専有レーン', memoryLimit: '記憶 無制限 · 書類 無制限', ocrLimit: 'OCR・音声 無制限 · 台数無制限', extras: 'VIP 専有レーン + 1対1 技術アドバイザリー', highlights: ['月間 10 億トークン枠 + VIP 低遅延レーン', '30,000 回高並列ワークフロー実行', '先行モデル体験と専任サポート'] },
      enterprise: { tagline: '法人・チーム協働 · 専用環境と監査ログ', badge: '法人向け', tokens: '30億+ 共有プール / 月', chats: '月間 500,000 回以上', agents: '月間 100,000 回以上', reasoning: 'Max + 法人カスタム規約', memoryLimit: '組織共有ナレッジ無制限', ocrLimit: '法人端末管理・専用ゲートウェイ', extras: 'SSO / RBAC 監査ログ・専任 SLA', highlights: ['専用ゲートウェイ・機密保護と完全監査ログ', 'チーム共有記憶グラフ・カスタム MCP 対応', 'SLA 保証・法人専用モデル調整'] }
    },
    ko: {
      free: { tagline: '일상 어시스턴트 및 온디바이스 프라이버시 체험', tokens: '월 1M 토큰', chats: '월 150회 대화', agents: '월 30회 에이전트 실행', reasoning: '최대 High', memoryLimit: '기억 500건 · 문서 120건', ocrLimit: '일 30회 OCR/음성 · 기기 3대', extras: '로컬 MLX & BYOK 토큰 0 소모', highlights: ['Apple Silicon 온디바이스 추론 & 4종 모델', '매월 1M 클라우드 토큰 무료 제공', '최대 3대 기기 실시간 증분 동기화'] },
      plus: { tagline: '고빈도 생산성 및 올인원 워크플로 도구', tokens: '월 8M 토큰', chats: '월 1,000회 대화', agents: '월 180회 에이전트 실행', reasoning: '최대 Extra', memoryLimit: '기억 5,000건 · 문서 1,200건', ocrLimit: '일 200회 OCR/음성 · 기기 6대', extras: 'Work 코드 모드 & 음성·OCR 잠금 해제', highlights: ['8M 클라우드 토큰 + 180회 에이전트 실행', 'Extra 엔지니어링 추론 및 Diff 검토', '음성 회의록 요약 및 일 200회 Vision OCR'] },
      pro: { tagline: '풀스택 개인 인텔리전스 허브 (가장 추천)', badge: '인기 플랜', tokens: '월 30M 토큰', chats: '월 4,000회 대화', agents: '월 800회 에이전트 실행', reasoning: '최대 Ultra', memoryLimit: '기억 25,000건 · 문서 6,000건', ocrLimit: 'OCR/음성 무제한 · 기기 15대', extras: '전체 Work 모드 · 자동 브리핑 · 외부 커넥터', highlights: ['30M 토큰 + Ultra 심층 장기 추론 해제', '매일 아침 자동 브리핑 + GitHub/Webhook', '무제한 OCR/전사 & 최대 15대 기기 동기화'] },
      pro_plus: { tagline: '전문 개발자, 디자이너 및 크리에이터용', badge: 'Pro 대비 3.3배', tokens: '월 100M 토큰', chats: '월 12,000회 대화', agents: '월 3,000회 에이전트 실행', reasoning: '최대 Ultra', memoryLimit: '기억 100,000건 · 문서 30,000건', ocrLimit: 'OCR/음성 무제한 · 기기 무제한', extras: '대규모 지식 검색 및 고성능 에이전트 큐', highlights: ['월 100M 토큰 풀 (Pro의 3.3배)', '3,000회 자율 에이전트 및 무제한 기기', '10만 개 지식 성좌 노드 저장'] },
      max: { tagline: '심층 연구 및 대규모 복잡 엔지니어링 워크플로', badge: 'Max 추론 해제', tokens: '월 300M 토큰', chats: '월 40,000회 대화', agents: '월 10,000회 에이전트 실행', reasoning: '완전한 Max (1M Orvynt)', memoryLimit: '기억 무제한 · 문서 무제한', ocrLimit: 'OCR/음성 무제한 · 기기 무제한', extras: 'Pro Studio 멀티 에이전트 레드팀 병렬 오케스트레이션', highlights: ['Max 레드팀 심층 추론 및 Orvynt (1M) 해제', 'Pro Studio 병렬 Supervisor & Critic 루프', '무제한 저장공간 + 우선 처리 큐'] },
      ultra: { tagline: '프론티어 빌더 · VIP 전용 초고속 연산 레인', badge: '10억 토큰 · VIP', tokens: '월 10억 (1,000M) 토큰', chats: '월 150,000회 대화', agents: '월 30,000회 에이전트 실행', reasoning: 'Max VIP 전용 레인', memoryLimit: '기억 무제한 · 문서 무제한', ocrLimit: 'OCR/음성 무제한 · 기기 무제한', extras: 'VIP 전용 연산 + 1:1 전담 자문', highlights: ['월 10억 토큰 + VIP 저지연 전용 레인', '30,000회 고동시성 에이전트 워크플로', '신규 모델 우선 체험 및 1:1 전담 지원'] },
      enterprise: { tagline: '기업 팀 협업 · 프라이빗 게이트웨이 & 감사 로그', badge: '기업용', tokens: '월 30억+ 조직 공유 풀', chats: '월 500,000회 이상', agents: '월 100,000회 이상', reasoning: 'Max + 기업 맞춤형 정책', memoryLimit: '무제한 조직 지식 공간', ocrLimit: '맞춤형 기기 정책 및 사설 게이트웨이', extras: 'SSO / RBAC 감사 로그 / 전담 SLA', highlights: ['독립 게이트웨이, 키 자동 마스킹 및 감사 로그', '팀 공유 지식 그래프·커스텀 MCP 디렉터리', '전담 SLA 보장 및 기업 전용 미세조정'] }
    }
  };

  const tierOverrides = PRICING_TIER_OVERRIDES[_showcaseLoc] || {};
  const LOCALIZED_PRICING_TIERS = PRICING_TIERS.map((t) =>
    tierOverrides[t.id] ? Object.assign({}, t, tierOverrides[t.id]) : t
  );

  const LOCALIZED_MODELS = ATLAS_MODELS.map((m) =>
    (_tr.models && _tr.models[m.id]) ? Object.assign({}, m, _tr.models[m.id]) : m
  );
  const LOCALIZED_LEVELS = REASONING_LEVELS.map((r) =>
    (_tr.levels && _tr.levels[r.id]) ? Object.assign({}, r, _tr.levels[r.id]) : r
  );
  const LOCALIZED_TABS = {};
  Object.keys(STAGE_TABS).forEach((k) => {
    LOCALIZED_TABS[k] = (_tr.tabs && _tr.tabs[k])
      ? Object.assign({}, STAGE_TABS[k], _tr.tabs[k])
      : STAGE_TABS[k];
  });

  function initStageTabs() {
    document.querySelectorAll('[data-atlas-showcase]').forEach((root) => {
      const tabs = Array.from(root.querySelectorAll('[data-stage-tab]'));
      const kickerEl = root.querySelector('[data-stage-kicker]');
      const titleEl = root.querySelector('[data-stage-title]');
      const descEl = root.querySelector('[data-stage-desc]');
      const bulletsEl = root.querySelector('[data-stage-bullets]');
      const ctaEl = root.querySelector('[data-stage-cta]');
      const winTitleEl = root.querySelector('[data-stage-win-title]');
      const winBadgeEl = root.querySelector('[data-stage-win-badge]');
      const winCodeEl = root.querySelector('[data-stage-win-code]');
      if (!tabs.length) return;

      const renderTab = (key) => {
        const spec = LOCALIZED_TABS[key] || LOCALIZED_TABS.models;
        tabs.forEach((btn) => {
          const active = btn.dataset.stageTab === key;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-selected', String(active));
        });
        if (kickerEl) kickerEl.textContent = spec.kicker;
        if (titleEl) titleEl.textContent = spec.title;
        if (descEl) descEl.textContent = spec.desc;
        if (bulletsEl) {
          bulletsEl.innerHTML = spec.bullets
            .map((b) => `<li><span class="atlas-g-check" aria-hidden="true">✓</span><span>${b}</span></li>`)
            .join('');
        }
        if (ctaEl) {
          ctaEl.textContent = spec.ctaLabel;
          ctaEl.setAttribute('href', spec.ctaHref);
        }
        if (winTitleEl) winTitleEl.textContent = spec.windowTitle;
        if (winBadgeEl) winBadgeEl.textContent = spec.windowBadge;
        if (winCodeEl) winCodeEl.textContent = spec.previewCode;
      };

      tabs.forEach((btn) => {
        btn.addEventListener('click', () => renderTab(btn.dataset.stageTab));
      });
      renderTab(tabs[0].dataset.stageTab || 'models');
    });
  }

  function initModelPlayground() {
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    document.querySelectorAll('[data-atlas-model-matrix]').forEach((root) => {
      const cardsWrap = root.querySelector('[data-model-cards]');
      const detailLogo = root.querySelector('[data-detail-logo]');
      const detailName = root.querySelector('[data-detail-name]');
      const detailRuntime = root.querySelector('[data-detail-runtime]');
      const detailDesc = root.querySelector('[data-detail-desc]');
      const detailQuota = root.querySelector('[data-detail-quota]');
      const detailTags = root.querySelector('[data-detail-tags]');
      const speedBar = root.querySelector('[data-meter-speed]');
      const speedVal = root.querySelector('[data-val-speed]');
      const reasonBar = root.querySelector('[data-meter-reasoning]');
      const reasonVal = root.querySelector('[data-val-reasoning]');
      const synthBar = root.querySelector('[data-meter-synthesis], [data-meter-synth]');
      const synthVal = root.querySelector('[data-val-synthesis]');
      const reasoningStepsEl = root.querySelector('.atlas-g-reasoning-steps');
      const reasoningBtns = Array.from(root.querySelectorAll('[data-reasoning-level]'));
      const traceBox = root.querySelector('[data-reasoning-trace]');
      const reasoningNote = root.querySelector('[data-reasoning-note]');

      let currentModel = LOCALIZED_MODELS[3];
      let currentReasoning = 'high';
      let hasEnteredView = false;
      const meterState = {
        speed: currentModel.speed,
        reasoning: currentModel.reasoning,
        synthesis: currentModel.synthesis
      };
      let meterRaf = 0;

      // Inject interactive spectral slider track below the 6 reasoning depth pills
      let spectralFill = null;
      let spectralCap = null;
      if (reasoningStepsEl && !root.querySelector('.atlas-g-spectral-rail')) {
        const rail = document.createElement('div');
        rail.className = 'atlas-g-spectral-rail';
        rail.setAttribute('aria-hidden', 'true');
        rail.innerHTML = '<div class="atlas-g-spectral-fill"></div><span class="atlas-g-spectral-cap"></span>';
        reasoningStepsEl.insertAdjacentElement('afterend', rail);
        spectralFill = rail.querySelector('.atlas-g-spectral-fill');
        spectralCap = rail.querySelector('.atlas-g-spectral-cap');
      }

      // Inject live telemetry stream header with animated equalizer bars above trace console
      if (traceBox && traceBox.parentElement && !root.querySelector('.atlas-g-trace-shell')) {
        const shell = document.createElement('div');
        shell.className = 'atlas-g-trace-shell';
        shell.innerHTML = `
          <div class="atlas-g-trace-status" aria-hidden="true">
            <span class="atlas-g-trace-eq"><i></i><i></i><i></i><i></i></span>
            <span class="atlas-g-trace-label" data-trace-status-label>STREAM TRACE · ${currentModel.name.toUpperCase()}</span>
          </div>
        `;
        traceBox.parentElement.insertBefore(shell, traceBox);
        shell.appendChild(traceBox);
      }
      const traceStatusLabel = root.querySelector('[data-trace-status-label]');

      if (cardsWrap) {
        cardsWrap.innerHTML = LOCALIZED_MODELS.map((m) => `
          <button type="button" class="atlas-g-model-card" data-model-pick="${m.id}" data-model-card-id="${m.id}">
            <div class="atlas-g-model-head">
              <span class="atlas-g-model-logo-wrap">
                <img class="atlas-g-model-logo" src="${m.logo}" alt="${m.name} Logo" loading="lazy">
              </span>
              <div>
                <h3 class="atlas-g-model-name">${m.name}</h3>
                <span class="atlas-g-model-tagline">${m.tagline}</span>
              </div>
            </div>
            <div class="atlas-g-model-meta">
              <span class="atlas-g-badge-mini">Ctx ${m.context}</span>
              <span class="atlas-g-badge-mini">${m.latency}</span>
              <span class="atlas-g-badge-mini">Max ${m.maxReasoningLabel.split(' ')[0]}</span>
            </div>
            <span class="atlas-g-model-card-bar" aria-hidden="true"></span>
          </button>
        `).join('');
      }

      const animateMetersTo = (model, animateFromZero = false) => {
        if (meterRaf) {
          window.cancelAnimationFrame(meterRaf);
          meterRaf = 0;
        }
        const target = {
          speed: model.speed,
          reasoning: model.reasoning,
          synthesis: model.synthesis
        };
        const applyBarValues = (s, r, y) => {
          if (speedBar) {
            speedBar.style.width = `${s}%`;
            speedBar.style.setProperty('--meter-pct', String(s / 100));
          }
          if (reasonBar) {
            reasonBar.style.width = `${r}%`;
            reasonBar.style.setProperty('--meter-pct', String(r / 100));
          }
          if (synthBar) {
            synthBar.style.width = `${y}%`;
            synthBar.style.setProperty('--meter-pct', String(y / 100));
          }
          if (speedVal) speedVal.textContent = `${Math.round(s)}/100 (${model.latency})`;
          if (reasonVal) reasonVal.textContent = `${Math.round(r)}/100`;
          if (synthVal) synthVal.textContent = `${Math.round(y)}/100`;
        };

        if (reducedMotion && reducedMotion.matches) {
          meterState.speed = target.speed;
          meterState.reasoning = target.reasoning;
          meterState.synthesis = target.synthesis;
          applyBarValues(target.speed, target.reasoning, target.synthesis);
          return;
        }

        const start = animateFromZero
          ? { speed: 0, reasoning: 0, synthesis: 0 }
          : { ...meterState };
        [speedBar, reasonBar, synthBar].forEach((bar) => {
          if (!bar) return;
          bar.classList.remove('is-surging');
          void bar.offsetWidth;
          bar.classList.add('is-surging');
        });

        const duration = 560;
        const t0 = performance.now();
        const step = (now) => {
          const p = Math.min(1, (now - t0) / duration);
          const ease = 1 - Math.pow(1 - p, 3);
          meterState.speed = start.speed + (target.speed - start.speed) * ease;
          meterState.reasoning = start.reasoning + (target.reasoning - start.reasoning) * ease;
          meterState.synthesis = start.synthesis + (target.synthesis - start.synthesis) * ease;
          applyBarValues(meterState.speed, meterState.reasoning, meterState.synthesis);
          if (p < 1) {
            meterRaf = window.requestAnimationFrame(step);
          } else {
            meterRaf = 0;
          }
        };
        meterRaf = window.requestAnimationFrame(step);
      };

      const renderState = (options = {}) => {
        root.dataset.activeModel = currentModel.id;
        root.querySelectorAll('[data-model-pick]').forEach((btn) => {
          btn.classList.toggle('is-selected', btn.dataset.modelPick === currentModel.id);
        });
        if (detailLogo) {
          detailLogo.src = currentModel.logo;
          detailLogo.alt = `${currentModel.name} Logo`;
        }
        if (detailName) detailName.textContent = `${currentModel.name} · ${currentModel.context} ${_S.ctxUnit}`;
        if (detailRuntime) detailRuntime.textContent = currentModel.runtime;
        if (detailDesc) detailDesc.textContent = currentModel.desc;
        if (detailQuota) detailQuota.textContent = currentModel.quotaCost;
        if (detailTags) {
          detailTags.innerHTML = currentModel.tags
            .map((t) => `<span class="atlas-g-chip">${t}</span>`)
            .join('');
        }
        animateMetersTo(currentModel, Boolean(options.fromZero));

        const levelIdx = Math.max(0, LOCALIZED_LEVELS.findIndex((r) => r.id === currentReasoning));
        const maxIdx = Math.max(0, LOCALIZED_LEVELS.findIndex((r) => r.id === currentModel.maxReasoning));
        const level = LOCALIZED_LEVELS[levelIdx];

        if (reasoningStepsEl) {
          reasoningStepsEl.style.setProperty('--reasoning-active-idx', String(levelIdx));
          reasoningStepsEl.style.setProperty('--reasoning-max-idx', String(maxIdx));
        }
        if (spectralFill) {
          spectralFill.style.width = `${(((levelIdx + 1) / LOCALIZED_LEVELS.length) * 100).toFixed(2)}%`;
          spectralFill.dataset.depth = level.id;
        }
        if (spectralCap) {
          spectralCap.style.left = `${(((maxIdx + 1) / LOCALIZED_LEVELS.length) * 100).toFixed(2)}%`;
        }

        reasoningBtns.forEach((btn) => {
          const idx = LOCALIZED_LEVELS.findIndex((r) => r.id === btn.dataset.reasoningLevel);
          btn.classList.toggle('is-active', btn.dataset.reasoningLevel === currentReasoning);
          btn.classList.toggle('is-locked', idx > maxIdx);
        });

        if (reasoningNote) {
          const ceilingWarning = levelIdx > maxIdx
            ? _S.ceilingWarn(currentModel.name, currentModel.maxReasoningLabel)
            : '';
          reasoningNote.textContent = `${level.label} · ${level.budget} — ${level.note} ${ceilingWarning}`.trim();
        }

        if (traceStatusLabel) {
          traceStatusLabel.textContent = `STREAM TRACE · ${currentModel.name.toUpperCase()} · ${level.id.toUpperCase()}`;
        }

        if (traceBox) {
          traceBox.textContent = [
            _S.traceHeader(currentModel, level),
            `Prompt> ${currentModel.samplePrompt}`,
            ...currentModel.sampleTrace
          ].join('\n');
          traceBox.classList.remove('is-refreshing');
          void traceBox.offsetWidth;
          traceBox.classList.add('is-refreshing');
        }

        if (!options.silentSync) {
          root.dispatchEvent(new CustomEvent('atlas:model-selected', { detail: { id: currentModel.id } }));
        }
      };

      root.querySelectorAll('[data-model-pick]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const found = LOCALIZED_MODELS.find((m) => m.id === btn.dataset.modelPick);
          if (found) {
            currentModel = found;
            renderState();
          }
        });
      });

      root.addEventListener('atlas:carousel-sync', (e) => {
        const nextId = e.detail && e.detail.id;
        const found = LOCALIZED_MODELS.find((m) => m.id === nextId);
        if (found && found.id !== currentModel.id) {
          currentModel = found;
          renderState({ silentSync: true });
        }
      });

      reasoningBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          currentReasoning = btn.dataset.reasoningLevel || 'high';
          renderState({ silentSync: true });
        });
      });

      if ('IntersectionObserver' in window && !(reducedMotion && reducedMotion.matches)) {
        const entryObserver = new IntersectionObserver((entries) => {
          if (entries[0].isIntersecting && !hasEnteredView) {
            hasEnteredView = true;
            entryObserver.disconnect();
            renderState({ fromZero: true, silentSync: true });
          }
        }, { threshold: 0.18 });
        entryObserver.observe(root);
      }

      renderState({ silentSync: true });
    });
  }

  function initPricingMatrix() {
    const fxApi = window.ATLASCurrencyFX;
    if (fxApi && typeof fxApi.refreshRates === 'function') {
      fxApi.refreshRates().catch(() => {});
    }
    const defaultCurrency = fxApi
      ? fxApi.getPreferredCurrency(_showcaseLoc)
      : (_showcaseLoc === 'zh-CN' ? 'cny' : 'usd');

    document.querySelectorAll('[data-atlas-pricing]').forEach((root) => {
      let billing = 'monthly';
      let currency = defaultCurrency;

      const gridEl = root.querySelector('[data-tier-grid]');
      const tableBodyEl = root.querySelector('[data-quota-tbody]');
      const fxStatusEl = root.querySelector('[data-fx-status-line]');
      const billingBtns = Array.from(root.querySelectorAll('[data-billing-cycle]'));
      const currencyBtns = Array.from(root.querySelectorAll('[data-currency]'));

      const settleCaption = (fx) => {
        if (!fx || fx.usdAmount === 0) return '';
        if (fx.displayCurrency === 'cny' || fx.displayCurrency === 'usd') return '';
        return {
          en: `≈ ${fx.settlementFormatted} USD billed at checkout`,
          ja: `約 ${fx.settlementFormatted} USD 精算（現地通貨換算目安）`,
          ko: `약 ${fx.settlementFormatted} USD 청구 (실시간 환산 예상가)`,
          'zh-HK': `結帳約以 ${fx.settlementFormatted} USD 等值安全結算`,
          'zh-TW': `結帳約以 ${fx.settlementFormatted} USD 等值安全結算`,
          'zh-CN': `结账按约 ${fx.settlementFormatted} USD 等值安全结算`
        }[_showcaseLoc] || `≈ ${fx.settlementFormatted} USD`;
      };

      const render = () => {
        billingBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.billingCycle === billing));
        currencyBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.currency === currency));

        if (fxStatusEl && fxApi) {
          fxStatusEl.textContent = fxApi.formatRateLine(currency, _showcaseLoc);
        }

        if (gridEl) {
          gridEl.innerHTML = LOCALIZED_PRICING_TIERS.map((tier) => {
            const fx = fxApi ? fxApi.convertPlan(tier.id, billing, currency) : null;
            const price = fx
              ? fx.formatted
              : (billing === 'monthly'
                ? (currency === 'cny' ? tier.monthlyCNY : tier.monthlyUSD)
                : (currency === 'cny' ? tier.annualCNY : tier.annualUSD));
            const suffix = tier.id === 'free'
              ? ''
              : (billing === 'monthly' ? _S.perMonth : _S.perYear);
            const equivText = fx ? settleCaption(fx) : '';
            const badgeHtml = tier.badge
              ? `<span class="atlas-tier-badge">${tier.badge}</span>`
              : '';
            const cardClass = tier.featured
              ? 'atlas-tier-card atlas-tier-card--featured'
              : 'atlas-tier-card';
            const settleCur = fx ? fx.settlementCurrency : (currency === 'cny' ? 'cny' : 'usd');
            const href = tier.id === 'enterprise'
              ? 'contact.html?topic=team'
              : (tier.id === 'free'
                ? 'signup.html'
                : `checkout.html?tier=${encodeURIComponent(tier.id)}&billing=${encodeURIComponent(billing)}&currency=${encodeURIComponent(settleCur)}&display_currency=${encodeURIComponent(currency)}`);
            const ctaText = tier.id === 'free'
              ? _S.freeCta
              : (tier.id === 'enterprise' ? _S.enterpriseCta : _S.subscribeCta(tier.name));

            return `
              <article class="${cardClass}">
                ${badgeHtml}
                <div>
                  <h3 style="margin:0 0 .25rem;font-size:1.18rem;font-weight:750;">${tier.name}</h3>
                  <p style="margin:0 0 .9rem;font-size:.82rem;color:var(--g-subtle);min-height:2.4em;">${tier.tagline}</p>
                  <div class="atlas-tier-price">${price}<small>${suffix}</small></div>
                  ${equivText ? `<div style="margin-top:.2rem;font-size:.73rem;color:var(--g-subtle);font-weight:500;">${equivText}</div>` : ''}
                  <div style="margin:.7rem 0;padding:.45rem .65rem;border-radius:10px;background:var(--g-surface-muted);font-size:.78rem;font-weight:650;color:var(--g-primary);">
                    ${tier.tokens} · ${tier.reasoning}
                  </div>
                  <ul class="atlas-tier-list">
                    <li>${tier.chats}</li>
                    <li>${tier.agents}</li>
                    <li>${tier.memoryLimit}</li>
                    <li>${tier.ocrLimit}</li>
                    ${tier.highlights.slice(0, 2).map((h) => `<li>${h}</li>`).join('')}
                  </ul>
                </div>
                <a href="${href}" class="${tier.featured ? 'atlas-g-btn-primary' : 'atlas-g-btn-secondary'}" style="justify-content:center;width:100%;box-sizing:border-box;">
                  ${ctaText}
                </a>
              </article>
            `;
          }).join('');
        }

        if (tableBodyEl) {
          tableBodyEl.innerHTML = LOCALIZED_PRICING_TIERS.map((tier) => {
            const fx = fxApi ? fxApi.convertPlan(tier.id, billing, currency) : null;
            const price = fx
              ? fx.formatted
              : (billing === 'monthly'
                ? (currency === 'cny' ? tier.monthlyCNY : tier.monthlyUSD)
                : (currency === 'cny' ? tier.annualCNY : tier.annualUSD));
            return `
              <tr>
                <td><strong>${tier.name}</strong></td>
                <td>${price}</td>
                <td>${tier.tokens}</td>
                <td>${tier.chats}</td>
                <td>${tier.agents}</td>
                <td>${tier.reasoning}</td>
                <td>${tier.memoryLimit}</td>
                <td>${tier.ocrLimit}</td>
                <td>${tier.extras}</td>
              </tr>
            `;
          }).join('');
        }
      };

      billingBtns.forEach((b) => {
        b.addEventListener('click', () => {
          billing = b.dataset.billingCycle || 'monthly';
          render();
        });
      });
      currencyBtns.forEach((b) => {
        b.addEventListener('click', () => {
          currency = b.dataset.currency || 'usd';
          if (fxApi) fxApi.setPreferredCurrency(currency);
          render();
        });
      });

      if (fxApi && typeof fxApi.subscribe === 'function') {
        fxApi.subscribe(() => render());
      }

      render();
    });
  }

  function bootGoogleShowcase() {
    initStageTabs();
    initModelPlayground();
    initPricingMatrix();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootGoogleShowcase);
  } else {
    bootGoogleShowcase();
  }

  window.AtlasShowcaseSpec = {
    models: LOCALIZED_MODELS,
    reasoningLevels: LOCALIZED_LEVELS,
    pricingTiers: LOCALIZED_PRICING_TIERS
  };
})();
