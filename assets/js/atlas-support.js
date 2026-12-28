/**
 * ATLAS Cloud Support Client + Global Support Drawer + Contact Helpdesk + Help Center Assistant
 */
(function (window, document) {
  'use strict';

  const SAVED_TICKETS_KEY = 'atlas_support_saved_tickets_v1';
  const DEVICE_HASH_KEY = 'atlas_install_device_hash_v1';
  const SKIP_DRAWER_PAGES = new Set([
    'ask.html',
    'contact.html',
    'checkout.html',
    'login.html',
    'signup.html',
    'reset-password.html',
    '404.html'
  ]);

  function getOrCreateDeviceHash() {
    try {
      const existing = window.localStorage.getItem(DEVICE_HASH_KEY);
      if (existing && /^[A-Za-z0-9:_-]{8,128}$/.test(existing)) return existing;
      const raw = window.crypto?.randomUUID
        ? window.crypto.randomUUID().replaceAll('-', '')
        : `${Date.now()}${Math.random().toString(16).slice(2)}`;
      const next = `web_${raw}`;
      window.localStorage.setItem(DEVICE_HASH_KEY, next);
      return next;
    } catch (_) {
      return '';
    }
  }

  const STATUS_META = {
    open: { label: '等待处理', cls: '' },
    ai_replied: { label: 'AI 工程师已首响', cls: '' },
    waiting_human: { label: '等待人工专席', cls: 'is-human' },
    waiting_user: { label: '团队已回复', cls: 'is-resolved' },
    resolved: { label: '已解决', cls: 'is-resolved' },
    closed: { label: '已关闭', cls: 'is-closed' }
  };

  function getEdgeEndpoint(subPath) {
    const cfg = window.ATLAS_SUPABASE_CONFIG || {};
    const baseUrl = String(cfg.url || '').replace(/\/+$/, '');
    const fnName = window.ATLAS_AI_CONFIG?.apiFunctionName || 'atlas-os-api';
    if (!baseUrl || !cfg.publishableKey) return null;
    return `${baseUrl}/functions/v1/${fnName}${subPath}`;
  }

  async function getAuthToken() {
    try {
      const client = window.atlasSupabase;
      if (!client?.auth || typeof client.auth.getSession !== 'function') return '';
      const { data } = await client.auth.getSession();
      return data?.session?.access_token || '';
    } catch (_) {
      return '';
    }
  }

  async function getAuthUser() {
    try {
      const client = window.atlasSupabase;
      if (!client?.auth || typeof client.auth.getUser !== 'function') return null;
      const { data } = await client.auth.getUser();
      return data?.user || null;
    } catch (_) {
      return null;
    }
  }

  async function callSupportApi(path, { method = 'POST', body = null, ticketToken = '' } = {}) {
    const url = getEdgeEndpoint(path.replace(/^\/api\//, '/v1/'));
    if (!url) {
      throw new Error('在线客服接口配置未就绪，请刷新页面后重试。');
    }
    const cfg = window.ATLAS_SUPABASE_CONFIG || {};
    const jwt = await getAuthToken();
    const gateToken = window.AtlasSiteGate?.getGateToken?.() || '';
    const headers = {
      apikey: cfg.publishableKey,
      'Content-Type': 'application/json'
    };
    if (jwt) headers.Authorization = `Bearer ${jwt}`;
    if (ticketToken) headers['X-Ticket-Token'] = ticketToken;
    if (gateToken) headers['X-Site-Gate'] = gateToken;

    const response = await fetch(url, {
      method,
      headers,
      body: method === 'GET' ? undefined : JSON.stringify(body || {})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error(data?.error || `客服服务请求失败 (HTTP ${response.status})`);
      err.status = response.status;
      err.code = data?.code || '';
      throw err;
    }
    return data;
  }

  function readSavedTickets() {
    try {
      const raw = window.localStorage.getItem(SAVED_TICKETS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalTicket({ id, ticket_token, subject, status, updated_at }) {
    if (!id) return;
    const list = readSavedTickets().filter((item) => item && item.id !== id);
    list.unshift({
      id,
      ticket_token: ticket_token || '',
      subject: subject || id,
      status: status || 'open',
      updated_at: updated_at || new Date().toISOString()
    });
    try {
      window.localStorage.setItem(SAVED_TICKETS_KEY, JSON.stringify(list.slice(0, 20)));
    } catch (_) {}
  }

  function statusBadgeEl(status) {
    const meta = STATUS_META[status] || { label: status || 'open', cls: '' };
    const span = document.createElement('span');
    span.className = `atlas-support-badge ${meta.cls}`.trim();
    span.textContent = meta.label;
    return span;
  }

  function renderMessageBubble(msg) {
    const box = document.createElement('article');
    const roleClass = msg.sender_role === 'user'
      ? 'is-user'
      : msg.sender_role === 'human_staff'
        ? 'is-staff'
        : msg.sender_role === 'system'
          ? 'is-system'
          : '';
    box.className = `atlas-ticket-msg ${roleClass}`.trim();

    const head = document.createElement('div');
    head.className = 'atlas-ticket-msg-head';
    const author = document.createElement('strong');
    author.textContent = msg.sender_label || (msg.sender_role === 'ai_support' ? 'ATLAS 智能客服工程师' : '用户');
    const ts = document.createElement('span');
    ts.textContent = msg.created_at ? new Date(msg.created_at).toLocaleString() : '刚刚';
    head.append(author, ts);

    const body = document.createElement('p');
    body.className = 'atlas-ticket-msg-body';
    body.textContent = String(msg.body || '');

    box.append(head, body);
    return box;
  }

  /* ── 1. Contact Page Full Helpdesk Console ───────────────────────────────── */
  function initContactHelpdesk() {
    const root = document.getElementById('atlasContactHelpdesk');
    if (!root) return;

    const params = new URLSearchParams(window.location.search);
    const presetRole = params.get('role');
    const presetTopic = params.get('topic');
    const presetCategory = (params.get('category') || '').trim().toLowerCase();
    const presetTicket = (params.get('ticket') || '').trim().toUpperCase();
    const presetBody = params.get('q') || '';

    const tabCreateBtn = document.getElementById('supTabCreateBtn');
    const tabListBtn = document.getElementById('supTabListBtn');
    const panelCreate = document.getElementById('supPanelCreate');
    const panelList = document.getElementById('supPanelList');
    const panelThread = document.getElementById('supPanelThread');

    const form = document.getElementById('contactForm');
    const nameInput = document.getElementById('contactName');
    const emailInput = document.getElementById('contactEmail');
    const catSelect = document.getElementById('contactCategory');
    const prioritySelect = document.getElementById('contactPriority');
    const subjectInput = document.getElementById('contactSubject');
    const msgInput = document.getElementById('contactMessage');
    const escalateCheck = document.getElementById('contactEscalateOnly');
    const tsSlot = document.getElementById('contactTurnstileWidget');
    const submitBtn = document.getElementById('contactSubmitBtn');
    const createStatus = document.getElementById('contactStatus');

    const lookupForm = document.getElementById('supLookupForm');
    const lookupIdInput = document.getElementById('supLookupId');
    const lookupTokenInput = document.getElementById('supLookupToken');
    const ticketListEl = document.getElementById('supTicketsList');
    const listStatusEl = document.getElementById('supListStatus');
    const staffScopeWrap = document.getElementById('supStaffScopeWrap');
    const staffScopeBtn = document.getElementById('supStaffScopeBtn');

    const backToFormBtn = document.getElementById('supThreadBackBtn');
    const threadTitleEl = document.getElementById('supThreadTitle');
    const threadMetaEl = document.getElementById('supThreadMeta');
    const threadStatusMount = document.getElementById('supThreadStatusBadge');
    const secretBox = document.getElementById('supThreadSecretBox');
    const secretCodeEl = document.getElementById('supThreadSecretCode');
    const copySecretBtn = document.getElementById('supCopySecretBtn');
    const threadMessagesEl = document.getElementById('supThreadMessages');
    const replyForm = document.getElementById('supReplyForm');
    const replyInput = document.getElementById('supReplyInput');
    const replyEscalateBtn = document.getElementById('supReplyEscalateBtn');
    const replyResolveBtn = document.getElementById('supReplyResolveBtn');
    const threadStatusBanner = document.getElementById('supThreadStatusBanner');

    let activeTicket = null;
    let activeTicketToken = '';
    let activeIsStaff = false;
    let staffViewAll = false;

    const tsCtrl = window.AtlasTurnstile?.createController ? window.AtlasTurnstile.createController() : null;
    if (tsCtrl && tsSlot) {
      tsCtrl.mount(tsSlot, {
        action: 'atlas_support_ticket',
        unconfiguredHint: '安全组件加载中，请在浏览器中允许 challenges.cloudflare.com 访问。'
      });
    }

    if (presetCategory && catSelect && Array.from(catSelect.options).some((o) => o.value === presetCategory)) {
      catSelect.value = presetCategory;
    }
    if (presetRole && msgInput && !msgInput.value) {
      catSelect.value = 'enterprise';
      subjectInput.value = `职位申请 · ${presetRole}`;
      msgInput.value = `【职位申请】申请岗位：${presetRole}\n自我介绍与作品集/GitHub 链接：\n`;
    } else if (presetTopic === 'team' && msgInput && !msgInput.value) {
      catSelect.value = 'enterprise';
      subjectInput.value = '团队版 / 企业部署咨询';
      msgInput.value = '【团队版咨询】团队规模、部署合规与接入需求：\n';
    } else if (presetTopic === 'feedback' && msgInput && !msgInput.value) {
      catSelect.value = 'feedback';
      subjectInput.value = '产品建议与反馈';
      msgInput.value = '【产品反馈】建议场景：\n';
    } else if (presetBody && msgInput && !msgInput.value) {
      subjectInput.value = presetBody.slice(0, 72);
      msgInput.value = presetBody;
    }

    function setBanner(el, msg, state = 'info') {
      if (!el) return;
      el.textContent = msg || '';
      el.dataset.state = state;
      el.hidden = !msg;
    }

    function switchTab(mode) {
      panelCreate.hidden = mode !== 'create';
      panelList.hidden = mode !== 'list';
      panelThread.hidden = mode !== 'thread';
      tabCreateBtn.classList.toggle('is-active', mode === 'create');
      tabListBtn.classList.toggle('is-active', mode === 'list' || mode === 'thread');
      if (mode === 'list') {
        loadTicketList();
      }
    }

    function renderThread({ ticket, messages, ticket_token, is_staff }) {
      activeTicket = ticket;
      if (ticket_token) activeTicketToken = ticket_token;
      activeIsStaff = Boolean(is_staff);
      switchTab('thread');

      threadTitleEl.textContent = `${ticket.id} · ${ticket.subject}`;
      threadMetaEl.textContent = `分类：${ticket.category} · 联系人：${ticket.requester_name} (${ticket.requester_email})`;
      if (threadStatusMount) {
        threadStatusMount.replaceChildren(statusBadgeEl(ticket.status));
      }

      if (ticket_token && secretBox && secretCodeEl) {
        secretBox.hidden = false;
        secretCodeEl.textContent = `工单号：${ticket.id} | 访问密钥：${ticket_token}`;
      } else if (secretBox) {
        secretBox.hidden = true;
      }

      if (replyEscalateBtn) {
        replyEscalateBtn.hidden = activeIsStaff || ticket.status === 'waiting_human' || ticket.status === 'resolved';
      }
      if (replyResolveBtn) {
        replyResolveBtn.hidden = ticket.status === 'resolved' || ticket.status === 'closed';
      }

      threadMessagesEl.replaceChildren();
      (messages || []).forEach((m) => {
        threadMessagesEl.appendChild(renderMessageBubble(m));
      });
      threadMessagesEl.scrollTop = threadMessagesEl.scrollHeight;
    }

    async function openTicket(ticketId, ticketToken) {
      setBanner(threadStatusBanner, '', 'info');
      try {
        const res = await callSupportApi('/api/support/tickets/lookup', {
          method: 'POST',
          body: { ticket_id: ticketId, ticket_token: ticketToken || '' },
          ticketToken: ticketToken || ''
        });
        saveLocalTicket({
          id: res.ticket.id,
          ticket_token: ticketToken || '',
          subject: res.ticket.subject,
          status: res.ticket.status,
          updated_at: res.ticket.updated_at
        });
        activeTicketToken = ticketToken || '';
        renderThread(res);
      } catch (err) {
        setBanner(listStatusEl, err.message, 'error');
        switchTab('list');
      }
    }

    async function loadTicketList() {
      setBanner(listStatusEl, '', 'info');
      const localMap = new Map(readSavedTickets().map((t) => [t.id, t]));
      let serverTickets = [];
      let isStaff = false;

      const user = await getAuthUser();
      if (user) {
        try {
          const scopeParam = staffViewAll ? '?scope=all' : '';
          const res = await callSupportApi(`/api/support/tickets${scopeParam}`, { method: 'GET' });
          serverTickets = Array.isArray(res.tickets) ? res.tickets : [];
          isStaff = Boolean(res.is_staff);
        } catch (err) {
          setBanner(listStatusEl, err.message, 'error');
        }
      }

      if (staffScopeWrap) {
        staffScopeWrap.hidden = !isStaff;
        const existingAdminLink = document.getElementById('supAdminWorkbenchLink');
        if (isStaff && !existingAdminLink) {
          const rawAdminUrl = String(window.ATLAS_OPS_CONFIG?.adminUrl || 'https://ops.wwwatlasai.com').trim();
          let safeAdminUrl = '';
          try {
            const parsed = new URL(rawAdminUrl);
            if (parsed.protocol === 'https:') safeAdminUrl = parsed.href;
          } catch (_) {}
          if (safeAdminUrl) {
            const adminLink = document.createElement('a');
            adminLink.id = 'supAdminWorkbenchLink';
            adminLink.href = safeAdminUrl;
            adminLink.target = '_blank';
            adminLink.rel = 'noopener noreferrer';
            adminLink.className = 'atlas-support-btn-primary';
            adminLink.style.marginLeft = '0.5rem';
            adminLink.textContent = '打开开发者管理后台 ↗';
            staffScopeWrap.appendChild(adminLink);
          }
        } else if (!isStaff && existingAdminLink) {
          existingAdminLink.remove();
        }
      }
      if (staffScopeBtn) {
        staffScopeBtn.textContent = staffViewAll ? '仅看我的工单' : '切换到全站客服队列 (团队专席)';
      }

      const merged = new Map();
      serverTickets.forEach((t) => {
        const saved = localMap.get(t.id);
        merged.set(t.id, { ...t, ticket_token: saved?.ticket_token || '' });
      });
      readSavedTickets().forEach((t) => {
        if (!merged.has(t.id)) merged.set(t.id, t);
      });

      const items = Array.from(merged.values());
      ticketListEl.replaceChildren();
      if (!items.length) {
        const empty = document.createElement('p');
        empty.className = 'atlas-support-status';
        empty.textContent = user
          ? '您的账户下暂无历史工单记录；如有问题可直接新建工单或凭工单密钥查询。'
          : '当前浏览器暂无已保存的客服工单；您可新建工单，或用工单号和密钥在上方查询。';
        ticketListEl.appendChild(empty);
        return;
      }

      items.forEach((t) => {
        const row = document.createElement('div');
        row.className = 'atlas-ticket-list-item';
        const left = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = `${t.id} · ${t.subject || '客服工单'}`;
        const meta = document.createElement('span');
        meta.textContent = `${t.requester_email ? `${t.requester_email} · ` : ''}更新于 ${t.updated_at ? new Date(t.updated_at).toLocaleString() : '—'}`;
        left.append(title, meta);

        const right = document.createElement('div');
        right.className = 'atlas-support-actions';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'atlas-support-btn-secondary';
        btn.textContent = '打开对话 →';
        btn.addEventListener('click', () => openTicket(t.id, t.ticket_token));
        right.append(statusBadgeEl(t.status), btn);

        row.append(left, right);
        ticketListEl.appendChild(row);
      });
    }

    tabCreateBtn?.addEventListener('click', () => switchTab('create'));
    tabListBtn?.addEventListener('click', () => switchTab('list'));
    backToFormBtn?.addEventListener('click', () => switchTab('list'));

    staffScopeBtn?.addEventListener('click', () => {
      staffViewAll = !staffViewAll;
      loadTicketList();
    });

    copySecretBtn?.addEventListener('click', async () => {
      if (!activeTicket || !activeTicketToken) return;
      const snippet = `ATLAS 客服工单凭据\n工单号: ${activeTicket.id}\n访问密钥: ${activeTicketToken}\n查询地址: https://wwwatlasai.com/contact.html?ticket=${encodeURIComponent(activeTicket.id)}`;
      try {
        await navigator.clipboard.writeText(snippet);
        setBanner(threadStatusBanner, '已复制工单号与专属访问密钥，请妥善保存。', 'success');
      } catch (_) {
        setBanner(threadStatusBanner, '请手动全选上方密钥复制保存。', 'info');
      }
    });

    form?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      setBanner(createStatus, '', 'info');
      const signedInUser = await getAuthUser();
      const turnstileToken = tsCtrl ? tsCtrl.getToken() : '';
      if (!signedInUser && !turnstileToken) {
        setBanner(createStatus, '请先完成 Cloudflare Turnstile 人机验证后提交工单。', 'error');
        tsSlot?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      const orderIdInput = document.getElementById('contactOrderId');
      const orderIdVal = (orderIdInput?.value || '').trim();
      const deviceHash = getOrCreateDeviceHash();

      submitBtn.disabled = true;
      submitBtn.textContent = '正在建单并分析…';
      try {
        const res = await callSupportApi('/api/support/tickets', {
          method: 'POST',
          body: {
            name: nameInput.value.trim(),
            email: emailInput.value.trim(),
            category: catSelect.value,
            priority: prioritySelect.value,
            subject: subjectInput.value.trim(),
            message: msgInput.value.trim(),
            order_id: orderIdVal || undefined,
            device_hash: deviceHash || undefined,
            escalate_only: Boolean(escalateCheck?.checked),
            turnstile_token: turnstileToken || undefined,
            source_page: 'contact.html',
            locale: document.documentElement.lang || 'zh-cn'
          }
        });
        if (tsCtrl) tsCtrl.reset();
        saveLocalTicket({
          id: res.ticket.id,
          ticket_token: res.ticket_token,
          subject: res.ticket.subject,
          status: res.ticket.status,
          updated_at: res.ticket.updated_at
        });
        form.reset();
        activeTicketToken = res.ticket_token;
        renderThread(res);
        setBanner(
          threadStatusBanner,
          res.email_notified
            ? '工单已创建并已邮件通知支持团队。'
            : '工单已持久化保存至云端客服队列，上方密钥可用于随时免登录查进度与继续对话。',
          'success'
        );
      } catch (err) {
        setBanner(createStatus, err.message, 'error');
        if (tsCtrl) tsCtrl.reset();
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '提交客服工单 →';
      }
    });

    lookupForm?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const id = (lookupIdInput.value || '').trim().toUpperCase();
      const token = (lookupTokenInput.value || '').trim();
      if (!id) return;
      await openTicket(id, token);
    });

    replyForm?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!activeTicket) return;
      const msg = (replyInput.value || '').trim();
      if (!msg) return;
      setBanner(threadStatusBanner, '', 'info');
      try {
        const res = await callSupportApi('/api/support/tickets/reply', {
          method: 'POST',
          body: {
            ticket_id: activeTicket.id,
            ticket_token: activeTicketToken || '',
            message: msg,
            next_status: activeIsStaff ? 'waiting_user' : undefined
          },
          ticketToken: activeTicketToken || ''
        });
        replyInput.value = '';
        saveLocalTicket({
          id: res.ticket.id,
          ticket_token: activeTicketToken,
          subject: res.ticket.subject,
          status: res.ticket.status,
          updated_at: res.ticket.updated_at
        });
        renderThread({ ...res, is_staff: activeIsStaff });
      } catch (err) {
        setBanner(threadStatusBanner, err.message, 'error');
      }
    });

    replyEscalateBtn?.addEventListener('click', async () => {
      if (!activeTicket) return;
      try {
        const res = await callSupportApi('/api/support/tickets/reply', {
          method: 'POST',
          body: {
            ticket_id: activeTicket.id,
            ticket_token: activeTicketToken || '',
            escalate_to_human: true
          },
          ticketToken: activeTicketToken || ''
        });
        saveLocalTicket({
          id: res.ticket.id,
          ticket_token: activeTicketToken,
          subject: res.ticket.subject,
          status: res.ticket.status,
          updated_at: res.ticket.updated_at
        });
        renderThread({ ...res, is_staff: activeIsStaff });
      } catch (err) {
        setBanner(threadStatusBanner, err.message, 'error');
      }
    });

    replyResolveBtn?.addEventListener('click', async () => {
      if (!activeTicket) return;
      try {
        const res = await callSupportApi('/api/support/tickets/status', {
          method: 'POST',
          body: {
            ticket_id: activeTicket.id,
            ticket_token: activeTicketToken || '',
            status: 'resolved'
          },
          ticketToken: activeTicketToken || ''
        });
        renderThread({
          ticket: res.ticket,
          messages: Array.from(threadMessagesEl.children).map((el) => ({
            sender_role: el.classList.contains('is-user') ? 'user' : (el.classList.contains('is-staff') ? 'human_staff' : 'ai_support'),
            sender_label: el.querySelector('.atlas-ticket-msg-head strong')?.textContent || '',
            body: el.querySelector('.atlas-ticket-msg-body')?.textContent || ''
          })),
          is_staff: activeIsStaff
        });
        setBanner(threadStatusBanner, '已将此工单标记为「已解决」。', 'success');
      } catch (err) {
        setBanner(threadStatusBanner, err.message, 'error');
      }
    });

    // Hydrate email/name if signed in & handle deep-linked ticket
    (async () => {
      const user = await getAuthUser();
      if (user) {
        if (emailInput && !emailInput.value && user.email) emailInput.value = user.email;
        if (nameInput && !nameInput.value) {
          nameInput.value = user.user_metadata?.full_name || user.email?.split('@')?.[0] || '';
        }
      }
      if (presetTicket) {
        const saved = readSavedTickets().find((t) => t.id === presetTicket);
        if (saved?.ticket_token || user) {
          await openTicket(presetTicket, saved?.ticket_token || '');
        } else {
          switchTab('list');
          if (lookupIdInput) lookupIdInput.value = presetTicket;
        }
      }
    })();
  }

  /* ── 2. Help Center Instant Support Assistant ─────────────────────────────── */
  function initHelpCenterAssistant() {
    const root = document.getElementById('atlasHelpAssistant');
    if (!root) return;

    const form = document.getElementById('helpAssistantForm');
    const input = document.getElementById('helpAssistantInput');
    const logEl = document.getElementById('helpAssistantLog');
    const tsBox = document.getElementById('helpAssistantTurnstileWrap');
    const tsSlot = document.getElementById('helpAssistantTurnstileSlot');
    const statusEl = document.getElementById('helpAssistantStatus');
    const escalateLink = document.getElementById('helpAssistantEscalateLink');
    const chips = root.querySelectorAll('[data-assistant-prompt]');

    const history = [];
    const tsCtrl = window.AtlasTurnstile?.createController ? window.AtlasTurnstile.createController() : null;

    function setHelpStatus(msg, state = 'info') {
      if (!statusEl) return;
      statusEl.textContent = msg || '';
      statusEl.dataset.state = state;
      statusEl.hidden = !msg;
    }

    function appendTurn(role, text) {
      history.push({ role, content: text });
      logEl.hidden = false;
      logEl.appendChild(renderMessageBubble({
        sender_role: role === 'user' ? 'user' : 'ai_support',
        sender_label: role === 'user' ? '我的提问' : 'ATLAS 智能客服',
        body: text,
        created_at: new Date().toISOString()
      }));
      logEl.scrollTop = logEl.scrollHeight;
      if (escalateLink) {
        const lastUser = history.filter((h) => h.role === 'user').pop()?.content || '';
        escalateLink.href = `contact.html?q=${encodeURIComponent(lastUser.slice(0, 400))}`;
        escalateLink.hidden = false;
      }
    }

    async function askQuestion(q) {
      const clean = String(q || '').trim();
      if (!clean) return;
      setHelpStatus('', 'info');

      const turnstileToken = tsCtrl ? tsCtrl.getToken() : '';
      const hasJwt = Boolean(await getAuthToken());
      const hasGate = Boolean(window.AtlasSiteGate?.getGateToken?.());
      if (!hasJwt && !hasGate && !turnstileToken) {
        if (tsBox) tsBox.hidden = false;
        if (tsCtrl && tsSlot && !tsSlot.dataset.mounted) {
          tsSlot.dataset.mounted = '1';
          tsCtrl.mount(tsSlot, {
            action: 'atlas_support_assistant',
            onToken() {
              setHelpStatus('人机验证完成，请点击发送提问。', 'success');
            }
          });
        }
        setHelpStatus('为防止自动化滥刷算力，请先完成下方 Cloudflare Turnstile 验证后再发起提问。', 'info');
        return;
      }

      appendTurn('user', clean);
      input.value = '';
      try {
        const res = await callSupportApi('/api/support/assistant', {
          method: 'POST',
          body: {
            question: clean,
            history: history.slice(-6),
            turnstile_token: turnstileToken || undefined,
            locale: document.documentElement.lang || 'zh-cn'
          }
        });
        if (tsCtrl && turnstileToken) tsCtrl.reset();
        if (tsBox) tsBox.hidden = true;
        appendTurn('assistant', res.answer || '暂未获取到响应，可点击下方「转正式客服工单」继续。');
      } catch (err) {
        if (err.code === 'human_verification_required' && tsBox && tsSlot && tsCtrl) {
          tsBox.hidden = false;
          if (!tsSlot.dataset.mounted) {
            tsSlot.dataset.mounted = '1';
            tsCtrl.mount(tsSlot, { action: 'atlas_support_assistant' });
          }
        }
        setHelpStatus(err.message, 'error');
      }
    }

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const prompt = chip.getAttribute('data-assistant-prompt') || '';
        input.value = prompt;
        askQuestion(prompt);
      });
    });

    form?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      askQuestion(input.value);
    });
  }

  /* ── 3. Global Minimal Floating Support Drawer ────────────────────────────── */
  function initGlobalSupportLauncher() {
    const page = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    if (SKIP_DRAWER_PAGES.has(page)) return;
    if (document.getElementById('atlasHelpFab')) return;

    const fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'atlasHelpFab';
    fab.className = 'atlas-help-fab';
    fab.setAttribute('aria-label', '打开 ATLAS 线上客服中心');
    fab.innerHTML =
      '<span class="atlas-help-fab-dot" aria-hidden="true"></span>' +
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>' +
      '<span>客服支持</span>';

    const drawer = document.createElement('section');
    drawer.id = 'atlasHelpDrawer';
    drawer.className = 'atlas-help-drawer';
    drawer.hidden = true;
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', 'ATLAS 在线客服助手');
    drawer.innerHTML = `
      <header class="atlas-help-drawer-head">
        <div>
          <strong>ATLAS 官方客服中心</strong>
          <span>AI 即时排障 · 真实工单直连团队工程师</span>
        </div>
        <button type="button" class="atlas-help-drawer-close" id="atlasHelpDrawerClose" aria-label="关闭客服窗口">×</button>
      </header>
      <div class="atlas-help-drawer-body">
        <div class="atlas-assistant-prompts">
          <button type="button" class="atlas-assistant-chip" data-fab-q="macOS DMG 无法打开怎么办？">Mac 安装校验</button>
          <button type="button" class="atlas-assistant-chip" data-fab-q="本地 MLX 模型和自带 Key 如何计费？">算力配额</button>
          <button type="button" class="atlas-assistant-chip" data-fab-q="如何申请订阅退款或查看跨端权限？">订阅与退款</button>
        </div>
        <div class="atlas-assistant-log" id="atlasFabLog" hidden></div>
        <div class="atlas-support-turnstile-wrap" id="atlasFabTsWrap" hidden>
          <div id="atlasFabTsSlot"></div>
        </div>
        <p class="atlas-support-status" id="atlasFabStatus" hidden></p>
        <form id="atlasFabForm" style="display:flex;gap:0.45rem;">
          <input id="atlasFabInput" class="atlas-support-input" type="text" maxlength="800" placeholder="输入问题即时排查…">
          <button type="submit" class="atlas-support-btn-primary" style="padding:0.55rem 0.95rem;white-space:nowrap;">发送</button>
        </form>
      </div>
      <footer class="atlas-help-drawer-foot">
        <span id="atlasFabSavedCount"></span>
        <a href="contact.html" id="atlasFabTicketLink">提交人工工单 / 查进度 →</a>
      </footer>
    `;

    const tools = document.querySelector('[data-horizon] .hz-tools');
    if (tools) {
      const label = { 'zh-HK': '客戶支援', 'zh-TW': '客服支援', en: 'Support', ja: 'サポート', ko: '고객 지원' }[document.documentElement.lang] || '客服支持';
      fab.lastElementChild.textContent = label;
      fab.setAttribute('aria-label', label);
      tools.append(fab);
      document.body.append(drawer);
    } else {
      document.body.append(fab, drawer);
    }

    const closeBtn = drawer.querySelector('#atlasHelpDrawerClose');
    const logEl = drawer.querySelector('#atlasFabLog');
    const tsWrap = drawer.querySelector('#atlasFabTsWrap');
    const tsSlot = drawer.querySelector('#atlasFabTsSlot');
    const statusEl = drawer.querySelector('#atlasFabStatus');
    const form = drawer.querySelector('#atlasFabForm');
    const input = drawer.querySelector('#atlasFabInput');
    const savedCountEl = drawer.querySelector('#atlasFabSavedCount');
    const ticketLinkEl = drawer.querySelector('#atlasFabTicketLink');

    const drawerHistory = [];
    let drawerTsCtrl = null;

    function updateSavedLabel() {
      const saved = readSavedTickets();
      if (savedCountEl) {
        savedCountEl.textContent = saved.length ? `已保存 ${saved.length} 个工单` : '工作时间人工响应 · 全天候建单';
      }
    }

    function setFabStatus(msg, state = 'info') {
      if (!statusEl) return;
      statusEl.textContent = msg || '';
      statusEl.dataset.state = state;
      statusEl.hidden = !msg;
    }

    async function sendDrawerQuery(q) {
      const clean = String(q || '').trim();
      if (!clean) return;
      setFabStatus('', 'info');

      if (!drawerTsCtrl && window.AtlasTurnstile?.createController) {
        drawerTsCtrl = window.AtlasTurnstile.createController();
      }
      const token = drawerTsCtrl ? drawerTsCtrl.getToken() : '';
      const hasJwt = Boolean(await getAuthToken());
      const hasGate = Boolean(window.AtlasSiteGate?.getGateToken?.());

      if (!hasJwt && !hasGate && !token) {
        tsWrap.hidden = false;
        if (drawerTsCtrl && !tsSlot.dataset.mounted) {
          tsSlot.dataset.mounted = '1';
          drawerTsCtrl.mount(tsSlot, {
            action: 'atlas_support_assistant',
            onToken() { setFabStatus('验证通过，请点击发送或重选问题。', 'success'); }
          });
        }
        setFabStatus('请先完成人机安全验证。', 'info');
        return;
      }

      drawerHistory.push({ role: 'user', content: clean });
      logEl.hidden = false;
      logEl.appendChild(renderMessageBubble({ sender_role: 'user', sender_label: '你', body: clean, created_at: new Date().toISOString() }));
      logEl.scrollTop = logEl.scrollHeight;
      input.value = '';
      if (ticketLinkEl) {
        ticketLinkEl.href = `contact.html?q=${encodeURIComponent(clean.slice(0, 350))}`;
      }

      try {
        const res = await callSupportApi('/api/support/assistant', {
          method: 'POST',
          body: { question: clean, history: drawerHistory.slice(-6), turnstile_token: token || undefined, locale: document.documentElement.lang || 'zh-cn' }
        });
        if (drawerTsCtrl && token) drawerTsCtrl.reset();
        tsWrap.hidden = true;
        drawerHistory.push({ role: 'assistant', content: res.answer });
        logEl.appendChild(renderMessageBubble({ sender_role: 'ai_support', sender_label: 'ATLAS 智能客服', body: res.answer, created_at: new Date().toISOString() }));
        logEl.scrollTop = logEl.scrollHeight;
      } catch (err) {
        setFabStatus(err.message, 'error');
      }
    }

    fab.addEventListener('click', () => {
      drawer.hidden = !drawer.hidden;
      if (!drawer.hidden) {
        updateSavedLabel();
        input.focus();
      }
    });
    closeBtn?.addEventListener('click', () => { drawer.hidden = true; });
    drawer.querySelectorAll('[data-fab-q]').forEach((btn) => {
      btn.addEventListener('click', () => sendDrawerQuery(btn.getAttribute('data-fab-q') || ''));
    });
    form?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      sendDrawerQuery(input.value);
    });
  }

  window.AtlasSupport = Object.freeze({
    callSupportApi,
    readSavedTickets,
    saveLocalTicket,
    statusBadgeEl
  });

  function bootSupport() {
    initContactHelpdesk();
    initHelpCenterAssistant();
    initGlobalSupportLauncher();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootSupport);
  } else {
    bootSupport();
  }
})(window, document);
