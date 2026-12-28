/**
 * ATLAS Developer Support & Refund Workbench (support-admin.html)
 * Connects directly to Supabase atlas-os-api (/api/admin/* & /api/support/*)
 * with strict staff verification, masked-IP audit reveal, and OTP/TOTP Step-Up gating.
 */
(function (window, document) {
  'use strict';

  const THEME_KEY = 'atlas_ops_theme_v1';
  const STEP_UP_MAX_AGE_SEC = 600;

  const REPLY_TEMPLATES = {
    full_refund: '您好，已为您批准该笔订单的全额退款，原路退回通常需 3–7 个工作日到账；对应订阅权益已调整为 Free（本机数据与端侧/BYOK 能力不受影响）。如有其他疑问请随时回复本工单。',
    partial_keep: '您好，结合当前周期内的云端使用情况，我们已为您办理部分退款，并为您保留当前订阅周期继续有效。款项将在 3–7 个工作日内原路退回，感谢您的理解与支持。',
    creem_partial: '您好，我们已审核通过本次部分退款申请。由于 Creem 渠道需通过商户后台人工退回差额，财务人员将在 1 个工作日内为您完成操作并在本工单更新退款单号，请留意通知。',
    grace_confirm: '您好，系统检测到您的订单发生了部分退款。请回复本工单确认您的后续使用意愿（保留折价续用或结清并切换至 Free），我们将在核实后立即解除 24 小时倒计时提醒。',
    reject_usage: '您好，经核查该订单的云端算力已产生较高比例消耗，且不符合当前全额退款条件，因此暂无法批准本次退款申请。如您遇到具体技术故障或有补充说明，欢迎继续回复本工单，我们将尽力协助排查。',
    apple_guide: '您好，经核实该订阅为 Apple App Store 内购订单。根据 Apple 平台规定，所有 App Store 扣费与退款均由 Apple 官方统一审核处理，请通过 iPhone/Mac「设置 → 订阅」或在 https://reportaproblem.apple.com 提交申请。'
  };

  const PROVIDER_LABEL = {
    creem: 'Creem（信用卡/托管）',
    lemonsqueezy: 'Lemon Squeezy',
    app_store: 'Apple App Store 内购',
    wechat_pay: '微信支付（预留）'
  };

  const STATUS_LABEL = {
    open: '待处理',
    ai_replied: 'AI 已首响',
    waiting_human: '待人工',
    waiting_user: '待用户',
    resolved: '已解决',
    closed: '已关闭'
  };

  const EVENT_LABEL = {
    login: '登录',
    checkout: '下单',
    ticket_create: '提单',
    refund_request: '申退',
    api_token_create: '签发 Token'
  };

  const state = {
    client: null,
    session: null,
    tab: 'waiting_human',
    search: '',
    tickets: [],
    activeTicketId: null,
    activeDetail: null,
    composerMode: 'reply', // 'reply' | 'note'
    revealedIps: false,
    pendingAction: null,
    totpFactorId: null,
    graceTimerId: null
  };

  const el = (id) => document.getElementById(id);

  function setHidden(node, hidden) {
    if (node) node.hidden = Boolean(hidden);
  }

  function showToast(msg, kind = 'info') {
    const toast = el('opsToast');
    if (!toast) return;
    toast.textContent = msg;
    toast.dataset.kind = kind;
    toast.hidden = false;
    window.clearTimeout(showToast._timer);
    showToast._timer = window.setTimeout(() => {
      toast.hidden = true;
    }, 4200);
  }

  function formatMoney(minor, currency = 'cny') {
    if (minor == null || !Number.isFinite(Number(minor))) return '—';
    const cur = String(currency || 'cny').toUpperCase();
    return `${cur} ${(Number(minor) / 100).toFixed(2)}`;
  }

  function formatRelativeTime(iso) {
    if (!iso) return '—';
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return '—';
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 60) return '刚刚';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`;
    return `${Math.floor(diffSec / 86400)} 天前`;
  }

  function makeIdempotencyKey(prefix) {
    const rand = window.crypto?.randomUUID
      ? window.crypto.randomUUID().replaceAll('-', '').slice(0, 16)
      : `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    return `${prefix}:${rand}`;
  }

  function getEdgeEndpoint(apiPath) {
    const cfg = window.ATLAS_SUPABASE_CONFIG || {};
    const baseUrl = String(cfg.url || '').replace(/\/+$/, '');
    const fnName = window.ATLAS_AI_CONFIG?.apiFunctionName || 'atlas-os-api';
    if (!baseUrl || !cfg.publishableKey) return null;
    return `${baseUrl}/functions/v1/${fnName}${apiPath}`;
  }

  function decodeJwtPayload(jwt) {
    try {
      const part = String(jwt || '').split('.')[1];
      if (!part) return null;
      const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
      return JSON.parse(atob(b64));
    } catch {
      return null;
    }
  }

  function getStepUpStatus() {
    const payload = decodeJwtPayload(state.session?.access_token);
    const amr = Array.isArray(payload?.amr) ? payload.amr : [];
    const nowSec = Math.floor(Date.now() / 1000);
    const valid = amr
      .filter((e) => e && (e.method === 'totp' || e.method === 'otp') && Number.isFinite(Number(e.timestamp)))
      .map((e) => ({ method: e.method, remain: STEP_UP_MAX_AGE_SEC - (nowSec - Number(e.timestamp)) }))
      .filter((e) => e.remain > 0)
      .sort((a, b) => b.remain - a.remain)[0];
    return valid || null;
  }

  function updateStepUpChip() {
    const badge = el('opsStepUpBadge');
    const txt = el('opsStepUpText');
    if (!badge || !txt) return;
    const status = getStepUpStatus();
    badge.classList.remove('ops-pill-ok', 'ops-pill-warn');
    if (status) {
      badge.classList.add('ops-pill-ok');
      const mins = Math.max(1, Math.ceil(status.remain / 60));
      txt.textContent = `二次验证已激活 (${status.method.toUpperCase()} · ${mins}m)`;
    } else {
      badge.classList.add('ops-pill-warn');
      txt.textContent = '二次验证：未激活';
    }
  }

  async function refreshSession() {
    if (!state.client) return null;
    const { data } = await state.client.auth.getSession();
    state.session = data?.session || null;
    updateStepUpChip();
    return state.session;
  }

  async function apiRequest(apiPath, { method = 'GET', body = null } = {}) {
    await refreshSession();
    const url = getEdgeEndpoint(apiPath);
    const cfg = window.ATLAS_SUPABASE_CONFIG || {};
    if (!url || !cfg.publishableKey) {
      throw new Error('Supabase API 配置缺失。');
    }
    const headers = {
      apikey: cfg.publishableKey,
      'Content-Type': 'application/json'
    };
    if (state.session?.access_token) {
      headers.Authorization = `Bearer ${state.session.access_token}`;
    }
    const res = await fetch(url, {
      method,
      headers,
      body: method === 'GET' ? undefined : JSON.stringify(body || {})
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data?.error || `请求失败 (HTTP ${res.status})`);
      err.status = res.status;
      err.code = data?.code || '';
      throw err;
    }
    return data;
  }

  function showGate(title, message, { showLogin = false } = {}) {
    setHidden(el('opsApp'), true);
    setHidden(el('opsGate'), false);
    el('opsGateTitle').textContent = title;
    el('opsGateMessage').textContent = message;
    setHidden(el('opsGateLoginLink'), !showLogin);
  }

  function showWorkspace() {
    setHidden(el('opsGate'), true);
    setHidden(el('opsApp'), false);
    el('opsStaffEmail').textContent = state.session?.user?.email || 'Staff';
    el('opsOtpEmailLabel').textContent = state.session?.user?.email || '管理员邮箱';
    updateStepUpChip();
  }

  function applyTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.body.dataset.theme = t;
    el('opsThemeBtn').textContent = t === 'dark' ? '浅色' : '深色';
    try { window.localStorage.setItem(THEME_KEY, t); } catch {}
  }

  function setMobilePane(pane) {
    const ws = el('opsWorkspace');
    if (!ws) return;
    ws.dataset.activePane = pane;
    document.querySelectorAll('#opsMobileSwitch button').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.pane === pane);
    });
  }

  /* ── Queue Loading & Rendering ──────────────────────────────────────────── */
  async function loadQueue({ keepActive = true } = {}) {
    const listEl = el('opsQueueList');
    const qs = new URLSearchParams({ tab: state.tab, limit: '80' });
    if (state.search.trim()) qs.set('q', state.search.trim());
    try {
      const data = await apiRequest(`/api/admin/support/queue?${qs.toString()}`, { method: 'GET' });
      state.tickets = Array.isArray(data.tickets) ? data.tickets : [];
      el('opsQueueCount').textContent = `${data.total_count ?? state.tickets.length} 条工单`;
      renderQueue();

      if (keepActive && state.activeTicketId && state.tickets.some((t) => t.id === state.activeTicketId)) {
        await loadTicketDetail(state.activeTicketId);
      } else if (state.tickets.length && !state.activeTicketId) {
        await loadTicketDetail(state.tickets[0].id);
      } else if (!state.tickets.length) {
        state.activeTicketId = null;
        state.activeDetail = null;
        setHidden(el('opsThreadWrap'), true);
        setHidden(el('opsThreadEmpty'), false);
        setHidden(el('opsPanelContent'), true);
        setHidden(el('opsPanelEmpty'), false);
      }
    } catch (err) {
      if (err.status === 403 || err.status === 401) {
        showGate(
          '无权访问开发者客服工作台',
          err.message || '请使用已验证且列入 ATLAS_ADMIN_EMAILS 的专席邮箱登录。',
          { showLogin: true }
        );
        return;
      }
      listEl.replaceChildren();
      const p = document.createElement('p');
      p.className = 'ops-empty';
      p.textContent = err.message;
      listEl.appendChild(p);
    }
  }

  function renderQueue() {
    const listEl = el('opsQueueList');
    listEl.replaceChildren();
    if (!state.tickets.length) {
      const p = document.createElement('p');
      p.className = 'ops-empty';
      p.textContent = '当前筛选下暂无工单。';
      listEl.appendChild(p);
      return;
    }
    for (const t of state.tickets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ops-ticket-card${t.id === state.activeTicketId ? ' is-selected' : ''}`;
      btn.addEventListener('click', () => {
        loadTicketDetail(t.id);
        setMobilePane('thread');
      });

      const top = document.createElement('div');
      top.className = 'ops-ticket-card-top';
      const idEl = document.createElement('code');
      idEl.textContent = t.id;
      const badge = document.createElement('span');
      badge.className = 'ops-badge';
      if (t.refund_channel === 'out_of_band_grace') {
        badge.classList.add('ops-badge-danger');
        badge.textContent = '24h 宽限';
      } else if (t.refund_channel === 'apple_managed') {
        badge.classList.add('ops-badge-ok');
        badge.textContent = 'Apple 分流';
      } else if (t.category === 'billing') {
        badge.classList.add('ops-badge-warn');
        badge.textContent = '退款/账单';
      } else if (t.priority === 'urgent' || t.priority === 'high') {
        badge.classList.add('ops-badge-danger');
        badge.textContent = t.priority === 'urgent' ? '紧急' : '高优';
      } else {
        badge.textContent = STATUS_LABEL[t.status] || t.status;
      }
      top.append(idEl, badge);

      const subj = document.createElement('div');
      subj.className = 'ops-ticket-card-subject';
      subj.textContent = t.subject || '(无主题)';

      const meta = document.createElement('div');
      meta.className = 'ops-ticket-card-meta';
      const left = document.createElement('span');
      left.textContent = [t.order_provider || t.source_page || 'Web', STATUS_LABEL[t.status] || t.status].join(' · ');
      const right = document.createElement('span');
      right.textContent = formatRelativeTime(t.updated_at || t.created_at);
      meta.append(left, right);

      btn.append(top, subj, meta);
      listEl.appendChild(btn);
    }
  }

  /* ── Ticket Detail, Thread & Panel ──────────────────────────────────────── */
  async function loadTicketDetail(ticketId, { revealIp = false } = {}) {
    state.activeTicketId = ticketId;
    state.revealedIps = revealIp;
    renderQueue();
    try {
      const detail = await apiRequest(`/api/admin/support/tickets/${encodeURIComponent(ticketId)}`, { method: 'GET' });
      state.activeDetail = detail;
      renderThread(detail);
      renderPanel(detail);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderThread(detail) {
    const t = detail.ticket;
    setHidden(el('opsThreadEmpty'), true);
    setHidden(el('opsThreadWrap'), false);

    el('opsTicketId').textContent = t.id;
    el('opsTicketSubject').textContent = t.subject || '(无主题)';
    el('opsTicketMeta').textContent = `${t.requester_name} · ${t.requester_email} · 来源：${t.source_page || '—'} · 更新于 ${formatRelativeTime(t.updated_at)}`;
    el('opsStatusSelect').value = t.status || 'waiting_human';

    const chanBadge = el('opsTicketChannelBadge');
    chanBadge.className = 'ops-badge';
    if (t.refund_channel === 'apple_managed') {
      chanBadge.classList.add('ops-badge-ok');
      chanBadge.textContent = 'Apple 内购已分流';
    } else if (t.refund_channel === 'out_of_band_grace') {
      chanBadge.classList.add('ops-badge-danger');
      chanBadge.textContent = '后台直退 24h 宽限';
    } else if (t.refund_channel === 'merchant_review' || t.category === 'billing') {
      chanBadge.classList.add('ops-badge-info');
      chanBadge.textContent = t.order_provider ? `待审 · ${t.order_provider}` : '账单/退款';
    } else {
      chanBadge.textContent = t.category || 'general';
    }

    const riskBadge = el('opsTicketRiskBadge');
    if (detail.risk?.risk_level) {
      setHidden(riskBadge, false);
      riskBadge.className = 'ops-badge';
      if (detail.risk.risk_level === 'high') {
        riskBadge.classList.add('ops-badge-danger');
        riskBadge.textContent = '高风险提示';
      } else if (detail.risk.risk_level === 'medium') {
        riskBadge.classList.add('ops-badge-warn');
        riskBadge.textContent = '中风险提示';
      } else {
        riskBadge.classList.add('ops-badge-ok');
        riskBadge.textContent = '低风险';
      }
    } else {
      setHidden(riskBadge, true);
    }

    const diag = t.metadata?.diagnostics;
    setHidden(el('opsDiagnosticsBox'), !diag);
    if (diag) {
      el('opsDiagnosticsContent').textContent = String(diag);
      setHidden(el('opsDiagnosticsContent'), true);
    }

    const stream = el('opsMessageStream');
    stream.replaceChildren();
    const msgs = Array.isArray(detail.messages) ? detail.messages : [];
    for (const m of msgs) {
      const card = document.createElement('article');
      let cls = 'is-user';
      if (m.is_internal) cls = 'is-internal';
      else if (m.sender_role === 'human_staff') cls = 'is-staff';
      else if (m.sender_role === 'ai_support') cls = 'is-ai';
      else if (m.sender_role === 'system') cls = 'is-system';
      card.className = `ops-msg ${cls}`;

      const head = document.createElement('div');
      head.className = 'ops-msg-head';
      const author = document.createElement('strong');
      author.textContent = m.is_internal
        ? `${m.sender_label || '内部备注'} · 仅团队可见`
        : (m.sender_label || m.sender_role);
      const time = document.createElement('span');
      time.textContent = m.created_at ? new Date(m.created_at).toLocaleString() : '刚刚';
      head.append(author, time);

      const body = document.createElement('p');
      body.className = 'ops-msg-body';
      body.textContent = String(m.body || '');

      card.append(head, body);
      stream.appendChild(card);
    }
    stream.scrollTop = stream.scrollHeight;
  }

  function addKv(container, label, value, mono = false) {
    const wrap = document.createElement('div');
    wrap.className = 'ops-kv-item';
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    if (mono) dd.className = 'ops-mono';
    dd.textContent = value;
    wrap.append(dt, dd);
    container.appendChild(wrap);
  }

  function startGraceCountdown(graceUntilIso) {
    window.clearInterval(state.graceTimerId);
    const badge = el('opsGraceCountdown');
    const tick = () => {
      const remainMs = Date.parse(graceUntilIso) - Date.now();
      if (!Number.isFinite(remainMs) || remainMs <= 0) {
        badge.textContent = '已过期（待降级）';
        window.clearInterval(state.graceTimerId);
        return;
      }
      const h = Math.floor(remainMs / 3600000);
      const m = Math.floor((remainMs % 3600000) / 60000);
      const s = Math.floor((remainMs % 60000) / 1000);
      badge.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };
    tick();
    state.graceTimerId = window.setInterval(tick, 1000);
  }

  function renderPanel(detail) {
    setHidden(el('opsPanelEmpty'), true);
    setHidden(el('opsPanelContent'), false);

    const t = detail.ticket;
    const order = detail.order;
    const ent = detail.entitlement;
    const risk = detail.risk;
    const decisions = Array.isArray(detail.refund_decisions) ? detail.refund_decisions : [];

    // 24h Grace Banner
    if (ent?.refund_grace_until) {
      setHidden(el('opsGraceCard'), false);
      startGraceCountdown(ent.refund_grace_until);
    } else {
      window.clearInterval(state.graceTimerId);
      setHidden(el('opsGraceCard'), true);
    }

    // Order Card
    const orderBody = el('opsOrderBody');
    orderBody.replaceChildren();
    const policyBadge = el('opsPolicyBadge');
    if (order) {
      const charged = order.paid_amount_minor ?? order.expected_amount_minor;
      const refunded = order.refunded_amount_minor ?? 0;
      const remain = Math.max(0, Number(charged || 0) - Number(refunded || 0));
      addKv(orderBody, '支付渠道', PROVIDER_LABEL[order.provider] || order.provider);
      addKv(orderBody, '订单号', order.id, true);
      addKv(orderBody, '实付含税 / 目录价', `${formatMoney(charged, order.currency)}`, true);
      addKv(orderBody, '已退 / 剩余可退', `${formatMoney(refunded, order.currency)} / ${formatMoney(remain, order.currency)}`, true);
      addKv(orderBody, '套餐 / 周期', `${order.tier_id} · ${order.billing_cycle === 'annual' ? '年付' : '月付'}`);
      addKv(orderBody, '付款时间', order.paid_at ? new Date(order.paid_at).toLocaleDateString() : '待付款');
      addKv(orderBody, '订单状态 / 退款态', `${order.status} / ${order.refund_status || 'none'}`);
      addKv(orderBody, '历史退款次数', `${risk?.prior_refund_count ?? 0} 次`);

      if (risk?.is_legacy_14d_full_guarantee) {
        setHidden(policyBadge, false);
        policyBadge.className = 'ops-badge ops-badge-info';
        policyBadge.textContent = '旧条款 14 天全额兜底';
      } else if (risk) {
        setHidden(policyBadge, false);
        policyBadge.className = `ops-badge ${risk.within_14d_window ? 'ops-badge-ok' : 'ops-badge-warn'}`;
        policyBadge.textContent = risk.within_14d_window ? '14 天窗口内' : '超 14 天窗口';
      } else {
        setHidden(policyBadge, true);
      }
    } else {
      setHidden(policyBadge, true);
      const p = document.createElement('p');
      p.className = 'ops-muted';
      p.style.gridColumn = '1 / -1';
      p.textContent = t.order_provider === 'app_store'
        ? `Apple 内购交易：${t.order_id || '未提供'}（由 Apple 官方托管）`
        : '当前工单未关联 Web 支付订单。';
      orderBody.appendChild(p);
    }

    // Usage Card
    const fill = el('opsUsageMeterFill');
    const pctBadge = el('opsUsagePercentBadge');
    if (risk?.usage) {
      const pct = Math.min(100, Number(risk.usage.usage_percent || 0));
      fill.style.width = `${pct}%`;
      fill.className = pct >= 70 ? 'is-danger' : pct >= 40 ? 'is-warn' : '';
      pctBadge.className = `ops-badge ${pct >= 70 ? 'ops-badge-danger' : pct >= 40 ? 'ops-badge-warn' : 'ops-badge-ok'}`;
      pctBadge.textContent = `${risk.usage.usage_percent}% 月池`;
      el('opsUsageNumbers').textContent = `${Number(risk.usage.request_count || 0)} 次 · ${Number(risk.usage.total_tokens || 0).toLocaleString()} / ${Number(risk.usage.monthly_token_pool || 0).toLocaleString()} Tokens`;
    } else {
      fill.style.width = '0%';
      pctBadge.className = 'ops-badge';
      pctBadge.textContent = '无订单';
      el('opsUsageNumbers').textContent = `${Number(detail.usage_since_paid?.request_count || 0)} 次 · ${Number(detail.usage_since_paid?.total_tokens || 0).toLocaleString()} Tokens`;
    }

    // Risk Flags & Telemetry
    const flagsEl = el('opsRiskFlags');
    flagsEl.replaceChildren();
    const riskBadge = el('opsRiskLevelBadge');
    if (risk) {
      riskBadge.className = `ops-badge ${risk.risk_level === 'high' ? 'ops-badge-danger' : risk.risk_level === 'medium' ? 'ops-badge-warn' : 'ops-badge-ok'}`;
      riskBadge.textContent = risk.risk_level === 'high' ? '高风险（仅辅助）' : risk.risk_level === 'medium' ? '中风险（仅辅助）' : '低风险';
      for (const f of (risk.flags || [])) {
        const chip = document.createElement('span');
        chip.className = `ops-flag is-${f.severity === 'high' ? 'high' : f.severity === 'warn' ? 'warn' : f.severity === 'ok' ? 'ok' : 'info'}`;
        chip.textContent = f.label;
        chip.title = f.detail || '';
        flagsEl.appendChild(chip);
      }
    } else {
      riskBadge.className = 'ops-badge';
      riskBadge.textContent = '无订单';
    }

    renderTelemetryList(detail.telemetry || []);

    // Apple vs Manual Pending vs Refund Form
    const isApple = order?.provider === 'app_store' || t.refund_channel === 'apple_managed';
    setHidden(el('opsAppleCard'), !isApple);

    const pendingManual = decisions.find((d) => d.execution_mode === 'manual_dashboard_pending');
    setHidden(el('opsManualPendingCard'), !pendingManual);
    if (pendingManual) {
      el('opsManualPendingDesc').textContent = `待人工退回 ${formatMoney(pendingManual.approved_amount_minor, pendingManual.currency)}（${pendingManual.provider}）。请先在商户后台操作完成后填入渠道退款单号并确认。`;
      el('opsConfirmManualBtn').dataset.decisionId = pendingManual.id;
    }

    const showRefundForm = Boolean(order && !isApple);
    setHidden(el('opsRefundCard'), !showRefundForm);
    if (showRefundForm) {
      el('opsRefundCurrency').textContent = String(order.currency || 'cny').toUpperCase();
      const sUsage = risk?.suggestions?.by_usage_minor ?? 0;
      const sTime = risk?.suggestions?.by_time_minor ?? 0;
      el('opsSuggestUsageAmt').textContent = formatMoney(sUsage, order.currency);
      el('opsSuggestTimeAmt').textContent = formatMoney(sTime, order.currency);
      el('opsSuggestUsageHint').textContent = risk?.suggestions?.usage_formula || '点击填入';
      el('opsSuggestTimeHint').textContent = risk?.suggestions?.time_formula || '点击填入';
      el('opsSuggestUsageBtn').dataset.minor = String(sUsage);
      el('opsSuggestTimeBtn').dataset.minor = String(sTime);
      if (risk?.is_legacy_14d_full_guarantee) {
        el('opsRefundAmountInput').value = ((Number(order.paid_amount_minor ?? order.expected_amount_minor ?? 0) - Number(order.refunded_amount_minor || 0)) / 100).toFixed(2);
      } else {
        el('opsRefundAmountInput').value = (sUsage / 100).toFixed(2);
      }
      const noRemaining = Number(risk?.remaining_refundable_minor ?? 0) <= 0;
      el('opsPartialRefundBtn').disabled = noRemaining;
      el('opsFullRefundBtn').disabled = noRemaining;
    }

    // History (Decisions + Audit)
    const histEl = el('opsHistoryList');
    histEl.replaceChildren();
    const auditRows = Array.isArray(detail.audit_events) ? detail.audit_events : [];
    if (!decisions.length && !auditRows.length) {
      const p = document.createElement('p');
      p.className = 'ops-muted';
      p.textContent = '暂无退款决策或审计事件。';
      histEl.appendChild(p);
    } else {
      for (const d of decisions) {
        const div = document.createElement('div');
        div.className = 'ops-history-item';
        div.textContent = `[退款] ${d.decision_type} · ${formatMoney(d.approved_amount_minor, d.currency)} · ${d.execution_mode} · ${d.reason_code} (${d.actor_email || 'system'}) · ${formatRelativeTime(d.created_at)}`;
        histEl.appendChild(div);
      }
      for (const a of auditRows.slice(0, 12)) {
        const div = document.createElement('div');
        div.className = 'ops-history-item';
        div.textContent = `[审计] ${a.event_type} · ${a.summary || a.resource || ''} · ${formatRelativeTime(a.created_at)}`;
        histEl.appendChild(div);
      }
    }
  }

  function renderTelemetryList(rows) {
    const list = el('opsTelemetryList');
    list.replaceChildren();
    if (!rows.length) {
      const p = document.createElement('p');
      p.className = 'ops-muted';
      p.textContent = '暂无已采集的 IP/设备遥测记录。';
      list.appendChild(p);
      return;
    }
    for (const r of rows.slice(0, 15)) {
      const row = document.createElement('div');
      row.className = 'ops-tel-row';
      const top = document.createElement('div');
      top.className = 'ops-tel-row-top';
      const ev = document.createElement('span');
      ev.textContent = `${EVENT_LABEL[r.event_kind] || r.event_kind} · ${r.country || '未知地区'}`;
      const ts = document.createElement('span');
      ts.textContent = formatRelativeTime(r.created_at);
      top.append(ev, ts);

      const mid = document.createElement('div');
      mid.className = 'ops-mono';
      mid.textContent = `IP: ${r.ip_address || r.ip_display || r.ip_prefix || '未知'} · ${r.asn ? `AS${r.asn}` : 'ASN 未知'}${r.as_org ? ` (${r.as_org})` : ''}${r.is_datacenter_hint ? ' · 疑似机房' : ''}`;
      row.append(top, mid);
      list.appendChild(row);
    }
  }

  /* ── Step-Up MFA Modal ──────────────────────────────────────────────────── */
  async function openStepUpModal(pendingAction = null) {
    state.pendingAction = pendingAction;
    setHidden(el('opsStepUpModal'), false);
    setHidden(el('opsStepUpStatus'), true);
    el('opsTotpCodeInput').value = '';
    el('opsOtpCodeInput').value = '';
    try {
      const { data } = await state.client.auth.mfa.listFactors();
      const totp = (data?.totp || []).find((f) => f.status === 'verified');
      state.totpFactorId = totp?.id || null;
      if (totp) {
        el('opsTotpHint').textContent = `检测到已启用验证器（${totp.friendly_name || 'TOTP'}），请输入 6 位动态口令。`;
        switchMfaTab('totp');
      } else {
        el('opsTotpHint').textContent = '当前管理员尚未绑定 Authenticator TOTP，请切换至「邮箱验证码 OTP」或先在账户中心绑定。';
        switchMfaTab('otp');
      }
    } catch {
      switchMfaTab('otp');
    }
  }

  function switchMfaTab(which) {
    const isTotp = which === 'totp';
    el('opsMfaTabTotp').classList.toggle('is-active', isTotp);
    el('opsMfaTabOtp').classList.toggle('is-active', !isTotp);
    setHidden(el('opsMfaTotpPane'), !isTotp);
    setHidden(el('opsMfaOtpPane'), isTotp);
  }

  function setStepUpStatus(msg, kind = 'error') {
    const box = el('opsStepUpStatus');
    box.textContent = msg;
    box.dataset.kind = kind;
    setHidden(box, false);
  }

  async function requireStepUpThen(fn) {
    await refreshSession();
    if (getStepUpStatus()) {
      await fn();
      return;
    }
    await openStepUpModal(fn);
  }

  /* ── Actions ────────────────────────────────────────────────────────────── */
  async function runRefundDecision(decisionType) {
    if (!state.activeDetail?.ticket || !state.activeDetail?.order) {
      showToast('当前工单没有关联可操作订单。', 'error');
      return;
    }
    const order = state.activeDetail.order;
    let approvedMinor = 0;
    if (decisionType === 'partial') {
      const val = Number(el('opsRefundAmountInput').value);
      if (!Number.isFinite(val) || val <= 0) {
        showToast('请输入有效的部分退款金额（大于 0）。', 'error');
        return;
      }
      approvedMinor = Math.round(val * 100);
    }
    const entitlementAction = document.querySelector('input[name="opsEntitlementAction"]:checked')?.value || 'keep';
    const reasonCode = decisionType === 'resolve_grace_keep'
      ? 'grace_resolved_keep'
      : decisionType === 'resolve_grace_revoke'
        ? 'grace_resolved_revoke'
        : el('opsReasonCodeSelect').value;

    const payload = {
      ticket_id: state.activeDetail.ticket.id,
      decision_type: decisionType,
      approved_amount_minor: approvedMinor,
      entitlement_action: entitlementAction,
      reason_code: reasonCode,
      reason_note: el('opsReasonNoteInput').value.trim(),
      reply_to_user: el('opsDecisionReplyInput').value.trim() || undefined,
      idempotency_key: makeIdempotencyKey(`rfd_${order.id}_${decisionType}`)
    };

    try {
      const res = await apiRequest('/api/admin/refunds/decide', { method: 'POST', body: payload });
      showToast(res.message || `已提交决策：${res.execution_mode}`, 'success');
      el('opsReasonNoteInput').value = '';
      el('opsDecisionReplyInput').value = '';
      await loadQueue({ keepActive: true });
    } catch (err) {
      if (err.code === 'admin_step_up_required' || err.code === 'admin_step_up_expired') {
        await openStepUpModal(() => runRefundDecision(decisionType));
        return;
      }
      showToast(err.message, 'error');
    }
  }

  function bindEvents() {
    el('opsThemeBtn').addEventListener('click', () => {
      applyTheme(document.body.dataset.theme === 'dark' ? 'light' : 'dark');
    });
    el('opsRefreshBtn').addEventListener('click', () => loadQueue({ keepActive: true }));
    el('opsStepUpBadge').addEventListener('click', () => openStepUpModal(null));
    el('opsStepUpCloseBtn').addEventListener('click', () => setHidden(el('opsStepUpModal'), true));
    el('opsMfaTabTotp').addEventListener('click', () => switchMfaTab('totp'));
    el('opsMfaTabOtp').addEventListener('click', () => switchMfaTab('otp'));

    document.querySelectorAll('#opsQueueTabs .ops-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        state.tab = tabBtn.dataset.tab;
        state.activeTicketId = null;
        document.querySelectorAll('#opsQueueTabs .ops-tab').forEach((b) => b.classList.toggle('is-active', b === tabBtn));
        loadQueue({ keepActive: false });
      });
    });

    document.querySelectorAll('#opsMobileSwitch button').forEach((btn) => {
      btn.addEventListener('click', () => setMobilePane(btn.dataset.pane));
    });

    let searchTimer;
    el('opsSearchInput').addEventListener('input', (ev) => {
      state.search = ev.target.value || '';
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => loadQueue({ keepActive: false }), 260);
    });

    el('opsSweepGraceBtn').addEventListener('click', async () => {
      try {
        const res = await apiRequest('/api/admin/refunds/sweep-grace', { method: 'POST' });
        showToast(`已扫描 ${res.scanned} 条过期宽限记录，降级 ${res.downgraded} 条。`, 'success');
        await loadQueue({ keepActive: true });
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    el('opsStatusSelect').addEventListener('change', async (ev) => {
      if (!state.activeTicketId) return;
      try {
        await apiRequest('/api/support/tickets/status', {
          method: 'POST',
          body: { ticket_id: state.activeTicketId, status: ev.target.value }
        });
        showToast(`工单状态已更新为 ${STATUS_LABEL[ev.target.value] || ev.target.value}`, 'success');
        await loadQueue({ keepActive: true });
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    el('opsDiagnosticsToggle').addEventListener('click', () => {
      const pre = el('opsDiagnosticsContent');
      setHidden(pre, !pre.hidden);
    });

    el('opsModeReplyBtn').addEventListener('click', () => {
      state.composerMode = 'reply';
      el('opsModeReplyBtn').classList.add('is-active');
      el('opsModeNoteBtn').classList.remove('is-active');
      el('opsComposerInput').placeholder = '输入发给用户的官方回复…';
      el('opsComposerHint').textContent = '回复将同步写入工单并通知用户查看。';
      el('opsComposerSendBtn').textContent = '发送回复';
    });
    el('opsModeNoteBtn').addEventListener('click', () => {
      state.composerMode = 'note';
      el('opsModeNoteBtn').classList.add('is-active');
      el('opsModeReplyBtn').classList.remove('is-active');
      el('opsComposerInput').placeholder = '写下仅内部团队可见的核查备注…';
      el('opsComposerHint').textContent = '内部备注绝不会展示给用户或 API Token。';
      el('opsComposerSendBtn').textContent = '保存内部备注';
    });

    el('opsTemplateSelect').addEventListener('change', (ev) => {
      const key = ev.target.value;
      if (key && REPLY_TEMPLATES[key]) {
        el('opsComposerInput').value = REPLY_TEMPLATES[key];
      }
      ev.target.value = '';
    });

    el('opsAiDraftBtn').addEventListener('click', async () => {
      if (!state.activeTicketId) return;
      const btn = el('opsAiDraftBtn');
      btn.disabled = true;
      btn.textContent = '生成中…';
      try {
        const res = await apiRequest(`/api/admin/support/tickets/${encodeURIComponent(state.activeTicketId)}/ai-draft`, { method: 'POST' });
        if (res.draft) {
          el('opsModeReplyBtn').click();
          el('opsComposerInput').value = res.draft;
          showToast('AI 草稿已填入输入框，请核对后再发送。', 'success');
        } else {
          showToast(`暂未生成 AI 草稿（${res.mode || 'unconfigured'}），可使用上方模板。`, 'info');
        }
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = '生成 AI 草稿';
      }
    });

    el('opsComposerSendBtn').addEventListener('click', async () => {
      if (!state.activeTicketId) return;
      const text = el('opsComposerInput').value.trim();
      if (text.length < 2) {
        showToast('请输入至少 2 个字符。', 'error');
        return;
      }
      const btn = el('opsComposerSendBtn');
      btn.disabled = true;
      try {
        if (state.composerMode === 'note') {
          await apiRequest(`/api/admin/support/tickets/${encodeURIComponent(state.activeTicketId)}/note`, {
            method: 'POST',
            body: { body: text }
          });
          showToast('内部备注已保存。', 'success');
        } else {
          await apiRequest('/api/support/tickets/reply', {
            method: 'POST',
            body: { ticket_id: state.activeTicketId, message: text, next_status: 'waiting_user' }
          });
          showToast('已发送官方回复。', 'success');
        }
        el('opsComposerInput').value = '';
        await loadTicketDetail(state.activeTicketId, { revealIp: state.revealedIps });
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });

    el('opsRevealIpBtn').addEventListener('click', async () => {
      if (!state.activeTicketId) return;
      try {
        const res = await apiRequest(`/api/admin/support/tickets/${encodeURIComponent(state.activeTicketId)}/ip-reveal`, { method: 'POST' });
        state.revealedIps = true;
        renderTelemetryList(res.telemetry || []);
        showToast('已显示完整 IP 并写入审计日志。', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    el('opsSuggestUsageBtn').addEventListener('click', (ev) => {
      const minor = Number(ev.currentTarget.dataset.minor || 0);
      el('opsRefundAmountInput').value = (minor / 100).toFixed(2);
    });
    el('opsSuggestTimeBtn').addEventListener('click', (ev) => {
      const minor = Number(ev.currentTarget.dataset.minor || 0);
      el('opsRefundAmountInput').value = (minor / 100).toFixed(2);
    });

    el('opsPartialRefundBtn').addEventListener('click', () => requireStepUpThen(() => runRefundDecision('partial')));
    el('opsFullRefundBtn').addEventListener('click', () => requireStepUpThen(() => runRefundDecision('full')));
    el('opsRejectRefundBtn').addEventListener('click', () => requireStepUpThen(() => runRefundDecision('reject')));
    el('opsGraceKeepBtn').addEventListener('click', () => requireStepUpThen(() => runRefundDecision('resolve_grace_keep')));
    el('opsGraceRevokeBtn').addEventListener('click', () => requireStepUpThen(() => runRefundDecision('resolve_grace_revoke')));

    el('opsConfirmManualBtn').addEventListener('click', async (ev) => {
      const decisionId = ev.currentTarget.dataset.decisionId;
      const refundId = el('opsManualRefundIdInput').value.trim();
      if (!decisionId || !refundId) {
        showToast('请填入渠道后台的退款单号。', 'error');
        return;
      }
      await requireStepUpThen(async () => {
        try {
          await apiRequest(`/api/admin/refunds/${encodeURIComponent(decisionId)}/confirm-manual`, {
            method: 'POST',
            body: {
              provider_refund_id: refundId,
              note: el('opsManualNoteInput').value.trim()
            }
          });
          showToast('已回填并完成人工退款对账。', 'success');
          el('opsManualRefundIdInput').value = '';
          el('opsManualNoteInput').value = '';
          await loadQueue({ keepActive: true });
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    // Step-Up MFA handlers
    el('opsTotpVerifyBtn').addEventListener('click', async () => {
      const code = el('opsTotpCodeInput').value.trim();
      if (!state.totpFactorId) {
        setStepUpStatus('当前未检测到已绑定 TOTP 验证器。');
        return;
      }
      if (!/^\d{6}$/.test(code)) {
        setStepUpStatus('请输入 6 位数字动态口令。');
        return;
      }
      try {
        const { error } = await state.client.auth.mfa.challengeAndVerify({
          factorId: state.totpFactorId,
          code
        });
        if (error) throw error;
        await refreshSession();
        setHidden(el('opsStepUpModal'), true);
        showToast('TOTP 二次验证成功（10 分钟内有效）。', 'success');
        const next = state.pendingAction;
        state.pendingAction = null;
        if (typeof next === 'function') await next();
      } catch (err) {
        setStepUpStatus(err.message || 'TOTP 验证失败。');
      }
    });

    el('opsSendOtpBtn').addEventListener('click', async () => {
      const email = state.session?.user?.email;
      if (!email) return;
      try {
        const { error } = await state.client.auth.signInWithOtp({
          email,
          options: { shouldCreateUser: false }
        });
        if (error) throw error;
        setStepUpStatus('验证码已发送，请查收管理员邮箱。', 'success');
      } catch (err) {
        setStepUpStatus(err.message || '发送验证码失败。');
      }
    });

    el('opsOtpVerifyBtn').addEventListener('click', async () => {
      const email = state.session?.user?.email;
      const token = el('opsOtpCodeInput').value.trim();
      if (!email || !/^\d{6,8}$/.test(token)) {
        setStepUpStatus('请输入 6–8 位邮箱验证码。');
        return;
      }
      try {
        const { error } = await state.client.auth.verifyOtp({ email, token, type: 'email' });
        if (error) throw error;
        await refreshSession();
        setHidden(el('opsStepUpModal'), true);
        showToast('邮箱 OTP 二次验证成功（10 分钟内有效）。', 'success');
        const next = state.pendingAction;
        state.pendingAction = null;
        if (typeof next === 'function') await next();
      } catch (err) {
        setStepUpStatus(err.message || '验证码验证失败。');
      }
    });
  }

  async function init() {
    let savedTheme = 'light';
    try { savedTheme = window.localStorage.getItem(THEME_KEY) || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); } catch {}
    applyTheme(savedTheme);

    const cfg = window.ATLAS_SUPABASE_CONFIG || {};
    if (!window.supabase?.createClient || !cfg.url || !cfg.publishableKey) {
      showGate('配置未就绪', '缺少 Supabase 客户端配置，请刷新重试。');
      return;
    }
    state.client = window.atlasSupabase || window.supabase.createClient(cfg.url, cfg.publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    window.atlasSupabase = state.client;

    const session = await refreshSession();
    if (!session) {
      showGate('需要登录管理员专席账号', '请使用已验证且列入 ATLAS_ADMIN_EMAILS 的开发者账号登录以进入工作台。', { showLogin: true });
      return;
    }

    bindEvents();
    window.setInterval(updateStepUpChip, 30_000);

    try {
      await apiRequest('/api/admin/support/queue?tab=waiting_human&limit=1', { method: 'GET' });
      showWorkspace();
      await loadQueue({ keepActive: false });
    } catch (err) {
      showGate(
        '无权访问开发者客服工作台',
        err.message || '当前账号未通过 ATLAS_ADMIN_EMAILS 专席校验。',
        { showLogin: true }
      );
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window, document);
