/**
 * Authoritative Billing, Cloudflare Turnstile & Step-Up OTP Verification Engine.
 * Works identically inside Deno Edge Functions (`atlas-os-api` / `billing-webhook`)
 * and Node.js unit tests via injected `fetchFn` / `getEnv`.
 */

export const STEP_UP_OTP_MAX_AGE_SECONDS = 600;
export const ALLOWED_CHECKOUT_ORIGINS = new Set([
    'https://wwwatlasai.com',
    'http://localhost:8000',
    'http://127.0.0.1:8000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
]);

export const BILLING_PLANS = Object.freeze({
    plus: Object.freeze({
        id: 'plus',
        name: 'Plus',
        monthly: Object.freeze({ cny: 2900, usd: 499 }),
        annual: Object.freeze({ cny: 29800, usd: 4999 }),
    }),
    pro: Object.freeze({
        id: 'pro',
        name: 'Pro',
        monthly: Object.freeze({ cny: 7900, usd: 1199 }),
        annual: Object.freeze({ cny: 79800, usd: 11999 }),
    }),
    pro_plus: Object.freeze({
        id: 'pro_plus',
        name: 'Pro+',
        monthly: Object.freeze({ cny: 16900, usd: 2499 }),
        annual: Object.freeze({ cny: 169800, usd: 24999 }),
    }),
    max: Object.freeze({
        id: 'max',
        name: 'Max',
        monthly: Object.freeze({ cny: 49900, usd: 6999 }),
        annual: Object.freeze({ cny: 499800, usd: 69999 }),
    }),
    ultra: Object.freeze({
        id: 'ultra',
        name: 'Ultra',
        monthly: Object.freeze({ cny: 109900, usd: 15999 }),
        annual: Object.freeze({ cny: 1098800, usd: 159999 }),
    }),
});

export class BillingError extends Error {
    constructor(status, message, details = null) {
        super(message);
        this.status = status;
        this.details = details;
    }
}

/**
 * Decode payload claims from a JWT that has ALREADY been verified by Supabase Auth.
 * Never call this on an unverified token to bypass signature checks.
 */
export function decodeVerifiedJwtClaims(token) {
    if (typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
        const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
        const binary = atob(padded);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
            bytes[i] = binary.charCodeAt(i);
        }
        return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
        return null;
    }
}

export function verifyStepUpOtpClaim(session, { maxAgeSeconds = STEP_UP_OTP_MAX_AGE_SECONDS, nowSec = Math.floor(Date.now() / 1000) } = {}) {
    const amrList = Array.isArray(session?.amr) ? session.amr : [];
    const otpEntry = amrList.find((entry) => entry && entry.method === 'otp' && Number.isFinite(Number(entry.timestamp)));
    if (!otpEntry) {
        throw new BillingError(403, '发起支付前必须先完成邮箱或短信 OTP 二次验证。', { code: 'step_up_required' });
    }
    const verifiedAtSec = Number(otpEntry.timestamp);
    const ageSec = nowSec - verifiedAtSec;
    if (ageSec < -30 || ageSec > maxAgeSeconds) {
        throw new BillingError(403, 'OTP 二次验证凭证已超过 10 分钟有效期，请重新获取验证码确认。', { code: 'step_up_expired' });
    }
    return new Date(verifiedAtSec * 1000).toISOString();
}

export function verifyAdminStepUpClaim(session, { maxAgeSeconds = STEP_UP_OTP_MAX_AGE_SECONDS, nowSec = Math.floor(Date.now() / 1000) } = {}) {
    const amrList = Array.isArray(session?.amr) ? session.amr : [];
    const candidates = amrList
        .filter((entry) => entry && (entry.method === 'totp' || entry.method === 'otp') && Number.isFinite(Number(entry.timestamp)))
        .sort((a, b) => Number(b.timestamp) - Number(a.timestamp));
    const entry = candidates[0];
    if (!entry) {
        throw new BillingError(403, '执行退款或终态审批前必须先完成邮箱 OTP 或 Authenticator TOTP 二次验证。', {
            code: 'admin_step_up_required',
        });
    }
    const verifiedAtSec = Number(entry.timestamp);
    const ageSec = nowSec - verifiedAtSec;
    if (ageSec < -30 || ageSec > maxAgeSeconds) {
        throw new BillingError(403, '管理员二次验证凭证已超过 10 分钟有效期，请重新完成 OTP/TOTP 验证。', {
            code: 'admin_step_up_expired',
        });
    }
    return {
        method: entry.method === 'totp' ? 'totp' : 'otp',
        verifiedAt: new Date(verifiedAtSec * 1000).toISOString(),
    };
}

export async function verifyTurnstileToken({
    secretKey,
    token,
    remoteIp = '',
    allowedHostnames = [],
    fetchFn = globalThis.fetch,
}) {
    const cleanSecret = typeof secretKey === 'string' ? secretKey.trim() : '';
    if (!cleanSecret) {
        throw new BillingError(503, 'Cloudflare Turnstile 服务端密钥 (TURNSTILE_SECRET_KEY) 尚未配置。');
    }
    const cleanToken = typeof token === 'string' ? token.trim() : '';
    if (!cleanToken || cleanToken.length > 4096) {
        throw new BillingError(400, '缺少或无效的 Cloudflare Turnstile 人机验证凭证。', { code: 'turnstile_required' });
    }

    const body = new URLSearchParams({
        secret: cleanSecret,
        response: cleanToken,
    });
    if (remoteIp) body.set('remoteip', remoteIp);

    let res;
    try {
        res = await fetchFn('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString(),
        });
    } catch {
        throw new BillingError(503, '无法连接 Cloudflare Turnstile 验签接口，请稍后重试。');
    }

    if (!res.ok) {
        throw new BillingError(503, `Cloudflare Turnstile 服务异常 (HTTP ${res.status})。`);
    }

    let result;
    try {
        result = await res.json();
    } catch {
        throw new BillingError(503, 'Cloudflare Turnstile 返回了无效响应。');
    }

    if (result?.success !== true) {
        throw new BillingError(403, '人机验证未通过或已过期，请重新完成 Cloudflare Turnstile 验证。', {
            code: 'turnstile_failed',
            error_codes: Array.isArray(result?.['error-codes']) ? result['error-codes'] : [],
        });
    }

    if (Array.isArray(allowedHostnames) && allowedHostnames.length > 0 && result.hostname) {
        const normalizedHost = String(result.hostname).toLowerCase();
        const allowedSet = new Set(allowedHostnames.map((h) => String(h).trim().toLowerCase()).filter(Boolean));
        if (allowedSet.size > 0 && !allowedSet.has(normalizedHost)) {
            throw new BillingError(403, 'Turnstile 验证域名与当前站点不匹配。', { code: 'turnstile_hostname_mismatch' });
        }
    }

    return {
        verifiedAt: new Date().toISOString(),
        hostname: result.hostname || null,
        action: result.action || null,
    };
}

