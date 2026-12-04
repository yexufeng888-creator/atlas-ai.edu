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
            providerSubscriptionId: String(obj?.subscription?.id || obj?.id || ''),
            providerCustomerId: String(obj?.customer?.id || obj?.customer || ''),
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
            providerSubscriptionId: String(payload?.data?.id || ''),
            providerCustomerId: String(attrs?.customer_id || ''),
            currentPeriodEnd: periodEnd,
            nextStatus,
        };
    }

    throw new BillingError(400, '不支持的 Webhook 渠道。');
}

export async function processPaymentWebhook({ provider, rawBody, headers, secret, db }) {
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

    const nowIso = new Date().toISOString();
    let order = null;
    if (evt.orderId && evt.userId) {
        order = await db.findBillingOrder(evt.userId, evt.orderId);
        if (order && order.provider === provider && evt.nextStatus) {
            const orderPatch = {
                status: evt.nextStatus === 'paid' ? 'paid' : evt.nextStatus,
                provider_order_id: evt.providerOrderId || order.provider_order_id || null,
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
                updated_at: nowIso,
            });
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
    };
}
