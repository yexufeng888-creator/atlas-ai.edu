/**
 * ATLAS Personal Intelligence OS — Unified Reactive State & Cross-Platform Sync Engine (Phase 6)
 * Bridges local-first state in localStorage with authoritative Supabase Postgres + Edge Functions.
 * Supports incremental sync (sync_seq), version tracking, idempotent op queue, tombstones,
 * exponential-backoff retry, explicit 4-entity conflict policies, and auth renewal.
 */
(function (window, document) {
  'use strict';

  const STORAGE_KEY = 'atlas-os-state-v2';
  const LEGACY_INBOX_KEY = 'atlas-capture-inbox-v1';
  const DEVICE_ID_KEY = 'atlas-device-id-v1';
  const SyncCore = window.AtlasSyncCore;

  function uid(prefix) {
    if (SyncCore) return SyncCore.makeId(prefix);
    return prefix + '-' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function getDeviceId() {
    try {
      let existing = window.localStorage.getItem(DEVICE_ID_KEY);
      if (existing && /^[A-Za-z0-9_-]{4,64}$/.test(existing)) return existing;
      existing = 'web-' + Math.random().toString(36).slice(2, 8);
      window.localStorage.setItem(DEVICE_ID_KEY, existing);
      return existing;
    } catch (_) {
      return 'web-browser';
    }
  }

  const deviceId = getDeviceId();

  function getDefaultProjects(ts) {
    return [
      {
        id: 'proj-seed-review',
        name: '产品评审',
        description: 'ATLAS V2 核心产品架构与评审推进',
        color_hex: '#0A84FF',
        status: 'active',
        version: 1,
        sync_seq: 0,
        created_at: ts,
        updated_at: ts,
        sync_status: 'local_only'
      },
      {
        id: 'proj-seed-memory',
        name: '智能记忆',
        description: '个人知识图谱与长期记忆沉淀',
        color_hex: '#8B5CF6',
        status: 'active',
        version: 1,
        sync_seq: 0,
        created_at: ts,
        updated_at: ts,
        sync_status: 'local_only'
      },
      {
        id: 'proj-seed-workspace',
        name: '个人工作台',
        description: '日常重点任务与效率追踪',
        color_hex: '#10B981',
        status: 'active',
        version: 1,
        sync_seq: 0,
        created_at: ts,
        updated_at: ts,
        sync_status: 'local_only'
      }
    ];
  }

  function getDefaultPreferences(ts) {
    let theme = 'system';
    let lang = 'zh';
    let accent = 'blue';
    let density = 'standard';
    let execution = 'medium';
    try {
      const savedTheme = window.localStorage.getItem('atlas-theme');
      if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') theme = savedTheme;
      const savedLocale = (window.localStorage.getItem('atlas-locale') || '').toLowerCase();
      if (savedLocale.startsWith('en')) lang = 'en';
      const settingsRaw = window.localStorage.getItem('atlas_settings_state_v1');
      if (settingsRaw) {
        const parsed = JSON.parse(settingsRaw);
        if (parsed.theme) theme = parsed.theme;
        if (parsed.accent) accent = parsed.accent;
        if (parsed.density) density = parsed.density;
        if (parsed.execution) execution = parsed.execution;
      }
    } catch (_) {}
    return {
      theme_mode: theme,
      language: lang,
      accent_color: accent,
      layout_density: density,
      ai_reasoning_depth: 'balanced',
      execution_policy: execution,
      overview_widgets: [],
      version: 0,
      sync_seq: 0,
      updated_at: ts,
      sync_status: 'local_only'
    };
  }

  function getDefaultState() {
    const ts = nowIso();
    return {
      version: 3,
      syncedWithCloud: false,
      owner_user_id: null,
      sync_seq: 0,
      last_sync_at: null,
      lastUpdated: ts,
      memories: [
        {
          id: 'mem-seed-1',
          category: 'work',
          title: '正在推进 ATLAS V2 产品架构评审',
          content: '核心目标是打通长期记忆、今日工作台与智能体动作确认闭环，消除静态页面割裂感。',
          tags: ['产品评审', '架构', 'V2'],
          confidence: 0.98,
          version: 1,
          created_at: ts,
          updated_at: ts
        },
        {
          id: 'mem-seed-2',
          category: 'preferences',
          title: '偏好结构化、结论先行的沟通方式',
          content: '汇报与方案整理时优先列出核心结论、风险点与可执行的下一步行动。',
          tags: ['沟通偏好', '效率', '工作流'],
          confidence: 0.96,
          version: 1,
          created_at: ts,
          updated_at: ts
        },
        {
          id: 'mem-seed-3',
          category: 'relationships',
          title: '产品评审核心协作人：林峰（设计）、陈晨（研发）',
          content: '周五下午评审前需与林峰确认交互终稿，与陈晨对齐接口配额策略。',
          tags: ['团队协作', '设计', '研发'],
          confidence: 0.94,
          version: 1,
          created_at: ts,
          updated_at: ts
        },
        {
          id: 'mem-seed-4',
          category: 'personal',
          title: '深度工作时段集中在上午 09:30 – 11:30',
          content: '重要架构设计与核心文档撰写优先排在上午，下午集中处理会议与外部协同。',
          tags: ['时间管理', '习惯'],
          confidence: 0.95,
          version: 1,
          created_at: ts,
          updated_at: ts
        }
      ],
      projects: getDefaultProjects(ts),
      tasks: [
        {
          id: 'task-seed-1',
          title: '确认 ATLAS V2 用户核心流程与评审材料',
          notes: '结合最近 3 次用户访谈纪要，收敛首屏工作台与智能体确认交互。',
          status: 'in_progress',
          priority: 'high',
          due_date: '周五 14:00',
          project: '产品评审',
          project_id: 'proj-seed-review',
          source: 'system_seed',
          version: 1,
          created_at: ts,
          updated_at: ts
        },
        {
          id: 'task-seed-2',
          title: '复核知识图谱节点关联与隐私边界说明',
          notes: '确保所有记忆条目支持按分类筛选、实时增删与来源回溯。',
          status: 'todo',
          priority: 'medium',
          due_date: '本周内',
          project: '智能记忆',
          project_id: 'proj-seed-memory',
          source: 'system_seed',
          version: 1,
          created_at: ts,
          updated_at: ts
        },
        {
          id: 'task-seed-3',
          title: '完成 Supabase Edge Sync 压测与冲突验证',
          notes: '验证多端增量同步、幂等防重与版本冲突安全策略。',
          status: 'done',
          priority: 'medium',
          due_date: '已完成',
          project: '个人工作台',
          project_id: 'proj-seed-workspace',
          source: 'system_seed',
          version: 1,
          created_at: ts,
          updated_at: ts
        }
      ],
      inbox: [
        {
          id: 'inb-seed-1',
          text: '下周三下午和林峰复盘新版首页动态沙盒的用户点击热力图',
          parsed_type: 'collaborative_task',
          status: 'pending',
          version: 1,
          created_at: ts,
          updated_at: ts
        }
      ],
      agent_actions: [
        {
          id: 'act-seed-1',
          agent_name: '规划智能体 · Planner',
          title: '生成周五产品评审会前准备清单',
          summary: '根据记忆中的协作人（林峰、陈晨）与当前重点任务，自动拆解 1 项高优会前同步任务。',
          action_type: 'create_task',
          payload: {
            title: '会前与林峰、陈晨同步 V2 评审定稿与接口方案',
            priority: 'high',
            due_date: '周五 11:00',
            project: '产品评审'
          },
          status: 'pending',
          local_demo: true,
          version: 1,
          created_at: ts,
          updated_at: ts
        },
        {
          id: 'act-seed-2',
          agent_name: '记忆整理智能体 · Curator',
          title: '归档本周用户访谈关键结论到长期记忆',
          summary: '将访谈中高频出现的“希望直接在首页体验动态拆解”提炼为产品工作记忆。',
          action_type: 'create_memory',
          payload: {
            category: 'work',
            title: '用户访谈洞察：首屏即时交互显著提升信任感',
            content: '受访用户普遍希望无需繁琐配置即可在工作台体验任务拆解与记忆关联。',
            tags: ['用户访谈', '产品洞察', '转化率']
          },
          status: 'pending',
          local_demo: true,
          version: 1,
          created_at: ts,
          updated_at: ts
        }
      ],
      preferences: getDefaultPreferences(ts),
      habits: [],
      focus_sessions: [],
      documents: [],
      trips: [],
      threads: [],
      pending_operations: [],
      conflicts: [],
      snapshots: {},
      tombstones: {}
    };
  }

  function getStatePageLocale() {
    const raw = (document.documentElement.lang || 'zh-CN').toLowerCase();
    if (raw.startsWith('zh-hk')) return 'zh-HK';
    if (raw.startsWith('zh-tw')) return 'zh-TW';
    if (raw.startsWith('en')) return 'en';
    if (raw.startsWith('ja')) return 'ja';
    if (raw.startsWith('ko')) return 'ko';
    return 'zh-CN';
  }

  const ANALYZE_COPY = {
    'zh-CN': {
      defaultDue: '今日待办',
      projects: { review: '产品评审', memory: '智能记忆', workspace: '个人工作台' },
      ctxPrefix: '上下文记录：',
      memTagPref: '个人偏好',
      memTagTask: '任务上下文',
      curator: '记忆整理智能体 · Curator',
      planner: '规划智能体 · Planner',
      actMem: (s, c) => `将「${s}」归档至长期记忆 (${c})`,
      actTask: (s, p, d) => `将「${s}」排入「${p}」(${d})`,
      summary: (d, hi, n) => `已识别时间锚点（${d}）、优先级（${hi ? '高优先级' : '常规推进'}）并关联 ${n} 条已有记忆，确认后立即写入工作台。`,
      sandboxNotes: '来自 ATLAS 实时上下文沙盒拆解',
      memContent: (t, d) => `关联任务「${t}」，识别时间节点：${d}。`
    },
    'zh-HK': {
      defaultDue: '今日待辦',
      projects: { review: '產品評審', memory: '智能記憶', workspace: '個人工作台' },
      ctxPrefix: '上下文紀錄：',
      memTagPref: '個人偏好',
      memTagTask: '任務上下文',
      curator: '記憶整理智能體 · Curator',
      planner: '規劃智能體 · Planner',
      actMem: (s, c) => `將「${s}」歸檔至長期記憶 (${c})`,
      actTask: (s, p, d) => `將「${s}」排入「${p}」(${d})`,
      summary: (d, hi, n) => `已識別時間節點（${d}）、優先級（${hi ? '高優先級' : '常規推進'}）並關聯 ${n} 條現有記憶，確認後立即寫入工作台。`,
      sandboxNotes: '來自 ATLAS 即時上下文沙盒拆解',
      memContent: (t, d) => `關聯任務「${t}」，識別時間節點：${d}。`
    },
    'zh-TW': {
      defaultDue: '今日待辦',
      projects: { review: '產品評審', memory: '智慧記憶', workspace: '個人工作台' },
      ctxPrefix: '上下文紀錄：',
      memTagPref: '個人偏好',
      memTagTask: '任務上下文',
      curator: '記憶整理智慧體 · Curator',
      planner: '規劃智慧體 · Planner',
      actMem: (s, c) => `將「${s}」歸檔至長期記憶 (${c})`,
      actTask: (s, p, d) => `將「${s}」排入「${p}」(${d})`,
      summary: (d, hi, n) => `已識別時間錨點（${d}）、優先級（${hi ? '高優先級' : '常規推進'}）並關聯 ${n} 條既有記憶，確認後立即寫入工作台。`,
      sandboxNotes: '來自 ATLAS 即時上下文沙盒拆解',
      memContent: (t, d) => `關聯任務「${t}」，識別時間節點：${d}。`
    },
    en: {
      defaultDue: 'Today',
      projects: { review: 'Product Review', memory: 'Memory Graph', workspace: 'Personal Workspace' },
      ctxPrefix: 'Context: ',
      memTagPref: 'Preference',
      memTagTask: 'Task Context',
      curator: 'Memory Curator Agent',
      planner: 'Task Planner Agent',
      actMem: (s, c) => `Archive "${s}" to Long-Term Memory (${c})`,
      actTask: (s, p, d) => `Schedule "${s}" under "${p}" (${d})`,
      summary: (d, hi, n) => `Detected time anchor (${d}), priority (${hi ? 'High Priority' : 'Normal'}), and linked ${n} related memories ready for Workspace commit.`,
      sandboxNotes: 'Captured from ATLAS Live Context Sandbox',
      memContent: (t, d) => `Linked to task "${t}" with target window: ${d}.`
    },
    ja: {
      defaultDue: '今日中',
      projects: { review: '製品レビュー', memory: 'メモリグラフ', workspace: '個人ワークスペース' },
      ctxPrefix: 'コンテキスト記録：',
      memTagPref: '個人設定',
      memTagTask: 'タスク文脈',
      curator: 'メモリ整理エージェント · Curator',
      planner: '計画エージェント · Planner',
      actMem: (s, c) => `「${s}」を長期メモリへ保存 (${c})`,
      actTask: (s, p, d) => `「${s}」を「${p}」に追加 (${d})`,
      summary: (d, hi, n) => `時間アンカー（${d}）と優先度（${hi ? '高優先' : '通常'}）を抽出し、関連メモリ ${n} 件を紐付けました。承認後に即座に反映されます。`,
      sandboxNotes: 'ATLAS ライブ・コンテキストサンドボックスから生成',
      memContent: (t, d) => `タスク「${t}」に紐付け（目標期限：${d}）。`
    },
    ko: {
      defaultDue: '오늘',
      projects: { review: '제품 리뷰', memory: '기억 그래프', workspace: '개인 워크스페이스' },
      ctxPrefix: '컨텍스트 기록: ',
      memTagPref: '개인 선호',
      memTagTask: '작업 문맥',
      curator: '기억 정리 에이전트 · Curator',
      planner: '플래너 에이전트 · Planner',
      actMem: (s, c) => `"${s}" 내용을 장기 기억에 보관 (${c})`,
      actTask: (s, p, d) => `"${s}" 작업을 "${p}"에 배정 (${d})`,
      summary: (d, hi, n) => `시간 기준(${d})과 우선순위(${hi ? '높음' : '보통'})를 파악하고 관련 기억 ${n}건과 연결했습니다. 승인 시 즉시 저장됩니다.`,
      sandboxNotes: 'ATLAS 실시간 컨텍스트 샌드박스에서 분해됨',
      memContent: (t, d) => `작업 "${t}"와(과) 연결됨 · 목표 시점: ${d}.`
    }
  };

  // Keep the calendar day and the time together (e.g. 下周五 14:00, tomorrow at 2 PM).
  function scheduleFromText(text) {
    const day = text.match(
      /今天|明天|后天|後天|明後日|明日|今日|[本下这這]?[周週][一二三四五六日天]|[本下][周週]|星期[一二三四五六日天]|(?:来週|今週)?[月火水木金土日]曜(?:日)?|今週|来週|今月|오늘|내일|모레|(?:(?:이번|다음)\s?주\s?)?[월화수목금토일]요일|(?:이번|다음)\s?주|\d{1,2}月\d{1,2}[日号號]|\b(?:today|tomorrow|tonight|this week|next week|(?:(?:next|this) )?(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?))\b/i
    );
    const clock = text.match(
      /(?:^|[^\d])((?:上午|早上|中午|下午|傍晚|晚上|午前|午後|오전|오후)?\s*(?:(?:[01]?\d|2[0-3])[:：][0-5]\d(?:\s*(?:am|pm)\b)?|(?:(?:[01]?\d|2[0-3])|[零一二两兩三四五六七八九十]{1,3})\s*[点點時시](?:半|\s*\d{1,2}[分분])?|(?:1[0-2]|0?[1-9])\s*(?:am|pm)\b))/i
    );
    if (!clock) return day ? day[0] : '';
    const time = clock[1].trim();
    if (!day) return time;
    const separator = /^[a-z]/i.test(day[0]) ? ' at ' : ' ';
    return day[0] + separator + time;
  }

  // Seed records are stored in Chinese. Match concepts across the supported languages,
  // but never substitute arbitrary recent records for a missing match.
  const memoryTopics = [
    /评审|評審|審查|\breview\b|レビュー|리뷰/i,
    /林峰|\balex\b/i,
    /陈晨|陳晨|\bchen\b/i,
    /访谈|訪談|\binterviews?\b|インタビュー|인터뷰/i,
    /架构|架構|\barchitecture\b|アーキテクチャ|아키텍처/i,
    /结论|結論|\bconclusion\b|결론/i,
    /沟通|溝通|\bcommunication\b|コミュニケーション|커뮤니케이션/i,
    /深度工作|\bdeep work\b|ディープワーク|딥워크/i
  ];

  const genericTags = new Set(Object.values(ANALYZE_COPY).flatMap((copy) =>
    [copy.projects.workspace, copy.memTagPref, copy.memTagTask, copy.defaultDue].map((tag) => tag.toLowerCase())
  ));

  function findRelatedMemories(text, memories) {
    const query = text.toLowerCase();
    const topics = memoryTopics.filter((pattern) => pattern.test(query));
    const matches = [];
    for (const memory of memories || []) {
      const tags = Array.isArray(memory.tags) ? memory.tags : [];
      const matchesTag = tags.some((value) => {
        const tag = String(value || '').toLowerCase().trim();
        // A shared date or a generic workspace tag is not a shared subject.
        return tag.length > 1 && !genericTags.has(tag) && query.includes(tag) && !scheduleFromText(tag);
      });
      const source = [memory.title, memory.content, ...tags].join(' ');
      if (matchesTag || topics.some((pattern) => pattern.test(source))) {
        matches.push({ id: memory.id, title: memory.title, category: memory.category });
        if (matches.length === 3) break;
      }
    }
    return matches;
  }

  function analyzeNaturalInputLocal(rawText, memories) {
    const text = String(rawText || '').trim();
    if (!text) return null;
    const locKey = getStatePageLocale();
    const copy = ANALYZE_COPY[locKey] || ANALYZE_COPY['zh-CN'];

    const dueDate = scheduleFromText(text) || copy.defaultDue;

    const isHigh = /(紧急|緊急|高优|高優|评审|評審|審查|截止|马上|立刻|重要|上线|終稿|终稿|urgent|priority|review|deadline|release|launch|asap|レビュー|締切|重要|緊急|리뷰|마감|긴급|중요)/i.test(text);
    const priority = isHigh ? 'high' : 'medium';

    let intent = 'task';
    let category = 'work';
    if (/(偏好|习惯|習慣|喜欢|喜歡|原则|原則|记住|記住|风格|風格|覚えて|好む|기억해|prefer|habit|deep work|always|principle|remember|好み|習慣|原則|深掘り|선호|습관|원칙|집중)/i.test(text)) {
      intent = 'memory';
      category = 'preferences';
    } else if (/(会议|會議|评审|評審|约|約|讨论|討論|同步|林峰|陈晨|陳晨|团队|團隊|访谈|訪談|meeting|review|sync|interview|team|call|discuss|レビュー|会議|ミーティング|同期|インタビュー|미팅|회의|리뷰|동기화|인터뷰)/i.test(text)) {
      intent = 'collaborative_task';
      category = 'work';
    }

    const project = /(评审|評審|審查|V2|原型|review|prototype|onboarding|レビュー|プロトタイプ|리뷰|프로토타입)/i.test(text)
      ? copy.projects.review
      : /(记忆|記憶|图谱|圖譜|知识|知識|memory|knowledge|graph|privacy|audit|メモリ|記憶|プライバシー|기억|프라이버시|그래프)/i.test(text)
        ? copy.projects.memory
        : copy.projects.workspace;

    const related = findRelatedMemories(text, memories);
    const snippet = text.length > 42 ? text.slice(0, 41) + '…' : text;
    return {
      raw_text: text,
      intent: intent,
      extracted_task: {
        title: text.slice(0, 200),
        priority: priority,
        due_date: dueDate,
        project: project
      },
      extracted_memory: {
        category: category,
        title: (intent === 'memory' ? text : copy.ctxPrefix + text).slice(0, 48),
        content: text,
        tags: intent === 'memory' ? [copy.memTagPref] : [project, copy.memTagTask]
      },
      related_memories: related,
      suggested_action: {
        agent_name: intent === 'memory' ? copy.curator : copy.planner,
        title:
          intent === 'memory'
            ? copy.actMem(snippet, category)
            : copy.actTask(snippet, project, dueDate),
        summary: copy.summary(dueDate, priority === 'high', related.length)
      }
    };
  }

  function hydrateStateDefaults(parsed) {
    const base = getDefaultState();
    return {
      ...base,
      ...parsed,
      projects: Array.isArray(parsed.projects) ? parsed.projects : base.projects,
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      focus_sessions: Array.isArray(parsed.focus_sessions) ? parsed.focus_sessions : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      trips: Array.isArray(parsed.trips) ? parsed.trips : [],
      threads: Array.isArray(parsed.threads) ? parsed.threads : [],
      preferences: parsed.preferences ? { ...base.preferences, ...parsed.preferences } : base.preferences,
      pending_operations: Array.isArray(parsed.pending_operations) ? parsed.pending_operations : [],
      conflicts: Array.isArray(parsed.conflicts) ? parsed.conflicts : [],
      snapshots: parsed.snapshots && typeof parsed.snapshots === 'object' ? parsed.snapshots : {},
      tombstones: parsed.tombstones && typeof parsed.tombstones === 'object' ? parsed.tombstones : {}
    };
  }

  function loadLocalState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.memories) && Array.isArray(parsed.tasks)) {
          return hydrateStateDefaults(parsed);
        }
      }
    } catch (err) {
      console.warn('AtlasOS: unable to read local state', err);
    }

    const initial = getDefaultState();
    try {
      const legacyRaw = window.localStorage.getItem(LEGACY_INBOX_KEY);
      if (legacyRaw) {
        const legacyItems = JSON.parse(legacyRaw);
        if (Array.isArray(legacyItems) && legacyItems.length) {
          legacyItems.slice(0, 15).forEach((item) => {
            if (item && typeof item.text === 'string' && item.text.trim()) {
              initial.inbox.unshift({
                id: item.id || uid('inb'),
                text: item.text.trim(),
                parsed_type: 'note',
                status: 'pending',
                version: 1,
                created_at: item.createdAt || nowIso(),
                updated_at: item.createdAt || nowIso()
              });
            }
          });
        }
      }
    } catch (_) {}
    saveLocalState(initial);
    return initial;
  }

  function saveLocalState(nextState) {
    nextState.lastUpdated = nowIso();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
      const legacyList = (nextState.inbox || [])
        .filter((i) => i.status === 'pending')
        .map((i) => ({ id: i.id, text: i.text, createdAt: i.created_at }));
      window.localStorage.setItem(LEGACY_INBOX_KEY, JSON.stringify(legacyList));
    } catch (err) {
      console.warn('AtlasOS: unable to persist state', err);
    }
  }

  function applySyncedPreferencesToDom(prefs) {
    if (!prefs || typeof prefs !== 'object') return;
    try {
      if (prefs.theme_mode === 'dark' || prefs.theme_mode === 'light') {
        document.documentElement.setAttribute('data-theme', prefs.theme_mode);
        window.localStorage.setItem('atlas-theme', prefs.theme_mode);
      } else if (prefs.theme_mode === 'system') {
        const systemDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.setAttribute('data-theme', systemDark ? 'dark' : 'light');
        window.localStorage.setItem('atlas-theme', 'system');
      }

      if (prefs.accent_color) {
        const map = {
          blue: ['#63a4ff', '99, 164, 255'],
          violet: ['#b38bff', '179, 139, 255'],
          green: ['#53d6ad', '83, 214, 173'],
          amber: ['#ffb86b', '255, 184, 107']
        };
        const pair = map[prefs.accent_color];
        if (pair) {
          document.documentElement.style.setProperty('--settings-accent', pair[0]);
          document.documentElement.style.setProperty('--settings-accent-rgb', pair[1]);
        }
      }

      document.body.classList.remove('atlas-settings-compact', 'atlas-settings-spacious');
      if (prefs.layout_density === 'compact' || prefs.layout_density === 'spacious') {
        document.body.classList.add(`atlas-settings-${prefs.layout_density}`);
      }

      const rawSettings = window.localStorage.getItem('atlas_settings_state_v1');
      if (rawSettings) {
        const parsed = JSON.parse(rawSettings);
        const updated = {
          ...parsed,
          theme: prefs.theme_mode || parsed.theme,
          accent: prefs.accent_color || parsed.accent,
          density: prefs.layout_density || parsed.density,
          execution: prefs.execution_policy || parsed.execution
        };
        window.localStorage.setItem('atlas_settings_state_v1', JSON.stringify(updated));
      }
      window.dispatchEvent(new CustomEvent('atlas:preferences-synced', { detail: prefs }));
    } catch (_) {}
  }

  let currentState = loadLocalState();
  const subscribers = new Set();

  let syncStatusMeta = {
    state: 'local_only', // local_only | synced | syncing | offline | pending_retry | conflict | auth_expired | error
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
    isAuthenticated: false,
    lastError: null,
    nextRetryAt: null,
    isFlushing: false
  };
  let retryTimer = null;
  let flushPromise = null;
  let syncPromise = null;

  function computeSummary(stateObj) {
    const memories = stateObj.memories || [];
    const projects = (stateObj.projects || []).filter((p) => p.status !== 'archived');
    const tasks = stateObj.tasks || [];
    const inbox = stateObj.inbox || [];
    const actions = stateObj.agent_actions || [];
    const pendingOps = stateObj.pending_operations || [];
    const unresolvedConflicts = (stateObj.conflicts || []).filter((c) => c.status === 'unresolved');
    return {
      total_memories: memories.length,
      total_projects: projects.length,
      active_tasks: tasks.filter((t) => t.status !== 'done').length,
      in_progress_tasks: tasks.filter((t) => t.status === 'in_progress').length,
      completed_tasks: tasks.filter((t) => t.status === 'done').length,
      pending_inbox: inbox.filter((i) => i.status === 'pending').length,
      pending_actions: actions.filter((a) => a.status === 'pending').length,
      executed_actions: actions.filter((a) => a.status === 'executed').length,
      pending_operations: pendingOps.length,
      unresolved_conflicts: unresolvedConflicts.length
    };
  }

  function resolveSyncStatus() {
    const pendingCount = (currentState.pending_operations || []).length;
    const conflictCount = (currentState.conflicts || []).filter((c) => c.status === 'unresolved').length;
    if (syncStatusMeta.state === 'auth_expired') return 'auth_expired';
    if (!syncStatusMeta.isAuthenticated) return 'local_only';
    if (syncStatusMeta.isFlushing || syncStatusMeta.state === 'syncing') return 'syncing';
    if (conflictCount > 0) return 'conflict';
    if (!syncStatusMeta.isOnline) return 'offline';
    if (syncStatusMeta.nextRetryAt && pendingCount > 0) return 'pending_retry';
    if (syncStatusMeta.lastError && pendingCount > 0) return 'error';
    if (pendingCount > 0) return 'pending_retry';
    return 'synced';
  }

  function getSyncStatus() {
    const unresolvedConflicts = (currentState.conflicts || []).filter((c) => c.status === 'unresolved');
    return {
      state: resolveSyncStatus(),
      isOnline: syncStatusMeta.isOnline,
      isAuthenticated: syncStatusMeta.isAuthenticated,
      syncSeq: Number(currentState.sync_seq || 0),
      lastSyncAt: currentState.last_sync_at || null,
      pendingCount: (currentState.pending_operations || []).length,
      conflictCount: unresolvedConflicts.length,
      lastError: syncStatusMeta.lastError,
      nextRetryAt: syncStatusMeta.nextRetryAt,
      deviceId,
      offlineCapabilities: SyncCore ? SyncCore.OFFLINE_CAPABILITIES : {}
    };
  }

  function getState() {
    return {
      ...currentState,
      syncStatus: getSyncStatus(),
      summary: computeSummary(currentState)
    };
  }

  function notify() {
    const snapshot = getState();
    subscribers.forEach((fn) => {
      try {
        fn(snapshot);
      } catch (err) {
        console.error('AtlasOS subscriber error:', err);
      }
    });
    window.dispatchEvent(new CustomEvent('atlas:state-change', { detail: snapshot }));
  }

  async function getCurrentSession() {
    const client = window.atlasSupabase;
    if (!client?.auth || typeof client.auth.getSession !== 'function') {
      syncStatusMeta.isAuthenticated = false;
      return null;
    }
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    const session = data?.session || null;
    syncStatusMeta.isAuthenticated = Boolean(session?.access_token);
    if (session?.user?.id) {
      currentState.owner_user_id = session.user.id;
    }
    return session;
  }

  async function refreshCurrentSession() {
    const client = window.atlasSupabase;
    if (!client?.auth || typeof client.auth.refreshSession !== 'function') {
      throw new Error('Authentication refresh unavailable; please sign in again.');
    }
    const { data, error } = await client.auth.refreshSession();
    if (error || !data?.session?.access_token) {
      syncStatusMeta.state = 'auth_expired';
      syncStatusMeta.isAuthenticated = false;
      syncStatusMeta.lastError = '登录会话已过期，本地修改已安全保存在队列中，请重新登录后继续同步。';
      notify();
      throw error || new Error(syncStatusMeta.lastError);
    }
    syncStatusMeta.isAuthenticated = true;
    syncStatusMeta.state = 'synced';
    syncStatusMeta.lastError = null;
    return data.session;
  }

  const authRenewer = SyncCore
    ? SyncCore.createAuthRenewer({
        getSession: getCurrentSession,
        refreshSession: refreshCurrentSession,
        onAuthExpired: () => {
          syncStatusMeta.state = 'auth_expired';
          syncStatusMeta.isAuthenticated = false;
          syncStatusMeta.lastError = '登录会话已过期，本地修改已保留在待同步队列中。';
          notify();
        }
      })
    : null;

  async function rawInvokeEdge(path, options = {}) {
    const client = window.atlasSupabase;
    if (!client?.functions || typeof client.functions.invoke !== 'function') {
      throw new Error('Supabase API client is unavailable; reload the page and sign in again.');
    }
    if (typeof path !== 'string' || !path.startsWith('/api/')) {
      throw new Error('Invalid ATLAS API path.');
    }

    const method = String(options.method || 'GET').toUpperCase();
    let payload = {};
    if (options.body != null) {
      try {
        payload = typeof options.body === 'string' ? JSON.parse(options.body) : options.body;
      } catch (error) {
        throw new Error('The ATLAS API request body is invalid.');
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error('The ATLAS API request body must be an object.');
      }
    }

    const functionName = window.ATLAS_AI_CONFIG?.apiFunctionName || 'atlas-os-api';
    const { data, error } = await client.functions.invoke(functionName, {
      body: { method, path, payload }
    });
    if (error) {
      let message = error.message || 'ATLAS request failed.';
      let status = Number(error.context?.status) || 0;
      let parsedBody = null;
      if (typeof error.context?.clone === 'function') {
        try {
          parsedBody = await error.context.clone().json();
          if (typeof parsedBody?.error === 'string') message = parsedBody.error;
          else if (typeof parsedBody?.message === 'string') message = parsedBody.message;
        } catch (_) {}
      }
      const requestError = new Error(message);
      requestError.status = status;
      requestError.body = parsedBody;
      throw requestError;
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('ATLAS returned an invalid response.');
    }
    if (typeof data.error === 'string') {
      const err = new Error(data.error);
      err.body = data;
      throw err;
    }
    return data;
  }

  async function apiRequest(path, options = {}) {
    if (options.requiresAuth === false) {
      return rawInvokeEdge(path, options);
    }
    if (!syncStatusMeta.isOnline) {
      const offlineErr = new Error('当前处于离线状态');
      offlineErr.status = 0;
      throw offlineErr;
    }
    if (authRenewer) {
      return authRenewer.runAuthenticated(() => rawInvokeEdge(path, options));
    }
    return rawInvokeEdge(path, options);
  }

  function scheduleRetry(retryCount) {
    if (retryTimer) window.clearTimeout(retryTimer);
    const jitter = Math.floor(Math.random() * 500);
    const delayMs = SyncCore ? SyncCore.computeRetryDelayMs(retryCount, jitter) : 3000;
    syncStatusMeta.nextRetryAt = new Date(Date.now() + delayMs).toISOString();
    retryTimer = window.setTimeout(() => {
      syncStatusMeta.nextRetryAt = null;
      flushPendingOperations().catch(() => {});
    }, delayMs);
  }

  function enqueueMutation({ entity_type, entity_id, operation, base_version, base_snapshot, payload }) {
    if (!SyncCore) return;
    currentState.pending_operations = SyncCore.enqueueOperation(
      currentState.pending_operations,
      {
        entity_type,
        entity_id,
        operation,
        base_version,
        base_snapshot,
        payload,
        device_id: deviceId
      },
      deviceId
    );
    saveLocalState(currentState);
    notify();
    if (syncStatusMeta.isAuthenticated && syncStatusMeta.isOnline) {
      flushPendingOperations().catch(() => {});
    }
  }

  async function flushPendingOperations({ force = false } = {}) {
    if (flushPromise) return flushPromise;
    flushPromise = (async () => {
      try {
        const session = await getCurrentSession();
        if (!session?.access_token) return { flushed: 0, conflicts: 0 };
        if (!syncStatusMeta.isOnline) {
          syncStatusMeta.state = 'offline';
          notify();
          return { flushed: 0, conflicts: 0 };
        }

        const nowMs = Date.now();
        const readyOps = (currentState.pending_operations || []).filter((op) => {
          if (op.status === 'blocked_conflict' || op.status === 'failed_terminal') return false;
          if (!force && op.next_retry_at && Date.parse(op.next_retry_at) > nowMs) return false;
          return true;
        });
        if (!readyOps.length) return { flushed: 0, conflicts: 0 };

        syncStatusMeta.isFlushing = true;
        syncStatusMeta.state = 'syncing';
        notify();

        const batch = readyOps.slice(0, 25);
        let flushedCount = 0;
        let conflictCount = 0;

        let batchResponse;
        try {
          batchResponse = await apiRequest('/api/sync/push', {
            method: 'POST',
            body: {
              device_id: deviceId,
              operations: batch.map((op) => ({
                idempotency_key: op.idempotency_key,
                entity_type: op.entity_type,
                entity_id: op.entity_id,
                operation: op.operation,
                base_version: op.base_version,
                base_snapshot: op.base_snapshot,
                payload: op.payload,
                device_id: op.device_id || deviceId
              }))
            }
          });
        } catch (pushErr) {
          if (Number(pushErr?.status) !== 404) throw pushErr;
          const legacyOutcome = await flushBatchViaLegacyV1Api(batch);
          saveLocalState(currentState);
          syncStatusMeta.lastError = null;
          syncStatusMeta.nextRetryAt = null;
          return legacyOutcome;
        }

        const results = Array.isArray(batchResponse?.results) ? batchResponse.results : [];
        for (const res of results) {
          const opIdx = currentState.pending_operations.findIndex(
            (op) => op.idempotency_key === res.idempotency_key
          );
          if (opIdx === -1) continue;
          const op = currentState.pending_operations[opIdx];

          if (res.status === 'applied' || res.status === 'idempotent_replay' || res.status === 'merged' || res.status === 'converged') {
            flushedCount += 1;
            currentState.pending_operations.splice(opIdx, 1);
            applyServerRecordAfterPush(op.entity_type, op.entity_id, res.record, res.body);
          } else if (res.status === 'not_found' && op.operation === 'delete') {
            flushedCount += 1;
            currentState.pending_operations.splice(opIdx, 1);
            delete currentState.tombstones[`${op.entity_type}:${op.entity_id}`];
          } else if (res.status === 'conflict' && res.conflict) {
            conflictCount += 1;
            currentState.pending_operations[opIdx] = {
              ...op,
              status: 'blocked_conflict',
              last_error: res.error || 'Sync conflict detected'
            };
            upsertConflictRecord({
              ...res.conflict,
              id: SyncCore.makeId('conf'),
              local_payload: op.payload && Object.keys(op.payload).length ? op.payload : res.conflict.client_payload,
              detected_at: nowIso(),
              status: 'unresolved'
            });
            markLocalEntitySyncStatus(op.entity_type, op.entity_id, 'conflict');
          } else if (res.http_status >= 500 || res.http_status === 429 || res.http_status === 408) {
            const nextRetry = (op.retry_count || 0) + 1;
            const delayMs = SyncCore.computeRetryDelayMs(nextRetry);
            currentState.pending_operations[opIdx] = {
              ...op,
              status: 'retry_scheduled',
              retry_count: nextRetry,
              next_retry_at: new Date(Date.now() + delayMs).toISOString(),
              last_error: res.error || `HTTP ${res.http_status}`
            };
            scheduleRetry(nextRetry);
          } else {
            currentState.pending_operations[opIdx] = {
              ...op,
              status: 'failed_terminal',
              last_error: res.error || `Rejected (HTTP ${res.http_status})`
            };
          }
        }

        if (batchResponse?.latest_seq != null) {
          currentState.sync_seq = Math.max(Number(currentState.sync_seq || 0), Number(batchResponse.latest_seq || 0));
        }
        syncStatusMeta.lastError = null;
        if (!currentState.pending_operations.some((o) => o.status === 'retry_scheduled')) {
          syncStatusMeta.nextRetryAt = null;
        }
        saveLocalState(currentState);
        return { flushed: flushedCount, conflicts: conflictCount };
      } catch (error) {
        if (Number(error?.status) === 401) {
          syncStatusMeta.state = 'auth_expired';
        } else if (SyncCore && SyncCore.isTransientError(error)) {
          let maxRetry = 1;
          currentState.pending_operations = (currentState.pending_operations || []).map((op) => {
            if (op.status === 'blocked_conflict') return op;
            const nextCount = (op.retry_count || 0) + 1;
            maxRetry = Math.max(maxRetry, nextCount);
            return {
              ...op,
              status: 'retry_scheduled',
              retry_count: nextCount,
              next_retry_at: new Date(Date.now() + SyncCore.computeRetryDelayMs(nextCount)).toISOString(),
              last_error: error.message
            };
          });
          saveLocalState(currentState);
          scheduleRetry(maxRetry);
        }
        syncStatusMeta.lastError = error instanceof Error ? error.message : String(error);
        return { flushed: 0, conflicts: 0, error: syncStatusMeta.lastError };
      } finally {
        syncStatusMeta.isFlushing = false;
        syncStatusMeta.state = resolveSyncStatus();
        notify();
        flushPromise = null;
      }
    })();
    return flushPromise;
  }

  function applyServerRecordAfterPush(entityType, entityId, record, body) {
    if (!record) return;
    const listMap = {
      task: 'tasks',
      project: 'projects',
      memory: 'memories',
      inbox: 'inbox',
      habit: 'habits',
      focus_session: 'focus_sessions',
      document: 'documents',
      trip: 'trips',
      thread: 'threads'
    };
    const snapKey = `${entityType}:${record.id || entityId}`;
    const listKey = listMap[entityType];

    if (record.deleted_at != null) {
      if (listKey && Array.isArray(currentState[listKey])) {
        currentState[listKey] = currentState[listKey].filter((item) => item.id !== entityId);
      }
      currentState.tombstones[snapKey] = record.deleted_at;
      delete currentState.snapshots[snapKey];
      return;
    }

    const hydrated = { ...record, sync_status: 'synced' };
    if (SyncCore) {
      currentState.snapshots[snapKey] = SyncCore.snapshotForEntity(entityType, hydrated);
    }

    if (entityType === 'preferences') {
      currentState.preferences = hydrated;
      applySyncedPreferencesToDom(hydrated);
      return;
    }

    if (listKey) {
      if (!Array.isArray(currentState[listKey])) currentState[listKey] = [];
      const idx = currentState[listKey].findIndex((item) => item.id === hydrated.id || item.id === entityId);
      if (idx >= 0) currentState[listKey][idx] = hydrated;
      else currentState[listKey].unshift(hydrated);
    }

    if (entityType === 'project' && Array.isArray(body?.cascaded_tasks)) {
      for (const cTask of body.cascaded_tasks) {
        const tIdx = currentState.tasks.findIndex((t) => t.id === cTask.id);
        if (tIdx >= 0) {
          currentState.tasks[tIdx] = { ...cTask, sync_status: 'synced' };
          if (SyncCore) {
            currentState.snapshots[`task:${cTask.id}`] = SyncCore.snapshotForEntity('task', cTask);
          }
        }
      }
    } else if (entityType === 'inbox' && body?.task) {
      const tIdx = currentState.tasks.findIndex((t) => t.id === body.task.id);
      const syncedTask = { ...body.task, sync_status: 'synced' };
      if (tIdx >= 0) currentState.tasks[tIdx] = syncedTask;
      else currentState.tasks.unshift(syncedTask);
      if (SyncCore) {
        currentState.snapshots[`task:${body.task.id}`] = SyncCore.snapshotForEntity('task', syncedTask);
      }
    }
  }

  function markLocalEntitySyncStatus(entityType, entityId, syncStatus) {
    const map = {
      task: 'tasks',
      project: 'projects',
      memory: 'memories',
      inbox: 'inbox',
      habit: 'habits',
      focus_session: 'focus_sessions',
      document: 'documents',
      trip: 'trips',
      thread: 'threads'
    };
    const listKey = map[entityType];
    if (listKey && Array.isArray(currentState[listKey])) {
      const item = currentState[listKey].find((x) => x.id === entityId);
      if (item) item.sync_status = syncStatus;
    } else if (entityType === 'preferences' && currentState.preferences) {
      currentState.preferences.sync_status = syncStatus;
    }
  }

  function upsertConflictRecord(conflict) {
    const idx = (currentState.conflicts || []).findIndex(
      (c) =>
        c.entity_type === conflict.entity_type &&
        c.entity_id === conflict.entity_id &&
        c.status === 'unresolved'
    );
    if (idx >= 0) currentState.conflicts[idx] = conflict;
    else currentState.conflicts.push(conflict);
  }

  async function flushBatchViaLegacyV1Api(batch) {
    let flushedCount = 0;
    const allowedMemCats = new Set(['personal', 'preferences', 'work', 'relationships']);
    for (const op of batch) {
      const opIdx = (currentState.pending_operations || []).findIndex(
        (item) => item.idempotency_key === op.idempotency_key
      );
      if (opIdx === -1) continue;
      const p = op.payload || {};
      try {
        if (op.entity_type === 'task') {
          if (op.operation === 'delete') {
            try {
              await apiRequest(`/api/tasks/${encodeURIComponent(op.entity_id)}`, { method: 'DELETE' });
            } catch (delErr) {
              if (Number(delErr?.status) !== 404) throw delErr;
            }
            currentState.pending_operations.splice(opIdx, 1);
            delete currentState.tombstones[`task:${op.entity_id}`];
            flushedCount += 1;
          } else if (op.operation === 'create') {
            const res = await apiRequest('/api/tasks', {
              method: 'POST',
              body: {
                id: op.entity_id,
                title: p.title || '未命名任务',
                notes: p.notes || '',
                status: p.status || 'todo',
                priority: p.priority || 'medium',
                due_date: p.due_date || '待排期',
                project: p.project || '个人工作台',
                source: p.source || 'manual'
              }
            });
            currentState.pending_operations.splice(opIdx, 1);
            applyServerRecordAfterPush('task', op.entity_id, res?.task || { id: op.entity_id, ...p }, res);
            flushedCount += 1;
          } else {
            const patchBody = {};
            for (const key of ['title', 'notes', 'status', 'priority', 'due_date', 'project', 'source']) {
              if (Object.hasOwn(p, key)) patchBody[key] = p[key];
            }
            if (!Object.keys(patchBody).length) patchBody.status = 'todo';
            const res = await apiRequest(`/api/tasks/${encodeURIComponent(op.entity_id)}`, {
              method: 'PATCH',
              body: patchBody
            });
            currentState.pending_operations.splice(opIdx, 1);
            applyServerRecordAfterPush('task', op.entity_id, res?.task || { id: op.entity_id, ...patchBody }, res);
            flushedCount += 1;
          }
        } else if (op.entity_type === 'memory') {
          if (op.operation === 'delete') {
            try {
              await apiRequest(`/api/memories/${encodeURIComponent(op.entity_id)}`, { method: 'DELETE' });
            } catch (delErr) {
              if (Number(delErr?.status) !== 404) throw delErr;
            }
            currentState.pending_operations.splice(opIdx, 1);
            delete currentState.tombstones[`memory:${op.entity_id}`];
            flushedCount += 1;
          } else {
            const safeCat = allowedMemCats.has(String(p.category || '').toLowerCase())
              ? String(p.category).toLowerCase()
              : 'personal';
            const res = await apiRequest('/api/memories', {
              method: 'POST',
              body: {
                id: op.entity_id,
                category: safeCat,
                title: p.title || p.content || '记忆节点',
                content: p.content || p.title || '记忆节点',
                tags: Array.isArray(p.tags) ? p.tags.slice(0, 8) : [],
                confidence: typeof p.confidence === 'number' ? p.confidence : 0.96
              }
            });
            currentState.pending_operations.splice(opIdx, 1);
            applyServerRecordAfterPush('memory', op.entity_id, res?.memory || { id: op.entity_id, ...p }, res);
            flushedCount += 1;
          }
        } else if (op.entity_type === 'inbox') {
          if (op.operation === 'delete') {
            try {
              await apiRequest(`/api/inbox/${encodeURIComponent(op.entity_id)}`, { method: 'DELETE' });
            } catch (delErr) {
              if (Number(delErr?.status) !== 404) throw delErr;
            }
            currentState.pending_operations.splice(opIdx, 1);
            delete currentState.tombstones[`inbox:${op.entity_id}`];
            flushedCount += 1;
          } else {
            const res = await apiRequest('/api/inbox', {
              method: 'POST',
              body: { id: op.entity_id, text: p.text || '' }
            });
            currentState.pending_operations.splice(opIdx, 1);
            applyServerRecordAfterPush('inbox', op.entity_id, res?.item || { id: op.entity_id, ...p }, res);
            flushedCount += 1;
          }
        } else {
          // project / preferences defer cleanly until Phase 6 Edge Function is deployed
          currentState.pending_operations[opIdx] = {
            ...currentState.pending_operations[opIdx],
            status: 'retry_scheduled',
            next_retry_at: new Date(Date.now() + 600_000).toISOString(),
            last_error: 'Waiting for Phase 6 Edge API upgrade'
          };
        }
      } catch (err) {
        if (SyncCore && SyncCore.isTransientError(err)) {
          const nextRetry = (currentState.pending_operations[opIdx]?.retry_count || 0) + 1;
          currentState.pending_operations[opIdx] = {
            ...currentState.pending_operations[opIdx],
            status: 'retry_scheduled',
            retry_count: nextRetry,
            next_retry_at: new Date(Date.now() + SyncCore.computeRetryDelayMs(nextRetry)).toISOString(),
            last_error: err.message
          };
        } else {
          throw err;
        }
      }
    }
    return { flushed: flushedCount, conflicts: 0 };
  }

  async function syncFromCloud() {
    if (syncPromise) return syncPromise;
    syncPromise = (async () => {
      try {
        const session = await getCurrentSession();
        if (!session?.access_token) return false;
        if (!syncStatusMeta.isOnline) {
          syncStatusMeta.state = 'offline';
          notify();
          return false;
        }

        syncStatusMeta.state = 'syncing';
        syncStatusMeta.lastError = null;
        notify();

        // 1. Push any queued pending operations first
        await flushPendingOperations();

        // 2. Pull incremental deltas from authoritative server using cursor sync_seq
        let sinceSeq = Number(currentState.sync_seq || 0);
        let hasMore = true;
        let safetyPages = 0;

        try {
          while (hasMore && safetyPages < 20) {
            safetyPages += 1;
            const delta = await apiRequest(`/api/sync/changes?since_seq=${sinceSeq}&limit=200`, {
              method: 'GET'
            });

            if (delta.initialized === false && sinceSeq === 0 && currentState.syncedWithCloud === false) {
              try {
                await apiRequest('/api/state', {
                  method: 'POST',
                  body: {
                    memories: currentState.memories,
                    projects: currentState.projects,
                    tasks: currentState.tasks,
                    inbox: currentState.inbox,
                    agent_actions: currentState.agent_actions
                  }
                });
                const postImportDelta = await apiRequest('/api/sync/changes?since_seq=0&limit=200', {
                  method: 'GET'
                });
                if (SyncCore) {
                  currentState = SyncCore.applyIncrementalDelta(currentState, postImportDelta);
                }
                hasMore = Boolean(postImportDelta.has_more);
                sinceSeq = Number(postImportDelta.cursor_seq || 0);
                continue;
              } catch (error) {
                if (Number(error?.status) !== 409) throw error;
              }
            }

            if (SyncCore) {
              currentState = SyncCore.applyIncrementalDelta(currentState, delta);
            }
            if (delta?.changes?.preferences) {
              applySyncedPreferencesToDom(currentState.preferences);
            }
            hasMore = Boolean(delta.has_more);
            const nextSeq = Number(delta.cursor_seq || sinceSeq);
            if (nextSeq <= sinceSeq && hasMore) break;
            sinceSeq = nextSeq;
          }
        } catch (deltaErr) {
          if (Number(deltaErr?.status) !== 404) throw deltaErr;
          // Legacy v1 backend fallback using /api/state
          let v1State = await apiRequest('/api/state', { method: 'GET' });
          if (v1State?.initialized === false && currentState.syncedWithCloud === false) {
            try {
              v1State = await apiRequest('/api/state', {
                method: 'POST',
                body: {
                  memories: currentState.memories,
                  tasks: currentState.tasks,
                  inbox: currentState.inbox,
                  agent_actions: currentState.agent_actions
                }
              });
            } catch (importErr) {
              if (Number(importErr?.status) !== 409) throw importErr;
            }
          }
          if (SyncCore && v1State) {
            currentState = SyncCore.applyIncrementalDelta(currentState, {
              initialized: v1State.initialized !== false,
              cursor_seq: Number(currentState.sync_seq || 0),
              has_more: false,
              changes: {
                tasks: Array.isArray(v1State.tasks) ? v1State.tasks : [],
                projects: Array.isArray(v1State.projects) ? v1State.projects : [],
                memories: Array.isArray(v1State.memories) ? v1State.memories : [],
                inbox: Array.isArray(v1State.inbox) ? v1State.inbox : [],
                agent_actions: Array.isArray(v1State.agent_actions) ? v1State.agent_actions : []
              }
            });
          }
        }

        // Flush any auto-merged operations that updated their base_version during delta application
        if ((currentState.pending_operations || []).some((op) => op.status === 'queued')) {
          await flushPendingOperations();
        }

        saveLocalState(currentState);
        syncStatusMeta.state = resolveSyncStatus();
        notify();
        return true;
      } catch (error) {
        console.error('Unable to sync ATLAS state with Supabase.', error);
        syncStatusMeta.lastError = error instanceof Error ? error.message : String(error);
        syncStatusMeta.state = Number(error?.status) === 401 ? 'auth_expired' : resolveSyncStatus();
        notify();
        return false;
      } finally {
        syncPromise = null;
      }
    })();
    return syncPromise;
  }

  async function resolveConflict(conflictId, resolution, mergedPayload = null) {
    const conflictIdx = (currentState.conflicts || []).findIndex((c) => c.id === conflictId);
    if (conflictIdx === -1) throw new Error('Conflict record not found.');
    const conflict = currentState.conflicts[conflictIdx];

    const idempotencyKey = SyncCore ? SyncCore.makeIdempotencyKey(deviceId) : uid('idem');
    const duplicateId =
      resolution === 'keep_both'
        ? uid(conflict.entity_type === 'memory' ? 'mem' : conflict.entity_type === 'project' ? 'proj' : 'task')
        : null;

    const result = await apiRequest('/api/conflicts/resolve', {
      method: 'POST',
      body: {
        idempotency_key: idempotencyKey,
        entity_type: conflict.entity_type,
        entity_id: conflict.entity_id,
        resolution,
        base_version: conflict.server_version,
        local_payload: conflict.local_payload,
        merged_payload: mergedPayload,
        duplicate_id: duplicateId,
        device_id: deviceId
      }
    });

    // Clear blocked pending operations for that entity
    currentState.pending_operations = (currentState.pending_operations || []).filter(
      (op) => !(op.entity_type === conflict.entity_type && op.entity_id === conflict.entity_id)
    );
    currentState.conflicts.splice(conflictIdx, 1);

    if (result.record) {
      applyServerRecordAfterPush(conflict.entity_type, conflict.entity_id, result.record, result);
    }
    if (result.server_record) {
      applyServerRecordAfterPush(conflict.entity_type, conflict.entity_id, result.server_record, result);
    }
    if (result.created_record) {
      applyServerRecordAfterPush(conflict.entity_type, result.created_record.id, result.created_record, result);
    }
    if (result.preferences) {
      applyServerRecordAfterPush('preferences', 'preferences', result.preferences, result);
    }

    saveLocalState(currentState);
    syncStatusMeta.state = resolveSyncStatus();
    notify();
    return result;
  }

  // Listen for cross-tab storage updates
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY && event.newValue) {
      try {
        currentState = hydrateStateDefaults(JSON.parse(event.newValue));
        applySyncedPreferencesToDom(currentState.preferences);
        notify();
      } catch (_) {}
    }
  });

  window.addEventListener('online', () => {
    syncStatusMeta.isOnline = true;
    syncStatusMeta.lastError = null;
    notify();
    syncFromCloud();
  });

  window.addEventListener('offline', () => {
    syncStatusMeta.isOnline = false;
    syncStatusMeta.state = 'offline';
    notify();
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && syncStatusMeta.isAuthenticated && syncStatusMeta.isOnline) {
      syncFromCloud();
    }
  });

  const AtlasOS = {
    getState,
    getSyncStatus,
    apiRequest,
    subscribe(callback) {
      if (typeof callback === 'function') {
        subscribers.add(callback);
        return () => subscribers.delete(callback);
      }
      return () => {};
    },
    syncFromCloud,
    syncNow: syncFromCloud,
    flushPendingOperations,
    retryFailedOperations() {
      currentState.pending_operations = (currentState.pending_operations || []).map((op) =>
        op.status === 'blocked_conflict'
          ? op
          : { ...op, status: 'queued', next_retry_at: null, last_error: null }
      );
      saveLocalState(currentState);
      notify();
      return flushPendingOperations({ force: true });
    },
    resolveConflict,

    scheduleFromText,

    analyzeInput(text, memories = currentState.memories) {
      return analyzeNaturalInputLocal(text, memories);
    },

    async analyzeInputAsync(text) {
      const localResult = analyzeNaturalInputLocal(text, currentState.memories);
      if (!syncStatusMeta.isOnline) {
        return { ...localResult, offline_fallback: true };
      }
      try {
        const remote = await apiRequest('/api/analyze', {
          method: 'POST',
          requiresAuth: false,
          body: { text }
        });
        return remote.analysis || localResult;
      } catch (error) {
        console.error('Unable to analyze input with the ATLAS Edge Function; using local parser.', error);
        return { ...localResult, offline_fallback: true };
      }
    },

    // --- Inbox ---

    addInboxItem(text) {
      const cleaned = String(text || '').trim();
      if (!cleaned) throw new Error('请输入要记录的内容');
      const analysis = analyzeNaturalInputLocal(cleaned, currentState.memories);
      const ts = nowIso();
      const item = {
        id: uid('inb'),
        text: cleaned.slice(0, 240),
        parsed_type: analysis ? analysis.intent : 'note',
        status: 'pending',
        version: 1,
        created_at: ts,
        updated_at: ts,
        sync_status: 'pending_upload',
        analysis
      };
      currentState.inbox = [item, ...(currentState.inbox || [])];
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'inbox',
        entity_id: item.id,
        operation: 'create',
        base_version: 0,
        base_snapshot: null,
        payload: { id: item.id, text: item.text, created_at: item.created_at }
      });
      return item;
    },

    promoteInboxItem(itemId) {
      const target = (currentState.inbox || []).find((i) => i.id === itemId);
      if (!target) return null;
      const baseVersion = target.version ?? 1;
      target.status = 'promoted';
      target.updated_at = nowIso();
      target.sync_status = 'pending_upload';
      const analysis = analyzeNaturalInputLocal(target.text, currentState.memories);
      const taskId = uid('task');
      const ts = nowIso();
      const newTask = {
        id: taskId,
        title: analysis.extracted_task.title,
        notes: `由随手收集箱结构化升级（原记录：${target.text}）`,
        status: 'todo',
        priority: analysis.extracted_task.priority,
        due_date: analysis.extracted_task.due_date,
        project: analysis.extracted_task.project,
        source: 'inbox_promoted',
        version: 1,
        created_at: ts,
        updated_at: ts,
        sync_status: 'pending_upload'
      };
      currentState.tasks = [newTask, ...(currentState.tasks || [])];
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'inbox',
        entity_id: itemId,
        operation: 'promote',
        base_version: baseVersion,
        base_snapshot: { status: 'pending' },
        payload: { task: newTask }
      });
      return newTask;
    },

    deleteInboxItem(itemId) {
      const target = (currentState.inbox || []).find((i) => i.id === itemId);
      const baseVersion = target?.version ?? 1;
      currentState.inbox = (currentState.inbox || []).filter((i) => i.id !== itemId);
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'inbox',
        entity_id: itemId,
        operation: 'delete',
        base_version: baseVersion,
        base_snapshot: target ? { text: target.text, status: target.status } : null,
        payload: {}
      });
    },

    // --- Tasks ---

    addTask(data) {
      const title = String((data && data.title) || '').trim();
      if (!title) throw new Error('请输入任务标题');
      const ts = nowIso();
      const projectTitle = String((data && data.project) || '个人工作台').trim();
      const matchedProject = (currentState.projects || []).find((p) => p.name === projectTitle);
      const task = {
        id: data?.id && /^[A-Za-z0-9_-]{1,80}$/.test(data.id) ? data.id : uid('task'),
        title: title.slice(0, 200),
        notes: String((data && data.notes) || '').trim().slice(0, 800),
        status: ['todo', 'in_progress', 'done'].includes(data && data.status) ? data.status : 'todo',
        priority: ['high', 'medium', 'low'].includes(data && data.priority) ? data.priority : 'medium',
        due_date: String((data && data.due_date) || '今日待办').trim(),
        project: projectTitle,
        project_id: (data && data.project_id) || matchedProject?.id || null,
        source: String((data && data.source) || 'manual').trim(),
        recurrence_rule: ['none', 'daily', 'weekdays', 'weekly', 'monthly'].includes(data?.recurrence_rule)
          ? data.recurrence_rule
          : 'none',
        subtasks: Array.isArray(data?.subtasks) ? data.subtasks : [],
        blocked_by_task_ids: Array.isArray(data?.blocked_by_task_ids) ? data.blocked_by_task_ids : [],
        version: 1,
        created_at: ts,
        updated_at: ts,
        sync_status: 'pending_upload'
      };
      currentState.tasks = [task, ...(currentState.tasks || [])];
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'task',
        entity_id: task.id,
        operation: 'create',
        base_version: 0,
        base_snapshot: null,
        payload: {
          id: task.id,
          title: task.title,
          notes: task.notes,
          status: task.status,
          priority: task.priority,
          due_date: task.due_date,
          project: task.project,
          project_id: task.project_id,
          source: task.source,
          recurrence_rule: task.recurrence_rule,
          subtasks: task.subtasks,
          blocked_by_task_ids: task.blocked_by_task_ids,
          created_at: task.created_at
        }
      });
      return task;
    },

    getActiveBlockers(taskId) {
      const all = currentState.tasks || [];
      const task = all.find((t) => t.id === taskId);
      if (!task || !Array.isArray(task.blocked_by_task_ids) || !task.blocked_by_task_ids.length) {
        return [];
      }
      return task.blocked_by_task_ids
        .map((id) => all.find((t) => t.id === id))
        .filter((t) => t && t.status !== 'done');
    },

    wouldCreateDependencyCycle(taskId, blockerId) {
      if (!taskId || !blockerId || taskId === blockerId) return true;
      const all = currentState.tasks || [];
      const visited = new Set([blockerId]);
      const queue = [blockerId];
      while (queue.length) {
        const curId = queue.shift();
        const cur = all.find((t) => t.id === curId);
        for (const parentId of cur?.blocked_by_task_ids || []) {
          if (parentId === taskId) return true;
          if (!visited.has(parentId)) {
            visited.add(parentId);
            queue.push(parentId);
          }
        }
      }
      return false;
    },

    toggleTaskStatus(taskId, { ignoreBlockers = false } = {}) {
      const task = (currentState.tasks || []).find((t) => t.id === taskId);
      if (!task) return null;
      const nextStatus = task.status === 'done' ? 'todo' : 'done';
      if (nextStatus === 'done' && !ignoreBlockers) {
        const blockers = this.getActiveBlockers(taskId);
        if (blockers.length) {
          throw new Error(`前置任务未完成：${blockers.map((b) => b.title).join('、')}`);
        }
      }
      const prevStatus = task.status;
      const updated = this.updateTask(taskId, { status: nextStatus });
      if (nextStatus === 'done' && prevStatus !== 'done' && task.recurrence_rule && task.recurrence_rule !== 'none') {
        const rule = task.recurrence_rule;
        const nextDue = new Date();
        if (rule === 'daily') nextDue.setDate(nextDue.getDate() + 1);
        else if (rule === 'weekdays') {
          nextDue.setDate(nextDue.getDate() + 1);
          while (nextDue.getDay() === 0 || nextDue.getDay() === 6) nextDue.setDate(nextDue.getDate() + 1);
        } else if (rule === 'weekly') nextDue.setDate(nextDue.getDate() + 7);
        else if (rule === 'monthly') nextDue.setMonth(nextDue.getMonth() + 1);
        this.updateTask(taskId, { recurrence_rule: 'none' });
        this.addTask({
          title: task.title,
          notes: task.notes,
          priority: task.priority,
          due_date: nextDue.toISOString().slice(0, 10),
          project: task.project,
          project_id: task.project_id,
          source: 'recurrence',
          recurrence_rule: rule,
          subtasks: (task.subtasks || []).map((s) => ({ ...s, is_done: false }))
        });
      }
      return updated;
    },

    updateTask(taskId, patch) {
      const task = (currentState.tasks || []).find((t) => t.id === taskId);
      if (!task) return null;
      const snapKey = `task:${taskId}`;
      const baseSnapshot =
        currentState.snapshots[snapKey] ||
        (SyncCore ? SyncCore.snapshotForEntity('task', task) : { ...task });
      const baseVersion = task.version ?? 1;

      Object.assign(task, patch, { updated_at: nowIso(), sync_status: 'pending_upload' });
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'task',
        entity_id: taskId,
        operation: 'update',
        base_version: baseVersion,
        base_snapshot: baseSnapshot,
        payload: { ...patch }
      });
      return task;
    },

    deleteTask(taskId) {
      const task = (currentState.tasks || []).find((t) => t.id === taskId);
      if (!task) return;
      const snapKey = `task:${taskId}`;
      const baseSnapshot =
        currentState.snapshots[snapKey] ||
        (SyncCore ? SyncCore.snapshotForEntity('task', task) : { ...task });
      const baseVersion = task.version ?? 1;
      currentState.tasks = (currentState.tasks || []).filter((t) => t.id !== taskId);
      currentState.tombstones[snapKey] = nowIso();
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'task',
        entity_id: taskId,
        operation: 'delete',
        base_version: baseVersion,
        base_snapshot: baseSnapshot,
        payload: {}
      });
    },

    // --- Projects ---

    addProject(data) {
      const name = String((data && data.name) || '').trim();
      if (!name) throw new Error('请输入项目名称');
      const ts = nowIso();
      const project = {
        id: data?.id && /^[A-Za-z0-9_-]{1,80}$/.test(data.id) ? data.id : uid('proj'),
        name: name.slice(0, 64),
        description: String((data && data.description) || '').trim().slice(0, 400),
        color_hex: String((data && data.color_hex) || '#0A84FF').trim().slice(0, 16),
        status: ['active', 'archived'].includes(data && data.status) ? data.status : 'active',
        version: 1,
        created_at: ts,
        updated_at: ts,
        sync_status: 'pending_upload'
      };
      currentState.projects = [project, ...(currentState.projects || [])];
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'project',
        entity_id: project.id,
        operation: 'create',
        base_version: 0,
        base_snapshot: null,
        payload: {
          id: project.id,
          name: project.name,
          description: project.description,
          color_hex: project.color_hex,
          status: project.status,
          created_at: project.created_at
        }
      });
      return project;
    },

    updateProject(projectId, patch) {
      const project = (currentState.projects || []).find((p) => p.id === projectId);
      if (!project) return null;
      const snapKey = `project:${projectId}`;
      const baseSnapshot =
        currentState.snapshots[snapKey] ||
        (SyncCore ? SyncCore.snapshotForEntity('project', project) : { ...project });
      const baseVersion = project.version ?? 1;
      const oldName = project.name;

      Object.assign(project, patch, { updated_at: nowIso(), sync_status: 'pending_upload' });
      if (patch.name && patch.name !== oldName) {
        (currentState.tasks || []).forEach((t) => {
          if (t.project_id === projectId || t.project === oldName) {
            t.project = patch.name;
            t.project_id = projectId;
          }
        });
      }
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'project',
        entity_id: projectId,
        operation: patch.name ? 'rename' : 'update',
        base_version: baseVersion,
        base_snapshot: baseSnapshot,
        payload: { ...patch }
      });
      return project;
    },

    deleteProject(projectId) {
      const project = (currentState.projects || []).find((p) => p.id === projectId);
      if (!project) return;
      const snapKey = `project:${projectId}`;
      const baseSnapshot =
        currentState.snapshots[snapKey] ||
        (SyncCore ? SyncCore.snapshotForEntity('project', project) : { ...project });
      const baseVersion = project.version ?? 1;
      currentState.projects = (currentState.projects || []).filter((p) => p.id !== projectId);
      currentState.tombstones[snapKey] = nowIso();
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'project',
        entity_id: projectId,
        operation: 'delete',
        base_version: baseVersion,
        base_snapshot: baseSnapshot,
        payload: {}
      });
    },

    // --- Memories ---

    addMemory(data) {
      const title = String((data && data.title) || '').trim();
      const content = String((data && data.content) || title).trim();
      if (!title) throw new Error('请输入记忆标题');
      const category = ['personal', 'preferences', 'work', 'relationships'].includes(data && data.category)
        ? data.category
        : 'work';
      const ts = nowIso();
      const mem = {
        id: data?.id && /^[A-Za-z0-9_-]{1,80}$/.test(data.id) ? data.id : uid('mem'),
        category,
        title: title.slice(0, 160),
        content: content.slice(0, 1000),
        tags: Array.isArray(data && data.tags) && data.tags.length ? data.tags.slice(0, 8) : ['动态记录'],
        confidence: typeof data?.confidence === 'number' ? data.confidence : 0.96,
        version: 1,
        created_at: ts,
        updated_at: ts,
        sync_status: 'pending_upload'
      };
      currentState.memories = [mem, ...(currentState.memories || [])];
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'memory',
        entity_id: mem.id,
        operation: 'create',
        base_version: 0,
        base_snapshot: null,
        payload: {
          id: mem.id,
          category: mem.category,
          title: mem.title,
          content: mem.content,
          tags: mem.tags,
          confidence: mem.confidence,
          created_at: mem.created_at
        }
      });
      return mem;
    },

    updateMemory(memoryId, patch) {
      const mem = (currentState.memories || []).find((m) => m.id === memoryId);
      if (!mem) return null;
      const snapKey = `memory:${memoryId}`;
      const baseSnapshot =
        currentState.snapshots[snapKey] ||
        (SyncCore ? SyncCore.snapshotForEntity('memory', mem) : { ...mem });
      const baseVersion = mem.version ?? 1;

      Object.assign(mem, patch, { updated_at: nowIso(), sync_status: 'pending_upload' });
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'memory',
        entity_id: memoryId,
        operation: 'update',
        base_version: baseVersion,
        base_snapshot: baseSnapshot,
        payload: { ...patch }
      });
      return mem;
    },

    deleteMemory(memoryId) {
      const mem = (currentState.memories || []).find((m) => m.id === memoryId);
      const snapKey = `memory:${memoryId}`;
      const baseSnapshot =
        currentState.snapshots[snapKey] ||
        (mem && SyncCore ? SyncCore.snapshotForEntity('memory', mem) : mem || null);
      const baseVersion = mem?.version ?? 1;
      currentState.memories = (currentState.memories || []).filter((m) => m.id !== memoryId);
      currentState.tombstones[snapKey] = nowIso();
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'memory',
        entity_id: memoryId,
        operation: 'delete',
        base_version: baseVersion,
        base_snapshot: baseSnapshot,
        payload: {}
      });
    },

    // --- User Preferences ---

    getPreferences() {
      return { ...(currentState.preferences || getDefaultPreferences(nowIso())) };
    },

    updatePreferences(patch) {
      const currentPrefs = currentState.preferences || getDefaultPreferences(nowIso());
      const snapKey = 'preferences:preferences';
      const baseSnapshot =
        currentState.snapshots[snapKey] ||
        (SyncCore ? SyncCore.snapshotForEntity('preferences', currentPrefs) : { ...currentPrefs });
      const baseVersion = currentPrefs.version ?? 0;
      const nextPrefs = {
        ...currentPrefs,
        ...patch,
        updated_at: nowIso(),
        sync_status: 'pending_upload'
      };
      currentState.preferences = nextPrefs;
      applySyncedPreferencesToDom(nextPrefs);
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'preferences',
        entity_id: 'preferences',
        operation: 'update',
        base_version: baseVersion,
        base_snapshot: baseSnapshot,
        payload: { ...patch }
      });
      return nextPrefs;
    },

    // --- Server-Enforced Agent Actions (Requires Online Server Auth) ---

    async addAgentAction(goalText) {
      const cleaned = String(goalText || '').trim();
      if (!cleaned || Array.from(cleaned).length > 240) {
        throw new Error('请输入不超过240字的智能体目标');
      }
      const session = await getCurrentSession();
      const token = session?.access_token;
      if (!token) {
        if (document.body.dataset.authRequired === 'true') {
          throw new Error('请登录后使用 ATLAS 工作流');
        }
        const analysis = analyzeNaturalInputLocal(cleaned, currentState.memories);
        const isMemory = analysis && analysis.intent === 'memory';
        const timestamp = nowIso();
        const localAction = {
          id: uid('act'),
          agent_name: isMemory ? '记忆整理智能体 · Curator' : '规划智能体 · Planner',
          title: analysis ? analysis.suggested_action.title : `拆解目标：${cleaned.slice(0, 32)}`,
          summary: analysis
            ? analysis.suggested_action.summary
            : '本地预览模式已生成建议（未连接云端智能体运行时）。',
          action_type: isMemory ? 'create_memory' : 'create_task',
          payload: isMemory ? analysis.extracted_memory : analysis.extracted_task,
          status: 'pending',
          created_at: timestamp,
          updated_at: timestamp,
          local_demo: true
        };
        currentState.agent_actions = [localAction, ...(currentState.agent_actions || [])];
        saveLocalState(currentState);
        notify();
        return localAction;
      }

      if (!syncStatusMeta.isOnline) {
        throw SyncCore
          ? SyncCore.buildOfflineBoundaryError('agent_execution')
          : new Error('智能体派发需要在线连接服务端运行时。');
      }

      const actionId = uid('act');
      const idempotencyKey = SyncCore ? SyncCore.makeIdempotencyKey(deviceId) : uid('idem');
      const result = await apiRequest('/api/agents/actions', {
        method: 'POST',
        body: { id: actionId, idempotency_key: idempotencyKey, goal: cleaned, device_id: deviceId }
      });
      const action = result.action;
      if (
        !action ||
        typeof action.id !== 'string' ||
        typeof action.title !== 'string' ||
        typeof action.summary !== 'string' ||
        !['create_task', 'create_memory'].includes(action.action_type) ||
        action.status !== 'pending'
      ) {
        throw new Error('ATLAS returned an invalid Agent proposal.');
      }
      currentState.agent_actions = [
        action,
        ...(currentState.agent_actions || []).filter((item) => item.id !== action.id)
      ];
      saveLocalState(currentState);
      notify();
      return action;
    },

    async decideAgentAction(actionId, decision) {
      const action = (currentState.agent_actions || []).find((a) => a.id === actionId);
      if (!action) return null;
      if (!['approve', 'defer'].includes(decision)) throw new Error('无效的 Agent 工作流决策');
      const session = await getCurrentSession();
      const token = session?.access_token;
      if (!token && action.local_demo && document.body.dataset.authRequired !== 'true') {
        action.status = decision === 'approve' ? 'executed' : 'deferred';
        action.updated_at = nowIso();
        let createdEntity = null;
        if (decision === 'approve') {
          const payload = action.payload || {};
          if (action.action_type === 'create_memory') {
            createdEntity = this.addMemory({
              category: payload.category || 'work',
              title: payload.title || action.title,
              content: payload.content || action.summary,
              tags: payload.tags || ['智能体归档']
            });
          } else {
            createdEntity = this.addTask({
              title: payload.title || action.title,
              notes: `由 ${action.agent_name} 提议并经你确认执行`,
              priority: payload.priority || 'high',
              due_date: payload.due_date || '待排期',
              project: payload.project || '智能体协同',
              source: 'agent_approved'
            });
          }
        }
        saveLocalState(currentState);
        notify();
        return { action, createdEntity };
      }
      if (!token && document.body.dataset.authRequired === 'true') {
        throw new Error('请登录后使用 ATLAS 工作流');
      }
      if (!syncStatusMeta.isOnline) {
        throw SyncCore
          ? SyncCore.buildOfflineBoundaryError('agent_execution')
          : new Error('智能体审批执行需要在线连接服务端校验权限。');
      }
      const idempotencyKey = SyncCore ? SyncCore.makeIdempotencyKey(deviceId) : uid('idem');
      const result = await apiRequest(`/api/agents/actions/${encodeURIComponent(actionId)}/decision`, {
        method: 'POST',
        body: { decision, idempotency_key: idempotencyKey, device_id: deviceId }
      });
      const updatedAction = result.action;
      if (
        !updatedAction ||
        updatedAction.id !== actionId ||
        !['executed', 'deferred'].includes(updatedAction.status)
      ) {
        throw new Error('ATLAS returned an invalid Agent decision.');
      }
      const createdEntity = result.created_entity || null;
      currentState.agent_actions = currentState.agent_actions.map((item) =>
        item.id === actionId ? updatedAction : item
      );
      if (createdEntity && updatedAction.action_type === 'create_memory') {
        currentState.memories = [
          { ...createdEntity, sync_status: 'synced' },
          ...currentState.memories.filter((item) => item.id !== createdEntity.id)
        ];
        if (SyncCore) {
          currentState.snapshots[`memory:${createdEntity.id}`] = SyncCore.snapshotForEntity('memory', createdEntity);
        }
      } else if (createdEntity && updatedAction.action_type === 'create_task') {
        currentState.tasks = [
          { ...createdEntity, sync_status: 'synced' },
          ...currentState.tasks.filter((item) => item.id !== createdEntity.id)
        ];
        if (SyncCore) {
          currentState.snapshots[`task:${createdEntity.id}`] = SyncCore.snapshotForEntity('task', createdEntity);
        }
      }
      saveLocalState(currentState);
      notify();
      return { action: updatedAction, createdEntity };
    },

    commitSandboxAnalysis(rawText) {
      const analysis = analyzeNaturalInputLocal(rawText, currentState.memories);
      if (!analysis) return null;
      const copy = ANALYZE_COPY[getStatePageLocale()] || ANALYZE_COPY['zh-CN'];
      if (analysis.intent === 'memory') {
        const createdMemory = this.addMemory(analysis.extracted_memory);
        return { analysis, createdTask: null, createdMemory };
      }
      const createdTask = this.addTask({
        title: analysis.extracted_task.title,
        notes: copy.sandboxNotes,
        priority: analysis.extracted_task.priority,
        due_date: analysis.extracted_task.due_date,
        project: analysis.extracted_task.project,
        status: 'in_progress',
        source: 'live_sandbox'
      });
      const createdMemory = this.addMemory({
        category: analysis.extracted_memory.category,
        title: analysis.extracted_memory.title,
        content: copy.memContent(createdTask.title, analysis.extracted_task.due_date),
        tags: analysis.extracted_memory.tags
      });
      return { analysis, createdTask, createdMemory };
    },

    buildPromptContextSummary() {
      const state = getState();
      const topMemories = state.memories.slice(0, 5);
      const activeTasks = state.tasks.filter((t) => t.status !== 'done').slice(0, 5);
      const lines = [];
      if (topMemories.length) {
        lines.push('【用户长期记忆】');
        topMemories.forEach((m) => lines.push(`- [${m.category}] ${m.title}：${m.content}`));
      }
      if (activeTasks.length) {
        lines.push('【当前待办任务】');
        activeTasks.forEach((t) => lines.push(`- (${t.priority} / ${t.due_date}) ${t.title}`));
      }
      return {
        contextBlock: lines.join('\n'),
        memoryCount: topMemories.length,
        taskCount: activeTasks.length,
        refs: [
          ...topMemories.map((m) => ({ type: '记忆', title: m.title })),
          ...activeTasks.map((t) => ({ type: '任务', title: t.title }))
        ]
      };
    },

    // --- Phase 7 Extended Entities (Habits, Focus Sessions, Documents, Trips, Export/Import) ---

    addHabit(data) {
      const title = String(data?.title || '').trim();
      if (!title) throw new Error('请输入习惯名称');
      const ts = nowIso();
      const habit = {
        id: data?.id && /^[A-Za-z0-9_-]{1,80}$/.test(data.id) ? data.id : uid('hab'),
        title: title.slice(0, 120),
        icon: String(data?.icon || 'flame.fill'),
        target_days_per_week: Math.min(7, Math.max(1, Number(data?.target_days_per_week || 7))),
        completed_day_keys: Array.isArray(data?.completed_day_keys) ? data.completed_day_keys : [],
        archived_at: null,
        version: 1,
        created_at: ts,
        updated_at: ts,
        sync_status: 'pending_upload'
      };
      currentState.habits = [habit, ...(currentState.habits || [])];
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'habit',
        entity_id: habit.id,
        operation: 'create',
        base_version: 0,
        base_snapshot: null,
        payload: { ...habit }
      });
      return habit;
    },

    toggleHabitDay(habitId, dayKey) {
      const habit = (currentState.habits || []).find((h) => h.id === habitId);
      if (!habit) return null;
      const snapKey = `habit:${habitId}`;
      const baseSnapshot =
        currentState.snapshots[snapKey] ||
        (SyncCore ? SyncCore.snapshotForEntity('habit', habit) : { ...habit });
      const baseVersion = habit.version ?? 1;
      const keys = new Set(Array.isArray(habit.completed_day_keys) ? habit.completed_day_keys : []);
      if (keys.has(dayKey)) keys.delete(dayKey);
      else keys.add(dayKey);
      const nextKeys = Array.from(keys).sort();
      habit.completed_day_keys = nextKeys;
      habit.updated_at = nowIso();
      habit.sync_status = 'pending_upload';
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'habit',
        entity_id: habitId,
        operation: 'update',
        base_version: baseVersion,
        base_snapshot: baseSnapshot,
        payload: { completed_day_keys: nextKeys }
      });
      return habit;
    },

    recordFocusSession(data) {
      const ts = nowIso();
      const session = {
        id: data?.id && /^[A-Za-z0-9_-]{1,80}$/.test(data.id) ? data.id : uid('foc'),
        task_id: data?.task_id || null,
        task_title: String(data?.task_title || '深度专注').slice(0, 200),
        project_name: String(data?.project_name || '个人工作台').slice(0, 64),
        duration_minutes: Math.min(480, Math.max(1, Number(data?.duration_minutes || 25))),
        ambient_sound: String(data?.ambient_sound || 'off'),
        started_at: data?.started_at || ts,
        completed_at: data?.completed_at || ts,
        version: 1,
        created_at: ts,
        updated_at: ts,
        sync_status: 'pending_upload'
      };
      currentState.focus_sessions = [session, ...(currentState.focus_sessions || [])];
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'focus_session',
        entity_id: session.id,
        operation: 'create',
        base_version: 0,
        base_snapshot: null,
        payload: { ...session }
      });
      return session;
    },

    addDocument(data) {
      const title = String(data?.title || '').trim();
      if (!title) throw new Error('请输入文档标题');
      const ts = nowIso();
      const doc = {
        id: data?.id && /^[A-Za-z0-9_-]{1,80}$/.test(data.id) ? data.id : uid('doc'),
        title: title.slice(0, 200),
        category: String(data?.category || '工作文档').slice(0, 48),
        content_markdown: String(data?.content_markdown || ''),
        extracted_text: String(data?.extracted_text || ''),
        source_kind: String(data?.source_kind || 'manual'),
        is_starred: Boolean(data?.is_starred),
        related_task_ids: Array.isArray(data?.related_task_ids) ? data.related_task_ids : [],
        related_memory_ids: Array.isArray(data?.related_memory_ids) ? data.related_memory_ids : [],
        version: 1,
        created_at: ts,
        updated_at: ts,
        sync_status: 'pending_upload'
      };
      currentState.documents = [doc, ...(currentState.documents || [])];
      saveLocalState(currentState);
      enqueueMutation({
        entity_type: 'document',
        entity_id: doc.id,
        operation: 'create',
        base_version: 0,
        base_snapshot: null,
        payload: { ...doc }
      });
      return doc;
    },

    upsertThread(data) {
      const id = data?.id && /^[A-Za-z0-9_-]{1,80}$/.test(data.id) ? data.id : uid('thr');
      const ts = nowIso();
      const existingIdx = (currentState.threads || []).findIndex((t) => t.id === id);
      const existing = existingIdx >= 0 ? currentState.threads[existingIdx] : null;
      const thread = {
        ...(existing || {}),
        id,
        title: String(data?.title || existing?.title || '新对话').slice(0, 160),
        mode: String(data?.mode || existing?.mode || '对话模式').slice(0, 32),
        reasoning_depth: String(data?.reasoning_depth || existing?.reasoning_depth || 'medium').slice(0, 24),
        persona: String(data?.persona || existing?.persona || 'general').slice(0, 32),
        archived_at: data?.archived_at ?? existing?.archived_at ?? null,
        version: existing ? (existing.version ?? 1) : 1,
        created_at: existing?.created_at || data?.created_at || ts,
        updated_at: ts,
        sync_status: 'pending_upload'
      };
      if (!Array.isArray(currentState.threads)) currentState.threads = [];
      if (existingIdx >= 0) {
        currentState.threads[existingIdx] = thread;
      } else {
        currentState.threads.unshift(thread);
      }
      saveLocalState(currentState);
      const snapKey = `thread:${id}`;
      enqueueMutation({
        entity_type: 'thread',
        entity_id: id,
        operation: existing && existing.version ? 'update' : 'create',
        base_version: existing ? (existing.version ?? 1) : 0,
        base_snapshot: existing ? (currentState.snapshots[snapKey] || null) : null,
        payload: {
          id: thread.id,
          title: thread.title,
          mode: thread.mode,
          reasoning_depth: thread.reasoning_depth,
          persona: thread.persona,
          archived_at: thread.archived_at
        }
      });
      return thread;
    },

    deleteThread(threadId) {
      if (!threadId || !/^[A-Za-z0-9_-]{1,80}$/.test(threadId)) return;
      const existing = (currentState.threads || []).find((t) => t.id === threadId);
      currentState.threads = (currentState.threads || []).filter((t) => t.id !== threadId);
      saveLocalState(currentState);
      if (existing) {
        const snapKey = `thread:${threadId}`;
        enqueueMutation({
          entity_type: 'thread',
          entity_id: threadId,
          operation: 'delete',
          base_version: existing.version ?? 1,
          base_snapshot: currentState.snapshots[snapKey] || null,
          payload: {}
        });
      } else {
        notify();
      }
    },

    syncThreadMessage(threadId, msg) {
      if (!threadId || !/^[A-Za-z0-9_-]{1,80}$/.test(threadId)) return null;
      const msgId = msg?.id && /^[A-Za-z0-9_-]{1,80}$/.test(msg.id) ? msg.id : uid('msg');
      const role = ['user', 'assistant', 'system'].includes(msg?.role) ? msg.role : 'user';
      const content = String(msg?.content || '').slice(0, 40_000);
      if (!content) return null;
      enqueueMutation({
        entity_type: 'message',
        entity_id: msgId,
        operation: 'create',
        base_version: 0,
        base_snapshot: null,
        payload: {
          id: msgId,
          thread_id: threadId,
          role,
          content,
          reasoning_used: msg?.reasoning_used ? String(msg.reasoning_used).slice(0, 64) : null,
          is_work_mode: Boolean(msg?.is_work_mode),
          created_at: msg?.created_at || nowIso()
        }
      });
      return msgId;
    },

    async fetchThreadMessages(threadId) {
      if (!threadId || !/^[A-Za-z0-9_-]{1,80}$/.test(threadId)) return [];
      const session = await getCurrentSession();
      if (!session?.access_token || !syncStatusMeta.isOnline) return [];
      const res = await apiRequest(`/api/threads/${encodeURIComponent(threadId)}/messages`, { method: 'GET' });
      return Array.isArray(res?.messages) ? res.messages : [];
    },

    async fetchBillingStatus() {
      const session = await getCurrentSession();
      if (!session?.access_token || !syncStatusMeta.isOnline) return null;
      try {
        const res = await apiRequest('/api/billing/status', { method: 'GET' });
        if (res?.entitlement) {
          currentState.billing_entitlement = res.entitlement;
          saveLocalState(currentState);
          window.dispatchEvent(new CustomEvent('atlas:billing-change', { detail: res }));
        }
        return res;
      } catch {
        return null;
      }
    },

    async exportData(format = 'json') {
      const session = await getCurrentSession();
      if (session?.access_token && syncStatusMeta.isOnline) {
        return apiRequest(`/api/export?format=${encodeURIComponent(format)}`, { method: 'GET' });
      }
      return {
        format: 'json',
        filename: `atlas-local-backup-${nowIso().slice(0, 10)}.json`,
        bundle: {
          schema_version: 'atlas-export-v2',
          exported_at: nowIso(),
          ...currentState
        }
      };
    },

    async fetchAutomations() {
      const session = await getCurrentSession();
      if (!session?.access_token) return { automations: [] };
      return apiRequest('/api/automations', { method: 'GET' });
    },

    async upsertAutomation(spec) {
      const session = await getCurrentSession();
      if (!session?.access_token) throw new Error('请先登录后再同步自动化规则');
      return apiRequest('/api/automations', { method: 'POST', body: spec });
    },

    async generateBriefing(type = 'morning') {
      const session = await getCurrentSession();
      if (!session?.access_token || !syncStatusMeta.isOnline) {
        const active = (currentState.tasks || []).filter((t) => t.status !== 'done').length;
        const inboxPending = (currentState.inbox || []).filter((i) => i.status === 'pending').length;
        return {
          briefing: {
            briefing_type: type,
            day_key: nowIso().slice(0, 10),
            title: type === 'evening' ? '离线晚间复盘' : '离线晨间简报',
            summary_markdown: `当前活跃任务 ${active} 项 · 待整理收集箱 ${inboxPending} 条`,
            generated_by: 'web_local'
          }
        };
      }
      return apiRequest('/api/briefings/generate', {
        method: 'POST',
        body: { briefing_type: type, day_key: nowIso().slice(0, 10) }
      });
    },

    async triageInbox() {
      const session = await getCurrentSession();
      if (!session?.access_token) throw new Error('请先登录后执行收集箱分诊');
      const res = await apiRequest('/api/agents/triage-inbox', { method: 'POST', body: {} });
      await syncFromCloud();
      return res;
    },

    async listDevices() {
      const session = await getCurrentSession();
      if (!session?.access_token) return { devices: [], sync_seq: 0 };
      return apiRequest('/api/devices', { method: 'GET' });
    },

    async deleteDeviceToken(deviceId, tokenKind = 'live_activity') {
      const session = await getCurrentSession();
      if (!session?.access_token) throw new Error('请先登录您的 ATLAS 账户');
      return apiRequest(
        `/api/devices/push-token?device_id=${encodeURIComponent(deviceId)}&token_kind=${encodeURIComponent(tokenKind)}`,
        { method: 'DELETE' }
      );
    },

    async listApiTokens() {
      const session = await getCurrentSession();
      if (!session?.access_token) return { tokens: [] };
      return apiRequest('/api/tokens', { method: 'GET' });
    },

    async createApiToken(name, scopes = ['read', 'write']) {
      const session = await getCurrentSession();
      if (!session?.access_token) throw new Error('请先登录您的 ATLAS 账户后再生成个人 API Token');
      return apiRequest('/api/tokens', { method: 'POST', body: { name, scopes } });
    },

    async revokeApiToken(tokenId) {
      const session = await getCurrentSession();
      if (!session?.access_token) throw new Error('请先登录您的 ATLAS 账户');
      return apiRequest(`/api/tokens/${encodeURIComponent(tokenId)}`, { method: 'DELETE' });
    },

    async listShares() {
      const session = await getCurrentSession();
      if (!session?.access_token) return { shares: [] };
      return apiRequest('/api/shares', { method: 'GET' });
    },

    async createShare({ kind = 'chat', title, model = 'ATLAS', summary = '', payload = {}, expires_in_days = 30 }) {
      const session = await getCurrentSession();
      if (!session?.access_token) throw new Error('请先登录您的 ATLAS 账户后再创建分享链接');
      return apiRequest('/api/shares', {
        method: 'POST',
        body: { kind, title, model, summary, payload, expires_in_days }
      });
    },

    async deleteShare(slug) {
      const session = await getCurrentSession();
      if (!session?.access_token) throw new Error('请先登录您的 ATLAS 账户');
      return apiRequest(`/api/shares/${encodeURIComponent(slug)}`, { method: 'DELETE' });
    },

    async sendBriefingEmail({ subject, summary, recipientEmail = null }) {
      const session = await getCurrentSession();
      if (!session?.access_token) throw new Error('请先登录您的 ATLAS 账户后再发送简报邮件');
      const body = {
        scenario: 'morning_brief',
        deduplication_key: `brief-${nowIso().slice(0, 10)}-${Date.now()}`,
        subject: subject || `ATLAS 每日简报 · ${nowIso().slice(0, 10)}`,
        template_data: { summary },
        ...(recipientEmail ? { recipient_email: recipientEmail } : {})
      };
      return apiRequest('/api/notifications/email', { method: 'POST', body });
    },

    getActivityHeatmapSummary(weeks = 13) {
      const totalDays = Math.max(7, Number(weeks || 13) * 7);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const start = new Date(today.getTime() - (totalDays - 1) * 86400000);

      const dayKey = (d) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${dd}`;
      };

      const focusByDay = Object.create(null);
      let totalFocusMinutes = 0;
      for (const s of currentState.focus_sessions || []) {
        const dt = new Date(s.completed_at || s.started_at || Date.now());
        const key = dayKey(dt);
        const mins = Math.max(0, Number(s.duration_minutes || 0));
        focusByDay[key] = (focusByDay[key] || 0) + mins;
        if (dt >= start) totalFocusMinutes += mins;
      }

      const habitByDay = Object.create(null);
      for (const h of currentState.habits || []) {
        if (h.archived_at || h.deleted_at) continue;
        for (const k of new Set(h.completed_day_keys || [])) {
          habitByDay[k] = (habitByDay[k] || 0) + 1;
        }
      }

      const taskByDay = Object.create(null);
      for (const t of currentState.tasks || []) {
        if (t.status !== 'done') continue;
        const dt = new Date(t.updated_at || t.created_at || Date.now());
        const k = dayKey(dt);
        taskByDay[k] = (taskByDay[k] || 0) + 1;
      }

      const days = [];
      let activeDays = 0;
      let totalHabitCheckins = 0;
      let longestStreak = 0;
      let runningStreak = 0;

      for (let i = 0; i < totalDays; i += 1) {
        const d = new Date(start.getTime() + i * 86400000);
        const key = dayKey(d);
        const focusMinutes = focusByDay[key] || 0;
        const habitsCompleted = habitByDay[key] || 0;
        const tasksCompleted = taskByDay[key] || 0;
        const score = Math.floor(focusMinutes / 15) + habitsCompleted * 2 + tasksCompleted;
        const tier = score === 0 ? 0 : score <= 2 ? 1 : score <= 5 ? 2 : score <= 10 ? 3 : 4;
        days.push({ key, weekIndex: Math.floor(i / 7), weekdayIndex: i % 7, focusMinutes, habitsCompleted, tasksCompleted, tier });
        totalHabitCheckins += habitsCompleted;
        if (score > 0) {
          activeDays += 1;
          runningStreak += 1;
          longestStreak = Math.max(longestStreak, runningStreak);
        } else {
          runningStreak = 0;
        }
      }

      return { days, totalFocusMinutes, totalHabitCheckins, activeDaysCount: activeDays, longestStreakDays: longestStreak };
    },

    async listConnectors() {
      const token = await getAccessToken();
      if (!token) return [];
      const data = await callEdgeApi('GET', '/api/connectors', undefined, token);
      return Array.isArray(data?.connectors) ? data.connectors : [];
    },

    async upsertConnector({ id = null, kind, title, config = {}, is_enabled = true }) {
      const token = await getAccessToken();
      if (!token) throw new Error('请先登录您的 ATLAS 账户后再保存云端外部连接器。');
      return callEdgeApi('POST', '/api/connectors', { id, kind, title, config, is_enabled }, token);
    },

    async deleteConnector(id) {
      const token = await getAccessToken();
      if (!token) throw new Error('请先登录后再管理外部连接器。');
      return callEdgeApi('DELETE', `/api/connectors/${encodeURIComponent(id)}`, undefined, token);
    },

    async queryConnector(id, query) {
      const token = await getAccessToken();
      if (!token) throw new Error('请先登录后再执行只读连接器检索。');
      return callEdgeApi('POST', `/api/connectors/${encodeURIComponent(id)}/query`, { query }, token);
    },

    async proposeWebhookConnector(id, title, body = {}) {
      const token = await getAccessToken();
      if (!token) throw new Error('请先登录后再提交 Webhook 审批提案。');
      return callEdgeApi('POST', `/api/connectors/${encodeURIComponent(id)}/webhook-proposal`, { title, body }, token);
    },

    async searchEntities(query, { types = null, limit = 16 } = {}) {
      const q = String(query || '').trim();
      if (!q) return { query: '', count: 0, results: [] };
      const session = await getCurrentSession();
      if (!session?.access_token) return { query: q, count: 0, results: [], requires_auth: true };
      return apiRequest('/api/search', {
        method: 'POST',
        body: { q, ...(Array.isArray(types) && types.length ? { types } : {}), limit }
      });
    },

    async fetchUsageAndAudit() {
      const session = await getCurrentSession();
      if (!session?.access_token) return null;
      return apiRequest('/api/usage', { method: 'GET' });
    },

    async invokeHostedChat({ model = 'atlas-astryv', reasoning_depth = 'medium', persona = 'general', messages = [], stream = true } = {}, { onToken = null, signal = null } = {}) {
      const session = await getCurrentSession();
      if (!session?.access_token) return null;
      const baseUrl = String(window.ATLAS_SUPABASE_CONFIG?.url || '').replace(/\/+$/, '');
      if (!baseUrl) return null;
      const fnName = window.ATLAS_AI_CONFIG?.apiFunctionName || 'atlas-os-api';
      const endpoint = `${baseUrl}/functions/v1/${fnName}/v1/chat`;
      const response = await fetch(endpoint, {
        method: 'POST',
        signal: signal || undefined,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
          'Accept': 'text/event-stream, application/json'
        },
        body: JSON.stringify({ model, reasoning_depth, persona, messages, stream: Boolean(stream) })
      });
      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        const msg = errBody?.error || `Hosted inference returned HTTP ${response.status}`;
        const err = new Error(msg);
        err.status = response.status;
        throw err;
      }
      const ctype = (response.headers.get('Content-Type') || '').toLowerCase();
      if (ctype.includes('text/event-stream') && response.body && typeof response.body.getReader === 'function') {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let collected = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || '';
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const dataStr = line.slice(5).trim();
            if (!dataStr || dataStr === '[DONE]') continue;
            try {
              const parsed = JSON.parse(dataStr);
              const delta = parsed?.choices?.[0]?.delta?.content;
              if (typeof delta === 'string' && delta.length > 0) {
                collected += delta;
                if (typeof onToken === 'function') onToken(collected);
              }
            } catch (_) {}
          }
        }
        if (collected.trim()) {
          return { reply: collected, streamed: true };
        }
      }
      const data = await response.json().catch(() => null);
      if (typeof data?.reply === 'string' && data.reply.trim()) {
        return data;
      }
      return null;
    },

    importData(payload) {
      const source = payload?.bundle && typeof payload.bundle === 'object' ? payload.bundle : payload;
      if (!source || typeof source !== 'object') {
        throw new Error('无效的 JSON 备份文件');
      }
      const next = { ...currentState };
      ['tasks', 'projects', 'memories', 'habits', 'focus_sessions', 'documents', 'trips', 'inbox', 'agent_actions']
        .forEach((key) => {
          if (Array.isArray(source[key])) next[key] = source[key];
        });
      if (source.preferences && typeof source.preferences === 'object') {
        next.preferences = { ...(next.preferences || {}), ...source.preferences };
      }
      currentState = next;
      saveLocalState(currentState);
      notify();
      return getState();
    },

    resetDemoData() {
      currentState = getDefaultState();
      saveLocalState(currentState);
      notify();
      return getState();
    }
  };

  window.AtlasOS = AtlasOS;
  window.dispatchEvent(new Event('atlas:state-ready'));

  function setupAuthListener() {
    const client = window.atlasSupabase;
    if (!client?.auth || typeof client.auth.onAuthStateChange !== 'function') return false;
    client.auth.onAuthStateChange((event, session) => {
      syncStatusMeta.isAuthenticated = Boolean(session?.access_token);
      if (event === 'TOKEN_REFRESHED' && session?.access_token) {
        syncStatusMeta.state = 'synced';
        syncStatusMeta.lastError = null;
        flushPendingOperations();
      } else if (event === 'SIGNED_IN' && session?.access_token) {
        syncFromCloud();
      } else if (event === 'SIGNED_OUT') {
        syncStatusMeta.isAuthenticated = false;
        syncStatusMeta.state = 'local_only';
        notify();
      }
    });
    return true;
  }

  function bootSync() {
    setupAuthListener();
    AtlasOS.syncFromCloud();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootSync);
  } else {
    bootSync();
  }
})(window, document);
