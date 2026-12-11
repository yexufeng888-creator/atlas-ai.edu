import assert from 'node:assert/strict';
import test from 'node:test';

import {
    BILLING_PLANS,
    computeHmacSha256Hex,
    processPaymentWebhook,
    sanitizeSuccessUrl,
    verifySiteGatePass,
} from './billing.mjs';
import { createAuthoritativeHandler } from './server-handler.mjs';

function createBillingMemoryDb() {
    const orders = new Map();
    const entitlements = new Map();
    const webhookEvents = new Map();
    const appStoreTx = new Map();
    const emailDeliveries = new Map();
    const pushTokens = new Map();

    return {
        _orders: orders,
        _entitlements: entitlements,
        _webhooks: webhookEvents,
        _appStoreTx: appStoreTx,
        _emailDeliveries: emailDeliveries,
        _pushTokens: pushTokens,
        async findEntitlement(userId) {
            return entitlements.get(userId) || null;
        },
        async listBillingOrders(userId, limit = 10) {
            return Array.from(orders.values())
                .filter((o) => o.user_id === userId)
                .slice(0, limit);
        },
        async findBillingOrder(userId, orderId) {
            const row = orders.get(orderId);
            return row && row.user_id === userId ? { ...row } : null;
        },
        async insertBillingOrder(orderRow) {
            orders.set(orderRow.id, { ...orderRow });
            return { ...orderRow };
        },
        async updateBillingOrder(orderId, patch) {
            const existing = orders.get(orderId);
            if (!existing) return null;
            const next = { ...existing, ...patch };
            orders.set(orderId, next);
            return { ...next };
        },
        async upsertEntitlement(userId, row) {
            const next = { ...row, user_id: userId };
            entitlements.set(userId, next);
            return { ...next };
        },
        async findWebhookEvent(provider, eventId) {
            return webhookEvents.get(`${provider}:${eventId}`) || null;
        },
        async recordWebhookEvent(row) {
            webhookEvents.set(`${row.provider}:${row.event_id}`, { ...row });
        },
        async findAppStoreTransaction(origTxId) {
            return appStoreTx.get(origTxId) || null;
        },
        async upsertAppStoreTransaction(row) {
            appStoreTx.set(row.original_transaction_id, { ...row });
            return { ...row };
        },
        async findEmailDelivery(userId, dedupeKey) {
            return emailDeliveries.get(`${userId}:${dedupeKey}`) || null;
        },
        async recordEmailDelivery(row) {
            emailDeliveries.set(`${row.user_id}:${row.deduplication_key}`, { ...row });
            return { ...row };
        },
        async upsertDevicePushToken(row) {
            pushTokens.set(`${row.user_id}:${row.device_id}:${row.token_kind}`, { ...row });
            return { ...row };
        },
        async deleteDevicePushToken(userId, deviceId, tokenKind) {
            pushTokens.delete(`${userId}:${deviceId}:${tokenKind}`);
        },
    };
}

function makeFakeRequest(headersMap = {}) {
    const lower = new Map(Object.entries(headersMap).map(([k, v]) => [k.toLowerCase(), v]));
    return {
        headers: {
            get(name) {
                return lower.get(String(name).toLowerCase()) ?? null;
            },
        },
    };
}

function makeEnvGetter(vars = {}) {
    return (name) => (Object.hasOwn(vars, name) ? vars[name] : '');
}

test('Billing checkout rejects missing or expired step-up OTP claim', async () => {
    const db = createBillingMemoryDb();
    const nowSec = Math.floor(Date.now() / 1000);
    const { dispatch } = createAuthoritativeHandler(db, {
        getEnv: makeEnvGetter({
            TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
            CREEM_API_KEY: 'creem_test_secret',
            CREEM_PRODUCT_PRO_MONTHLY: 'prod_pro_monthly',
        }),
        fetchFn: async () => new Response(JSON.stringify({ success: true }), { status: 200 }),
    });

    await assert.rejects(
        () => dispatch(
            makeFakeRequest({ 'cf-connecting-ip': '1.2.3.4' }),
            {
                method: 'POST',
                path: '/api/billing/checkout',
                query: new URLSearchParams(),
                payload: { tier_id: 'pro', billing_cycle: 'monthly', currency: 'cny', turnstile_token: 'tok_123' },
            },
            async () => ({ userId: 'user-1', email: 'u1@example.com', amr: [{ method: 'password', timestamp: nowSec }] })
        ),
        (err) => err.status === 403 && err.details?.code === 'step_up_required'
    );

    await assert.rejects(
        () => dispatch(
            makeFakeRequest(),
            {
                method: 'POST',
                path: '/api/billing/checkout',
                query: new URLSearchParams(),
                payload: { tier_id: 'pro', billing_cycle: 'monthly', currency: 'cny', turnstile_token: 'tok_123' },
            },
            async () => ({ userId: 'user-1', email: 'u1@example.com', amr: [{ method: 'otp', timestamp: nowSec - 900 }] })
        ),
        (err) => err.status === 403 && err.details?.code === 'step_up_expired'
    );
});

