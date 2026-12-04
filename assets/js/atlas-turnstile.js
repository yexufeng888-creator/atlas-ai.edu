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

    function loadTurnstileScript() {
        if (global.turnstile && typeof global.turnstile.render === 'function') {
            return Promise.resolve(global.turnstile);
        }
        if (scriptPromise) return scriptPromise;
        scriptPromise = new Promise((resolve, reject) => {
            const existing = document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]');
            if (existing) {
                existing.addEventListener('load', () => resolve(global.turnstile), { once: true });
                existing.addEventListener('error', () => reject(new Error('Cloudflare Turnstile 脚本加载失败')), { once: true });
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
                    reject(new Error('Cloudflare Turnstile 初始化失败'));
                }
            };
            script.onerror = () => {
                scriptPromise = null;
                reject(new Error('无法连接 Cloudflare Turnstile 验证服务，请检查网络设置'));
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

            const siteKey = getSiteKey();
            if (!siteKey) {
                const hint = opts.unconfiguredHint ||
                    '人机验证待启用：请在 assets/js/supabase-config.js 填写 Cloudflare Turnstile turnstileSiteKey。';
                renderNotice(container, hint, opts.requiredWhenMissing ? 'error' : 'info');
                return false;
            }

            renderNotice(container, '正在加载 Cloudflare Turnstile 人机验证…', 'info');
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
                    language: opts.language || 'zh-CN',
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
                const msg = error instanceof Error ? error.message : '人机验证组件加载失败';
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