export function resolvePlanPricing(tierId, billingCycle, currency) {
    const plan = BILLING_PLANS[String(tierId || '')];
    if (!plan) {
        throw new BillingError(400, '无效的付费套餐标识。');
    }
    const cycle = billingCycle === 'annual' ? 'annual' : (billingCycle === 'monthly' ? 'monthly' : null);
    if (!cycle) {
        throw new BillingError(400, '计费周期必须为 monthly 或 annual。');
    }
    const curr = currency === 'usd' ? 'usd' : (currency === 'cny' ? 'cny' : null);
    if (!curr) {
        throw new BillingError(400, '结算币种必须为 cny 或 usd。');
    }
    return {
        plan,
        tierId: plan.id,
        billingCycle: cycle,
        currency: curr,
        expectedAmountMinor: plan[cycle][curr],
    };
}

export function sanitizeSuccessUrl(rawUrl, orderId) {
    const fallback = new URL(`https://wwwatlasai.com/checkout.html?order_id=${encodeURIComponent(orderId)}`);
    if (!rawUrl || typeof rawUrl !== 'string') return fallback.toString();
    try {
        const parsed = new URL(rawUrl);
        if (!ALLOWED_CHECKOUT_ORIGINS.has(parsed.origin)) return fallback.toString();
        parsed.searchParams.set('order_id', orderId);
        return parsed.toString();
    } catch {
        return fallback.toString();
    }
}

function lookupMappedProviderId({ mapEnvName, fallbackPrefix, tierId, billingCycle, getEnv }) {
    const jsonRaw = getEnv(mapEnvName);
    if (jsonRaw) {
        try {
            const parsed = JSON.parse(jsonRaw);
            const compositeKey = `${tierId}:${billingCycle}`;
            if (typeof parsed?.[compositeKey] === 'string' && parsed[compositeKey].trim()) {
                return parsed[compositeKey].trim();
            }
            if (typeof parsed?.[tierId]?.[billingCycle] === 'string' && parsed[tierId][billingCycle].trim()) {
                return parsed[tierId][billingCycle].trim();
            }
        } catch {
            // Fall through to individual env vars if JSON is malformed.
        }
    }
    const envKey = `${fallbackPrefix}_${tierId.toUpperCase()}_${billingCycle.toUpperCase()}`;
    return String(getEnv(envKey) || '').trim();
}

export async function createExternalCheckout({
    provider,
    orderId,
    userId,
    email,
    tierId,
    billingCycle,
    currency,
    successUrl,
    getEnv,
    fetchFn = globalThis.fetch,
}) {
    const cleanSuccessUrl = sanitizeSuccessUrl(successUrl, orderId);

    if (provider === 'creem') {
        const apiKey = String(getEnv('CREEM_API_KEY') || '').trim();
        if (!apiKey) {
            throw new BillingError(503, 'Creem 支付渠道尚未配置 (缺少 CREEM_API_KEY)。');
        }
        const productId = lookupMappedProviderId({
            mapEnvName: 'CREEM_PRODUCT_MAP_JSON',
            fallbackPrefix: 'CREEM_PRODUCT',
            tierId,
            billingCycle,
            getEnv,
        });
        if (!productId) {
            throw new BillingError(503, `Creem 尚未绑定套餐 ${tierId} (${billingCycle}) 的产品 ID。`);
        }

        const baseUrl = apiKey.startsWith('creem_test_')
            ? 'https://test-api.creem.io'
            : 'https://api.creem.io';

        const response = await fetchFn(`${baseUrl}/v1/checkouts`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKey,
            },
            body: JSON.stringify({
                product_id: productId,
                request_id: orderId,
                success_url: cleanSuccessUrl,
                ...(email ? { customer: { email } } : {}),
                metadata: {
                    order_id: orderId,
                    user_id: userId,
                    tier_id: tierId,
                    billing_cycle: billingCycle,
                    currency,
                },
            }),
        });

        const payload = await response.json().catch(() => ({}));
        if (!response.ok || typeof payload?.checkout_url !== 'string') {
            throw new BillingError(502, payload?.message || `Creem 创建结账会话失败 (HTTP ${response.status})。`);
        }
        return {
            providerCheckoutId: String(payload.id || ''),
            checkoutUrl: payload.checkout_url,
        };
    }

    if (provider === 'lemonsqueezy') {
        const apiKey = String(getEnv('LEMON_SQUEEZY_API_KEY') || '').trim();
        const storeId = String(getEnv('LEMON_SQUEEZY_STORE_ID') || '').trim();
        if (!apiKey || !storeId) {
            throw new BillingError(503, 'Lemon Squeezy 尚未配置 (缺少 LEMON_SQUEEZY_API_KEY 或 LEMON_SQUEEZY_STORE_ID)。');
        }
        const variantId = lookupMappedProviderId({
            mapEnvName: 'LEMON_VARIANT_MAP_JSON',
            fallbackPrefix: 'LEMON_VARIANT',
            tierId,
            billingCycle,
            getEnv,
        });
        if (!variantId) {
            throw new BillingError(503, `Lemon Squeezy 尚未绑定套餐 ${tierId} (${billingCycle}) 的 Variant ID。`);
        }

        const response = await fetchFn('https://api.lemonsqueezy.com/v1/checkouts', {
            method: 'POST',
            headers: {
                Accept: 'application/vnd.api+json',
                'Content-Type': 'application/vnd.api+json',
                Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                data: {
                    type: 'checkouts',
                    attributes: {
                        product_options: {
                            redirect_url: cleanSuccessUrl,
                        },
                        checkout_data: {
                            ...(email ? { email } : {}),
                            custom: {
                                order_id: orderId,
                                user_id: userId,
                                tier_id: tierId,
                                billing_cycle: billingCycle,
                                currency,
                            },
                        },
                    },
                    relationships: {
                        store: {
                            data: { type: 'stores', id: String(storeId) },
                        },
                        variant: {
                            data: { type: 'variants', id: String(variantId) },
                        },
                    },
                },
            }),
        });

        const payload = await response.json().catch(() => ({}));
        const url = payload?.data?.attributes?.url;
        if (!response.ok || typeof url !== 'string') {
            throw new BillingError(502, `Lemon Squeezy 创建结账会话失败 (HTTP ${response.status})。`);
        }
        return {
            providerCheckoutId: String(payload?.data?.id || ''),
            checkoutUrl: url,
        };
    }

    throw new BillingError(400, '不支持的支付渠道（仅支持 creem 或 lemonsqueezy）。');
}

