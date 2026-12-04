/**
 * ATLAS Checkout Page Controller
 * Enforces:
 * 1. Valid Supabase user session (redirects cleanly back to checkout.html after login)
 * 2. Fresh step-up OTP authentication (verified via JWT `amr.otp` timestamp <= 600s)
 * 3. Cloudflare Turnstile token verification (validated server-side via siteverify)
 * 4. Authoritative checkout session creation via `atlas-os-api` -> Creem / Lemon Squeezy
 */
(function () {
    'use strict';

    const STEP_UP_MAX_AGE_SECONDS = 600;
    const CATALOG = {
        plus: { name: 'Plus', monthlyCNY: '¥29', annualCNY: '¥298', monthlyUSD: '$4.99', annualUSD: '$49.99', meta: '8M Tokens / 月 · 最高 Extra · 解锁 Work 与语音/OCR' },
        pro: { name: 'Pro', monthlyCNY: '¥79', annualCNY: '¥798', monthlyUSD: '$11.99', annualUSD: '$119.99', meta: '30M Tokens / 月 · 最高 Ultra · 自动化简报与连接器' },
        pro_plus: { name: 'Pro+', monthlyCNY: '¥169', annualCNY: '¥1,698', monthlyUSD: '$24.99', annualUSD: '$249.99', meta: '100M Tokens / 月 · 最高 Ultra · 100,000 知识星图容量' },
        max: { name: 'Max', monthlyCNY: '¥499', annualCNY: '¥4,998', monthlyUSD: '$69.99', annualUSD: '$699.99', meta: '300M Tokens / 月 · 最高 Max · 多维红队研判与 Orvynt 1M' },
        ultra: { name: 'Ultra', monthlyCNY: '¥1,099', annualCNY: '¥10,988', monthlyUSD: '$159.99', annualUSD: '$1,599.99', meta: '1,000M Tokens / 月 · VIP 独占通道与 1v1 顾问' },
    };

    const statusEl = document.getElementById('checkoutStatus');
    const tierSelect = document.getElementById('checkoutTierSelect');
    const billingSelect = document.getElementById('checkoutBillingSelect');
    const currencySelect = document.getElementById('checkoutCurrencySelect');
    const providerSelect = document.getElementById('checkoutProviderSelect');
    const summaryHeading = document.getElementById('summaryTierHeading');
    const summaryPriceTag = document.getElementById('summaryPriceTag');
    const summaryMeta = document.getElementById('summaryEntitlementMeta');

    const step1Badge = document.getElementById('step1Badge');
    const step1Desc = document.getElementById('step1Desc');
    const step1Actions = document.getElementById('step1Actions');
    const loginLink = document.getElementById('checkoutLoginLink');
    const signupLink = document.getElementById('checkoutSignupLink');

    const step2Badge = document.getElementById('step2Badge');
    const step2Desc = document.getElementById('step2Desc');
    const step2FormBox = document.getElementById('step2FormBox');
    const sendStepUpOtpBtn = document.getElementById('sendStepUpOtpBtn');
    const stepUpVerifyGroup = document.getElementById('stepUpVerifyGroup');
    const stepUpOtpInput = document.getElementById('stepUpOtpInput');
    const verifyStepUpOtpBtn = document.getElementById('verifyStepUpOtpBtn');

    const step3Badge = document.getElementById('step3Badge');
    const turnstileContainer = document.getElementById('checkoutTurnstileWidget');
    const consentCheckbox = document.getElementById('checkoutConsent');
    const submitCheckoutBtn = document.getElementById('submitCheckoutBtn');

    const orderReturnPanel = document.getElementById('orderReturnPanel');
    const orderStatusBadge = document.getElementById('orderStatusBadge');
    const orderStatusDetail = document.getElementById('orderStatusDetail');
    const refreshOrderStatusBtn = document.getElementById('refreshOrderStatusBtn');

    const config = window.ATLAS_SUPABASE_CONFIG;
    const sdk = window.supabase;
    const turnstileApi = window.AtlasTurnstile;

    let supabaseClient = null;
    let currentSession = null;
    let resendTimer = null;
    let resendCooldown = 0;

    function showStatus(message, state = 'info') {
        if (!statusEl) return;
        statusEl.textContent = message;
        statusEl.dataset.state = state;
    }

    function setBusy(btn, busy, text) {
        if (!btn) return;
        btn.disabled = busy;
        btn.classList.toggle('loading', busy);
        if (text) {
            const span = btn.querySelector('span');
            if (span) span.textContent = text;
            else btn.textContent = text;
        }
    }

    function decodeJwtPayload(token) {
        if (!token || typeof token !== 'string') return null;
        const parts = token.split('.');
        if (parts.length !== 3) return null;
        try {
            const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
            const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
            const raw = decodeURIComponent(
                atob(padded)
                    .split('')
                    .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                    .join('')
            );
            return JSON.parse(raw);
        } catch (_) {
            return null;
        }
    }

    function getStepUpOtpRemainingSeconds(session) {
        if (!session?.access_token) return 0;
        const payload = decodeJwtPayload(session.access_token);
        const amr = Array.isArray(payload?.amr) ? payload.amr : [];
        const otpEntry = amr.find((item) => item && item.method === 'otp' && Number.isFinite(Number(item.timestamp)));
        if (!otpEntry) return 0;
        const nowSec = Math.floor(Date.now() / 1000);
        const age = nowSec - Number(otpEntry.timestamp);
        if (age < -30 || age > STEP_UP_MAX_AGE_SECONDS) return 0;
        return Math.max(1, STEP_UP_MAX_AGE_SECONDS - Math.max(0, age));
    }

    function getSelectedPlanState() {
        const tier = CATALOG[tierSelect.value] ? tierSelect.value : 'pro';
        const billing = billingSelect.value === 'annual' ? 'annual' : 'monthly';
        const currency = currencySelect.value === 'usd' ? 'usd' : 'cny';
        const provider = providerSelect.value === 'lemonsqueezy' ? 'lemonsqueezy' : 'creem';
        return { tier, billing, currency, provider };
    }

    function updateSummary() {
        const { tier, billing, currency } = getSelectedPlanState();
        const spec = CATALOG[tier];
        const price = billing === 'annual'
            ? (currency === 'usd' ? spec.annualUSD : spec.annualCNY)
            : (currency === 'usd' ? spec.monthlyUSD : spec.monthlyCNY);
        const suffix = billing === 'annual' ? ' / 年' : ' / 月';
        summaryHeading.textContent = `ATLAS ${spec.name}`;
        summaryPriceTag.textContent = `${price}${suffix}`;
        summaryMeta.textContent = spec.meta;
        updateAuthLinks();
    }

    function currentCheckoutRelativeUrl() {
        const { tier, billing, currency, provider } = getSelectedPlanState();
        const params = new URLSearchParams({ tier, billing, currency, provider });
        return `checkout.html?${params.toString()}`;
    }

    function updateAuthLinks() {
        const encoded = encodeURIComponent(currentCheckoutRelativeUrl());
        if (loginLink) loginLink.href = `login.html?redirect=${encoded}`;
        if (signupLink) signupLink.href = `signup.html?redirect=${encoded}`;
    }

    function applyInitialQueryParams() {
        const params = new URLSearchParams(window.location.search);
        const tier = params.get('tier');
        const billing = params.get('billing');
        const currency = params.get('currency');
        const provider = params.get('provider') || config?.billingProvider;
        if (tier && CATALOG[tier]) tierSelect.value = tier;
        if (billing === 'annual' || billing === 'monthly') billingSelect.value = billing;
        if (currency === 'usd' || currency === 'cny') currencySelect.value = currency;
        if (provider === 'lemonsqueezy' || provider === 'creem') providerSelect.value = provider;
        updateSummary();
    }

    async function invokeBillingApi(method, path, payload) {
        if (!supabaseClient) throw new Error('Supabase 客户端未初始化。');
        const functionName = window.ATLAS_AI_CONFIG?.apiFunctionName || 'atlas-os-api';
        const { data, error } = await supabaseClient.functions.invoke(functionName, {
            body: { method, path, payload: payload || {} }
        });
        if (error) {
            let msg = error.message || '请求失败，请稍后重试。';
            if (typeof error.context?.clone === 'function') {
                try {
                    const parsed = await error.context.clone().json();
                    if (typeof parsed?.error === 'string') msg = parsed.error;
                    else if (typeof parsed?.message === 'string') msg = parsed.message;
                } catch (_) {}
            }
            throw new Error(msg);
        }
        if (data && typeof data.error === 'string') {
            throw new Error(data.error);
        }
        return data;
    }

    function renderSessionSteps() {
        if (!currentSession?.user) {
            step1Badge.textContent = '未登录';
            step1Badge.dataset.state = 'warning';
            step1Desc.textContent = '请先登录 ATLAS 账户后再继续二次认证与订阅支付。';
            step1Actions.hidden = false;

            step2Badge.textContent = '等待登录';
            step2Badge.dataset.state = '';
            step2FormBox.hidden = true;
            submitCheckoutBtn.disabled = true;
            return;
        }

        const user = currentSession.user;
        const contactLabel = user.email || user.phone || user.id;
        step1Badge.textContent = '已登录';
        step1Badge.dataset.state = 'verified';
        step1Desc.textContent = `当前支付账户：${contactLabel}`;
        step1Actions.hidden = true;

        const otpRemaining = getStepUpOtpRemainingSeconds(currentSession);
        if (otpRemaining > 0) {
            const mins = Math.ceil(otpRemaining / 60);
            step2Badge.textContent = `已核验（约 ${mins} 分钟有效）`;
            step2Badge.dataset.state = 'verified';
            step2Desc.textContent = '已确认当前会话包含 10 分钟内的 OTP 二次安全验证凭证，可直接进行下方 Turnstile 人机验证并提交支付。';
            step2FormBox.hidden = true;
        } else {
            step2Badge.textContent = '待二次验证';
            step2Badge.dataset.state = 'warning';
            const channelText = user.email
                ? `向账户邮箱 ${user.email} 发送 6 位安全验证码`
                : `向绑定手机 ${user.phone} 发送 6 位短信验证码`;
            step2Desc.textContent = `请点击下方按钮${channelText}，完成支付前高安全二次身份确认（需要先通过下方 Turnstile 人机校验）。`;
            step2FormBox.hidden = false;
        }

        refreshTurnstileStepBadge();
        submitCheckoutBtn.disabled = false;
    }

    function refreshTurnstileStepBadge() {
        if (!turnstileApi || !turnstileApi.isConfigured()) {
            step3Badge.textContent = '待配置 Site Key';
            step3Badge.dataset.state = 'warning';
            return;
        }
        if (turnstileApi.getToken()) {
            step3Badge.textContent = '人机校验通过';
            step3Badge.dataset.state = 'verified';
        } else {
            step3Badge.textContent = '等待人机验证';
            step3Badge.dataset.state = '';
        }
    }

    function startResendCooldown() {
        window.clearInterval(resendTimer);
        resendCooldown = 60;
        sendStepUpOtpBtn.disabled = true;
        sendStepUpOtpBtn.textContent = `重新发送验证码 (${resendCooldown}s)`;
        resendTimer = window.setInterval(() => {
            resendCooldown -= 1;
            if (resendCooldown <= 0) {
                window.clearInterval(resendTimer);
                resendCooldown = 0;
                sendStepUpOtpBtn.disabled = false;
                sendStepUpOtpBtn.textContent = '重新发送 6 位安全验证码';
                return;
            }
            sendStepUpOtpBtn.textContent = `重新发送验证码 (${resendCooldown}s)`;
        }, 1000);
    }

    async function handleSendStepUpOtp() {
        if (!currentSession?.user) return;
        if (!turnstileApi || !turnstileApi.isConfigured()) {
            showStatus('请先配置 Cloudflare Turnstile Site Key（assets/js/supabase-config.js），才可发送支付二次验证码。', 'error');
            return;
        }
        const captchaToken = turnstileApi.getToken();
        if (!captchaToken) {
            showStatus('请先完成下方 Cloudflare Turnstile 人机校验，再发送二次验证码。', 'error');
            turnstileContainer?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }

        const user = currentSession.user;
        const isEmail = Boolean(user.email);
        if (!isEmail && !user.phone) {
            showStatus('当前账户未绑定邮箱或手机号，无法接收二次验证码。', 'error');
            return;
        }

        setBusy(sendStepUpOtpBtn, true, '正在发送…');
        let startedCooldown = false;
        try {
            const payload = isEmail
                ? { email: user.email, options: { shouldCreateUser: false, captchaToken } }
                : { phone: user.phone, options: { shouldCreateUser: false, captchaToken } };
            const { error } = await supabaseClient.auth.signInWithOtp(payload);
            if (error) throw error;
            stepUpVerifyGroup.hidden = false;
            stepUpOtpInput.focus();
            showStatus(
                isEmail
                    ? `6 位二次验证码已发送至 ${user.email}，输入确认后请再次刷新下方人机验证即可发起支付。`
                    : `6 位短信验证码已发送至 ${user.phone}，输入确认后请再次刷新下方人机验证即可发起支付。`,
                'success'
            );
            startedCooldown = true;
            startResendCooldown();
        } catch (err) {
            showStatus(err?.message || '验证码发送失败，请稍后重试。', 'error');
        } finally {
            turnstileApi.reset();
            refreshTurnstileStepBadge();
            if (!startedCooldown) {
                setBusy(sendStepUpOtpBtn, false, '向当前账户发送 6 位安全验证码');
            } else {
                sendStepUpOtpBtn.classList.remove('loading');
            }
        }
    }

    async function handleVerifyStepUpOtp() {
        if (!currentSession?.user) return;
        const code = stepUpOtpInput.value.trim();
        if (!/^\d{6,8}$/.test(code)) {
            showStatus('请输入收到的 6 至 8 位数字验证码。', 'error');
            stepUpOtpInput.focus();
            return;
        }

        const user = currentSession.user;
        setBusy(verifyStepUpOtpBtn, true, '核验中…');
        try {
            const verifyArgs = user.email
                ? { email: user.email, token: code, type: 'email' }
                : { phone: user.phone, token: code, type: 'sms' };
            const { data, error } = await supabaseClient.auth.verifyOtp(verifyArgs);
            if (error) throw error;
            if (data?.session) currentSession = data.session;
            else {
                const refreshed = await supabaseClient.auth.getSession();
                currentSession = refreshed.data?.session || currentSession;
            }
            stepUpOtpInput.value = '';
            stepUpVerifyGroup.hidden = true;
            showStatus('二次 OTP 核验通过！请完成下方 Turnstile 人机校验后点击「前往安全支付」。', 'success');
            renderSessionSteps();
        } catch (err) {
            showStatus(err?.message || '验证码无效或已过期，请重新获取。', 'error');
        } finally {
            setBusy(verifyStepUpOtpBtn, false, '核验二次验证码');
        }
    }

    function isTrustedExternalCheckoutUrl(rawUrl) {
        try {
            const parsed = new URL(rawUrl);
            if (parsed.protocol !== 'https:') return false;
            const host = parsed.hostname.toLowerCase();
            return host.endsWith('.creem.io') || host === 'creem.io' ||
                host.endsWith('.lemonsqueezy.com') || host === 'lemonsqueezy.com';
        } catch (_) {
            return false;
        }
    }

    async function handleSubmitCheckout() {
        if (!currentSession?.user) {
            showStatus('请先登录您的 ATLAS 账户。', 'error');
            return;
        }
        if (getStepUpOtpRemainingSeconds(currentSession) <= 0) {
            showStatus('请先完成第 2 步「支付前 OTP 二次验证」。', 'error');
            step2FormBox?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }
        if (!turnstileApi || !turnstileApi.isConfigured()) {
            showStatus('支付结账页需要配置 Cloudflare Turnstile（assets/js/supabase-config.js 中的 turnstileSiteKey 与 Supabase 密钥 TURNSTILE_SECRET_KEY）。', 'error');
            return;
        }
        const turnstileToken = turnstileApi.getToken();
        if (!turnstileToken) {
            showStatus('请先完成第 3 步 Cloudflare Turnstile 人机验证。', 'error');
            turnstileContainer?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }
        if (!consentCheckbox.checked) {
            showStatus('请先阅读并勾选付费订阅条款与隐私政策确认框。', 'error');
            consentCheckbox.focus();
            return;
        }

        const { tier, billing, currency, provider } = getSelectedPlanState();
        setBusy(submitCheckoutBtn, true, '正在核验双重身份并创建加密订单…');
        try {
            const successUrl = new URL('checkout.html', window.location.href);
            successUrl.searchParams.set('tier', tier);
            successUrl.searchParams.set('billing', billing);
            successUrl.searchParams.set('provider', provider);
            successUrl.searchParams.set('payment_return', '1');

            const result = await invokeBillingApi('POST', '/api/billing/checkout', {
                tier_id: tier,
                billing_cycle: billing,
                currency,
                provider,
                turnstile_token: turnstileToken,
                success_url: successUrl.href
            });

            if (!result?.checkout_url || !isTrustedExternalCheckoutUrl(result.checkout_url)) {
                throw new Error('后端返回的支付收银台域名未通过安全白名单校验。');
            }

            showStatus('双重认证与风控核验全部通过，正在跳转至加密收银台…', 'success');
            window.location.assign(result.checkout_url);
        } catch (err) {
            showStatus(err?.message || '创建结账订单失败，请检查二次验证与后端支付配置。', 'error');
        } finally {
            turnstileApi.reset();
            refreshTurnstileStepBadge();
            setBusy(submitCheckoutBtn, false, '完成双重认证并前往安全支付');
        }
    }

    async function checkReturnedOrderStatus(orderId) {
        if (!orderId || !currentSession) return;
        orderReturnPanel.hidden = false;
        orderStatusBadge.textContent = '查询中…';
        orderStatusBadge.dataset.state = '';
        try {
            const data = await invokeBillingApi('GET', `/api/billing/order?id=${encodeURIComponent(orderId)}`);
            const status = data?.order?.status || 'pending';
            const tierName = data?.order?.tier_id ? `ATLAS ${data.order.tier_id.toUpperCase()}` : '';
            if (status === 'paid') {
                orderStatusBadge.textContent = '已支付并生效';
                orderStatusBadge.dataset.state = 'verified';
                orderStatusDetail.textContent = `订单 ${orderId} 已通过支付网关 Webhook 签名校验入库，${tierName} 会员权益已实时激活！`;
                showStatus(`支付核验成功，${tierName} 权益已开通！`, 'success');
            } else if (status === 'failed' || status === 'canceled' || status === 'refunded') {
                orderStatusBadge.textContent = status;
                orderStatusBadge.dataset.state = 'warning';
                orderStatusDetail.textContent = `订单 ${orderId} 当前状态为 ${status}。如需重新购买请在下方重新发起。`;
            } else {
                orderStatusBadge.textContent = '等待 Webhook 确认';
                orderStatusBadge.dataset.state = 'warning';
                orderStatusDetail.textContent = `订单 ${orderId} 正在等待支付网关签名回调（通常 2~10 秒），点击右侧按钮可刷新后端权威状态。`;
            }
        } catch (err) {
            orderStatusBadge.textContent = '查询失败';
            orderStatusBadge.dataset.state = 'warning';
            orderStatusDetail.textContent = err?.message || '无法查询订单状态，请稍后再试。';
        }
    }

    async function init() {
        applyInitialQueryParams();
        [tierSelect, billingSelect, currencySelect, providerSelect].forEach((el) => {
            el?.addEventListener('change', updateSummary);
        });

        if (!sdk || typeof sdk.createClient !== 'function' || !config?.url || !config?.publishableKey) {
            showStatus('Supabase 客户端配置不可用，无法进行认证结账。', 'error');
            submitCheckoutBtn.disabled = true;
            return;
        }

        supabaseClient = sdk.createClient(config.url, config.publishableKey, {
            auth: { autoRefreshToken: true, detectSessionInUrl: true, persistSession: true }
        });

        if (turnstileApi && turnstileContainer) {
            await turnstileApi.mount(turnstileContainer, {
                action: 'atlas_checkout',
                requiredWhenMissing: true,
                unconfiguredHint: '支付人机校验尚未开启：请在 assets/js/supabase-config.js 填写 Cloudflare Turnstile turnstileSiteKey，并在 Supabase Secrets 配置 TURNSTILE_SECRET_KEY。',
                onToken() { refreshTurnstileStepBadge(); },
                onExpired() { refreshTurnstileStepBadge(); },
                onError(msg) {
                    refreshTurnstileStepBadge();
                    showStatus(`Turnstile 加载异常：${msg}`, 'error');
                }
            });
        }

        const { data, error } = await supabaseClient.auth.getSession();
        if (error) {
            showStatus(error.message || '读取登录状态失败，请刷新重试。', 'error');
        }
        currentSession = data?.session || null;
        renderSessionSteps();

        if (currentSession) {
            try {
                const statusRes = await invokeBillingApi('GET', '/api/billing/status');
                if (statusRes?.provider === 'lemonsqueezy' || statusRes?.provider === 'creem') {
                    if (!new URLSearchParams(window.location.search).has('provider')) {
                        providerSelect.value = statusRes.provider;
                        updateSummary();
                    }
                }
                if (statusRes?.entitlement?.status === 'active') {
                    step1Desc.textContent += ` · 当前活跃等级：${String(statusRes.entitlement.tier_id || 'free').toUpperCase()}`;
                }
            } catch (_) {}

            const returnedOrderId = new URLSearchParams(window.location.search).get('order_id');
            if (returnedOrderId) {
                checkReturnedOrderStatus(returnedOrderId);
            }
        }

        sendStepUpOtpBtn?.addEventListener('click', handleSendStepUpOtp);
        verifyStepUpOtpBtn?.addEventListener('click', handleVerifyStepUpOtp);
        submitCheckoutBtn?.addEventListener('click', handleSubmitCheckout);
        refreshOrderStatusBtn?.addEventListener('click', () => {
            const oid = new URLSearchParams(window.location.search).get('order_id');
            if (oid) checkReturnedOrderStatus(oid);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
