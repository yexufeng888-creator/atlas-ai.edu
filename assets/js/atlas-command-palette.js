/**
 * ATLAS Global Command Center (⌘K) & Live Interactive Sandbox Controller
 * Connects every page to window.AtlasOS reactive state.
 */
(function (window, document) {
  'use strict';

  let toastTimer = null;

  function showToast(message) {
    let toastEl = document.getElementById('atlas-os-toast');
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'atlas-os-toast';
      toastEl.className = 'atlas-os-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      toastEl.innerHTML = '<span class="atlas-os-toast-dot"></span><span class="atlas-os-toast-text"></span>';
      document.body.appendChild(toastEl);
    }
    const textNode = toastEl.querySelector('.atlas-os-toast-text');
    if (textNode) textNode.textContent = message;
    toastEl.classList.add('is-visible');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 3400);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getPaletteLocale() {
    const raw = (document.documentElement.lang || 'zh-CN').toLowerCase();
    if (raw.startsWith('zh-hk')) return 'zh-HK';
    if (raw.startsWith('zh-tw')) return 'zh-TW';
    if (raw.startsWith('en')) return 'en';
    if (raw.startsWith('ja')) return 'ja';
    if (raw.startsWith('ko')) return 'ko';
    return 'zh-CN';
  }

  const PALETTE_I18N = {
    'zh-CN': {
      cmdLabel: '命令中心',
      cmdAria: '打开 ATLAS 全局命令中心 (Command + K)',
      defaultPrompt: '下周五 14:00 和林峰评审 ATLAS V2 原型终稿，提前整理最近 3 次用户访谈结论',
      projLabel: '项目：',
      timeLabel: '时间：',
      prioLabel: '优先级：',
      prioHigh: '高优',
      prioMed: '常规',
      counts: (s) => `当前工作台实时状态：记忆 ${s.total_memories} 条 · 待办任务 ${s.active_tasks} 项 · 待确认动作 ${s.pending_actions} 项`,
      savedToast: (t) => `已写入工作台任务「${t}…」并关联长期记忆！`,
      focusMeta: (p, d, c) => `${p} · ${d} · 共 ${c} 项进行中`,
      memMeta: (c, tags) => `已归档 ${c} 条长期记忆 · 标签：${tags}`,
      actMeta: (a, pending) => `${a} · ${pending ? '等待你的确认' : '已确认执行'}`,
      seeds: {}
    },
    'zh-HK': {
      cmdLabel: '命令中心',
      cmdAria: '開啟 ATLAS 全域命令中心 (Command + K)',
      defaultPrompt: '下週五 14:00 與林峰評審 ATLAS V2 原型終稿，提前整理最近 3 次用戶訪談結論',
      projLabel: '項目：',
      timeLabel: '時間：',
      prioLabel: '優先級：',
      prioHigh: '高優',
      prioMed: '常規',
      counts: (s) => `目前工作台即時狀態：記憶 ${s.total_memories} 條 · 待辦任務 ${s.active_tasks} 項 · 待確認動作 ${s.pending_actions} 項`,
      savedToast: (t) => `已寫入工作台任務「${t}…」並關聯長期記憶！`,
      focusMeta: (p, d, c) => `${p} · ${d} · 共 ${c} 項進行中`,
      memMeta: (c, tags) => `已歸檔 ${c} 條長期記憶 · 標籤：${tags}`,
      actMeta: (a, pending) => `${a} · ${pending ? '等待你的確認' : '已確認執行'}`,
      seeds: {
        'task-seed-1': { title: '確認 ATLAS V2 用戶核心流程與評審材料', project: '產品評審', due_date: '週五 14:00' },
        'mem-seed-1': { title: '正在推進 ATLAS V2 產品架構評審', category: 'work', tags: ['產品評審', '架構', 'V2'] },
        'mem-seed-2': { title: '偏好結構化、結論先行的溝通方式', category: 'preferences', tags: ['溝通偏好', '效率'] },
        'mem-seed-3': { title: '產品評審核心協作人：林峰（設計）、陳晨（研發）', category: 'relationships', tags: ['團隊協作', '設計'] },
        'mem-seed-4': { title: '深度工作時段集中於上午 09:30 – 11:30', category: 'personal', tags: ['時間管理', '習慣'] },
        'act-seed-1': { title: '生成週五產品評審會前準備清單', agent_name: '規劃智能體 · Planner' }
      }
    },
    'zh-TW': {
      cmdLabel: '命令中心',
      cmdAria: '開啟 ATLAS 全域命令中心 (Command + K)',
      defaultPrompt: '下週五 14:00 與林峰評審 ATLAS V2 原型終稿，提前整理最近 3 次使用者訪談結論',
      projLabel: '專案：',
      timeLabel: '時間：',
      prioLabel: '優先級：',
      prioHigh: '高優',
      prioMed: '常規',
      counts: (s) => `目前工作台即時狀態：記憶 ${s.total_memories} 條 · 待辦任務 ${s.active_tasks} 項 · 待確認動作 ${s.pending_actions} 項`,
      savedToast: (t) => `已寫入工作台任務「${t}…」並關聯長期記憶！`,
      focusMeta: (p, d, c) => `${p} · ${d} · 共 ${c} 項進行中`,
      memMeta: (c, tags) => `已歸檔 ${c} 條長期記憶 · 標籤：${tags}`,
      actMeta: (a, pending) => `${a} · ${pending ? '等待您的確認' : '已確認執行'}`,
      seeds: {
        'task-seed-1': { title: '確認 ATLAS V2 使用者核心流程與評審材料', project: '產品評審', due_date: '週五 14:00' },
        'mem-seed-1': { title: '正在推進 ATLAS V2 產品架構評審', category: 'work', tags: ['產品評審', '架構', 'V2'] },
        'mem-seed-2': { title: '偏好結構化、結論先行的溝通方式', category: 'preferences', tags: ['溝通偏好', '效率'] },
        'mem-seed-3': { title: '產品評審核心協作人：林峰（設計）、陳晨（研發）', category: 'relationships', tags: ['團隊協作', '設計'] },
        'mem-seed-4': { title: '深度工作時段集中於上午 09:30 – 11:30', category: 'personal', tags: ['時間管理', '習慣'] },
        'act-seed-1': { title: '產生週五產品評審會前準備清單', agent_name: '規劃智慧體 · Planner' }
      }
    },
    en: {
      cmdLabel: 'Cmd Center',
      cmdAria: 'Open ATLAS Command Center (Command + K)',
      defaultPrompt: 'Review ATLAS V2 prototype with Alex next Friday 14:00 and distill the latest 3 user interviews',
      projLabel: 'Project: ',
      timeLabel: 'Time: ',
      prioLabel: 'Priority: ',
      prioHigh: 'High',
      prioMed: 'Normal',
      counts: (s) => `Live Workspace state: ${s.total_memories} memories · ${s.active_tasks} active tasks · ${s.pending_actions} pending approvals`,
      savedToast: (t) => `Committed "${t}…" to Workspace & linked Memory!`,
      focusMeta: (p, d, c) => `${p} · ${d} · ${c} in progress`,
      memMeta: (c, tags) => `${c} long-term memories · Tags: ${tags}`,
      actMeta: (a, pending) => `${a} · ${pending ? 'Awaiting your approval' : 'Approved'}`,
      seeds: {
        'task-seed-1': { title: 'Finalize ATLAS V2 core flows and review deck', project: 'Product Review', due_date: 'Fri 14:00' },
        'mem-seed-1': { title: 'Active focus: ATLAS V2 architecture review', category: 'work', tags: ['Product Review', 'Architecture', 'V2'] },
        'mem-seed-2': { title: 'Prefers structured, conclusion-first briefs', category: 'preferences', tags: ['Communication', 'Workflow'] },
        'mem-seed-3': { title: 'Key collaborators: Alex (Design) & Chen (Eng)', category: 'relationships', tags: ['Teamwork', 'Design'] },
        'mem-seed-4': { title: 'Deep work window: 09:30 – 11:30 daily', category: 'personal', tags: ['Focus', 'Habit'] },
        'act-seed-1': { title: 'Prepare Friday product review pre-read checklist', agent_name: 'Task Planner Agent' }
      }
    },
    ja: {
      cmdLabel: 'コマンド',
      cmdAria: 'ATLAS コマンドセンターを開く (Command + K)',
      defaultPrompt: '来週金曜 14:00 に ATLAS V2 最終プロトタイプをレビューし、直近 3 回のインタビュー要点を整理',
      projLabel: 'プロジェクト：',
      timeLabel: '期限：',
      prioLabel: '優先度：',
      prioHigh: '高',
      prioMed: '通常',
      counts: (s) => `現在のワークスペース：メモリ ${s.total_memories} 件 · 進行中タスク ${s.active_tasks} 件 · 承認待ち ${s.pending_actions} 件`,
      savedToast: (t) => `タスク「${t}…」をワークスペースとメモリに保存しました！`,
      focusMeta: (p, d, c) => `${p} · ${d} · 進行中 ${c} 件`,
      memMeta: (c, tags) => `長期メモリ ${c} 件保存 · タグ：${tags}`,
      actMeta: (a, pending) => `${a} · ${pending ? '承認待ち' : '承認済み'}`,
      seeds: {
        'task-seed-1': { title: 'ATLAS V2 コアユーザーフローとレビュー資料の確定', project: '製品レビュー', due_date: '金曜 14:00' },
        'mem-seed-1': { title: 'ATLAS V2 製品アーキテクチャレビュー推進中', category: 'work', tags: ['製品レビュー', '設計', 'V2'] },
        'mem-seed-2': { title: '結論ファースト・構造化されたブリーフを好む', category: 'preferences', tags: ['コミュニケーション', '効率'] },
        'mem-seed-3': { title: '主要メンバー：デザイン・開発チーム', category: 'relationships', tags: ['連携', '設計'] },
        'mem-seed-4': { title: 'ディープワーク時間帯：午前 09:30 – 11:30', category: 'personal', tags: ['時間管理', '習慣'] },
        'act-seed-1': { title: '金曜レビュー前の事前準備チェックリスト作成', agent_name: '計画エージェント · Planner' }
      }
    },
    ko: {
      cmdLabel: '명령 센터',
      cmdAria: 'ATLAS 명령 센터 열기 (Command + K)',
      defaultPrompt: '다음 주 금요일 14:00 ATLAS V2 최종 프로토타입 리뷰 및 최근 사용자 인터뷰 3건 요약 정리',
      projLabel: '프로젝트: ',
      timeLabel: '일정: ',
      prioLabel: '우선순위: ',
      prioHigh: '높음',
      prioMed: '보통',
      counts: (s) => `실시간 워크스페이스: 장기 기억 ${s.total_memories}개 · 진행 중 작업 ${s.active_tasks}개 · 승인 대기 ${s.pending_actions}개`,
      savedToast: (t) => `"${t}…" 작업을 워크스페이스에 저장하고 기억과 연결했습니다!`,
      focusMeta: (p, d, c) => `${p} · ${d} · 진행 중 ${c}건`,
      memMeta: (c, tags) => `장기 기억 ${c}개 보관 · 태그: ${tags}`,
      actMeta: (a, pending) => `${a} · ${pending ? '사용자 승인 대기' : '승인 완료'}`,
      seeds: {
        'task-seed-1': { title: 'ATLAS V2 핵심 사용자 흐름 및 리뷰 자료 확정', project: '제품 리뷰', due_date: '금요일 14:00' },
        'mem-seed-1': { title: 'ATLAS V2 제품 아키텍처 리뷰 진행 중', category: 'work', tags: ['제품 리뷰', '아키텍처', 'V2'] },
        'mem-seed-2': { title: '결론 우선 및 구조화된 브리핑 방식 선호', category: 'preferences', tags: ['커뮤니케이션', '효율'] },
        'mem-seed-3': { title: '핵심 협업 파트너: 디자인 · 엔지니어링 팀', category: 'relationships', tags: ['협업', '디자인'] },
        'mem-seed-4': { title: '딥워크 집중 시간대: 매일 오전 09:30 – 11:30', category: 'personal', tags: ['시간 관리', '습관'] },
        'act-seed-1': { title: '금요일 제품 리뷰 사전 체크리스트 자동 생성', agent_name: '플래너 에이전트 · Planner' }
      }
    }
  };

  function getPaletteCopy() {
    return PALETTE_I18N[getPaletteLocale()] || PALETTE_I18N['zh-CN'];
  }

  function injectNavTrigger() {
    const navActions = document.querySelector('.atlas-nav-actions');
    if (!navActions || navActions.querySelector('.atlas-cmdk-trigger')) return;

    const copy = getPaletteCopy();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'atlas-cmdk-trigger';
    btn.setAttribute('aria-label', copy.cmdAria);
    btn.innerHTML =
      '<span class="atlas-cmdk-count-dot" aria-hidden="true"></span>' +
      `<span>${copy.cmdLabel}</span>` +
      '<kbd>⌘K</kbd>';
    btn.addEventListener('click', openCommandPalette);
    navActions.insertBefore(btn, navActions.firstChild);
  }

  let dialogEl = null;
  let inputEl = null;
  let bodyEl = null;
  let statusPillsEl = null;
  let currentItems = [];
  let selectedIndex = 0;
  let remoteSearchTimer = null;
  let remoteSearchQuery = '';
  let remoteSearchResults = [];

  function ensureDialog() {
    if (dialogEl) return dialogEl;
    dialogEl = document.createElement('dialog');
    dialogEl.className = 'atlas-cmdk-dialog';
    dialogEl.setAttribute('aria-label', 'ATLAS 全局命令与上下文中心');
    dialogEl.innerHTML = `
      <div class="atlas-cmdk-shell">
        <header class="atlas-cmdk-header">
          <svg class="atlas-cmdk-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7"></circle>
            <path d="m20 20-3.5-3.5"></path>
          </svg>
          <input
            type="text"
            class="atlas-cmdk-input"
            placeholder="搜索记忆与任务，或直接输入想法（如：周五 14:00 评审 V2 方案 / task: ... / mem: ...）"
            autocomplete="off"
          />
          <button type="button" class="atlas-cmdk-close" data-cmdk-close>ESC</button>
        </header>
        <div class="atlas-cmdk-status-bar">
          <span>实时个人上下文已就绪</span>
          <div class="atlas-cmdk-pills" data-cmdk-pills></div>
        </div>
        <div class="atlas-cmdk-body" data-cmdk-body role="listbox"></div>
        <footer class="atlas-cmdk-footer">
          <span>↑↓ 选择 · Enter 执行 · 支持直接输入自然语言拆解</span>
          <span>ATLAS Dynamic OS v2.0</span>
        </footer>
      </div>
    `;
    document.body.appendChild(dialogEl);

    inputEl = dialogEl.querySelector('.atlas-cmdk-input');
    bodyEl = dialogEl.querySelector('[data-cmdk-body]');
    statusPillsEl = dialogEl.querySelector('[data-cmdk-pills]');

    dialogEl.querySelector('[data-cmdk-close]').addEventListener('click', closeCommandPalette);
    dialogEl.addEventListener('click', (e) => {
      if (e.target === dialogEl) closeCommandPalette();
    });

    inputEl.addEventListener('input', () => {
      selectedIndex = 0;
      const q = (inputEl.value || '').trim();
      if (remoteSearchTimer) window.clearTimeout(remoteSearchTimer);
      if (q.length >= 2 && !/^(task:|\/task\s+|\/ask\s+|mem:|任务[:：]|记忆[:：])/i.test(q) && window.AtlasOS?.searchEntities) {
        remoteSearchTimer = window.setTimeout(async () => {
          try {
            const res = await window.AtlasOS.searchEntities(q, { limit: 6 });
            if ((inputEl?.value || '').trim() === q && Array.isArray(res?.results)) {
              remoteSearchQuery = q;
              remoteSearchResults = res.results;
              renderPaletteList();
            }
          } catch (_) {}
        }, 220);
      } else {
        remoteSearchQuery = '';
        remoteSearchResults = [];
      }
      renderPaletteList();
    });

    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (currentItems.length) {
          selectedIndex = (selectedIndex + 1) % currentItems.length;
          highlightSelected();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (currentItems.length) {
          selectedIndex = (selectedIndex - 1 + currentItems.length) % currentItems.length;
          highlightSelected();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = currentItems[selectedIndex];
        if (item && typeof item.run === 'function') {
          item.run();
        }
      }
    });

    return dialogEl;
  }

  function highlightSelected() {
    if (!bodyEl) return;
    const buttons = bodyEl.querySelectorAll('.atlas-cmdk-item');
    buttons.forEach((btn, idx) => {
      btn.classList.toggle('is-selected', idx === selectedIndex);
      if (idx === selectedIndex) {
        btn.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function renderPaletteList() {
    if (!window.AtlasOS || !bodyEl) return;
    const state = window.AtlasOS.getState();
    const query = (inputEl ? inputEl.value : '').trim();
    const qLower = query.toLowerCase();

    if (statusPillsEl) {
      const syncStatus = typeof window.AtlasOS.getSyncStatus === 'function' ? window.AtlasOS.getSyncStatus() : null;
      statusPillsEl.innerHTML =
        `<span class="atlas-cmdk-pill">记忆 ${state.summary.total_memories}</span>` +
        `<span class="atlas-cmdk-pill">待办 ${state.summary.active_tasks}</span>` +
        `<span class="atlas-cmdk-pill">项目 ${state.summary.total_projects || 0}</span>` +
        `<span class="atlas-cmdk-pill">待确认动作 ${state.summary.pending_actions}</span>` +
        (syncStatus ? `<span class="atlas-cmdk-pill">同步 seq #${syncStatus.syncSeq || 0} · 待传 ${syncStatus.pendingCount || 0}</span>` : '');
    }

    const groups = [];
    currentItems = [];

    // 1. Dynamic creation commands when user types anything
    if (query) {
      const quickCreate = [];
      if (qLower.startsWith('task:') || qLower.startsWith('/task ') || qLower.startsWith('任务:') || qLower.startsWith('任务：')) {
        const title = query.replace(/^(task:|\/task\s+|任务:|任务：)\s*/i, '').trim();
        if (title) {
          quickCreate.push({
            badge: '新建任务',
            badgeClass: 'is-task',
            title: `创建待办任务：「${title}」`,
            meta: '立即写入工作台',
            run() {
              window.AtlasOS.addTask({ title, priority: 'high', due_date: '今日待办' });
              showToast(`已创建任务：${title}`);
              inputEl.value = '';
              renderPaletteList();
            }
          });
        }
      } else if (qLower.startsWith('/ask ')) {
        const promptText = query.replace(/^\/ask\s+/i, '').trim();
        if (promptText) {
          quickCreate.push({
            badge: '全局直达 Ask',
            badgeClass: 'is-agent',
            title: `带上下文提问：「${promptText}」`,
            meta: '跳转 Ask 载入提问',
            run() {
              try { window.sessionStorage.setItem('atlas-prefill-ask', promptText); } catch (_) {}
              closeCommandPalette();
              window.location.href = 'ask.html';
            }
          });
        }
      } else if (qLower.startsWith('mem:') || qLower.startsWith('记忆:') || qLower.startsWith('记忆：')) {
        const title = query.replace(/^(mem:|记忆:|记忆：)\s*/i, '').trim();
        if (title) {
          quickCreate.push({
            badge: '存入记忆',
            badgeClass: 'is-memory',
            title: `归档长期记忆：「${title}」`,
            meta: '写入个人知识库',
            run() {
              window.AtlasOS.addMemory({ category: 'preferences', title, content: title, tags: ['命令中心'] });
              showToast(`已存入长期记忆：${title}`);
              inputEl.value = '';
              renderPaletteList();
            }
          });
        }
      } else {
        const analysis = window.AtlasOS.analyzeInput(query);
        quickCreate.push({
          badge: '智能拆解',
          badgeClass: 'is-agent',
          title: `拆解「${query.slice(0, 32)}」→ 任务 (${analysis.extracted_task.due_date}) + 关联记忆`,
          meta: '回车一键执行',
          run() {
            const res = window.AtlasOS.commitSandboxAnalysis(query);
            showToast(`已拆解写入工作台：「${res.createdTask.title}」`);
            inputEl.value = '';
            renderPaletteList();
          }
        });
        quickCreate.push({
          badge: '收集箱',
          badgeClass: '',
          title: `仅存入随手收集箱：「${query.slice(0, 36)}」`,
          meta: '稍后整理',
          run() {
            window.AtlasOS.addInboxItem(query);
            showToast('已加入随手收集箱');
            inputEl.value = '';
            renderPaletteList();
          }
        });
        quickCreate.push({
          badge: '询问 AI',
          badgeClass: 'is-agent',
          title: `带着个人上下文询问 ATLAS：「${query.slice(0, 32)}」`,
          meta: '跳转至 AI 问询',
          run() {
            window.sessionStorage.setItem('atlas-prefill-ask', query);
            window.location.href = 'ask.html';
          }
        });
      }
      if (quickCreate.length) {
        groups.push({ title: '实时动态指令', items: quickCreate });
      }
    }

    // 2. Pending Agent Actions
    const pendingActions = (state.agent_actions || []).filter(
      (a) =>
        a.status === 'pending' &&
        (!qLower || a.title.toLowerCase().includes(qLower) || a.summary.toLowerCase().includes(qLower))
    );
    if (pendingActions.length) {
      groups.push({
        title: '待确认智能体建议（回车直接批准执行）',
        items: pendingActions.map((act) => ({
          badge: '待确认',
          badgeClass: 'is-agent',
          title: `${act.title}`,
          meta: `${act.agent_name} · 点击批准`,
          async run() {
            try {
              const result = await window.AtlasOS.decideAgentAction(act.id, 'approve');
              if (!result) throw new Error('Agent 动作不存在或已无法访问');
              showToast(`已批准并执行：${act.title}`);
              renderPaletteList();
            } catch (error) {
              showToast(error instanceof Error ? error.message : String(error));
            }
          }
        }))
      });
    }

    // 3. Active Tasks
    const matchingTasks = (state.tasks || [])
      .filter((t) => !qLower || t.title.toLowerCase().includes(qLower) || (t.project || '').toLowerCase().includes(qLower))
      .slice(0, 5);
    if (matchingTasks.length) {
      groups.push({
        title: '工作台任务（回车切换完成状态）',
        items: matchingTasks.map((t) => ({
          badge: t.status === 'done' ? '已完成' : t.priority === 'high' ? '高优待办' : '待办',
          badgeClass: 'is-task',
          title: `${t.status === 'done' ? '✓ ' : ''}${t.title}`,
          meta: `${t.project} · ${t.due_date}`,
          run() {
            const updated = window.AtlasOS.toggleTaskStatus(t.id);
            showToast(updated.status === 'done' ? `已完成任务：${t.title}` : `已恢复待办：${t.title}`);
            renderPaletteList();
          }
        }))
      });
    }

    // 4. Long-term Memories
    const matchingMemories = (state.memories || [])
      .filter(
        (m) =>
          !qLower ||
          m.title.toLowerCase().includes(qLower) ||
          m.content.toLowerCase().includes(qLower) ||
          (m.tags || []).some((tag) => tag.toLowerCase().includes(qLower))
      )
      .slice(0, 4);
    if (matchingMemories.length) {
      groups.push({
        title: '长期记忆库（点击前往记忆图谱）',
        items: matchingMemories.map((m) => ({
          badge: m.category.toUpperCase(),
          badgeClass: 'is-memory',
          title: m.title,
          meta: (m.tags || []).slice(0, 2).join(' · '),
          run() {
            closeCommandPalette();
            window.location.href = 'memory.html';
          }
        }))
      });
    }

    // 4b. Remote Cloud Full-Text Search Matches (/api/search)
    if (query && remoteSearchQuery === query && remoteSearchResults.length) {
      groups.push({
        title: '云端全文检索命中 (AtlasOS Search)',
        items: remoteSearchResults.slice(0, 6).map((hit) => ({
          badge: String(hit.entity_type || 'ITEM').toUpperCase(),
          badgeClass: hit.entity_type === 'memory' ? 'is-memory' : hit.entity_type === 'task' ? 'is-task' : 'is-agent',
          title: hit.title,
          meta: hit.snippet || hit.route || 'AtlasOS 云端实体',
          run() {
            closeCommandPalette();
            window.location.href = hit.route || 'home.html';
          }
        }))
      });
    }

    // 5. Navigation & System Actions
    const navItems = [
      { badge: '跳转', badgeClass: '', title: '进入个人工作台 (Dashboard)', meta: 'home.html', href: 'home.html' },
      { badge: '跳转', badgeClass: 'is-agent', title: '打开上下文感知 AI 问询 (Ask ATLAS)', meta: 'ask.html', href: 'ask.html' },
      { badge: '跳转', badgeClass: 'is-memory', title: '浏览个人记忆与知识图谱 (Memory)', meta: 'memory.html', href: 'memory.html' },
      { badge: '跳转', badgeClass: 'is-agent', title: '管理智能体与动作确认队列 (Agents)', meta: 'agents.html', href: 'agents.html' },
      { badge: '跳转', badgeClass: 'is-task', title: '打开生活与日程任务视图 (Life)', meta: 'life.html', href: 'life.html' },
      {
        badge: '专注',
        badgeClass: 'is-task',
        title: '立即记录或进入 25 分钟深专注舱 (Focus 25m)',
        meta: 'Focus + Soft Rain',
        run() {
          closeCommandPalette();
          window.location.href = 'home.html#atlas-focus-lab';
        }
      },
      {
        badge: '同步',
        badgeClass: 'is-agent',
        title: '打开跨端同步与冲突中心 (iPhone / iPad / Web)',
        meta: 'Sync & Conflicts',
        run() {
          closeCommandPalette();
          if (window.AtlasHighCraft && typeof window.AtlasHighCraft.openSyncCenter === 'function') {
            window.AtlasHighCraft.openSyncCenter();
          }
        }
      },
      {
        badge: '主题',
        badgeClass: 'is-memory',
        title: '切换高定深色 / 浅色模式 (Obsidian Dark Mode)',
        meta: 'Theme Toggle',
        run() {
          if (window.AtlasHighCraft && typeof window.AtlasHighCraft.toggleTheme === 'function') {
            window.AtlasHighCraft.toggleTheme();
          } else {
            const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', next);
            try {
              window.localStorage.setItem('atlas-theme', next);
            } catch (_) {}
          }
          const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
          showToast(isDark ? '已切换至黑曜石高定深色模式' : '已切换至冰川石板浅色模式');
          renderPaletteList();
        }
      },
      {
        badge: '光影',
        badgeClass: 'is-agent',
        title: '试看本地 Gemini 首页背景视频 (选择 MP4 实时预览)',
        meta: 'Hero Video Preview',
        run() {
          closeCommandPalette();
          if (document.querySelector('[data-hero-cinema-video]') && window.AtlasHighCraft) {
            window.AtlasHighCraft.pickHeroVideoPreview();
          } else {
            window.location.href = 'index.html';
          }
        }
      },
      {
        badge: '系统',
        badgeClass: '',
        title: '重置演示上下文数据至初始状态',
        meta: 'Reset Demo State',
        run() {
          window.AtlasOS.resetDemoData();
          showToast('已重置个人上下文演示数据');
          renderPaletteList();
        }
      }
    ].filter((item) => !qLower || item.title.toLowerCase().includes(qLower) || item.meta.toLowerCase().includes(qLower));

    if (navItems.length) {
      groups.push({
        title: '系统导航与快捷操作',
        items: navItems.map((item) => ({
          ...item,
          run:
            item.run ||
            function () {
              closeCommandPalette();
              window.location.href = item.href;
            }
        }))
      });
    }

    let html = '';
    groups.forEach((group) => {
      html += `<div class="atlas-cmdk-group"><div class="atlas-cmdk-group-title">${escapeHtml(group.title)}</div>`;
      group.items.forEach((item) => {
        const idx = currentItems.length;
        currentItems.push(item);
        html += `
          <button type="button" class="atlas-cmdk-item${idx === selectedIndex ? ' is-selected' : ''}" data-cmdk-idx="${idx}">
            <span class="atlas-cmdk-item-main">
              <span class="atlas-cmdk-badge ${escapeHtml(item.badgeClass || '')}">${escapeHtml(item.badge)}</span>
              <span class="atlas-cmdk-item-title">${escapeHtml(item.title)}</span>
            </span>
            <span class="atlas-cmdk-item-meta">${escapeHtml(item.meta || '')}</span>
          </button>
        `;
      });
      html += `</div>`;
    });

    bodyEl.innerHTML = html;
    bodyEl.querySelectorAll('.atlas-cmdk-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-cmdk-idx'));
        if (currentItems[idx] && typeof currentItems[idx].run === 'function') {
          currentItems[idx].run();
        }
      });
    });
  }

  function openCommandPalette() {
    const dlg = ensureDialog();
    selectedIndex = 0;
    renderPaletteList();
    if (!dlg.open && typeof dlg.showModal === 'function') {
      dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
    }
    if (inputEl) {
      inputEl.focus();
      inputEl.select();
    }
  }

  function closeCommandPalette() {
    if (!dialogEl) return;
    if (dialogEl.open && typeof dialogEl.close === 'function') {
      dialogEl.close();
    } else {
      dialogEl.removeAttribute('open');
    }
  }

  // Global keyboard shortcut: Cmd+K / Ctrl+K
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (dialogEl && dialogEl.open) {
        closeCommandPalette();
      } else {
        openCommandPalette();
      }
    }
  });

  // Initialize Homepage Live Interactive Sandbox & Reactive Command Panel if on index.html
  function initHomepageInteractiveSandbox() {
    const sandboxRoot = document.querySelector('[data-atlas-live-sandbox]');
    if (sandboxRoot && window.AtlasOS) {
      const textarea = sandboxRoot.querySelector('[data-sandbox-input]');
      const presets = sandboxRoot.querySelectorAll('[data-sandbox-preset]');
      const taskTitleEl = sandboxRoot.querySelector('[data-sandbox-task-title]');
      const taskMetaEl = sandboxRoot.querySelector('[data-sandbox-task-meta]');
      const memListEl = sandboxRoot.querySelector('[data-sandbox-memories]');
      const actionTitleEl = sandboxRoot.querySelector('[data-sandbox-action-title]');
      const actionSummaryEl = sandboxRoot.querySelector('[data-sandbox-action-summary]');
      const commitBtn = sandboxRoot.querySelector('[data-sandbox-commit]');
      const counterEl = sandboxRoot.querySelector('[data-sandbox-live-counts]');

      const copy = getPaletteCopy();
      const seedDisplay = (item) => (item && copy.seeds[item.id] ? { ...item, ...copy.seeds[item.id] } : item);

      function renderAnalysis() {
        const raw = textarea ? textarea.value.trim() : '';
        const analysis = window.AtlasOS.analyzeInput(
          raw || copy.defaultPrompt
        );
        if (!analysis) return;
        if (taskTitleEl) taskTitleEl.textContent = analysis.extracted_task.title;
        if (taskMetaEl) {
          taskMetaEl.innerHTML =
            `<span class="atlas-sandbox-tag">${copy.projLabel}${escapeHtml(analysis.extracted_task.project)}</span>` +
            `<span class="atlas-sandbox-tag">${copy.timeLabel}${escapeHtml(analysis.extracted_task.due_date)}</span>` +
            `<span class="atlas-sandbox-tag">${copy.prioLabel}${
              analysis.extracted_task.priority === 'high' ? copy.prioHigh : copy.prioMed
            }</span>`;
        }
        if (memListEl) {
          memListEl.innerHTML = (analysis.related_memories || [])
            .map((rawMem) => {
              const m = seedDisplay(rawMem);
              return `<span class="atlas-sandbox-tag">[${escapeHtml(m.category)}] ${escapeHtml(m.title)}</span>`;
            })
            .join('');
        }
        if (actionTitleEl) actionTitleEl.textContent = analysis.suggested_action.title;
        if (actionSummaryEl) actionSummaryEl.textContent = analysis.suggested_action.summary;
      }

      function renderCounts() {
        if (!counterEl) return;
        const st = window.AtlasOS.getState();
        counterEl.textContent = copy.counts(st.summary);
      }

      if (textarea) {
        textarea.addEventListener('input', renderAnalysis);
      }
      presets.forEach((btn) => {
        btn.addEventListener('click', () => {
          presets.forEach((b) => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          if (textarea) {
            textarea.value = btn.getAttribute('data-sandbox-preset') || '';
            renderAnalysis();
          }
        });
      });
      if (commitBtn) {
        commitBtn.addEventListener('click', () => {
          const text =
            (textarea && textarea.value.trim()) || copy.defaultPrompt;
          const res = window.AtlasOS.commitSandboxAnalysis(text);
          if (res) {
            showToast(copy.savedToast(res.createdTask.title.slice(0, 20)));
            renderCounts();
            syncHomepageOverviewPanel();
          }
        });
      }

      renderAnalysis();
      renderCounts();
      window.AtlasOS.subscribe(() => {
        renderCounts();
        syncHomepageOverviewPanel();
      });
    }
    syncHomepageOverviewPanel();
  }

  // Make the Homepage #overview Command Panel reflect live AtlasOS data
  function syncHomepageOverviewPanel() {
    if (!window.AtlasOS) return;
    const state = window.AtlasOS.getState();
    const copy = getPaletteCopy();
    const seedDisplay = (item) => (item && copy.seeds[item.id] ? { ...item, ...copy.seeds[item.id] } : item);
    const focusTitle = document.querySelector('[data-live-focus-title]');
    const focusMeta = document.querySelector('[data-live-focus-meta]');
    const memTitle = document.querySelector('[data-live-memory-title]');
    const memMeta = document.querySelector('[data-live-memory-meta]');
    const actTitle = document.querySelector('[data-live-action-title]');
    const actMeta = document.querySelector('[data-live-action-meta]');

    const topTask = seedDisplay(state.tasks.find((t) => t.status !== 'done') || state.tasks[0]);
    const topMem = seedDisplay(state.memories[0]);
    const topAct = seedDisplay(state.agent_actions.find((a) => a.status === 'pending') || state.agent_actions[0]);

    if (focusTitle && topTask) focusTitle.textContent = topTask.title;
    if (focusMeta && topTask) {
      focusMeta.textContent = copy.focusMeta(topTask.project, topTask.due_date, state.summary.active_tasks);
    }
    if (memTitle && topMem) memTitle.textContent = topMem.title;
    if (memMeta && topMem) {
      memMeta.textContent = copy.memMeta(state.summary.total_memories, (topMem.tags || []).join(' / '));
    }
    if (actTitle && topAct) actTitle.textContent = topAct.title;
    if (actMeta && topAct) {
      actMeta.textContent = copy.actMeta(topAct.agent_name, topAct.status === 'pending');
    }
  }

  // Sync home.html focus task card with dynamic AtlasOS tasks
  function syncWorkspaceDashboard() {
    if (!window.AtlasOS) return;
    const focusContainer = document.querySelector('.dashboard-card--focus .card-content');
    if (!focusContainer) return;

    let dynamicList = focusContainer.querySelector('[data-atlas-dynamic-tasks]');
    if (!dynamicList) {
      dynamicList = document.createElement('div');
      dynamicList.setAttribute('data-atlas-dynamic-tasks', 'true');
      focusContainer.insertBefore(dynamicList, focusContainer.firstChild);
    }

    const state = window.AtlasOS.getState();
    const userTasks = (state.tasks || []).filter((t) => t.source !== 'system_seed');
    dynamicList.innerHTML = userTasks
      .map((t) => {
        const isDone = t.status === 'done';
        const badgeColor = isDone
          ? 'background:rgba(16,185,129,0.12);color:#10b981;'
          : t.priority === 'high'
          ? 'background:rgba(239,68,68,0.1);color:#ef4444;'
          : 'background:rgba(37,99,235,0.1);color:#2563eb;';
        const badgeLabel = isDone ? '✓' : t.priority === 'high' ? '高' : '动态';
        return `
          <div class="task-item${isDone ? ' is-complete' : ''}" data-os-task-id="${escapeHtml(t.id)}">
            <button class="task-checkbox${isDone ? ' checked' : ''}" type="button" aria-pressed="${isDone}"></button>
            <div class="task-copy" style="flex:1;min-width:0;">
              <div style="font-weight:600;margin-bottom:0.25rem;${isDone ? 'text-decoration:line-through;' : ''}">${escapeHtml(t.title)}</div>
              <div style="font-size:0.75rem;color:#6b7280;">${escapeHtml(t.project)} · ${escapeHtml(t.due_date)}</div>
            </div>
            <span style="padding:0.25rem 0.75rem;border-radius:999px;font-size:0.75rem;font-weight:600;${badgeColor}">${badgeLabel}</span>
          </div>
        `;
      })
      .join('');

    dynamicList.querySelectorAll('[data-os-task-id]').forEach((row) => {
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        const taskId = row.getAttribute('data-os-task-id');
        const updated = window.AtlasOS.toggleTaskStatus(taskId);
        if (updated) {
          showToast(updated.status === 'done' ? `已完成：${updated.title}` : `已重新打开：${updated.title}`);
        }
      });
    });
  }

  if (window.AtlasOS) {
    window.AtlasOS.toast = showToast;
    window.AtlasOS.openCommandPalette = openCommandPalette;
    window.AtlasOS.subscribe(() => {
      syncWorkspaceDashboard();
    });
  }

  function init() {
    injectNavTrigger();
    initHomepageInteractiveSandbox();
    syncWorkspaceDashboard();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window, document);