function timingSafeEqualString(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    const len = a.length;
    if (len !== b.length || len === 0) return false;
    let diff = 0;
    for (let i = 0; i < len; i += 1) {
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
}

export async function computeHmacSha256Hex(rawBody, secret) {
    const encoder = new TextEncoder();
    const key = await globalThis.crypto.subtle.importKey(
        'raw',
        encoder.encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
    );
    const sig = await globalThis.crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
    return Array.from(new Uint8Array(sig))
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('');
}

function encodeBase64UrlText(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64UrlText(encoded) {
    const b64 = String(encoded).replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
}

export async function issueSiteGatePass({
    secretKey,
    hostname = 'wwwatlasai.com',
    ttlSeconds = 3600,
    nowMs = Date.now(),
}) {
    const cleanSecret = typeof secretKey === 'string' ? secretKey.trim() : '';
    if (!cleanSecret) {
        throw new BillingError(503, 'Site gate signing secret is not configured.');
    }
    const issuedAt = Math.floor(nowMs / 1000);
    const expiresAt = issuedAt + Math.max(60, Number(ttlSeconds) || 3600);
    const nonce = globalThis.crypto.randomUUID().replaceAll('-', '').slice(0, 16);
    const safeHost = String(hostname || 'wwwatlasai.com').replace(/[^A-Za-z0-9.:-]/g, '').slice(0, 120) || 'wwwatlasai.com';
    const encodedPayload = encodeBase64UrlText(JSON.stringify({
        iat: issuedAt,
        exp: expiresAt,
        jti: nonce,
        host: safeHost,
    }));
    const signature = await computeHmacSha256Hex(encodedPayload, cleanSecret);
    return {
        gate_token: `${encodedPayload}.${signature}`,
        issued_at: issuedAt,
        expires_at: expiresAt,
        ttl_seconds: expiresAt - issuedAt,
        hostname: safeHost,
    };
}

export async function verifySiteGatePass(gateToken, secretKey, { nowMs = Date.now() } = {}) {
    const cleanSecret = typeof secretKey === 'string' ? secretKey.trim() : '';
    if (!cleanSecret || typeof gateToken !== 'string') {
        return { valid: false, reason: 'missing_secret_or_token' };
    }
    const parts = gateToken.trim().split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
        return { valid: false, reason: 'malformed_token' };
    }
    const [encodedPayload, providedSig] = parts;
    const expectedSig = await computeHmacSha256Hex(encodedPayload, cleanSecret);
    if (!timingSafeEqualString(expectedSig.toLowerCase(), String(providedSig).toLowerCase())) {
        return { valid: false, reason: 'invalid_signature' };
    }
    let claims;
    try {
        claims = JSON.parse(decodeBase64UrlText(encodedPayload));
    } catch {
        return { valid: false, reason: 'invalid_claims' };
    }
    const issuedAt = Number(claims?.iat);
    const expiresAt = Number(claims?.exp);
    if (!Number.isFinite(issuedAt) || !Number.isFinite(expiresAt) || !claims?.jti || !claims?.host) {
        return { valid: false, reason: 'invalid_claims' };
    }
    const nowSec = Math.floor(nowMs / 1000);
    if (nowSec > expiresAt) {
        return { valid: false, reason: 'expired' };
    }
    return { valid: true, issued_at: issuedAt, expires_at: expiresAt, hostname: String(claims.host) };
}

export async function verifyWebhookSignature(provider, rawBody, headers, secret) {
    if (!secret || typeof secret !== 'string') {
        throw new BillingError(503, `Webhook 验签密钥未配置 (${provider})。`);
    }
    const normalizedSecret = secret.trim();
    const headerSig = provider === 'creem'
        ? (headers.get?.('creem-signature') ?? headers['creem-signature'] ?? '')
        : (headers.get?.('x-signature') ?? headers.get?.('X-Signature') ?? headers['x-signature'] ?? headers['X-Signature'] ?? '');

    const cleanSig = String(headerSig || '').trim().toLowerCase();
    if (!cleanSig) return false;
    const computed = await computeHmacSha256Hex(rawBody, normalizedSecret);
    return timingSafeEqualString(computed.toLowerCase(), cleanSig);
}

function parsePositiveMinorInt(val) {
    if (val == null || val === '') return null;
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return null;
    return Math.round(n);
}

export function normalizeWebhookEvent(provider, payload) {
    if (provider === 'creem') {
        const eventType = String(payload?.eventType || payload?.type || '');
        const obj = payload?.object || {};
        const metadata = obj?.metadata || payload?.metadata || {};
        const eventId = String(payload?.id || `${eventType}:${obj?.id || metadata?.order_id || ''}`);
        const orderId = String(metadata?.order_id || obj?.request_id || '');
        const userId = String(metadata?.user_id || '');
        const tierId = String(metadata?.tier_id || '');
        const billingCycle = metadata?.billing_cycle === 'annual' ? 'annual' : 'monthly';
        const periodEnd = obj?.subscription?.current_period_end_date || obj?.current_period_end_date || null;
        const providerTransactionId = String(
            obj?.order?.transaction ||
            obj?.transaction?.id ||
            obj?.last_transaction_id ||
            obj?.order?.transaction_id ||
            obj?.last_transaction?.id ||
            ''
        );
        const paidAmountMinor = parsePositiveMinorInt(
            obj?.order?.amount_paid ??
            obj?.order?.amount ??
            obj?.amount_paid ??
            (eventType !== 'refund.created' ? obj?.amount : null)
        );
        const taxAmountMinor = parsePositiveMinorInt(
            obj?.order?.tax_amount ?? obj?.tax_amount ?? null
        );
        const refundedAmountMinor = eventType === 'refund.created'
            ? parsePositiveMinorInt(obj?.refund_amount ?? obj?.amount ?? obj?.order?.amount_refunded ?? null)
            : null;
        const isPartialRefund = eventType === 'refund.created' && (
            obj?.partial === true ||
            (refundedAmountMinor != null && paidAmountMinor != null && paidAmountMinor > 0 && refundedAmountMinor > 0 && refundedAmountMinor < paidAmountMinor)
        );

        let nextStatus = null;
        if (eventType === 'checkout.completed' || eventType === 'subscription.active' || eventType === 'subscription.paid') {
            nextStatus = 'paid';
        } else if (eventType === 'refund.created') {
            nextStatus = 'refunded';
        } else if (eventType === 'subscription.canceled' || eventType === 'subscription.expired') {
            nextStatus = 'canceled';
        }

        return {
            provider: 'creem',
            eventId,
            eventType,
            orderId,
            userId,
            tierId,
            billingCycle,
            providerOrderId: String(obj?.order?.id || obj?.id || ''),
            providerTransactionId,
            providerSubscriptionId: String(obj?.subscription?.id || obj?.id || ''),
            providerCustomerId: String(obj?.customer?.id || obj?.customer || ''),
            paidAmountMinor,
            taxAmountMinor,
            refundedAmountMinor,
            isPartialRefund,
            providerRefundId: eventType === 'refund.created' ? String(obj?.id || '') : '',
            currentPeriodEnd: periodEnd,
            nextStatus,
        };
    }

    if (provider === 'lemonsqueezy') {
        const meta = payload?.meta || {};
        const attrs = payload?.data?.attributes || {};
        const custom = meta?.custom_data || {};
        const eventType = String(meta?.event_name || '');
        const eventId = String(meta?.webhook_id || `${eventType}:${payload?.data?.id || ''}:${attrs?.updated_at || ''}`);
        const orderId = String(custom?.order_id || '');
        const userId = String(custom?.user_id || '');
        const tierId = String(custom?.tier_id || '');
        const billingCycle = custom?.billing_cycle === 'annual' ? 'annual' : 'monthly';
        const periodEnd = attrs?.renews_at || attrs?.ends_at || null;
        const paidAmountMinor = parsePositiveMinorInt(attrs?.total ?? attrs?.subtotal ?? null);
        const taxAmountMinor = parsePositiveMinorInt(attrs?.tax ?? null);
        const refundedAmountMinor = eventType === 'order_refunded'
            ? parsePositiveMinorInt(attrs?.refunded_amount ?? null)
            : null;
        const isPartialRefund = eventType === 'order_refunded' && (
            attrs?.refunded === false ||
            (refundedAmountMinor != null && paidAmountMinor != null && paidAmountMinor > 0 && refundedAmountMinor > 0 && refundedAmountMinor < paidAmountMinor)
        );

        let nextStatus = null;
        if (eventType === 'order_created' && (attrs?.status === 'paid' || attrs?.status == null)) {
            nextStatus = 'paid';
        } else if (eventType === 'subscription_payment_success' || eventType === 'subscription_created' || eventType === 'subscription_resumed') {
            nextStatus = 'paid';
        } else if (eventType === 'order_refunded') {
            nextStatus = 'refunded';
        } else if (eventType === 'subscription_cancelled' || eventType === 'subscription_expired') {
            nextStatus = 'canceled';
        }

        return {
            provider: 'lemonsqueezy',
            eventId,
            eventType,
            orderId,
            userId,
            tierId,
            billingCycle,
            providerOrderId: String(attrs?.order_id || payload?.data?.id || ''),
            providerTransactionId: String(attrs?.identifier || attrs?.order_number || payload?.data?.id || ''),
            providerSubscriptionId: String(payload?.data?.id || ''),
            providerCustomerId: String(attrs?.customer_id || ''),
            paidAmountMinor,
            taxAmountMinor,
            refundedAmountMinor,
            isPartialRefund,
            providerRefundId: eventType === 'order_refunded' ? String(payload?.data?.id || '') : '',
            currentPeriodEnd: periodEnd,
            nextStatus,
        };
    }

    throw new BillingError(400, '不支持的 Webhook 渠道。');
}

export const TIER_RANK = Object.freeze({
    free: 0,
    plus: 1,
    pro: 2,
    pro_plus: 3,
    max: 4,
    ultra: 5,
    enterprise: 6,
});

export const APP_STORE_PRODUCT_MAP = Object.freeze({
    'com.yexufeng.atlasai.plus.monthly': Object.freeze({ tierId: 'plus', billingCycle: 'monthly' }),
    'com.yexufeng.atlasai.plus.annual': Object.freeze({ tierId: 'plus', billingCycle: 'annual' }),
    'com.yexufeng.atlasai.pro.monthly': Object.freeze({ tierId: 'pro', billingCycle: 'monthly' }),
    'com.yexufeng.atlasai.pro.annual': Object.freeze({ tierId: 'pro', billingCycle: 'annual' }),
    'com.yexufeng.atlasai.proplus.monthly': Object.freeze({ tierId: 'pro_plus', billingCycle: 'monthly' }),
    'com.yexufeng.atlasai.proplus.annual': Object.freeze({ tierId: 'pro_plus', billingCycle: 'annual' }),
    'com.yexufeng.atlasai.max.monthly': Object.freeze({ tierId: 'max', billingCycle: 'monthly' }),
    'com.yexufeng.atlasai.max.annual': Object.freeze({ tierId: 'max', billingCycle: 'annual' }),
    'com.yexufeng.atlasai.ultra.monthly': Object.freeze({ tierId: 'ultra', billingCycle: 'monthly' }),
    'com.yexufeng.atlasai.ultra.annual': Object.freeze({ tierId: 'ultra', billingCycle: 'annual' }),
    'com.yexufeng.atlasai.enterprise.monthly': Object.freeze({ tierId: 'enterprise', billingCycle: 'monthly' }),
    'com.yexufeng.atlasai.enterprise.annual': Object.freeze({ tierId: 'enterprise', billingCycle: 'annual' }),
});

function base64ToBytes(b64) {
    const clean = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
    const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
        bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
}

function readDerTlv(bytes, offset) {
    if (offset >= bytes.length) throw new BillingError(400, 'Invalid X.509 DER structure.');
    const tag = bytes[offset];
    let pos = offset + 1;
    if (pos >= bytes.length) throw new BillingError(400, 'Invalid X.509 DER length.');
    let length = bytes[pos];
    pos += 1;
    if (length & 0x80) {
        const lenBytes = length & 0x7f;
        if (lenBytes === 0 || lenBytes > 4 || pos + lenBytes > bytes.length) {
            throw new BillingError(400, 'Invalid X.509 DER extended length.');
        }
        length = 0;
        for (let i = 0; i < lenBytes; i += 1) {
            length = (length << 8) | bytes[pos + i];
        }
        pos += lenBytes;
    }
    const end = pos + length;
    if (end > bytes.length) throw new BillingError(400, 'Truncated X.509 DER element.');
    return { tag, start: offset, contentStart: pos, end };
}

function extractSpkiFromX509Certificate(certBytes) {
    const certSeq = readDerTlv(certBytes, 0);
    if (certSeq.tag !== 0x30) throw new BillingError(400, 'Invalid X.509 certificate wrapper.');
    const tbs = readDerTlv(certBytes, certSeq.contentStart);
    if (tbs.tag !== 0x30) throw new BillingError(400, 'Invalid X.509 TBSCertificate.');
    let cursor = tbs.contentStart;
    let field = readDerTlv(certBytes, cursor);
    // Optional explicit [0] version tag
    if (field.tag === 0xa0) {
        cursor = field.end;
        field = readDerTlv(certBytes, cursor);
    }
    // Skip serialNumber, signature, issuer, validity, subject (5 ASN.1 elements)
    for (let i = 0; i < 5; i += 1) {
        cursor = field.end;
        field = readDerTlv(certBytes, cursor);
    }
    // 6th element is SubjectPublicKeyInfo SEQUENCE
    if (field.tag !== 0x30) throw new BillingError(400, 'Invalid X.509 SubjectPublicKeyInfo.');
    return certBytes.slice(field.start, field.end);
}

export async function verifyStoreKitSignedTransaction({
    signedTransaction,
    expectedBundleId = 'com.yexufeng.atlasai',
    allowXcodeEnvironment = false,
    allowUnsignedSpkiOverride = null,
    nowMs = Date.now(),
}) {
    if (typeof signedTransaction !== 'string' || !signedTransaction.trim()) {
        throw new BillingError(400, 'Missing StoreKit signed_transaction payload.');
    }
    const parts = signedTransaction.trim().split('.');
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
        throw new BillingError(400, 'Malformed StoreKit JWS transaction.');
    }

    let header;
    let payload;
    try {
        header = JSON.parse(decodeBase64UrlText(parts[0]));
        payload = JSON.parse(decodeBase64UrlText(parts[1]));
    } catch {
        throw new BillingError(400, 'Unreadable StoreKit JWS JSON claims.');
    }

    if (header?.alg !== 'ES256') {
        throw new BillingError(400, 'Unsupported StoreKit JWS algorithm (expected ES256).');
    }

    let publicKey = allowUnsignedSpkiOverride || null;
    if (!publicKey) {
        const x5c = Array.isArray(header?.x5c) ? header.x5c : [];
        if (x5c.length === 0) {
            throw new BillingError(401, 'StoreKit JWS missing x5c certificate chain.');
        }
        const leafDer = base64ToBytes(x5c[0]);
        const spki = extractSpkiFromX509Certificate(leafDer);
        try {
            publicKey = await globalThis.crypto.subtle.importKey(
                'spki',
                spki,
                { name: 'ECDSA', namedCurve: 'P-256' },
                false,
                ['verify']
            );
        } catch {
            throw new BillingError(401, 'Unable to import StoreKit leaf public key.');
        }
    }

    const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signatureBytes = base64ToBytes(parts[2]);
    let verifiedSig = false;
    try {
        verifiedSig = await globalThis.crypto.subtle.verify(
            { name: 'ECDSA', hash: 'SHA-256' },
            publicKey,
            signatureBytes,
            signingInput
        );
    } catch {
        verifiedSig = false;
    }
    if (!verifiedSig) {
        throw new BillingError(401, 'StoreKit transaction signature verification failed.', { code: 'invalid_jws_signature' });
    }

    if (payload?.bundleId !== expectedBundleId) {
        throw new BillingError(403, 'StoreKit transaction bundleId mismatch.', { code: 'bundle_mismatch' });
    }

    const environment = String(payload?.environment || 'Production');
    if (!['Production', 'Sandbox', 'Xcode'].includes(environment)) {
        throw new BillingError(400, 'Unknown StoreKit transaction environment.');
    }
    if (environment === 'Xcode' && !allowXcodeEnvironment) {
        throw new BillingError(403, 'Local Xcode StoreKit test receipts cannot sync to production without ALLOW_XCODE_STOREKIT_SYNC=true.', {
            code: 'xcode_receipt_disallowed',
        });
    }

    const productId = String(payload?.productId || '');
    const mapped = APP_STORE_PRODUCT_MAP[productId];
    if (!mapped) {
        throw new BillingError(400, `Unsupported StoreKit productId: ${productId}`);
    }

    const transactionId = String(payload?.transactionId || '').trim();
    const originalTransactionId = String(payload?.originalTransactionId || transactionId).trim();
    if (!transactionId || !originalTransactionId) {
        throw new BillingError(400, 'StoreKit transaction missing transactionId.');
    }

    const expiresMs = Number(payload?.expiresDate || 0);
    const revokedMs = payload?.revocationDate != null ? Number(payload.revocationDate) : null;
    const isRevoked = Number.isFinite(revokedMs) && revokedMs > 0;
    const isExpired = Number.isFinite(expiresMs) && expiresMs > 0 && expiresMs <= nowMs;

    return {
        transactionId,
        originalTransactionId,
        productId,
        tierId: mapped.tierId,
        billingCycle: mapped.billingCycle,
        environment,
        expiresAt: Number.isFinite(expiresMs) && expiresMs > 0 ? new Date(expiresMs).toISOString() : null,
        revokedAt: isRevoked ? new Date(revokedMs).toISOString() : null,
        isActive: !isRevoked && !isExpired,
    };
}