test('Billing checkout enforces Cloudflare Turnstile verification and hostname match', async () => {
    const db = createBillingMemoryDb();
    const nowSec = Math.floor(Date.now() / 1000);
    const freshAuth = async () => ({
        userId: 'user-1',
        email: 'u1@example.com',
        amr: [{ method: 'otp', timestamp: nowSec - 20 }],
    });

    const missingSecretHandler = createAuthoritativeHandler(db, {
        getEnv: makeEnvGetter({}),
    });
    await assert.rejects(
        () => missingSecretHandler.dispatch(
            makeFakeRequest(),
            {
                method: 'POST',
                path: '/api/billing/checkout',
                query: new URLSearchParams(),
                payload: { tier_id: 'pro', billing_cycle: 'monthly', currency: 'cny', turnstile_token: 'tok' },
            },
            freshAuth
        ),
        (err) => err.status === 503
    );

    const mismatchHostHandler = createAuthoritativeHandler(db, {
        getEnv: makeEnvGetter({
            TURNSTILE_SECRET_KEY: 'secret_ts',
            TURNSTILE_ALLOWED_HOSTNAMES: 'wwwatlasai.com',
        }),
        fetchFn: async () => new Response(JSON.stringify({ success: true, hostname: 'attacker.example' }), { status: 200 }),
    });
    await assert.rejects(
        () => mismatchHostHandler.dispatch(
            makeFakeRequest(),
            {
                method: 'POST',
                path: '/api/billing/checkout',
                query: new URLSearchParams(),
                payload: { tier_id: 'pro', billing_cycle: 'monthly', currency: 'cny', turnstile_token: 'tok' },
            },
            freshAuth
        ),
        (err) => err.status === 403 && err.details?.code === 'turnstile_hostname_mismatch'
    );
});

