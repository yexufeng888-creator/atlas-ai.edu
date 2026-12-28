(function (window, document) {
  'use strict';

  const statusEl = document.getElementById('portalGlobalStatus');
  const identityEl = document.getElementById('portalIdentitySummary');
  const tierBadge = document.getElementById('portalTierBadge');
  const planTierEl = document.getElementById('portalPlanTier');
  const planCycleEl = document.getElementById('portalPlanCycle');
  const planProviderEl = document.getElementById('portalPlanProvider');
  const planPeriodEndEl = document.getElementById('portalPlanPeriodEnd');
  const ordersBody = document.getElementById('portalOrdersBody');
  const devicesList = document.getElementById('portalDevicesList');
  const syncCursorBadge = document.getElementById('portalSyncCursorBadge');
  const emailBadge = document.getElementById('portalEmailTargetBadge');
  const briefPreviewText = document.getElementById('portalBriefPreviewText');
  const sendBriefBtn = document.getElementById('portalSendBriefBtn');
  const exportIcsBtn = document.getElementById('portalExportIcsBtn');
  const exportJsonBtn = document.getElementById('portalExportJsonBtn');
  const refreshBillingBtn = document.getElementById('portalRefreshBillingBtn');
  const sharesList = document.getElementById('portalSharesList');
  const usageBadge = document.getElementById('portalUsageBadge');
  const usageFill = document.getElementById('portalUsageFill');
  const usageRemaining = document.getElementById('portalUsageRemaining');
  const usageRequests = document.getElementById('portalUsageRequests');
  const usageTokens = document.getElementById('portalUsageTokens');
  const usageLatency = document.getElementById('portalUsageLatency');
  const auditList = document.getElementById('portalAuditList');
  const supportList = document.getElementById('portalSupportList');

  const mfaBadge = document.getElementById('portalMfaBadge');
  const mfaFactorsList = document.getElementById('portalMfaFactorsList');
  const mfaStartBtn = document.getElementById('portalMfaStartBtn');
  const mfaEnrollBox = document.getElementById('portalMfaEnrollBox');
  const mfaQrImg = document.getElementById('portalMfaQrImg');
  const mfaCodeInput = document.getElementById('portalMfaCodeInput');
  const mfaVerifyBtn = document.getElementById('portalMfaVerifyBtn');
  const mfaCancelBtn = document.getElementById('portalMfaCancelBtn');

  let currentUser = null;
  let pendingFactorId = null;

  const TIER_NAMES = {
    free: 'Free 免费版',
    plus: 'Plus',
    pro: 'Pro',
    pro_plus: 'Pro+',
    max: 'Max',
    ultra: 'Ultra',
    enterprise: 'Enterprise 企业版'
  };

  const PROVIDER_NAMES = {
    creem: 'Creem Web Checkout',
    lemonsqueezy: 'Lemon Squeezy',
    app_store: 'Apple App Store (StoreKit 2)'
  };

  function setStatus(message, state = 'info') {
    if (!statusEl) return;
    statusEl.textContent = message;
    if (state) statusEl.dataset.state = state;
    else delete statusEl.dataset.state;
  }

  function downloadFile(filename, mime, content) {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function formatAmount(minor, currency) {
    const val = (Number(minor || 0) / 100).toFixed(2);
    return `${String(currency || 'USD').toUpperCase()} ${val}`;
  }

  async function renderBilling() {
    if (!window.AtlasOS?.fetchBillingStatus) return;
    const data = await window.AtlasOS.fetchBillingStatus();
    if (!data) {
      tierBadge.textContent = 'Free';
      ordersBody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#94a3b8;">暂无法读取账单状态或离线。</td></tr>';
      return;
    }
    const ent = data.entitlement || { tier_id: 'free', status: 'inactive' };
    const isActive = ent.status === 'active';
    const tierLabel = TIER_NAMES[isActive ? ent.tier_id : 'free'] || 'Free';

    tierBadge.textContent = isActive ? `${tierLabel} · 有效` : 'Free Plan';
    tierBadge.classList.toggle('is-ok', isActive);
    planTierEl.textContent = tierLabel;
    planCycleEl.textContent = ent.billing_cycle === 'annual' ? '按年订阅' : ent.billing_cycle === 'monthly' ? '按月订阅' : '按量免费额度';
    planProviderEl.textContent = PROVIDER_NAMES[ent.provider] || (isActive ? String(ent.provider || 'Web') : '未开通付费订阅');
    planPeriodEndEl.textContent = ent.current_period_end ? new Date(ent.current_period_end).toLocaleDateString() : '—';

    const graceBanner = document.getElementById('portalRefundGraceBanner');
    const graceText = document.getElementById('portalRefundGraceText');
    if (graceBanner) {
      if (data.refund_grace?.grace_until) {
        graceBanner.hidden = false;
        const deadline = new Date(data.refund_grace.grace_until).toLocaleString();
        if (graceText) {
          graceText.textContent = `订单 ${data.refund_grace.order_id || '—'} 发生部分退款，请在 ${deadline} 前联系客服确认是否保留套餐，否则将自动降级为 Free。`;
        }
      } else {
        graceBanner.hidden = true;
      }
    }

    const orders = Array.isArray(data.orders) ? data.orders : [];
    ordersBody.replaceChildren();
    if (!orders.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 7;
      td.style.textAlign = 'center';
      td.style.color = '#94a3b8';
      td.textContent = '暂无 Web 结账订单记录。';
      tr.appendChild(td);
      ordersBody.appendChild(tr);
      return;
    }
    for (const order of orders) {
      const tr = document.createElement('tr');
      const cells = [
        order.id || '—',
        TIER_NAMES[order.tier_id] || order.tier_id || '—',
        order.billing_cycle || '—',
        formatAmount(order.expected_amount_minor, order.currency),
        PROVIDER_NAMES[order.provider] || order.provider || '—',
        order.status || 'pending',
        order.created_at ? new Date(order.created_at).toLocaleString() : '—'
      ];
      cells.forEach((val) => {
        const td = document.createElement('td');
        td.textContent = String(val);
        tr.appendChild(td);
      });
      ordersBody.appendChild(tr);
    }
  }

  async function renderDevices() {
    if (!window.AtlasOS?.listDevices) return;
    try {
      const res = await window.AtlasOS.listDevices();
      syncCursorBadge.textContent = `Sync #${Number(res?.sync_seq || 0)}`;
      const devices = Array.isArray(res?.devices) ? res.devices : [];
      devicesList.replaceChildren();
      if (!devices.length) {
        const empty = document.createElement('p');
        empty.className = 'atlas-portal-empty';
        empty.textContent = '当前尚未在推送网关注册 iOS / macOS 推送令牌；在手机端或桌面端登录后会自动上报。';
        devicesList.appendChild(empty);
        return;
      }
      for (const dev of devices) {
        const row = document.createElement('div');
        row.className = 'atlas-portal-list-row';
        const info = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = `${String(dev.platform || 'device').toUpperCase()} · ${dev.device_id}`;
        const meta = document.createElement('span');
        meta.textContent = `令牌类型：${dev.token_kind} · 最近活跃：${dev.updated_at ? new Date(dev.updated_at).toLocaleString() : '—'}`;
        info.append(title, meta);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'atlas-portal-btn-danger';
        btn.textContent = '解绑令牌';
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            await window.AtlasOS.deleteDeviceToken(dev.device_id, dev.token_kind);
            setStatus(`已解绑设备 ${dev.device_id} (${dev.token_kind})。`, 'success');
            renderDevices();
          } catch (err) {
            setStatus(err?.message || '解绑失败', 'error');
            btn.disabled = false;
          }
        });
        row.append(info, btn);
        devicesList.appendChild(row);
      }
    } catch (err) {
      devicesList.innerHTML = `<p class="atlas-portal-empty">${err?.message || '读取设备列表失败'}</p>`;
    }
  }

  async function renderShares() {
    if (!window.AtlasOS?.listShares) return;
    try {
      const res = await window.AtlasOS.listShares();
      const shares = Array.isArray(res?.shares) ? res.shares : [];
      sharesList.replaceChildren();
      if (!shares.length) {
        const empty = document.createElement('p');
        empty.className = 'atlas-portal-empty';
        empty.textContent = '暂无已发布的只读分享快照。可以在 Ask 对话或双模型盲测页点击“生成分享卡片”发布。';
        sharesList.appendChild(empty);
        return;
      }
      for (const item of shares) {
        const row = document.createElement('div');
        row.className = 'atlas-portal-list-row';
        const info = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = `${item.title} (${item.kind})`;
        const meta = document.createElement('span');
        meta.textContent = `模型：${item.model} · 发布于 ${item.created_at ? new Date(item.created_at).toLocaleString() : '—'}`;
        info.append(title, meta);

        const actions = document.createElement('div');
        actions.className = 'atlas-portal-actions-row';
        const openLink = document.createElement('a');
        openLink.className = 'atlas-portal-btn-secondary';
        openLink.href = `share.html?s=${encodeURIComponent(item.slug)}`;
        openLink.textContent = '打开快照';

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'atlas-portal-btn-secondary';
        copyBtn.textContent = '复制链接';
        copyBtn.addEventListener('click', async () => {
          const shareUrl = `${window.location.origin}/share.html?s=${item.slug}`;
          await navigator.clipboard.writeText(shareUrl).catch(() => {});
          setStatus(`已复制分享链接：${shareUrl}`, 'success');
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'atlas-portal-btn-danger';
        delBtn.textContent = '撤回删除';
        delBtn.addEventListener('click', async () => {
          delBtn.disabled = true;
          try {
            await window.AtlasOS.deleteShare(item.slug);
            setStatus(`已撤回分享快照「${item.title}」。`, 'success');
            renderShares();
          } catch (err) {
            setStatus(err?.message || '删除失败', 'error');
            delBtn.disabled = false;
          }
        });

        actions.append(openLink, copyBtn, delBtn);
        row.append(info, actions);
        sharesList.appendChild(row);
      }
    } catch {
      // ignore initial share list failure
    }
  }

  async function renderMfa() {
    const client = window.atlasSupabase;
    if (!client?.auth?.mfa) return;
    try {
      const { data, error } = await client.auth.mfa.listFactors();
      if (error) throw error;
      const totpFactors = (data?.totp || []).filter((f) => f.status === 'verified');
      mfaBadge.textContent = totpFactors.length ? `已启用 (${totpFactors.length})` : '未启用';
      mfaBadge.classList.toggle('is-ok', totpFactors.length > 0);
      mfaFactorsList.replaceChildren();
      for (const factor of totpFactors) {
        const row = document.createElement('div');
        row.className = 'atlas-portal-list-row';
        const info = document.createElement('div');
        const strong = document.createElement('strong');
        strong.textContent = factor.friendly_name || 'Authenticator TOTP';
        const span = document.createElement('span');
        span.textContent = `Factor ID: ${factor.id} · 状态：已验证`;
        info.append(strong, span);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'atlas-portal-btn-danger';
        removeBtn.textContent = '解绑';
        removeBtn.addEventListener('click', async () => {
          removeBtn.disabled = true;
          const { error: unenrollErr } = await client.auth.mfa.unenroll({ factorId: factor.id });
          if (unenrollErr) {
            setStatus(unenrollErr.message || '解绑 TOTP 失败', 'error');
            removeBtn.disabled = false;
            return;
          }
          setStatus('已解绑该 TOTP 两步验证器。', 'success');
          renderMfa();
        });
        row.append(info, removeBtn);
        mfaFactorsList.appendChild(row);
      }
    } catch (err) {
      mfaBadge.textContent = '不可用';
      setStatus(err?.message || '', 'info');
    }
  }

  mfaStartBtn?.addEventListener('click', async () => {
    const client = window.atlasSupabase;
    if (!client?.auth?.mfa) return;
    try {
      const { data, error } = await client.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `ATLAS Web (${new Date().toISOString().slice(0, 10)})`
      });
      if (error) throw error;
      pendingFactorId = data.id;
      const qr = data?.totp?.qr_code || '';
      if (qr.startsWith('data:image/svg+xml')) {
        mfaQrImg.src = qr;
      }
      mfaEnrollBox.hidden = false;
      mfaCodeInput.value = '';
      mfaCodeInput.focus();
    } catch (err) {
      setStatus(err?.message || '发起 TOTP 绑定失败', 'error');
    }
  });

  mfaCancelBtn?.addEventListener('click', () => {
    pendingFactorId = null;
    mfaEnrollBox.hidden = true;
  });

  mfaVerifyBtn?.addEventListener('click', async () => {
    const client = window.atlasSupabase;
    const code = (mfaCodeInput?.value || '').trim();
    if (!client?.auth?.mfa || !pendingFactorId || !/^\d{6}$/.test(code)) {
      setStatus('请输入 6 位数字动态验证码。', 'error');
      return;
    }
    try {
      const { data: chal, error: chalErr } = await client.auth.mfa.challenge({ factorId: pendingFactorId });
      if (chalErr) throw chalErr;
      const { error: verErr } = await client.auth.mfa.verify({
        factorId: pendingFactorId,
        challengeId: chal.id,
        code
      });
      if (verErr) throw verErr;
      pendingFactorId = null;
      mfaEnrollBox.hidden = true;
      setStatus('两步安全验证（TOTP）已绑定并生效！', 'success');
      renderMfa();
    } catch (err) {
      setStatus(err?.message || '动态验证码校验失败', 'error');
    }
  });

  sendBriefBtn?.addEventListener('click', async () => {
    if (!window.AtlasOS?.generateBriefing || !window.AtlasOS?.sendBriefingEmail) return;
    sendBriefBtn.disabled = true;
    try {
      const briefRes = await window.AtlasOS.generateBriefing('morning');
      const brief = briefRes?.briefing;
      const summary = brief?.summary_markdown || '今日工作台无新增待办。';
      briefPreviewText.textContent = `${brief?.title || '今日晨报'}：${summary}`;
      await window.AtlasOS.sendBriefingEmail({
        subject: brief?.title || 'ATLAS 每日简报',
        summary
      });
      setStatus('已生成今日简报并提交至邮箱投递通道！', 'success');
    } catch (err) {
      setStatus(err?.message || '邮件简报投递失败（请确认账户已绑定邮箱且服务端邮件网关已启用）。', 'error');
    } finally {
      sendBriefBtn.disabled = false;
    }
  });

  exportIcsBtn?.addEventListener('click', async () => {
    if (!window.AtlasOS?.exportData) return;
    try {
      const res = await window.AtlasOS.exportData('ics');
      const content = typeof res?.content === 'string'
        ? res.content
        : typeof res?.ics === 'string'
          ? res.ics
          : JSON.stringify(res, null, 2);
      const filename = res?.filename || `atlas-calendar-${new Date().toISOString().slice(0, 10)}.ics`;
      downloadFile(filename, res?.content_type || 'text/calendar', content);
      setStatus('已导出日程文件 (.ics)，可双击导入 Apple 日历 / Google 日历。', 'success');
    } catch (err) {
      setStatus(err?.message || '导出失败', 'error');
    }
  });

  exportJsonBtn?.addEventListener('click', async () => {
    if (!window.AtlasOS?.exportData) return;
    try {
      const res = await window.AtlasOS.exportData('json');
      const content = JSON.stringify(res?.bundle || res, null, 2);
      const filename = res?.filename || `atlas-backup-${new Date().toISOString().slice(0, 10)}.json`;
      downloadFile(filename, 'application/json', content);
      setStatus('已导出全量 JSON 数据主权备份。', 'success');
    } catch (err) {
      setStatus(err?.message || '导出失败', 'error');
    }
  });

  async function renderUsageAndAudit() {
    if (!window.AtlasOS?.fetchUsageAndAudit) return;
    try {
      const res = await window.AtlasOS.fetchUsageAndAudit();
      const usage = res?.usage;
      if (!usage) return;
      const used = Number(usage.daily_used || 0);
      const limit = Math.max(1, Number(usage.daily_limit || 40));
      const pct = Math.min(100, Math.round((used / limit) * 100));
      if (usageBadge) usageBadge.textContent = `${used} / ${limit} 今日`;
      if (usageFill) usageFill.style.width = `${pct}%`;
      if (usageRemaining) usageRemaining.textContent = `${usage.daily_remaining ?? Math.max(0, limit - used)} 次`;
      if (usageRequests) usageRequests.textContent = `${usage.total_requests || 0} 次`;
      if (usageTokens) usageTokens.textContent = Number(usage.total_tokens || 0).toLocaleString();
      if (usageLatency) usageLatency.textContent = usage.avg_latency_ms ? `${usage.avg_latency_ms} ms` : '—';

      if (auditList) {
        const events = Array.isArray(usage.recent_audit) ? usage.recent_audit : [];
        auditList.replaceChildren();
        if (!events.length) {
          const empty = document.createElement('p');
          empty.className = 'atlas-portal-empty';
          empty.textContent = '暂无最近云端调用或安全操作记录。';
          auditList.appendChild(empty);
          return;
        }
        for (const ev of events.slice(0, 8)) {
          const row = document.createElement('div');
          row.className = 'atlas-portal-list-row';
          const info = document.createElement('div');
          const strong = document.createElement('strong');
          strong.textContent = ev.summary || ev.event_type || 'Audit event';
          const meta = document.createElement('span');
          const ts = ev.created_at ? new Date(ev.created_at).toLocaleString() : '—';
          meta.textContent = `${ev.event_type || 'event'} · 来源：${ev.actor_type || 'session'} · ${ts}`;
          info.append(strong, meta);
          row.appendChild(info);
          auditList.appendChild(row);
        }
      }
    } catch (_) {}
  }

  async function renderSupportTickets() {
    if (!supportList) return;
    const cfg = window.ATLAS_SUPABASE_CONFIG || {};
    const client = window.atlasSupabase;
    if (!cfg.url || !cfg.publishableKey || !client?.auth) return;
    try {
      const { data } = await client.auth.getSession();
      const token = data?.session?.access_token;
      if (!token) return;
      const fnName = window.ATLAS_AI_CONFIG?.apiFunctionName || 'atlas-os-api';
      const url = `${String(cfg.url).replace(/\/+$/, '')}/functions/v1/${fnName}/v1/support/tickets`;
      const res = await fetch(url, {
        method: 'GET',
        headers: { apikey: cfg.publishableKey, Authorization: `Bearer ${token}` }
      });
      if (!res.ok) return;
      const body = await res.json().catch(() => null);
      const isStaff = body?.is_staff === true;
      const existingAdminLink = document.getElementById('portalAdminLink');
      const navPills = document.querySelector('.atlas-portal-nav-pills');
      if (isStaff && navPills && !existingAdminLink) {
        const rawAdminUrl = String(window.ATLAS_OPS_CONFIG?.adminUrl || 'https://ops.wwwatlasai.com').trim();
        let safeAdminUrl = '';
        try {
          const parsed = new URL(rawAdminUrl);
          if (parsed.protocol === 'https:') safeAdminUrl = parsed.href;
        } catch (_) {}
        if (safeAdminUrl) {
          const adminLink = document.createElement('a');
          adminLink.id = 'portalAdminLink';
          adminLink.className = 'atlas-portal-chip-link';
          adminLink.href = safeAdminUrl;
          adminLink.target = '_blank';
          adminLink.rel = 'noopener noreferrer';
          adminLink.textContent = '管理后台 ↗';
          navPills.appendChild(adminLink);
        }
      } else if (!isStaff && existingAdminLink) {
        existingAdminLink.remove();
      }
      const tickets = Array.isArray(body?.tickets) ? body.tickets : [];
      supportList.replaceChildren();
      if (!tickets.length) {
        const empty = document.createElement('p');
        empty.className = 'atlas-portal-empty';
        empty.textContent = '当前账户下暂无客服工单记录；遇到账单或安装问题可在右侧随时创建工单。';
        supportList.appendChild(empty);
        return;
      }
      const statusMap = {
        open: '等待处理',
        ai_replied: 'AI 工程师已首响',
        waiting_human: '人工专席处理中',
        waiting_user: '团队已回复',
        resolved: '已解决',
        closed: '已关闭'
      };
      for (const t of tickets.slice(0, 8)) {
        const row = document.createElement('div');
        row.className = 'atlas-portal-list-row';
        const info = document.createElement('div');
        const strong = document.createElement('strong');
        strong.textContent = `${t.id} · ${t.subject || '客服工单'}`;
        const meta = document.createElement('span');
        const ts = t.updated_at ? new Date(t.updated_at).toLocaleString() : '—';
        meta.textContent = `状态：${statusMap[t.status] || t.status} · 分类：${t.category || 'general'} · 更新于 ${ts}`;
        info.append(strong, meta);

        const link = document.createElement('a');
        link.className = 'atlas-portal-btn-secondary';
        link.href = `contact.html?ticket=${encodeURIComponent(t.id)}`;
        link.textContent = '查看对话 →';

        row.append(info, link);
        supportList.appendChild(row);
      }
    } catch (_) {}
  }

  refreshBillingBtn?.addEventListener('click', () => {
    renderBilling();
    renderUsageAndAudit();
    renderSupportTickets();
    setStatus('正在刷新权益、配额、工单与订单状态…', 'info');
  });

  async function bootPortal() {
    const client = window.atlasSupabase;
    if (!client?.auth) {
      setStatus('认证客户端尚未就绪，请刷新页面。', 'error');
      return;
    }
    try {
      const { data, error } = await client.auth.getUser();
      if (error || !data?.user) {
        setStatus('请先登录 ATLAS 账户后再管理订阅与设备。', 'error');
        return;
      }
      currentUser = data.user;
      identityEl.textContent = currentUser.email || currentUser.phone || '已登录会话';
      emailBadge.textContent = currentUser.email ? currentUser.email : '仅手机登录（未设邮箱）';

      if (window.AtlasOS?.syncFromCloud) {
        await window.AtlasOS.syncFromCloud().catch(() => {});
      }
      await Promise.all([renderBilling(), renderDevices(), renderShares(), renderMfa(), renderUsageAndAudit(), renderSupportTickets()]);
    } catch (err) {
      setStatus(err?.message || '账户中心加载失败', 'error');
    }
  }

  window.addEventListener('atlas:state-change', () => {
    if (currentUser) renderDevices();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootPortal);
  } else {
    bootPortal();
  }
})(window, document);
