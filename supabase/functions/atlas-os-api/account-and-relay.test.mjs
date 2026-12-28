import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthoritativeHandler } from './server-handler.mjs';
import {
    USER_OWNED_TABLES_DELETE_ORDER,
    createApnsJwt,
    dispatchLiveActivityApnsPush,
    issueVectisSessionToken,
    sanitizeBotInboundEvent
} from './account-and-relay.mjs';

function makeAuthReq(userId = '11111111-1111-4111-8111-111111111111', amr = ['pwd']) {
    return {
        request: { headers: { get: () => null } },
        session: { userId, email: 'user@example.com', emailVerified: true, amr }
    };
}

test('DELETE /api/account removes user data & auth identity, rejects PATs and reports partial failure honestly', async () => {
    const calls = [];
    const db = {
        async deleteAccountData(userId, orderedTables) {
            calls.push({ kind: 'data', userId, count: orderedTables.length });
            return { ok: true };
        },
        async deleteAuthUser(userId) {
            calls.push({ kind: 'auth', userId });
            return { ok: true };
        }
    };
    const { dispatch } = createAuthoritativeHandler(db);
    const { request, session } = makeAuthReq();

    const patSession = { userId: session.userId, amr: ['pat'], tokenScopes: ['read', 'write'] };
    await assert.rejects(
        () => dispatch(request, { method: 'DELETE', path: '/api/account', query: new URLSearchParams(), payload: {} }, async () => patSession),
        (err) => err.status === 403
    );

    const res = await dispatch(
        request,
        { method: 'DELETE', path: '/api/account', query: new URLSearchParams(), payload: {} },
        async () => session
    );
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true, deleted: true });
    assert.equal(calls.length, 2);
    assert.equal(calls[0].count, USER_OWNED_TABLES_DELETE_ORDER.length);
    assert.ok(USER_OWNED_TABLES_DELETE_ORDER.includes('atlas_bot_inbound_events'));
    assert.ok(USER_OWNED_TABLES_DELETE_ORDER.indexOf('atlas_conversation_messages') < USER_OWNED_TABLES_DELETE_ORDER.indexOf('atlas_conversation_threads'));

    const failingDb = {
        async deleteAccountData() {
            return { ok: false, stage: 'atlas_tasks' };
        },
        async deleteAuthUser() {
            return { ok: true };
        }
    };
    const failingHandler = createAuthoritativeHandler(failingDb);
    await assert.rejects(
        () => failingHandler.dispatch(request, { method: 'DELETE', path: '/api/account', query: new URLSearchParams(), payload: {} }, async () => session),
        (err) => err.status === 500 && err.details?.stage === 'atlas_tasks'
    );
});

test('POST/GET /api/bots/inbound redacts secrets, validates channel, and deduplicates events', async () => {
    const store = [];
    const db = {
        async insertBotInboundEvent(row) {
            const exists = store.some((r) => r.user_id === row.user_id && r.channel === row.channel && r.external_event_id === row.external_event_id);
            if (exists) return null;
            store.push(row);
            return row;
        },
        async listBotInboundEvents(userId, limit) {
            return store.filter((r) => r.user_id === userId).slice(0, limit);
        }
    };
    const { dispatch } = createAuthoritativeHandler(db);
    const { request, session } = makeAuthReq();

    const sanitized = sanitizeBotInboundEvent({
        channel: 'telegram',
        external_event_id: 'upd-100',
        text: 'Check key sk-secretTokenValue1234567890'
    });
    assert.equal(sanitized.ok, true);
    assert.ok(!sanitized.summary_text.includes('sk-secretTokenValue'));

    const first = await dispatch(
        request,
        {
            method: 'POST',
            path: '/api/bots/inbound',
            query: new URLSearchParams(),
            payload: {
                channel: 'telegram',
                external_event_id: 'upd-101',
                sender_name: '@alice',
                text: 'Remind me about launch Bearer abcdefghijklmnopqrstuvwxyz'
            }
        },
        async () => session
    );
    assert.equal(first.status, 201);
    assert.equal(first.body.accepted, true);
    assert.equal(first.body.deduplicated, false);
    assert.ok(!first.body.event.summary_text.includes('abcdefghijklmnopqrstuvwxyz'));
    assert.equal(first.body.event.user_id, undefined);

    const dup = await dispatch(
        request,
        {
            method: 'POST',
            path: '/api/bots/inbound',
            query: new URLSearchParams(),
            payload: {
                channel: 'telegram',
                external_event_id: 'upd-101',
                text: 'Duplicate delivery'
            }
        },
        async () => session
    );
    assert.equal(dup.status, 200);
    assert.equal(dup.body.deduplicated, true);

    const list = await dispatch(
        request,
        { method: 'GET', path: '/api/bots/inbound', query: new URLSearchParams('limit=10'), payload: {} },
        async () => session
    );
    assert.equal(list.status, 200);
    assert.equal(list.body.events.length, 1);
});