test('Creem checkout persists authoritative price, sanitizes redirect, and verifies webhook idempotently', async () => {
    const db = createBillingMemoryDb();
    const nowSec = Math.floor(Date.now() / 1000);
    let capturedCreemRequest = null;

    const { dispatch } = createAuthoritativeHandler(db, {
        getEnv: makeEnvGetter({
            TURNSTILE_SECRET_KEY: 'secret_ts',
            TURNSTILE_ALLOWED_HOSTNAMES: 'wwwatlasai.com',
            CREEM_API_KEY: 'creem_test_key_123',
            CREEM_PRODUCT_MAP_JSON: JSON.stringify({ 'pro:monthly': 'prod_creem_pro_m' }),
        }),
        fetchFn: async (url, init) => {
            if (String(url).includes('challenges.cloudflare.com/turnstile')) {
                return new Response(JSON.stringify({ success: true, hostname: 'wwwatlasai.com' }), { status: 200 });
            }
            if (String(url) === 'https://test-api.creem.io/v1/checkouts') {
                capturedCreemRequest = { url, headers: init.headers, body: JSON.parse(init.body) };
                return new Response(
                    JSON.stringify({
                        id: 'ch_creem_999',
                        checkout_url: 'https://checkout.creem.io/pay/ch_creem_999',
                    }),
                    { status: 200 }
                );
            }
            throw new Error(`Unexpected URL ${url}`);
        },
    });

    const userSession = async () => ({
        userId: 'user-creem-1',
        email: 'buyer@wwwatlasai.com',
        amr: [{ method: 'otp', timestamp: nowSec - 15 }],
    });

    const createRes = await dispatch(
        makeFakeRequest({ 'cf-connecting-ip': '203.0.113.5' }),
        {
            method: 'POST',
            path: '/api/billing/checkout',
            query: new URLSearchParams(),
            payload: {
                tier_id: 'pro',
                billing_cycle: 'monthly',
                currency: 'cny',
                provider: 'creem',
                turnstile_token: 'valid_ts_token',
                success_url: 'https://evil.example/steal',
            },
        },
        userSession
    );

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.checkout_url, 'https://checkout.creem.io/pay/ch_creem_999');
    const orderId = createRes.body.order.id;
    assert.equal(createRes.body.order.expected_amount_minor, BILLING_PLANS.pro.monthly.cny);
    assert.equal(createRes.body.order.status, 'pending');
    assert.equal(capturedCreemRequest.body.product_id, 'prod_creem_pro_m');
    assert.equal(capturedCreemRequest.body.metadata.order_id, orderId);
    assert.match(capturedCreemRequest.body.success_url, /^https:\/\/wwwatlasai\.com\/checkout\.html\?order_id=ord-/);

    // Other users cannot query this order
    await assert.rejects(
        () => dispatch(
            makeFakeRequest(),
            { method: 'GET', path: '/api/billing/order', query: new URLSearchParams({ id: orderId }), payload: {} },
            async () => 'other-user-id'
        ),
        (err) => err.status === 404
    );

    // Reject spoofed webhook signature
    const webhookSecret = 'whsec_creem_test_secret';
    const webhookBody = JSON.stringify({
        id: 'evt_creem_001',
        eventType: 'checkout.completed',
        object: {
            id: 'ch_creem_999',
            request_id: orderId,
            customer: { id: 'cust_1' },
            subscription: { id: 'sub_1', current_period_end_date: '2027-01-04T00:00:00Z' },
            metadata: { order_id: orderId, user_id: 'user-creem-1', tier_id: 'pro', billing_cycle: 'monthly' },
        },
    });
    await assert.rejects(
        () => processPaymentWebhook({
            provider: 'creem',
            rawBody: webhookBody,
            headers: new Headers({ 'creem-signature': 'deadbeef' }),
            secret: webhookSecret,
            db,
        }),
        (err) => err.status === 401
    );

    // Accept valid HMAC-SHA256 webhook signature and activate entitlement
    const validSig = await computeHmacSha256Hex(webhookBody, webhookSecret);
    const webhookRes = await processPaymentWebhook({
        provider: 'creem',
        rawBody: webhookBody,
        headers: new Headers({ 'creem-signature': validSig }),
        secret: webhookSecret,
        db,
    });
    assert.equal(webhookRes.duplicate, false);
    assert.equal(webhookRes.status, 'paid');

    const statusRes = await dispatch(
        makeFakeRequest(),
        { method: 'GET', path: '/api/billing/status', query: new URLSearchParams(), payload: {} },
        userSession
    );
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.entitlement.tier_id, 'pro');
    assert.equal(statusRes.body.entitlement.status, 'active');

    // Duplicate webhook event is safely idempotent
    const replayRes = await processPaymentWebhook({
        provider: 'creem',
        rawBody: webhookBody,
        headers: new Headers({ 'creem-signature': validSig }),
        secret: webhookSecret,
        db,
    });
    assert.equal(replayRes.duplicate, true);
});