export async function dispatchNotificationEmail({
    userId,
    authEmail,
    payload,
    idempotencyKey,
    getEnv,
    fetchFn = globalThis.fetch,
    db,
}) {
    const scenario = String(payload?.scenario || '').trim().slice(0, 80);
    const subject = String(payload?.subject || '').trim().slice(0, 240);
    const textBody = String(payload?.text || '').trim().slice(0, 32_000);
    const htmlBody = String(payload?.html || '').trim().slice(0, 64_000);
    const dedupeKey = String(payload?.deduplication_key || idempotencyKey || '').trim().slice(0, 160);
    const recipients = Array.isArray(payload?.to)
        ? payload.to.map((addr) => String(addr || '').trim().toLowerCase()).filter(Boolean)
        : [];

    if (!scenario || !subject || (!textBody && !htmlBody) || recipients.length === 0 || !dedupeKey) {
        throw new BillingError(400, 'Invalid email notification payload.');
    }
    if (recipients.length > 2) {
        throw new BillingError(400, 'Too many recipients in notification relay.');
    }

    const allowedSupport = String(getEnv('ATLAS_SUPPORT_EMAIL') || 'yexufeng888@gmail.com').trim().toLowerCase();
    const normalizedUserEmail = typeof authEmail === 'string' ? authEmail.trim().toLowerCase() : '';
    for (const addr of recipients) {
        const isOwn = normalizedUserEmail && addr === normalizedUserEmail;
        const isSupport = allowedSupport && addr === allowedSupport;
        if (!isOwn && !isSupport) {
            throw new BillingError(403, 'Notification relay may only deliver to your verified account email or ATLAS support.', {
                code: 'recipient_forbidden',
            });
        }
    }

    if (typeof db.findEmailDelivery === 'function') {
        const existing = await db.findEmailDelivery(userId, dedupeKey);
        if (existing && existing.status === 'sent') {
            return {
                id: existing.provider_message_id || dedupeKey,
                message_id: existing.provider_message_id || dedupeKey,
                status: 'already_sent',
                deduplicated: true,
            };
        }
    }

    const resendKey = String(getEnv('RESEND_API_KEY') || '').trim();
    if (!resendKey) {
        throw new BillingError(503, 'Email delivery (RESEND_API_KEY) is not configured on the Edge server.');
    }
    const configuredFrom = String(getEnv('ATLAS_EMAIL_FROM') || payload?.from || 'ATLAS <notifications@wwwatlasai.com>').trim();

    const response = await fetchFn('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendKey}`,
            ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        },
        body: JSON.stringify({
            from: configuredFrom,
            to: recipients,
            subject,
            text: textBody || undefined,
            html: htmlBody || undefined,
            ...(payload?.reply_to ? { reply_to: String(payload.reply_to).trim() } : {}),
        }),
    });

    const resData = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new BillingError(502, resData?.message || `Email provider failed (HTTP ${response.status}).`);
    }

    const messageId = String(resData?.id || dedupeKey);
    if (typeof db.recordEmailDelivery === 'function') {
        await db.recordEmailDelivery({
            user_id: userId,
            deduplication_key: dedupeKey,
            scenario,
            recipient_email: recipients[0],
            provider_message_id: messageId,
            status: 'sent',
            created_at: new Date().toISOString(),
        });
    }

    return {
        id: messageId,
        message_id: messageId,
        status: 'sent',
    };
}

