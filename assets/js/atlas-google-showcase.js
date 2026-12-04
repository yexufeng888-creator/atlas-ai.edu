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
        const spec = STAGE_TABS[key] || STAGE_TABS.models;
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
      const synthBar = root.querySelector('[data-meter-synthesis]');
      const synthVal = root.querySelector('[data-val-synthesis]');
      const reasoningBtns = Array.from(root.querySelectorAll('[data-reasoning-level]'));
      const traceBox = root.querySelector('[data-reasoning-trace]');
      const reasoningNote = root.querySelector('[data-reasoning-note]');

      let currentModel = ATLAS_MODELS[3];
      let currentReasoning = 'high';

      if (cardsWrap) {
        cardsWrap.innerHTML = ATLAS_MODELS.map((m) => `
          <button type="button" class="atlas-g-model-card" data-model-pick="${m.id}">
            <div class="atlas-g-model-head">
              <img class="atlas-g-model-logo" src="${m.logo}" alt="${m.name} Logo" loading="lazy">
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
          </button>
        `).join('');
      }

      const renderState = () => {
        root.querySelectorAll('[data-model-pick]').forEach((btn) => {
          btn.classList.toggle('is-selected', btn.dataset.modelPick === currentModel.id);
        });
        if (detailLogo) {
          detailLogo.src = currentModel.logo;
          detailLogo.alt = `${currentModel.name} Logo`;
        }
        if (detailName) detailName.textContent = `${currentModel.name} · ${currentModel.context} 上下文`;
        if (detailRuntime) detailRuntime.textContent = currentModel.runtime;
        if (detailDesc) detailDesc.textContent = currentModel.desc;
        if (detailQuota) detailQuota.textContent = currentModel.quotaCost;
        if (detailTags) {
          detailTags.innerHTML = currentModel.tags
            .map((t) => `<span class="atlas-g-chip">${t}</span>`)
            .join('');
        }
        if (speedBar) speedBar.style.width = `${currentModel.speed}%`;
        if (speedVal) speedVal.textContent = `${currentModel.speed}/100 (${currentModel.latency})`;
        if (reasonBar) reasonBar.style.width = `${currentModel.reasoning}%`;
        if (reasonVal) reasonVal.textContent = `${currentModel.reasoning}/100`;
        if (synthBar) synthBar.style.width = `${currentModel.synthesis}%`;
        if (synthVal) synthVal.textContent = `${currentModel.synthesis}/100`;

        const levelIdx = REASONING_LEVELS.findIndex((r) => r.id === currentReasoning);
        const maxIdx = REASONING_LEVELS.findIndex((r) => r.id === currentModel.maxReasoning);
        const level = REASONING_LEVELS[Math.max(0, levelIdx)];

        reasoningBtns.forEach((btn) => {
          const idx = REASONING_LEVELS.findIndex((r) => r.id === btn.dataset.reasoningLevel);
          btn.classList.toggle('is-active', btn.dataset.reasoningLevel === currentReasoning);
          btn.classList.toggle('is-locked', idx > maxIdx);
        });

        if (reasoningNote) {
          const ceilingWarning = levelIdx > maxIdx
            ? `（当前所选模型 ${currentModel.name} 推理上限为 ${currentModel.maxReasoningLabel}；切换到更强模型可解锁此深度）`
            : '';
          reasoningNote.textContent = `${level.label} · ${level.budget} — ${level.note} ${ceilingWarning}`;
        }

        if (traceBox) {
          traceBox.textContent = [
            `Model: ${currentModel.name} | Reasoning: ${level.label} | Tier: ${level.minTier}`,
            `Prompt> ${currentModel.samplePrompt}`,
            ...currentModel.sampleTrace
          ].join('\n');
        }
      };

      root.querySelectorAll('[data-model-pick]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const found = ATLAS_MODELS.find((m) => m.id === btn.dataset.modelPick);
          if (found) {
            currentModel = found;
            renderState();
          }
        });
      });

      reasoningBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          currentReasoning = btn.dataset.reasoningLevel || 'high';
          renderState();
        });
      });

      renderState();
    });
  }

  function initPricingMatrix() {
    document.querySelectorAll('[data-atlas-pricing]').forEach((root) => {
      let billing = 'monthly';
      let currency = 'cny';

      const gridEl = root.querySelector('[data-tier-grid]');
      const tableBodyEl = root.querySelector('[data-quota-tbody]');
      const billingBtns = Array.from(root.querySelectorAll('[data-billing-cycle]'));
      const currencyBtns = Array.from(root.querySelectorAll('[data-currency]'));

      const render = () => {
        billingBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.billingCycle === billing));
        currencyBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.currency === currency));

        if (gridEl) {
          gridEl.innerHTML = PRICING_TIERS.map((tier) => {
            const price = billing === 'monthly'
              ? (currency === 'cny' ? tier.monthlyCNY : tier.monthlyUSD)
              : (currency === 'cny' ? tier.annualCNY : tier.annualUSD);
            const suffix = tier.id === 'free'
              ? ''
              : (billing === 'monthly' ? ' / 月' : ' / 年');
            const badgeHtml = tier.badge
              ? `<span class="atlas-tier-badge">${tier.badge}</span>`
              : '';
            const cardClass = tier.featured
              ? 'atlas-tier-card atlas-tier-card--featured'
              : 'atlas-tier-card';
            const href = tier.id === 'enterprise'
              ? 'contact.html?topic=team'
              : (tier.id === 'free'
                ? 'signup.html'
                : `checkout.html?tier=${encodeURIComponent(tier.id)}&billing=${encodeURIComponent(billing)}&currency=${encodeURIComponent(currency)}`);
            const ctaText = tier.id === 'free'
              ? '免费开始使用'
              : (tier.id === 'enterprise' ? '联系团队合作' : `认证并订阅 ${tier.name}`);

            return `
              <article class="${cardClass}">
                ${badgeHtml}
                <div>
                  <h3 style="margin:0 0 .25rem;font-size:1.18rem;font-weight:750;">${tier.name}</h3>
                  <p style="margin:0 0 .9rem;font-size:.82rem;color:var(--g-subtle);min-height:2.4em;">${tier.tagline}</p>
                  <div class="atlas-tier-price">${price}<small>${suffix}</small></div>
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
          tableBodyEl.innerHTML = PRICING_TIERS.map((tier) => {
            const price = billing === 'monthly'
              ? (currency === 'cny' ? tier.monthlyCNY : tier.monthlyUSD)
              : (currency === 'cny' ? tier.annualCNY : tier.annualUSD);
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
          currency = b.dataset.currency || 'cny';
          render();
        });
      });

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
    models: ATLAS_MODELS,
    reasoningLevels: REASONING_LEVELS,
    pricingTiers: PRICING_TIERS
  };
})();