test('Lemon Squeezy checkout + webhook signature activates and refunds cleanly', async () => {
    const db = createBillingMemoryDb();
    const nowSec = Math.floor(Date.now() / 1000);
    const { dispatch } = createAuthoritativeHandler(db, {
        getEnv: makeEnvGetter({
            TURNSTILE_SECRET_KEY: 'secret_ts',
            LEMON_SQUEEZY_API_KEY: 'ls_live_key',
            LEMON_SQUEEZY_STORE_ID: '4242',
            LEMON_VARIANT_MAX_ANNUAL: '998877',
        }),
        fetchFn: async (url) => {
            if (String(url).includes('challenges.cloudflare.com/turnstile')) {
                return new Response(JSON.stringify({ success: true }), { status: 200 });
            }
            if (String(url) === 'https://api.lemonsqueezy.com/v1/checkouts') {
                return new Response(
                    JSON.stringify({
                        data: { id: 'ls_ch_1', attributes: { url: 'https://atlas.lemonsqueezy.com/checkout/buy/ls_ch_1' } },
                    }),
                    { status: 201 }
                );
            }
            throw new Error(`Unexpected URL ${url}`);
        },
    });

    const createRes = await dispatch(
        makeFakeRequest(),
        {
            method: 'POST',
            path: '/api/billing/checkout',
            query: new URLSearchParams(),
            payload: {
                tier_id: 'max',
                billing_cycle: 'annual',
                currency: 'usd',
                provider: 'lemonsqueezy',
                turnstile_token: 'tok_ls',
                success_url: 'https://wwwatlasai.com/checkout.html',
            },
        },
        async () => ({ userId: 'user-ls-1', email: 'ls@example.com', amr: [{ method: 'otp', timestamp: nowSec - 5 }] })
    );
    const orderId = createRes.body.order.id;
    assert.equal(createRes.body.order.expected_amount_minor, BILLING_PLANS.max.annual.usd);

    const lsSecret = 'ls_whsec_abc';
    const paidBody = JSON.stringify({
        meta: {
            event_name: 'order_created',
            webhook_id: 'ls_evt_1',
            custom_data: { order_id: orderId, user_id: 'user-ls-1', tier_id: 'max', billing_cycle: 'annual' },
        },
        data: { id: 'ls_ord_100', attributes: { status: 'paid', customer_id: 77 } },
    });
    const paidSig = await computeHmacSha256Hex(paidBody, lsSecret);
    await processPaymentWebhook({
        provider: 'lemonsqueezy',
        rawBody: paidBody,
        headers: new Headers({ 'X-Signature': paidSig }),
        secret: lsSecret,
        db,
    });
    assert.equal((await db.findEntitlement('user-ls-1')).tier_id, 'max');

    const refundBody = JSON.stringify({
        meta: {
            event_name: 'order_refunded',
            webhook_id: 'ls_evt_2',
            custom_data: { order_id: orderId, user_id: 'user-ls-1' },
        },
        data: { id: 'ls_ord_100', attributes: { status: 'refunded' } },
    });
    const refundSig = await computeHmacSha256Hex(refundBody, lsSecret);
    await processPaymentWebhook({
        provider: 'lemonsqueezy',
        rawBody: refundBody,
        headers: new Headers({ 'X-Signature': refundSig }),
        secret: lsSecret,
        db,
    });
    const revoked = await db.findEntitlement('user-ls-1');
    assert.equal(revoked.status, 'refunded');
    assert.equal(revoked.tier_id, 'free');
});

test('sanitizeSuccessUrl blocks untrusted domains and preserves allowed origin', () => {
    const blocked = sanitizeSuccessUrl('https://phishing.site/pwn', 'ord-abc12345');
    assert.equal(blocked, 'https://wwwatlasai.com/checkout.html?order_id=ord-abc12345');

    const allowed = sanitizeSuccessUrl('http://localhost:8000/checkout.html?tier=pro', 'ord-abc12345');
    assert.equal(allowed, 'http://localhost:8000/checkout.html?tier=pro&order_id=ord-abc12345');
});

test('Public site-gate verify-turnstile issues tamper-proof HMAC pass and rejects forgery', async () => {
    const db = createBillingMemoryDb();
    const { dispatch } = createAuthoritativeHandler(db, {
        getEnv: makeEnvGetter({
            TURNSTILE_SECRET_KEY: 'secret_ts_gate',
            ATLAS_SITE_GATE_SECRET: 'hmac_signing_key_gate',
            TURNSTILE_ALLOWED_HOSTNAMES: 'wwwatlasai.com',
        }),
        fetchFn: async (_url, init) => {
            const params = new URLSearchParams(init.body);
            if (params.get('response') === 'good_tok') {
                return new Response(JSON.stringify({ success: true, hostname: 'wwwatlasai.com' }), { status: 200 });
            }
            return new Response(JSON.stringify({ success: false, 'error-codes': ['invalid-input-response'] }), { status: 200 });
        },
    });

    // Rejects invalid Turnstile token on anonymous visitor request
    await assert.rejects(
        () => dispatch(
            makeFakeRequest({ 'cf-connecting-ip': '203.0.113.8' }),
            { method: 'POST', path: '/api/security/verify-turnstile', query: new URLSearchParams(), payload: { turnstile_token: 'bad_tok' } },
            async () => null
        ),
        (err) => err.status === 403 && err.details?.code === 'turnstile_failed'
    );

    // Issues signed gate_token on valid Turnstile token without requiring login
    const verifyRes = await dispatch(
        makeFakeRequest({ 'cf-connecting-ip': '203.0.113.8' }),
        { method: 'POST', path: '/api/security/verify-turnstile', query: new URLSearchParams(), payload: { turnstile_token: 'good_tok' } },
        async () => null
    );
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.verified, true);
    assert.ok(verifyRes.body.gate_token);

    // Server verifies genuine gate_token and rejects forged/tampered tokens
    const validCheck = await dispatch(
        makeFakeRequest(),
        { method: 'POST', path: '/api/security/verify-gate-pass', query: new URLSearchParams(), payload: { gate_token: verifyRes.body.gate_token } },
        async () => null
    );
    assert.equal(validCheck.body.valid, true);

    const tamperedCheck = await dispatch(
        makeFakeRequest(),
        { method: 'POST', path: '/api/security/verify-gate-pass', query: new URLSearchParams(), payload: { gate_token: `${verifyRes.body.gate_token}x` } },
        async () => null
    );
    assert.equal(tamperedCheck.body.valid, false);
    assert.equal(tamperedCheck.body.reason, 'invalid_signature');

    // Direct expiry helper verification
    const expired = await verifySiteGatePass(verifyRes.body.gate_token, 'hmac_signing_key_gate', {
        nowMs: (verifyRes.body.expires_at + 10) * 1000,
    });
    assert.equal(expired.valid, false);
    assert.equal(expired.reason, 'expired');
});

