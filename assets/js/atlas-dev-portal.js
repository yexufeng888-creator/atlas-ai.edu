(function (window, document) {
  'use strict';

  const API_BASE = 'https://qyxsknignotmouyrhqqw.supabase.co/functions/v1/atlas-os-api/v1';
  const mount = document.getElementById('atlasDevConsoleMount');
  if (!mount) return;

  let latestPlaintextToken = '';

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function setStatus(message, isError = false) {
    const el = document.getElementById('devConsoleStatus');
    if (!el) return;
    el.textContent = message;
    el.style.color = isError ? '#b91c1c' : '#176b37';
  }

  function renderCodeBlocks() {
    const tokenPlaceholder = latestPlaintextToken || '$ATLAS_API_TOKEN';
    const curlSample = `curl -fsS "${API_BASE}/tasks" \\\n  -H "Authorization: Bearer ${tokenPlaceholder}"`;
    const mcpSnippet = JSON.stringify({
      mcpServers: {
        'atlas-cloud-bridge': {
          command: 'node',
          args: [
            '-e',
            "const https=require('node:https'),rl=require('node:readline').createInterface({input:process.stdin});const send=(m)=>process.stdout.write(JSON.stringify(m)+'\\n');const call=(p,m='GET',b)=>fetch(process.env.ATLAS_API_BASE+p,{method:m,headers:{Authorization:'Bearer '+process.env.ATLAS_API_TOKEN,'Content-Type':'application/json'},body:b?JSON.stringify(b):undefined}).then(r=>r.json());rl.on('line',async l=>{if(!l.trim())return;const msg=JSON.parse(l);if(msg.method==='initialize')return send({jsonrpc:'2.0',id:msg.id,result:{protocolVersion:'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'atlas-cloud',version:'1.0.0'}}});if(msg.method==='tools/list')return send({jsonrpc:'2.0',id:msg.id,result:{tools:[{name:'atlas_list_tasks',description:'List ATLAS tasks',inputSchema:{type:'object',properties:{}}} ,{name:'atlas_create_task',description:'Create ATLAS task',inputSchema:{type:'object',properties:{title:{type:'string'},priority:{type:'string'}},required:['title']}},{name:'atlas_list_memories',description:'List ATLAS memories',inputSchema:{type:'object',properties:{}}}]}});if(msg.method==='tools/call'){const n=msg.params.name,a=msg.params.arguments||{};const res=n==='atlas_list_tasks'?await call('/tasks'):n==='atlas_create_task'?await call('/tasks','POST',a):await call('/memories');send({jsonrpc:'2.0',id:msg.id,result:{content:[{type:'text',text:JSON.stringify(res,null,2)}]}});}});"
          ],
          env: {
            ATLAS_API_BASE: API_BASE,
            ATLAS_API_TOKEN: tokenPlaceholder
          }
        }
      }
    }, null, 2);

    const curlEl = document.getElementById('devLiveCurlCode');
    const mcpEl = document.getElementById('devLiveMcpCode');
    if (curlEl) curlEl.textContent = curlSample;
    if (mcpEl) mcpEl.textContent = mcpSnippet;
  }

  async function renderTokens() {
    const listEl = document.getElementById('devTokensList');
    const authHint = document.getElementById('devAuthStateHint');
    if (!listEl) return;

    const client = window.atlasSupabase;
    const { data: sessionData } = client?.auth ? await client.auth.getSession() : { data: null };
    const signedIn = Boolean(sessionData?.session?.access_token);

    if (authHint) {
      authHint.textContent = signedIn
        ? `已登录：${sessionData.session.user?.email || sessionData.session.user?.phone || '当前账户'} · 可直接签发 Personal API Token。`
        : '当前未登录：请先前往 login.html 登录后即可创建仅属于你自己的 Personal API Token。';
    }

    const createBtn = document.getElementById('devCreateTokenBtn');
    const testBtn = document.getElementById('devRunTestBtn');
    if (createBtn) createBtn.disabled = !signedIn;
    if (testBtn) testBtn.disabled = !signedIn;

    if (!signedIn || !window.AtlasOS?.listApiTokens) {
      listEl.innerHTML = '<p style="margin:0;color:#6e6e73;font-size:.9rem;">登录后查看或管理你的 Personal API Tokens（仅保留 SHA-256 摘要，明文仅创建时展示一次）。</p>';
      renderCodeBlocks();
      return;
    }

    try {
      const res = await window.AtlasOS.listApiTokens();
      const tokens = Array.isArray(res?.tokens) ? res.tokens : [];
      listEl.replaceChildren();
      if (!tokens.length) {
        const empty = document.createElement('p');
        empty.style.cssText = 'margin:0;color:#6e6e73;font-size:.9rem;';
        empty.textContent = '暂无 API Token。在上方填写名称（如 Cursor MCP 或 Mac CLI）点击创建。';
        listEl.appendChild(empty);
        renderCodeBlocks();
        return;
      }

      for (const tok of tokens) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.75rem;padding:.75rem 1rem;border-radius:12px;border:1px solid var(--ap-border, rgba(29,29,31,.12));background:var(--ap-surface, #fff);color:var(--ap-text, #19212d);';
        const info = document.createElement('div');
        const strong = document.createElement('strong');
        strong.textContent = `${tok.name} (${tok.token_prefix})`;
        if (tok.revoked_at) {
          strong.style.textDecoration = 'line-through';
          strong.style.opacity = '0.55';
        }
        const meta = document.createElement('div');
        meta.style.cssText = 'font-size:.82rem;color:var(--ap-muted, #6e6e73);margin-top:.2rem;';
        const scopesStr = Array.isArray(tok.scopes) ? tok.scopes.join(' + ') : 'read';
        meta.textContent = `权限：${scopesStr} · ${tok.revoked_at ? '已吊销' : tok.last_used_at ? `最近调用：${new Date(tok.last_used_at).toLocaleString()}` : '尚未调用'}`;
        info.append(strong, meta);

        row.appendChild(info);
        if (!tok.revoked_at) {
          const revokeBtn = document.createElement('button');
          revokeBtn.type = 'button';
          revokeBtn.className = 'resource-button';
          revokeBtn.style.background = '#991b1b';
          revokeBtn.textContent = '立即吊销';
          revokeBtn.addEventListener('click', async () => {
            revokeBtn.disabled = true;
            try {
              await window.AtlasOS.revokeApiToken(tok.id);
              setStatus(`已吊销 Token「${tok.name}」。`);
              renderTokens();
            } catch (err) {
              setStatus(err?.message || '吊销失败', true);
              revokeBtn.disabled = false;
            }
          });
          row.appendChild(revokeBtn);
        }
        listEl.appendChild(row);
      }
    } catch (err) {
      setStatus(err?.message || '读取 Token 列表失败', true);
    }
    renderCodeBlocks();
  }

  function renderScaffold() {
    mount.innerHTML = `
      <div class="resource-card" style="display:grid;gap:1rem;">
        <div>
          <p class="resource-eyebrow" style="color:#06c;margin-bottom:.35rem;">LIVE PERSONAL API &amp; MCP WORKBENCH</p>
          <h2 style="margin:0 0 .35rem;font-size:1.45rem;">个人 API Token 与 MCP 工具接入台</h2>
          <p id="devAuthStateHint" style="margin:0;color:var(--ap-muted, #6e6e73);font-size:.94rem;">正在检查当前会话状态…</p>
        </div>

        <form id="devTokenForm" style="display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;">
          <input id="devTokenNameInput" type="text" maxlength="80" placeholder="Token 名称（例如：Cursor MCP / Claude Desktop）" style="flex:1;min-width:210px;padding:.65rem .85rem;border-radius:10px;border:1px solid var(--ap-border, rgba(29,29,31,.2));background:var(--ap-surface, #fff);color:var(--ap-text, #19212d);font:inherit;" required>
          <select id="devTokenScopeSelect" style="padding:.65rem .85rem;border-radius:10px;border:1px solid var(--ap-border, rgba(29,29,31,.2));background:var(--ap-surface, #fff);color:var(--ap-text, #19212d);font:inherit;">
            <option value="read,write">读写权限 (read + write)</option>
            <option value="read">仅只读 (read)</option>
          </select>
          <button type="submit" id="devCreateTokenBtn" class="resource-button" style="margin:0;">生成 Personal API Token</button>
        </form>

        <div id="devSecretRevealBox" hidden style="padding:.9rem 1rem;border-radius:12px;border:1px solid rgba(22,163,74,.35);background:rgba(22,163,74,.08);">
          <strong style="display:block;font-size:.88rem;color:#166534;margin-bottom:.4rem;">请立即复制保存（此完整明文 Token 仅展示一次，关闭页面后不可找回）：</strong>
          <div style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;">
            <code id="devPlaintextToken" style="flex:1;word-break:break-all;font-family:ui-monospace,monospace;font-size:.86rem;"></code>
            <button type="button" id="devCopySecretBtn" class="resource-button" style="margin:0;">复制 Token</button>
          </div>
        </div>

        <p class="resource-status" id="devConsoleStatus" role="status" aria-live="polite" style="margin:0;"></p>
        <div id="devTokensList" style="display:grid;gap:.6rem;"></div>

        <div style="display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;padding-top:.5rem;border-top:1px solid var(--ap-border, rgba(29,29,31,.1));">
          <select id="devTestEndpointSelect" aria-label="测试端点" style="padding:.58rem .75rem;border-radius:8px;border:1px solid var(--ap-border, rgba(29,29,31,.2));background:var(--ap-surface, #fff);color:var(--ap-text, #19212d);font:inherit;font-size:.84rem;">
            <option value="/tasks">GET /v1/tasks</option>
            <option value="/memories">GET /v1/memories</option>
            <option value="/search?q=ATLAS">GET /v1/search?q=ATLAS</option>
            <option value="/usage">GET /v1/usage</option>
          </select>
          <button type="button" id="devRunTestBtn" class="resource-button" style="margin:0;">发起在线实测</button>
          <a href="account.html" class="resource-link" style="font-weight:600;">管理绑定设备、配额与审计 →</a>
        </div>
        <pre class="resource-code" id="devTestOutputBox" hidden><code id="devTestOutputCode"></code></pre>

        <div>
          <h3 style="margin:.4rem 0;">1. cURL 实时请求示例</h3>
          <pre class="resource-code"><code id="devLiveCurlCode"></code></pre>
          <button type="button" class="resource-button" id="devCopyCurlBtn" style="margin:0;">复制 cURL</button>
        </div>

        <div>
          <h3 style="margin:.4rem 0;">2. Claude Desktop / Cursor / Antigravity MCP 接入配置（claude_desktop_config.json / mcp.json）</h3>
          <p style="margin:.2rem 0 .6rem;color:#6e6e73;font-size:.9rem;">零第三方依赖：利用本机 Node.js stdio 桥接直连你自己的 ATLAS Supabase Edge API（支持读写任务与检索个人记忆）。</p>
          <pre class="resource-code"><code id="devLiveMcpCode"></code></pre>
          <button type="button" class="resource-button" id="devCopyMcpBtn" style="margin:0;">复制 MCP JSON</button>
        </div>
      </div>
    `;

    document.getElementById('devTokenForm')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!window.AtlasOS?.createApiToken) return;
      const name = document.getElementById('devTokenNameInput')?.value.trim();
      const scopeRaw = document.getElementById('devTokenScopeSelect')?.value || 'read,write';
      const scopes = scopeRaw.split(',').filter(Boolean);
      const btn = document.getElementById('devCreateTokenBtn');
      if (btn) btn.disabled = true;
      try {
        const res = await window.AtlasOS.createApiToken(name, scopes);
        latestPlaintextToken = res?.plaintext_token || '';
        const box = document.getElementById('devSecretRevealBox');
        const code = document.getElementById('devPlaintextToken');
        if (box && code && latestPlaintextToken) {
          code.textContent = latestPlaintextToken;
          box.hidden = false;
        }
        document.getElementById('devTokenNameInput').value = '';
        setStatus(`已创建 API Token「${name}」（下方 cURL 与 MCP 配置已自动填入本次令牌）。`);
        await renderTokens();
      } catch (err) {
        setStatus(err?.message || '生成 Token 失败', true);
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    document.getElementById('devCopySecretBtn')?.addEventListener('click', async () => {
      if (!latestPlaintextToken) return;
      await navigator.clipboard.writeText(latestPlaintextToken).catch(() => {});
      setStatus('完整 Token 已复制到剪贴板。');
    });
    document.getElementById('devCopyCurlBtn')?.addEventListener('click', async () => {
      const txt = document.getElementById('devLiveCurlCode')?.textContent || '';
      await navigator.clipboard.writeText(txt).catch(() => {});
      setStatus('cURL 示例已复制。');
    });
    document.getElementById('devCopyMcpBtn')?.addEventListener('click', async () => {
      const txt = document.getElementById('devLiveMcpCode')?.textContent || '';
      await navigator.clipboard.writeText(txt).catch(() => {});
      setStatus('MCP 配置 JSON 已复制。');
    });

    document.getElementById('devRunTestBtn')?.addEventListener('click', async () => {
      const box = document.getElementById('devTestOutputBox');
      const code = document.getElementById('devTestOutputCode');
      const authHeader = latestPlaintextToken
        ? `Bearer ${latestPlaintextToken}`
        : null;
      try {
        let headerVal = authHeader;
        if (!headerVal && window.atlasSupabase?.auth) {
          const { data } = await window.atlasSupabase.auth.getSession();
          if (data?.session?.access_token) {
            headerVal = `Bearer ${data.session.access_token}`;
          }
        }
        if (!headerVal) {
          setStatus('请先登录或生成一个 Personal API Token。', true);
          return;
        }
        const testPath = document.getElementById('devTestEndpointSelect')?.value || '/tasks';
        const res = await fetch(`${API_BASE}${testPath}`, {
          method: 'GET',
          headers: { Authorization: headerVal }
        });
        const json = await res.json().catch(() => ({}));
        if (box && code) {
          code.textContent = `GET /v1${testPath} -> HTTP ${res.status}\n` + JSON.stringify(json, null, 2);
          box.hidden = false;
        }
        setStatus(`实测 GET /v1${testPath} 完成：HTTP ${res.status}`);
      } catch (err) {
        setStatus(err?.message || '在线实测请求失败', true);
      }
    });
  }

  function boot() {
    renderScaffold();
    renderCodeBlocks();
    window.setTimeout(renderTokens, 250);
    window.addEventListener('atlas:state-change', renderTokens);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window, document);
