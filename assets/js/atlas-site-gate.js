/**
 * ATLAS Full-Site Human Verification Gate
 * Renders a frosted-glass Cloudflare Turnstile interstitial whenever a user
 * opens the site in a new browser session (or every page load when siteGateMode === 'always'),
 * verified server-side via POST /api/security/verify-turnstile.
 */
(function (global, document) {
    'use strict';

    const STORAGE_KEY = 'atlas_site_gate_pass_v1';
    const OVERLAY_ID = 'atlasSiteGateOverlay';
    const STYLE_ID = 'atlas-site-gate-styles';
    const PUBLIC_ACCESS_PAGES = new Set([
        '',
        'index.html',
        'index-en.html',
        'index-hk.html',
        'index-tw.html',
        'index-ja.html',
        'index-ko.html',
        'index-old-backup.html',
        'product.html',
        'benchmarks.html',
        'download.html',
        'pricing.html',
        'terms.html',
        'privacy-policy.html',
        'cookies.html',
        'copyright.html',
        'contact.html',
        'help-center.html',
        'team.html',
        'partners.html',
        'blog.html',
        'news.html',
        'careers.html',
        'changelog.html',
        'community.html',
        'developers.html',
        'api.html',
        'share.html',
        '404.html',
        // Auth and checkout pages already embed dedicated form/step-up Turnstile widgets directly inside the card.
        'login.html',
        'signup.html',
        'reset-password.html',
        'checkout.html',
    ]);

    const REGIONAL_LEGAL_RE = /^(privacy-policy|terms|cookies|copyright)(?:-(?:hk|tw|en|ja|ko))?\.html$/i;
    function isPublicAccessPage(page) {
        return PUBLIC_ACCESS_PAGES.has(page) || REGIONAL_LEGAL_RE.test(page);
    }

    const COPY = {
        'zh-cn': {
            kicker: 'ATLAS SECURITY GATE',
            title: '请先完成人机安全验证',
            subtitle: '为保护网站算力与账户接口免受自动化爬虫和恶意刷量侵扰，每次打开站点需通过一次快速验证。',
            statusChecking: '正在确认访问安全凭证…',
            statusVerifying: '正在连接服务端核验 Cloudflare Turnstile 凭证…',
            statusPassed: '安全验证已通过，正在进入 ATLAS…',
            statusMissingBackend: '服务端验证密钥（TURNSTILE_SECRET_KEY）尚未配置，请联系管理员在 Supabase Secrets 中完成设置。',
            statusFailed: '人机验证未通过或已过期，请重新验证。',
            previewHint: '当前为预览模式：填入 assets/js/supabase-config.js 中的 turnstileSiteKey 后将显示真实 Cloudflare 验证组件。',
            retry: '重新加载验证',
            previewUnlock: '关闭预览',
            footer: '由 Cloudflare Turnstile + Supabase Edge 联合验签保护',
        },
        'zh-hk': {
            kicker: 'ATLAS SECURITY GATE',
            title: '請先完成人機安全驗證',
            subtitle: '為保護網站算力與帳戶介面免受自動化爬蟲及惡意請求干擾，每次開啟受保護工作台需通過一次快速驗證。',
            statusChecking: '正在確認存取安全憑證…',
            statusVerifying: '正在連線至伺服器核驗 Cloudflare Turnstile 憑證…',
            statusPassed: '安全驗證已通過，正在進入 ATLAS…',
            statusMissingBackend: '伺服器端驗證密鑰（TURNSTILE_SECRET_KEY）尚未設定，請聯絡管理員在 Supabase Secrets 完成配置。',
            statusFailed: '人機驗證未通過或已過期，請重新驗證。',
            previewHint: '目前為預覽模式：填妥 assets/js/supabase-config.js 中的 turnstileSiteKey 後將顯示真實 Cloudflare 驗證元件。',
            retry: '重新載入驗證',
            previewUnlock: '關閉預覽',
            footer: '由 Cloudflare Turnstile + Supabase Edge 聯合驗簽保護',
        },
        'zh-tw': {
            kicker: 'ATLAS SECURITY GATE',
            title: '請先完成人機安全驗證',
            subtitle: '為保護網站算力與帳號介面免受自動化爬蟲及惡意請求干擾，每次開啟受保護工作台需通過一次快速驗證。',
            statusChecking: '正在確認存取安全憑證…',
            statusVerifying: '正在連線至伺服器核驗 Cloudflare Turnstile 憑證…',
            statusPassed: '安全驗證已通過，正在進入 ATLAS…',
            statusMissingBackend: '伺服器端驗證金鑰（TURNSTILE_SECRET_KEY）尚未設定，請聯絡管理員於 Supabase Secrets 完成配置。',
            statusFailed: '人機驗證未通過或已過期，請重新驗證。',
            previewHint: '目前為預覽模式：填妥 assets/js/supabase-config.js 中的 turnstileSiteKey 後將顯示真實 Cloudflare 驗證元件。',
            retry: '重新載入驗證',
            previewUnlock: '關閉預覽',
            footer: '由 Cloudflare Turnstile + Supabase Edge 聯合驗簽保護',
        },
        en: {
            kicker: 'ATLAS SECURITY GATE',
            title: 'Verify you are human',
            subtitle: 'To protect wwwatlasai.com from automated scraping and abuse, a quick security check is required when opening protected workspace tools.',
            statusChecking: 'Checking security session…',
            statusVerifying: 'Verifying Turnstile token with ATLAS Edge server…',
            statusPassed: 'Verification succeeded. Entering ATLAS…',
            statusMissingBackend: 'Server secret (TURNSTILE_SECRET_KEY) is not configured in Supabase Secrets yet.',
            statusFailed: 'Verification failed or expired. Please try again.',
            previewHint: 'Preview mode: set turnstileSiteKey in assets/js/supabase-config.js to render the live Cloudflare Turnstile widget.',
            retry: 'Reload Challenge',
            previewUnlock: 'Close Preview',
            footer: 'Protected by Cloudflare Turnstile & ATLAS Edge verification',
        },
        ja: {
            kicker: 'ATLAS SECURITY GATE',
            title: '人間によるアクセス確認',
            subtitle: '自動ボットや不正アクセスから wwwatlasai.com とワークスペース保護 API を守るため、簡易チェックを行います。',
            statusChecking: 'セキュリティセッションを確認中…',
            statusVerifying: 'ATLAS Edge サーバーで Turnstile トークンを検証中…',
            statusPassed: '認証が完了しました。ATLAS に移動します…',
            statusMissingBackend: 'サーバー秘密鍵（TURNSTILE_SECRET_KEY）が Supabase Secrets に未設定です。',
            statusFailed: '認証に失敗したか有効期限が切れました。もう一度お試しください。',
            previewHint: 'プレビューモード：assets/js/supabase-config.js に turnstileSiteKey を設定すると本番ウィジェットが表示されます。',
            retry: '認証を再読み込み',
            previewUnlock: 'プレビューを閉じる',
            footer: 'Cloudflare Turnstile & ATLAS Edge 署名検証により保護されています',
        },
        ko: {
            kicker: 'ATLAS SECURITY GATE',
            title: '사람 확인 보안 검증',
            subtitle: '자동화된 크롤링과 악성 요청으로부터 wwwatlasai.com과 워크스페이스를 보호하기 위해 간단한 확인이 필요합니다.',
            statusChecking: '보안 세션을 확인하는 중…',
            statusVerifying: 'ATLAS Edge 서버에서 Turnstile 토큰을 검증하는 중…',
            statusPassed: '보안 인증이 완료되었습니다. ATLAS로 이동합니다…',
            statusMissingBackend: '서버 시크릿(TURNSTILE_SECRET_KEY)이 Supabase Secrets에 아직 설정되지 않았습니다.',
            statusFailed: '인증에 실패했거나 만료되었습니다. 다시 시도해 주세요.',
            previewHint: '미리보기 모드: assets/js/supabase-config.js에 turnstileSiteKey를 입력하면 실제 Cloudflare 위젯이 표시됩니다.',
            retry: '인증 다시 불러오기',
            previewUnlock: '미리보기 닫기',
            footer: 'Cloudflare Turnstile & ATLAS Edge 서명 검증으로 보호됨',
        },
    };

    function getCopy() {
        const lang = (document.documentElement.lang || '').toLowerCase();
        if (lang.startsWith('zh-hk')) return COPY['zh-hk'];
        if (lang.startsWith('zh-tw')) return COPY['zh-tw'];
        if (lang.startsWith('ja')) return COPY.ja;
        if (lang.startsWith('ko')) return COPY.ko;
        if (lang.startsWith('en')) return COPY.en;
        return COPY['zh-cn'];
    }

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            body.atlas-gate-locked {
                overflow: hidden !important;
            }
            #${OVERLAY_ID} {
                position: fixed;
                inset: 0;
                z-index: 2147483000;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 1.25rem;
                background: rgba(242, 245, 251, 0.78);
                backdrop-filter: blur(26px) saturate(1.4);
                -webkit-backdrop-filter: blur(26px) saturate(1.4);
                transition: opacity 0.28s ease, visibility 0.28s ease;
            }
            #${OVERLAY_ID}.is-leaving {
                opacity: 0;
                visibility: hidden;
                pointer-events: none;
            }
            html[data-theme="dark"] #${OVERLAY_ID},
            body.dark-theme #${OVERLAY_ID} {
                background: rgba(6, 10, 20, 0.82);
            }
            .atlas-gate-card {
                width: 100%;
                max-width: 440px;
                border-radius: 24px;
                padding: 2rem 1.75rem 1.65rem;
                background: rgba(255, 255, 255, 0.92);
                border: 1px solid rgba(15, 23, 42, 0.1);
                box-shadow: 0 28px 80px rgba(15, 23, 42, 0.18);
                color: #0f172a;
                text-align: center;
                font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif;
            }
            html[data-theme="dark"] .atlas-gate-card,
            body.dark-theme .atlas-gate-card {
                background: rgba(15, 23, 42, 0.94);
                border-color: rgba(148, 184, 224, 0.24);
                box-shadow: 0 28px 90px rgba(0, 0, 0, 0.55);
                color: #f8fafc;
            }
            .atlas-gate-shield {
                width: 52px;
                height: 52px;
                margin: 0 auto 1rem;
                border-radius: 16px;
                display: flex;
                align-items: center;
                justify-content: center;
                background: linear-gradient(135deg, rgba(37, 99, 235, 0.14), rgba(6, 182, 212, 0.16));
                color: #2563eb;
            }
            html[data-theme="dark"] .atlas-gate-shield,
            body.dark-theme .atlas-gate-shield {
                color: #60a5fa;
            }
            .atlas-gate-kicker {
                font-size: 0.72rem;
                font-weight: 700;
                letter-spacing: 0.14em;
                color: #2563eb;
                margin-bottom: 0.4rem;
            }
            html[data-theme="dark"] .atlas-gate-kicker,
            body.dark-theme .atlas-gate-kicker {
                color: #60a5fa;
            }
            .atlas-gate-title {
                margin: 0 0 0.55rem;
                font-size: 1.45rem;
                font-weight: 750;
                letter-spacing: -0.02em;
            }
            .atlas-gate-subtitle {
                margin: 0 0 1.25rem;
                font-size: 0.9rem;
                line-height: 1.55;
                color: #475569;
            }
            html[data-theme="dark"] .atlas-gate-subtitle,
            body.dark-theme .atlas-gate-subtitle {
                color: #94a3b8;
            }
            .atlas-gate-slot {
                min-height: 68px;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 0.6rem;
                border-radius: 14px;
                border: 1px dashed rgba(148, 163, 184, 0.35);
                background: rgba(148, 163, 184, 0.06);
                margin-bottom: 1rem;
            }
            .atlas-gate-status {
                min-height: 1.35rem;
                margin: 0 0 0.75rem;
                font-size: 0.85rem;
                line-height: 1.5;
                color: #475569;
            }
            .atlas-gate-status[data-state="error"] {
                color: #b42318;
            }
            .atlas-gate-status[data-state="success"] {
                color: #059669;
            }
            html[data-theme="dark"] .atlas-gate-status {
                color: #cbd5e1;
            }
            html[data-theme="dark"] .atlas-gate-status[data-state="error"] {
                color: #fda29b;
            }
            .atlas-gate-retry {
                padding: 0.65rem 1.25rem;
                border-radius: 999px;
                border: 1px solid rgba(37, 99, 235, 0.3);
                background: rgba(37, 99, 235, 0.1);
                color: #2563eb;
                font-size: 0.875rem;
                font-weight: 650;
                cursor: pointer;
                margin-bottom: 0.85rem;
            }
            html[data-theme="dark"] .atlas-gate-retry,
            body.dark-theme .atlas-gate-retry {
                color: #93c5fd;
                background: rgba(59, 130, 246, 0.18);
            }
            .atlas-gate-footer {
                font-size: 0.75rem;
                color: #64748b;
            }
        `;
        document.head.appendChild(style);
    }

    function readStoredPass() {
        try {
            const raw = global.sessionStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed.gate_token !== 'string') return null;
            const parts = parsed.gate_token.split('.');
            if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
            const exp = Number(parsed.expires_at);
            const nowSec = Math.floor(Date.now() / 1000);
            if (!Number.isFinite(exp) || exp <= nowSec) {
                global.sessionStorage.removeItem(STORAGE_KEY);
                return null;
            }
            return parsed;
        } catch (_) {
            return null;
        }
    }

    function writeStoredPass(pass) {
        try {
            global.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
                gate_token: pass.gate_token,
                expires_at: pass.expires_at,
                issued_at: pass.issued_at,
            }));
        } catch (_) {}
    }

    function clearStoredPass() {
        try {
            global.sessionStorage.removeItem(STORAGE_KEY);
        } catch (_) {}
    }

    async function callSecurityEndpoint(path, payload) {
        const cfg = global.ATLAS_SUPABASE_CONFIG || {};
        if (!cfg.url || !cfg.publishableKey) {
            throw new Error('Supabase 配置缺失，无法完成服务端人机验签。');
        }
        const fnName = (global.ATLAS_AI_CONFIG && global.ATLAS_AI_CONFIG.apiFunctionName) || 'atlas-os-api';
        const endpoint = `${String(cfg.url).replace(/\/+$/, '')}/functions/v1/${fnName}`;
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                apikey: cfg.publishableKey,
            },
            body: JSON.stringify({
                method: 'POST',
                path,
                payload: payload || {},
            }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            const msg = typeof data?.error === 'string' ? data.error : `HTTP ${response.status}`;
            const err = new Error(msg);
            err.status = response.status;
            throw err;
        }
        return data;
    }

    function unlockOverlay(overlay) {
        document.body.classList.remove('atlas-gate-locked');
        if (!overlay) return;
        overlay.classList.add('is-leaving');
        global.setTimeout(() => {
            overlay.remove();
        }, 290);
    }

    function showGateOverlay({ previewOnly = false, mode = 'session' } = {}) {
        if (document.getElementById(OVERLAY_ID)) return;
        injectStyles();
        const t = getCopy();
        const turnstileApi = global.AtlasTurnstile;
        const controller = turnstileApi && typeof turnstileApi.createController === 'function'
            ? turnstileApi.createController()
            : null;

        const overlay = document.createElement('div');
        overlay.id = OVERLAY_ID;
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-labelledby', 'atlasGateTitle');
        overlay.innerHTML = `
            <div class="atlas-gate-card">
                <div class="atlas-gate-shield" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="28" height="28">
                        <path fill="currentColor" d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3zm-1 14.17l-3.59-3.58L8.83 11.17 11 13.34l4.59-4.59 1.41 1.41L11 16.17z"/>
                    </svg>
                </div>
                <div class="atlas-gate-kicker">${t.kicker}</div>
                <h2 class="atlas-gate-title" id="atlasGateTitle">${t.title}</h2>
                <p class="atlas-gate-subtitle">${t.subtitle}</p>
                <div class="atlas-gate-slot" id="atlasSiteGateWidget"></div>
                <p class="atlas-gate-status" id="atlasSiteGateStatus" role="status" aria-live="polite"></p>
                <button type="button" class="atlas-gate-retry" id="atlasSiteGateRetryBtn" hidden>${previewOnly ? t.previewUnlock : t.retry}</button>
                <div class="atlas-gate-footer">${t.footer}</div>
            </div>
        `;
        document.body.classList.add('atlas-gate-locked');
        document.body.appendChild(overlay);

        const widgetEl = overlay.querySelector('#atlasSiteGateWidget');
        const gateStatusEl = overlay.querySelector('#atlasSiteGateStatus');
        const retryBtn = overlay.querySelector('#atlasSiteGateRetryBtn');

        function setGateStatus(message, state = 'info') {
            if (!gateStatusEl) return;
            gateStatusEl.textContent = message;
            gateStatusEl.dataset.state = state;
        }

        if (previewOnly) {
            if (widgetEl) {
                widgetEl.textContent = t.previewHint;
            }
            if (retryBtn) {
                retryBtn.hidden = false;
                retryBtn.addEventListener('click', () => unlockOverlay(overlay));
            }
            return;
        }

        async function mountWidget() {
            if (!controller || !widgetEl) {
                setGateStatus(t.statusFailed, 'error');
                if (retryBtn) retryBtn.hidden = false;
                return;
            }
            setGateStatus(t.statusChecking, 'info');
            if (retryBtn) retryBtn.hidden = true;
            await controller.mount(widgetEl, {
                action: 'atlas_site_entry',
                requiredWhenMissing: true,
                async onToken(token) {
                    setGateStatus(t.statusVerifying, 'info');
                    try {
                        const result = await callSecurityEndpoint('/api/security/verify-turnstile', {
                            turnstile_token: token,
                            page: global.location.pathname || 'index.html',
                        });
                        if (!result?.verified || !result?.gate_token) {
                            throw new Error(t.statusFailed);
                        }
                        if (mode !== 'always') {
                            writeStoredPass(result);
                        }
                        setGateStatus(t.statusPassed, 'success');
                        unlockOverlay(overlay);
                    } catch (err) {
                        const msg = err?.status === 503
                            ? t.statusMissingBackend
                            : (err?.message || t.statusFailed);
                        setGateStatus(msg, 'error');
                        controller.reset();
                        if (retryBtn) retryBtn.hidden = false;
                    }
                },
                onExpired() {
                    setGateStatus(t.statusFailed, 'error');
                    if (retryBtn) retryBtn.hidden = false;
                },
                onError(msg) {
                    setGateStatus(`${t.statusFailed} (${msg})`, 'error');
                    if (retryBtn) retryBtn.hidden = false;
                },
            });
        }

        retryBtn?.addEventListener('click', () => {
            mountWidget();
        });
        mountWidget();
    }

    async function enforce() {
        if (global.location.protocol === 'file:') return;
        const page = (global.location.pathname.split('/').pop() || 'index.html').toLowerCase();
        if (/^(?:test|debug)-/.test(page)) return;

        const cfg = global.ATLAS_SUPABASE_CONFIG || {};
        if (cfg.siteGateEnabled === false) return;
        const includePublic = cfg.siteGateIncludePublicPages === true;
        const previewRequested = new URLSearchParams(global.location.search).get('preview_gate') === '1';
        if (!includePublic && isPublicAccessPage(page) && !previewRequested) return;

        const hasSiteKey = Boolean(global.AtlasTurnstile && global.AtlasTurnstile.isConfigured());
        if (!hasSiteKey) {
            if (previewRequested) {
                showGateOverlay({ previewOnly: true });
            }
            return;
        }

        const mode = cfg.siteGateMode === 'always' ? 'always' : 'session';
        if (mode === 'always') {
            clearStoredPass();
            showGateOverlay({ previewOnly: false, mode });
            return;
        }

        const existingPass = readStoredPass();
        if (!existingPass) {
            showGateOverlay({ previewOnly: false, mode });
            return;
        }

        // Strict verification against authoritative Edge HMAC secret.
        try {
            const check = await callSecurityEndpoint('/api/security/verify-gate-pass', {
                gate_token: existingPass.gate_token,
            });
            if (!check || check.valid !== true) {
                clearStoredPass();
                showGateOverlay({ previewOnly: false, mode });
            }
        } catch (err) {
            if (err && (err.status === 401 || err.status === 403)) {
                clearStoredPass();
                showGateOverlay({ previewOnly: false, mode });
            }
        }
    }

    global.AtlasSiteGate = Object.freeze({
        enforce,
        clearPass: clearStoredPass,
        getGateToken: () => {
            const pass = readStoredPass();
            return pass ? pass.gate_token : '';
        },
        showPreview: () => showGateOverlay({ previewOnly: true }),
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => { enforce(); });
    } else {
        enforce();
    }
})(window, document);