test('APNs Live Activity dispatch returns honest unconfigured status and signs ES256 JWT when configured', async () => {
    const unconfigured = await dispatchLiveActivityApnsPush({
        pushToken: '0123456789abcdef0123456789abcdef',
        contentState: { phaseRaw: 'result' },
        getEnv: () => ''
    });
    assert.equal(unconfigured.dispatched, false);
    assert.equal(unconfigured.reason, 'apns_unconfigured');

    const pair = await crypto.subtle.generateKey(
        { name: 'ECDSA', namedCurve: 'P-256' },
        true,
        ['sign', 'verify']
    );
    const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
    let b64 = '';
    for (const byte of pkcs8) b64 += String.fromCharCode(byte);
    const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(b64)}\n-----END PRIVATE KEY-----`;

    const jwt = await createApnsJwt({
        teamId: 'TEAM123456',
        keyId: 'KEY1234567',
        privateKeyPem: pem,
        nowEpochSec: 1700000000
    });
    assert.equal(jwt.split('.').length, 3);

    let capturedUrl = '';
    let capturedHeaders = null;
    const sent = await dispatchLiveActivityApnsPush({
        pushToken: '0123456789abcdef0123456789abcdef',
        bundleId: 'com.yexufeng.atlasai',
        contentState: { phaseRaw: 'result', statusText: 'Done' },
        alert: { title: 'ATLAS', body: 'Ready' },
        getEnv: (name) => ({
            APNS_KEY_ID: 'KEY1234567',
            APNS_TEAM_ID: 'TEAM123456',
            APNS_PRIVATE_KEY: pem,
            APNS_USE_SANDBOX: 'true'
        })[name] || '',
        fetchFn: async (url, init) => {
            capturedUrl = url;
            capturedHeaders = init.headers;
            return new Response('', { status: 200, headers: { 'apns-id': 'apns-test-123' } });
        },
        nowEpochSec: 1700000000
    });
    assert.equal(sent.dispatched, true);
    assert.equal(sent.apns_id, 'apns-test-123');
    assert.equal(capturedUrl, 'https://api.sandbox.push.apple.com/3/device/0123456789abcdef0123456789abcdef');
    assert.equal(capturedHeaders['apns-topic'], 'com.yexufeng.atlasai.push-type.liveactivity');
    assert.equal(capturedHeaders['apns-priority'], '10');
});

test('POST /api/vectis/token enforces session auth, handles unconfigured honestly, and mints ephemeral Gemini tokens without leaking keys', async () => {
    const unconfiguredHandler = createAuthoritativeHandler({}, { getEnv: () => '' });
    const { request, session } = makeAuthReq();

    // Reject PATs
    const patSession = { userId: session.userId, amr: ['pat'], tokenScopes: ['read', 'write'] };
    await assert.rejects(
        () => unconfiguredHandler.dispatch(request, { method: 'POST', path: '/api/vectis/token', query: new URLSearchParams(), payload: {} }, async () => patSession),
        (err) => err.status === 403
    );

    // Honest 503 when neither GEMINI_API_KEY nor VECTIS_RELAY_TOKEN is set
    await assert.rejects(
        () => unconfiguredHandler.dispatch(request, { method: 'POST', path: '/api/vectis/token', query: new URLSearchParams(), payload: {} }, async () => session),
        (err) => err.status === 503 && err.message === 'vectis_relay_unconfigured'
    );

    // Relay token mode
    const relayRes = await issueVectisSessionToken({
        getEnv: (k) => ({
            VECTIS_RELAY_TOKEN: 'relay-eph-123',
            VECTIS_INTERACTIONS_URL: 'https://relay.example/v1beta/interactions',
            VECTIS_LIVE_WS_URL: 'wss://relay.example/ws/bidi'
        })[k] || '',
        nowMs: 1700000000000
    });
    assert.equal(relayRes.ok, true);
    assert.equal(relayRes.body.token, 'relay-eph-123');
    assert.equal(relayRes.body.interactions_url, 'https://relay.example/v1beta/interactions');

    // Gemini ephemeral token minting never exposes GEMINI_API_KEY
    let mintHeaders = null;
    const mintRes = await issueVectisSessionToken({
        getEnv: (k) => (k === 'GEMINI_API_KEY' ? 'AIza-server-secret-never-leak' : ''),
        fetchFn: async (_url, init) => {
            mintHeaders = init.headers;
            return new Response(JSON.stringify({
                name: 'auth_tokens/ephemeral-xyz',
                expireTime: '2026-12-25T11:00:00Z'
            }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
    });
    assert.equal(mintRes.ok, true);
    assert.equal(mintHeaders['x-goog-api-key'], 'AIza-server-secret-never-leak');
    assert.equal(mintRes.body.token, 'auth_tokens/ephemeral-xyz');
    assert.ok(!JSON.stringify(mintRes.body).includes('AIza-server-secret-never-leak'));
    assert.ok(mintRes.body.live_ws_url.includes('BidiGenerateContentConstrained'));
});