function toBase64Url(input) {
    const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

test('App Store JWS sync verifies signature, reconciles tiers, and blocks account theft', async () => {
    const db = createBillingMemoryDb();
    const keyPair = await globalThis.crypto.subtle.generateKey(
        { name: 'ECDSA', namedCurve: 'P-256' },
        true,
        ['sign', 'verify']
    );
    const makeSignedJws = async (payloadObj) => {
        const hdr = toBase64Url(JSON.stringify({ alg: 'ES256', x5c: ['dummy'] }));
        const pay = toBase64Url(JSON.stringify(payloadObj));
        const sig = await globalThis.crypto.subtle.sign(
            { name: 'ECDSA', hash: 'SHA-256' },
            keyPair.privateKey,
            new TextEncoder().encode(`${hdr}.${pay}`)
        );
        return `${hdr}.${pay}.${toBase64Url(sig)}`;
    };

    const { dispatch } = createAuthoritativeHandler(db, {
        getEnv: makeEnvGetter({ ALLOW_XCODE_STOREKIT_SYNC: 'true' }),
    });

    const proJws = await makeSignedJws({
        transactionId: 'tx_1001',
        originalTransactionId: 'orig_1001',
        bundleId: 'com.yexufeng.atlasai',
        productId: 'com.yexufeng.atlasai.pro.annual',
        environment: 'Xcode',
        expiresDate: Date.now() + 86400 * 30 * 1000,
    });

    const syncRes = await dispatch(
        makeFakeRequest(),
        {
            method: 'POST',
            path: '/api/billing/app-store/sync',
            query: new URLSearchParams(),
            payload: { signed_transaction: proJws, _test_spki_key: keyPair.publicKey },
        },
        async () => ({ userId: 'user-ios-1', email: 'ios@example.com' })
    );
    assert.equal(syncRes.status, 200);
    assert.equal(syncRes.body.entitlement.tier_id, 'pro');
    assert.equal(syncRes.body.entitlement.provider, 'app_store');

    // Another user cannot steal the same originalTransactionId
    await assert.rejects(
        () => dispatch(
            makeFakeRequest(),
            {
                method: 'POST',
                path: '/api/billing/app-store/sync',
                query: new URLSearchParams(),
                payload: { signed_transaction: proJws, _test_spki_key: keyPair.publicKey },
            },
            async () => ({ userId: 'user-thief', email: 'thief@example.com' })
        ),
        (err) => err.status === 409
    );

    // Higher existing Creem tier (ultra) is preserved when syncing a lower StoreKit tier (plus)
    await db.upsertEntitlement('user-combo', {
        tier_id: 'ultra',
        billing_cycle: 'monthly',
        status: 'active',
        provider: 'creem',
    });
    const plusJws = await makeSignedJws({
        transactionId: 'tx_2002',
        originalTransactionId: 'orig_2002',
        bundleId: 'com.yexufeng.atlasai',
        productId: 'com.yexufeng.atlasai.plus.monthly',
        environment: 'Production',
        expiresDate: Date.now() + 86400 * 30 * 1000,
    });
    const comboRes = await dispatch(
        makeFakeRequest(),
        {
            method: 'POST',
            path: '/api/billing/app-store/sync',
            query: new URLSearchParams(),
            payload: { signed_transaction: plusJws, _test_spki_key: keyPair.publicKey },
        },
        async () => ({ userId: 'user-combo', email: 'combo@example.com' })
    );
    assert.equal(comboRes.body.entitlement.tier_id, 'ultra');
    assert.equal(comboRes.body.entitlement.provider, 'creem');
});

test('Email notification relay restricts recipients, deduplicates, and forwards to Resend', async () => {
    const db = createBillingMemoryDb();
    let resendCalls = 0;
    const { dispatch } = createAuthoritativeHandler(db, {
        getEnv: makeEnvGetter({
            RESEND_API_KEY: 're_test_123',
            ATLAS_EMAIL_FROM: 'ATLAS <notifications@wwwatlasai.com>',
            ATLAS_SUPPORT_EMAIL: 'yexufeng888@gmail.com',
        }),
        fetchFn: async () => {
            resendCalls += 1;
            return new Response(JSON.stringify({ id: 'email_msg_99' }), { status: 200 });
        },
    });

    await assert.rejects(
        () => dispatch(
            makeFakeRequest({ 'Idempotency-Key': 'email-dedupe-1' }),
            {
                method: 'POST',
                path: '/api/notifications/email',
                query: new URLSearchParams(),
                payload: {
                    scenario: 'daily_brief',
                    to: ['stranger@evil.example'],
                    subject: 'Hi',
                    text: 'Body',
                    deduplication_key: 'email-dedupe-1',
                },
            },
            async () => ({ userId: 'user-1', email: 'owner@example.com' })
        ),
        (err) => err.status === 403 && err.details?.code === 'recipient_forbidden'
    );

    const first = await dispatch(
        makeFakeRequest({ 'Idempotency-Key': 'email-dedupe-2' }),
        {
            method: 'POST',
            path: '/api/notifications/email',
            query: new URLSearchParams(),
            payload: {
                scenario: 'daily_brief',
                to: ['owner@example.com'],
                subject: 'Morning Brief',
                text: 'Today tasks...',
                deduplication_key: 'email-dedupe-2',
            },
        },
        async () => ({ userId: 'user-1', email: 'owner@example.com' })
    );
    assert.equal(first.status, 200);
    assert.equal(first.body.status, 'sent');
    assert.equal(resendCalls, 1);

    const replay = await dispatch(
        makeFakeRequest({ 'Idempotency-Key': 'email-dedupe-2' }),
        {
            method: 'POST',
            path: '/api/notifications/email',
            query: new URLSearchParams(),
            payload: {
                scenario: 'daily_brief',
                to: ['owner@example.com'],
                subject: 'Morning Brief',
                text: 'Today tasks...',
                deduplication_key: 'email-dedupe-2',
            },
        },
        async () => ({ userId: 'user-1', email: 'owner@example.com' })
    );
    assert.equal(replay.body.status, 'already_sent');
    assert.equal(replay.body.deduplicated, true);
    assert.equal(resendCalls, 1);
});

test('Device push token endpoint registers and deletes Live Activity tokens', async () => {
    const db = createBillingMemoryDb();
    const { dispatch } = createAuthoritativeHandler(db, { getEnv: makeEnvGetter({}) });
    const reg = await dispatch(
        makeFakeRequest(),
        {
            method: 'POST',
            path: '/api/devices/push-token',
            query: new URLSearchParams(),
            payload: {
                device_id: 'iphone-18-pro-01',
                platform: 'ios',
                token_kind: 'live_activity',
                push_token: 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4',
                thread_id: 'thr-123456',
            },
        },
        async () => ({ userId: 'user-1', email: 'owner@example.com' })
    );
    assert.equal(reg.status, 200);
    assert.equal(reg.body.registered, true);
    assert.equal(db._pushTokens.size, 1);

    const del = await dispatch(
        makeFakeRequest(),
        {
            method: 'DELETE',
            path: '/api/devices/push-token',
            query: new URLSearchParams(),
            payload: { device_id: 'iphone-18-pro-01', token_kind: 'live_activity' },
        },
        async () => ({ userId: 'user-1', email: 'owner@example.com' })
    );
    assert.equal(del.status, 200);
    assert.equal(db._pushTokens.size, 0);
});

