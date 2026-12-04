/**
 * ATLAS Cloudflare Turnstile Helper
 * Supports multiple independent Turnstile widget instances (site gate + auth forms + checkout).
 */
(function (global) {
    'use strict';

    const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    let scriptPromise = null;

    function getSiteKey() {
        const cfg = global.ATLAS_SUPABASE_CONFIG || {};
        const key = typeof cfg.turnstileSiteKey === 'string' ? cfg.turnstileSiteKey.trim() : '';
        if (!key || key === 'YOUR_TURNSTILE_SITE_KEY') return '';
        return key;
    }

    function isConfigured() {
        return getSiteKey().length > 0;
    }

    function resolveTheme() {
        const htmlTheme = document.documentElement.getAttribute('data-theme');
        if (htmlTheme === 'dark' || htmlTheme === 'light') return htmlTheme;
        if (document.body?.classList.contains('dark-theme')) return 'dark';
        return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light';
    }

    function resolveTurnstileLocale() {
        const raw = (document.documentElement.lang || 'zh-CN').toLowerCase();
        if (raw.startsWith('zh-hk') || raw.startsWith('zh-tw')) return 'zh-TW';
        if (raw.startsWith('ja')) return 'ja';
        if (raw.startsWith('ko')) return 'ko';
        if (raw.startsWith('en')) return 'en';
        return 'zh-CN';
    }

    function getTurnstileCopy() {
        const raw = (document.documentElement.lang || 'zh-CN').toLowerCase();
        if (raw.startsWith('zh-hk')) {
            return {
                loading: '正在載入 Cloudflare Turnstile 人機驗證…',
                missing: '人機驗證待啟用：請在 assets/js/supabase-config.js 填寫 Cloudflare Turnstile turnstileSiteKey。',
                loadErr: '無法連線 Cloudflare Turnstile 驗證服務，請檢查網絡設定',
                widgetErr: '人機驗證元件載入失敗'
            };
        }
        if (raw.startsWith('zh-tw')) {
            return {
                loading: '正在載入 Cloudflare Turnstile 人機驗證…',
                missing: '人機驗證待啟用：請在 assets/js/supabase-config.js 填寫 Cloudflare Turnstile turnstileSiteKey。',
                loadErr: '無法連線 Cloudflare Turnstile 驗證服務，請檢查網路設定',
                widgetErr: '人機驗證元件載入失敗'
            };
        }
        if (raw.startsWith('ja')) {
            return {
                loading: 'Cloudflare Turnstile を読み込み中…',
                missing: '人間認証が未設定です。assets/js/supabase-config.js に turnstileSiteKey を設定してください。',
                loadErr: 'Cloudflare Turnstile サービスに接続できませんでした',
                widgetErr: '認証ウィジェットの読み込みに失敗しました'
            };
        }
        if (raw.startsWith('ko')) {
            return {
                loading: 'Cloudflare Turnstile 불러오는 중…',
                missing: '보안 인증이 비활성 상태입니다. assets/js/supabase-config.js에 turnstileSiteKey를 설정하세요.',
                loadErr: 'Cloudflare Turnstile 인증 서비스에 연결할 수 없습니다',
                widgetErr: '보안 인증 위젯을 불러오지 못했습니다'
            };
        }
        if (raw.startsWith('en')) {
            return {
                loading: 'Loading Cloudflare Turnstile security check…',
                missing: 'Human verification not enabled: configure turnstileSiteKey in assets/js/supabase-config.js.',
                loadErr: 'Unable to reach Cloudflare Turnstile service. Check your connection.',
                widgetErr: 'Failed to load Turnstile verification widget'
            };
        }
        return {
            loading: '正在加载 Cloudflare Turnstile 人机验证…',
            missing: '人机验证待启用：请在 assets/js/supabase-config.js 填写 Cloudflare Turnstile turnstileSiteKey。',
            loadErr: '无法连接 Cloudflare Turnstile 验证服务，请检查网络设置',
            widgetErr: '人机验证组件加载失败'
        };
    }

    function loadTurnstileScript() {
        const tsCopy = getTurnstileCopy();
        if (global.turnstile && typeof global.turnstile.render === 'function') {
            return Promise.resolve(global.turnstile);
        }
        if (scriptPromise) return scriptPromise;
        scriptPromise = new Promise((resolve, reject) => {
            const existing = document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]');
            if (existing) {
                existing.addEventListener('load', () => resolve(global.turnstile), { once: true });
                existing.addEventListener('error', () => reject(new Error(tsCopy.loadErr)), { once: true });
                return;
            }
            const script = document.createElement('script');
            script.src = TURNSTILE_SCRIPT_SRC;
            script.async = true;
            script.defer = true;
            script.onload = () => {
                if (global.turnstile && typeof global.turnstile.render === 'function') {
                    resolve(global.turnstile);
                } else {
                    reject(new Error(tsCopy.widgetErr));
                }
            };
            script.onerror = () => {
                scriptPromise = null;
                reject(new Error(tsCopy.loadErr));
            };
            document.head.appendChild(script);
        });
        return scriptPromise;
    }

    function renderNotice(container, message, state = 'info') {
        container.innerHTML = '';
        const box = document.createElement('div');
        box.className = 'turnstile-notice';
        box.dataset.state = state;
        box.textContent = message;
        container.appendChild(box);
    }

    function createController() {
        let activeToken = '';
        let activeWidgetId = null;
        let callbacks = {};

        function getToken() {
            return activeToken;
        }

        function reset() {
            activeToken = '';
            if (activeWidgetId !== null && global.turnstile && typeof global.turnstile.reset === 'function') {
                try {
                    global.turnstile.reset(activeWidgetId);
                } catch (_) {}
            }
            if (typeof callbacks.onExpired === 'function') {
                callbacks.onExpired();
            }
        }

        async function mount(container, opts = {}) {
            if (!container) return false;
            callbacks = opts || {};
            activeToken = '';
            const tsCopy = getTurnstileCopy();

            const siteKey = getSiteKey();
            if (!siteKey) {
                const hint = opts.unconfiguredHint || tsCopy.missing;
                renderNotice(container, hint, opts.requiredWhenMissing ? 'error' : 'info');
                return false;
            }

            renderNotice(container, tsCopy.loading, 'info');
            try {
                const ts = await loadTurnstileScript();
                if (activeWidgetId !== null && typeof ts.remove === 'function') {
                    try { ts.remove(activeWidgetId); } catch (_) {}
                    activeWidgetId = null;
                }
                container.innerHTML = '';
                activeWidgetId = ts.render(container, {
                    sitekey: siteKey,
                    theme: opts.theme || resolveTheme(),
                    language: opts.language || resolveTurnstileLocale(),
                    action: opts.action || 'atlas_auth',
                    callback(token) {
                        activeToken = token || '';
                        if (typeof callbacks.onToken === 'function') {
                            callbacks.onToken(activeToken);
                        }
                    },
                    'expired-callback'() {
                        activeToken = '';
                        if (typeof callbacks.onExpired === 'function') {
                            callbacks.onExpired();
                        }
                    },
                    'error-callback'(errCode) {
                        activeToken = '';
                        if (typeof callbacks.onError === 'function') {
                            callbacks.onError(errCode || 'turnstile_error');
                        }
                    }
                });
                return true;
            } catch (error) {
                const msg = error instanceof Error ? error.message : tsCopy.widgetErr;
                renderNotice(container, msg, 'error');
                if (typeof callbacks.onError === 'function') {
                    callbacks.onError(msg);
                }
                return false;
            }
        }

        return Object.freeze({
            getSiteKey,
            isConfigured,
            mount,
            getToken,
            reset,
        });
    }

    const defaultController = createController();

    global.AtlasTurnstile = Object.freeze({
        getSiteKey,
        isConfigured,
        createController,
        mount: defaultController.mount,
        getToken: defaultController.getToken,
        reset: defaultController.reset,
    });
})(window);
