(function (window, document) {
  'use strict';

  const statusEl = document.getElementById('shareStatus');
  const titleEl = document.getElementById('shareTitle');
  const metaEl = document.getElementById('shareMeta');
  const kindBadge = document.getElementById('shareKindBadge');
  const modelBadge = document.getElementById('shareModelBadge');
  const bodyEl = document.getElementById('shareBody');
  const footerEl = document.getElementById('shareFooter');
  const promptBox = document.getElementById('sharePromptBox');
  const promptText = document.getElementById('sharePromptText');
  const arenaBox = document.getElementById('shareArenaBox');
  const leftModelEl = document.getElementById('shareArenaLeftModel');
  const leftMetaEl = document.getElementById('shareArenaLeftMeta');
  const leftTextEl = document.getElementById('shareArenaLeftText');
  const rightModelEl = document.getElementById('shareArenaRightModel');
  const rightMetaEl = document.getElementById('shareArenaRightMeta');
  const rightTextEl = document.getElementById('shareArenaRightText');
  const summaryEl = document.getElementById('shareSummaryText');
  const expiryEl = document.getElementById('shareExpiryNote');
  const continueWebBtn = document.getElementById('shareContinueWebBtn');
  const openNativeBtn = document.getElementById('shareOpenNativeBtn');
  const copyMdBtn = document.getElementById('shareCopyMdBtn');

  function setStatus(message, state = 'info') {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.dataset.state = state;
    statusEl.hidden = !message;
  }

  function buildMarkdown(share) {
    const payload = share.payload || {};
    const lines = [`# ${share.title}`, '', `- 类型：${share.kind} · 模型：${share.model}`, ''];
    if (payload.prompt) lines.push(`## 提问`, '', String(payload.prompt), '');
    if (share.kind === 'arena' && payload.left && payload.right) {
      lines.push(`### ${payload.left.model || 'Model A'}`, '', String(payload.left.text || ''), '');
      lines.push(`### ${payload.right.model || 'Model B'}`, '', String(payload.right.text || ''), '');
    }
    if (share.summary) lines.push(share.summary);
    return lines.join('\n');
  }

  async function loadSnapshot() {
    const params = new URLSearchParams(window.location.search);
    const slug = (params.get('s') || params.get('slug') || '').trim();
    if (!/^[A-Za-z0-9_-]{8,48}$/.test(slug)) {
      titleEl.textContent = '链接格式无效或缺失';
      metaEl.textContent = '请检查完整的共享快照链接（?s=...）。';
      setStatus('未检测到有效的共享快照参数。', 'error');
      return;
    }

    const cfg = window.ATLAS_SUPABASE_CONFIG || {};
    if (!cfg.url || !cfg.publishableKey) {
      setStatus('Supabase 接口配置缺失，无法读取云端快照。', 'error');
      return;
    }
    const endpoint = `${String(cfg.url).replace(/\/+$/, '')}/functions/v1/atlas-os-api/v1/shares/public?slug=${encodeURIComponent(slug)}`;

    try {
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: { apikey: cfg.publishableKey }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.share) {
        throw new Error(data?.error || '该分享快照不存在或已过期。');
      }
      const share = data.share;
      const payload = share.payload || {};
      const kindLabels = { chat: '对话快照', briefing: '每日简报', arena: '双模型盲测对比' };

      document.title = `${share.title} - ATLAS 共享快照`;
      titleEl.textContent = share.title;
      kindBadge.textContent = kindLabels[share.kind] || 'SHARED SNAPSHOT';
      modelBadge.textContent = share.model || 'ATLAS';
      const createdStr = share.created_at ? new Date(share.created_at).toLocaleString() : '';
      metaEl.textContent = createdStr ? `发布于 ${createdStr} · 只读快照` : '只读快照';

      if (payload.prompt) {
        promptBox.hidden = false;
        promptText.textContent = String(payload.prompt);
      }

      if (share.kind === 'arena' && payload.left && payload.right) {
        arenaBox.hidden = false;
        leftModelEl.textContent = String(payload.left.model || 'Model A');
        leftMetaEl.textContent = payload.left.latencyMs ? `${payload.left.latencyMs} ms` : '';
        leftTextEl.textContent = String(payload.left.text || '');
        rightModelEl.textContent = String(payload.right.model || 'Model B');
        rightMetaEl.textContent = payload.right.latencyMs ? `${payload.right.latencyMs} ms` : '';
        rightTextEl.textContent = String(payload.right.text || '');
      }

      summaryEl.textContent = share.summary || '';
      if (share.expires_at) {
        expiryEl.textContent = `链接有效期至 ${new Date(share.expires_at).toLocaleDateString()}`;
      }

      const handoffPrompt = String(payload.prompt || share.summary || share.title).slice(0, 600);
      if (continueWebBtn) {
        continueWebBtn.addEventListener('click', () => {
          try { window.sessionStorage.setItem('atlas-prefill-ask', handoffPrompt); } catch (_) {}
          window.location.href = 'ask.html';
        });
      }
      if (openNativeBtn) {
        openNativeBtn.href = `atlas://ask?q=${encodeURIComponent(handoffPrompt)}`;
      }
      if (copyMdBtn) {
        copyMdBtn.addEventListener('click', async () => {
          const md = buildMarkdown(share);
          try {
            await navigator.clipboard.writeText(md);
            setStatus('已复制 Markdown 格式快照。', 'success');
          } catch (_) {
            setStatus('复制失败，请手动选中复制。', 'error');
          }
        });
      }

      bodyEl.hidden = false;
      footerEl.hidden = false;
    } catch (err) {
      titleEl.textContent = '无法打开共享快照';
      metaEl.textContent = '该链接可能已被作者撤回或已过有效期。';
      setStatus(err instanceof Error ? err.message : '加载快照失败。', 'error');
    }
  }

  loadSnapshot();
})(window, document);