export async function executeMerchantRefund({
    provider,
    order,
    amountMinor,
    isFullRefund,
    reason = '',
    idempotencyKey = '',
    getEnv = () => undefined,
    fetchFn = globalThis.fetch,
}) {
    const cleanProvider = String(provider || order?.provider || '').trim().toLowerCase();
    if (cleanProvider === 'app_store') {
        throw new BillingError(400, 'Apple App Store 内购订单仅由 Apple 官方审核退款，禁止后台直接执行。', {
            code: 'apple_managed_refund',
        });
    }
    if (cleanProvider === 'wechat_pay') {
        throw new BillingError(501, '微信支付直连退款适配器尚未配置商户凭据。', {
            code: 'provider_not_configured',
        });
    }

    if (cleanProvider === 'creem') {
        if (!isFullRefund) {
            return {
                executionMode: 'manual_dashboard_pending',
                providerRefundId: null,
                message: 'Creem 公开 API 仅支持全额退款。请在 Creem Dashboard 手动退回指定金额后，回到本工作台填入渠道退款单号并点击「确认已完成人工退款」。',
            };
        }
        const apiKey = String(getEnv('CREEM_API_KEY') || '').trim();
        const txId = String(order?.provider_transaction_id || '').trim();
        if (!apiKey || !txId) {
            return {
                executionMode: 'manual_dashboard_pending',
                providerRefundId: null,
                message: !txId
                    ? '该 Creem 订单缺少 provider_transaction_id，请在 Creem Dashboard 手动全额退款后点击「确认已完成人工退款」回填单号。'
                    : '服务端尚未配置 CREEM_API_KEY，请在 Creem Dashboard 手动全额退款后点击「确认已完成人工退款」。',
            };
        }
        const baseUrl = apiKey.startsWith('creem_test_')
            ? 'https://test-api.creem.io'
            : 'https://api.creem.io';
        const response = await fetchFn(`${baseUrl}/v1/refunds`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKey,
                ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
            },
            body: JSON.stringify({ transaction_id: txId }),
            signal: AbortSignal.timeout(15_000),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new BillingError(502, data?.message || data?.error || `Creem 退款接口失败 (HTTP ${response.status})。`, {
                code: 'provider_refund_failed',
            });
        }
        return {
            executionMode: 'api_executed',
            providerRefundId: String(data?.id || data?.refund_id || txId),
            message: '已通过 Creem API 提交全额退款。',
        };
    }

    if (cleanProvider === 'lemonsqueezy') {
        const apiKey = String(getEnv('LEMON_SQUEEZY_API_KEY') || '').trim();
        const providerOrderId = String(order?.provider_order_id || '').trim();
        if (!apiKey || !providerOrderId) {
            return {
                executionMode: 'manual_dashboard_pending',
                providerRefundId: null,
                message: !providerOrderId
                    ? '该 Lemon Squeezy 订单缺少 provider_order_id，请在 Lemon Squeezy 后台手动退款后回填单号。'
                    : '服务端尚未配置 LEMON_SQUEEZY_API_KEY，请在 Lemon Squeezy 后台手动退款后回填单号。',
            };
        }
        const attributes = {};
        if (!isFullRefund) {
            attributes.amount = Math.round(Number(amountMinor || 0));
        }
        const response = await fetchFn(`https://api.lemonsqueezy.com/v1/orders/${encodeURIComponent(providerOrderId)}/refund`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${apiKey}`,
                Accept: 'application/vnd.api+json',
                'Content-Type': 'application/vnd.api+json',
                ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
            },
            body: JSON.stringify({
                data: {
                    type: 'order-refunds',
                    attributes,
                },
            }),
            signal: AbortSignal.timeout(15_000),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            const detail = data?.errors?.[0]?.detail || data?.message || `Lemon Squeezy 退款接口失败 (HTTP ${response.status})。`;
            throw new BillingError(502, detail, {
                code: 'provider_refund_failed',
            });
        }
        return {
            executionMode: 'api_executed',
            providerRefundId: String(data?.data?.id || providerOrderId),
            message: isFullRefund ? '已通过 Lemon Squeezy API 执行全额退款。' : `已通过 Lemon Squeezy API 执行部分退款（${Math.round(Number(amountMinor || 0))} 分）。`,
            reasonNote: reason || '',
        };
    }

    throw new BillingError(400, `不支持的退款渠道：${cleanProvider || 'unknown'}`);
}

export async function expireRefundGraceIfNeeded({
    entitlement,
    db,
    nowMs = Date.now(),
    makeIdFn = (prefix) => `${prefix}-${globalThis.crypto.randomUUID().replaceAll('-', '').slice(0, 12)}`,
}) {
    if (!entitlement || !entitlement.refund_grace_until) {
        return { expired: false, entitlement };
    }
    const graceMs = Date.parse(String(entitlement.refund_grace_until));
    if (!Number.isFinite(graceMs) || graceMs > nowMs) {
        return { expired: false, entitlement };
    }

    const nowIso = new Date(nowMs).toISOString();
    const graceOrderId = entitlement.refund_grace_order_id || entitlement.last_order_id || 'unknown_order';
    const userId = entitlement.user_id;

    const updated = typeof db?.upsertEntitlement === 'function'
        ? await db.upsertEntitlement(userId, {
            user_id: userId,
            tier_id: 'free',
            billing_cycle: entitlement.billing_cycle || 'monthly',
            status: 'refunded',
            provider: entitlement.provider || null,
            provider_subscription_id: entitlement.provider_subscription_id || null,
            provider_customer_id: entitlement.provider_customer_id || null,
            current_period_end: null,
            last_order_id: entitlement.last_order_id || null,
            refund_grace_until: null,
            refund_grace_order_id: null,
            refund_grace_notified_at: null,
            updated_at: nowIso,
        })
        : {
            ...entitlement,
            tier_id: 'free',
            status: 'refunded',
            refund_grace_until: null,
            refund_grace_order_id: null,
            refund_grace_notified_at: null,
            updated_at: nowIso,
        };

    if (graceOrderId && graceOrderId !== 'unknown_order' && typeof db?.updateBillingOrder === 'function') {
        await db.updateBillingOrder(graceOrderId, {
            refund_status: 'partial',
            updated_at: nowIso,
        }).catch(() => null);
    }

    if (typeof db?.insertRefundDecision === 'function') {
        await db.insertRefundDecision({
            id: makeIdFn('rfd'),
            ticket_id: null,
            order_id: graceOrderId,
            user_id: userId,
            provider: entitlement.provider || 'creem',
            decision_type: 'grace_expired_downgrade',
            execution_mode: 'auto_downgraded',
            entitlement_action: 'revoke_to_free',
            currency: 'cny',
            order_amount_minor: 0,
            paid_amount_minor: null,
            suggested_by_usage_minor: null,
            suggested_by_time_minor: null,
            approved_amount_minor: 0,
            reason_code: 'grace_resolved_revoke',
            reason_note: '商户后台部分退款后 24 小时内未联系客服确认，系统自动降级为 Free。',
            risk_snapshot: { grace_expired_at: nowIso, previous_tier: entitlement.tier_id },
            provider_refund_id: null,
            actor_user_id: null,
            actor_email: 'system@wwwatlasai.com',
            step_up_method: null,
            step_up_verified_at: null,
            idempotency_key: `grace_exp:${userId}:${graceOrderId}:${entitlement.refund_grace_until}`,
            error_detail: null,
            created_at: nowIso,
            completed_at: nowIso,
        }).catch(() => null);
    }

    if (typeof db?.insertAuditEvent === 'function') {
        await db.insertAuditEvent({
            id: makeIdFn('aud'),
            user_id: userId,
            event_type: 'billing.partial_refund_grace_expired',
            actor_type: 'system',
            resource: graceOrderId,
            summary: 'Partial refund 24h contact window expired; downgraded entitlement to Free.',
            metadata: { previous_tier: entitlement.tier_id, grace_until: entitlement.refund_grace_until },
            created_at: nowIso,
        }).catch(() => null);
    }

    return { expired: true, entitlement: updated || entitlement };
}

export async function processPaymentWebhook({
    provider,
    rawBody,
    headers,
    secret,
    db,
    onGraceStarted = null,
    nowMs = Date.now(),
}) {
    const valid = await verifyWebhookSignature(provider, rawBody, headers, secret);
    if (!valid) {
        throw new BillingError(401, 'Invalid payment webhook signature.');
    }

    let payload;
    try {
        payload = JSON.parse(rawBody);
    } catch {
        throw new BillingError(400, 'Invalid JSON webhook body.');
    }

    const evt = normalizeWebhookEvent(provider, payload);
    if (!evt.eventId) {
        throw new BillingError(400, 'Webhook missing event identifier.');
    }

    const alreadyProcessed = await db.findWebhookEvent(provider, evt.eventId);
    if (alreadyProcessed) {
        return { received: true, duplicate: true, eventId: evt.eventId };
    }

    const nowIso = new Date(nowMs).toISOString();
    let order = null;
    let graceStarted = false;
    if (evt.orderId && evt.userId) {
        order = await db.findBillingOrder(evt.userId, evt.orderId);
        if (order && order.provider === provider && evt.nextStatus) {
            if (evt.nextStatus === 'refunded') {
                const baseCharged = Math.max(
                    0,
                    Math.round(Number(order.paid_amount_minor ?? evt.paidAmountMinor ?? order.expected_amount_minor ?? 0))
                );
                const incomingRefunded = evt.refundedAmountMinor;
                const isPartial = evt.isPartialRefund === true || (
                    incomingRefunded != null && baseCharged > 0 && incomingRefunded > 0 && incomingRefunded < baseCharged
                );

                if (!isPartial) {
                    order = await db.updateBillingOrder(order.id, {
                        status: 'refunded',
                        refund_status: 'full',
                        refunded_amount_minor: baseCharged || Number(order.refunded_amount_minor || 0),
                        provider_order_id: evt.providerOrderId || order.provider_order_id || null,
                        provider_transaction_id: evt.providerTransactionId || order.provider_transaction_id || null,
                        updated_at: nowIso,
                    });
                    await db.upsertEntitlement(order.user_id, {
                        user_id: order.user_id,
                        tier_id: 'free',
                        billing_cycle: order.billing_cycle,
                        status: 'refunded',
                        provider,
                        provider_subscription_id: evt.providerSubscriptionId || null,
                        provider_customer_id: evt.providerCustomerId || null,
                        current_period_end: null,
                        last_order_id: order.id,
                        refund_grace_until: null,
                        refund_grace_order_id: null,
                        refund_grace_notified_at: null,
                        updated_at: nowIso,
                    });
                } else {
                    const latestDecision = typeof db.findLatestRefundDecisionByOrder === 'function'
                        ? await db.findLatestRefundDecisionByOrder(order.id).catch(() => null)
                        : null;
                    const matchedWorkbench = latestDecision &&
                        latestDecision.decision_type === 'partial' &&
                        ['manual_dashboard_pending', 'api_executed', 'manual_dashboard_confirmed'].includes(latestDecision.execution_mode);
                    const totalRefunded = incomingRefunded != null
                        ? Math.max(Number(order.refunded_amount_minor || 0), incomingRefunded)
                        : Number(order.refunded_amount_minor || 0);

                    if (matchedWorkbench) {
                        const shouldRevoke = latestDecision.entitlement_action === 'revoke_to_free';
                        order = await db.updateBillingOrder(order.id, {
                            status: 'paid',
                            refund_status: 'partial',
                            refunded_amount_minor: totalRefunded,
                            provider_order_id: evt.providerOrderId || order.provider_order_id || null,
                            provider_transaction_id: evt.providerTransactionId || order.provider_transaction_id || null,
                            updated_at: nowIso,
                        });
                        if (latestDecision.execution_mode === 'manual_dashboard_pending' && typeof db.updateRefundDecision === 'function') {
                            await db.updateRefundDecision(latestDecision.id, {
                                execution_mode: 'manual_dashboard_confirmed',
                                provider_refund_id: evt.providerRefundId || latestDecision.provider_refund_id || null,
                                completed_at: nowIso,
                            }).catch(() => null);
                        }
                        await db.upsertEntitlement(order.user_id, {
                            user_id: order.user_id,
                            tier_id: shouldRevoke ? 'free' : order.tier_id,
                            billing_cycle: order.billing_cycle,
                            status: shouldRevoke ? 'refunded' : 'active',
                            provider,
                            provider_subscription_id: evt.providerSubscriptionId || null,
                            provider_customer_id: evt.providerCustomerId || null,
                            current_period_end: shouldRevoke ? null : (evt.currentPeriodEnd || null),
                            last_order_id: order.id,
                            refund_grace_until: null,
                            refund_grace_order_id: null,
                            refund_grace_notified_at: null,
                            updated_at: nowIso,
                        });
                    } else {
                        // Out-of-band dashboard partial refund: 24h contact-support grace hold
                        const graceUntilIso = new Date(nowMs + 24 * 60 * 60 * 1000).toISOString();
                        graceStarted = true;
                        order = await db.updateBillingOrder(order.id, {
                            status: 'paid',
                            refund_status: 'partial_grace_pending',
                            refunded_amount_minor: totalRefunded,
                            provider_order_id: evt.providerOrderId || order.provider_order_id || null,
                            provider_transaction_id: evt.providerTransactionId || order.provider_transaction_id || null,
                            updated_at: nowIso,
                        });
                        await db.upsertEntitlement(order.user_id, {
                            user_id: order.user_id,
                            tier_id: order.tier_id,
                            billing_cycle: order.billing_cycle,
                            status: 'active',
                            provider,
                            provider_subscription_id: evt.providerSubscriptionId || null,
                            provider_customer_id: evt.providerCustomerId || null,
                            current_period_end: evt.currentPeriodEnd || null,
                            last_order_id: order.id,
                            refund_grace_until: graceUntilIso,
                            refund_grace_order_id: order.id,
                            refund_grace_notified_at: nowIso,
                            updated_at: nowIso,
                        });
                        if (typeof db.insertGraceAlertTicket === 'function') {
                            await db.insertGraceAlertTicket({
                                order,
                                provider,
                                refundedAmountMinor: totalRefunded,
                                graceUntilIso,
                                nowIso,
                            }).catch(() => null);
                        }
                        if (typeof onGraceStarted === 'function') {
                            await onGraceStarted({
                                order,
                                provider,
                                refundedAmountMinor: totalRefunded,
                                graceUntilIso,
                            }).catch(() => null);
                        }
                    }
                }
            } else {
                const orderPatch = {
                    status: evt.nextStatus === 'paid' ? 'paid' : evt.nextStatus,
                    provider_order_id: evt.providerOrderId || order.provider_order_id || null,
                    provider_transaction_id: evt.providerTransactionId || order.provider_transaction_id || null,
                    ...(evt.paidAmountMinor != null ? { paid_amount_minor: evt.paidAmountMinor } : {}),
                    ...(evt.taxAmountMinor != null ? { tax_amount_minor: evt.taxAmountMinor } : {}),
                    updated_at: nowIso,
                    ...(evt.nextStatus === 'paid' && !order.paid_at ? { paid_at: nowIso } : {}),
                };
                order = await db.updateBillingOrder(order.id, orderPatch);

                const entitlementStatus = evt.nextStatus === 'paid' ? 'active' : evt.nextStatus;
                const resolvedTier = evt.nextStatus === 'paid' ? order.tier_id : 'free';
                await db.upsertEntitlement(order.user_id, {
                    user_id: order.user_id,
                    tier_id: resolvedTier,
                    billing_cycle: order.billing_cycle,
                    status: entitlementStatus,
                    provider,
                    provider_subscription_id: evt.providerSubscriptionId || null,
                    provider_customer_id: evt.providerCustomerId || null,
                    current_period_end: evt.currentPeriodEnd || null,
                    last_order_id: order.id,
                    refund_grace_until: null,
                    refund_grace_order_id: null,
                    refund_grace_notified_at: null,
                    updated_at: nowIso,
                });
            }
        }
    }

    await db.recordWebhookEvent({
        provider,
        event_id: evt.eventId,
        event_type: evt.eventType || 'unknown',
        order_id: order?.id || (evt.orderId || null),
        processed_at: nowIso,
    });

    return {
        received: true,
        duplicate: false,
        eventId: evt.eventId,
        orderId: order?.id || null,
        status: order?.status || null,
        refundStatus: order?.refund_status || null,
        graceStarted,
    };
}
