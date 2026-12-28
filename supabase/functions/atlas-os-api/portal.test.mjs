import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthoritativeHandler } from './server-handler.mjs';
import { mapDirectRestRequest, sha256Hex } from './portal.mjs';

function makeInMemoryPortalDb() {
    const tokens = [];
    const shares = [];
    const usage = [];
    const audit = [];
    const devices = [
        {
            user_id: 'user-1',
            device_id: 'macbook-pro-m3',
            platform: 'macos',
            token_kind: 'apns_alert',
            push_token: 'abc123def456abc123def456',
            updated_at: '2026-12-11T06:00:00Z'
        }
    ];
    const tasks = [
        {
            id: 'task-1',
            user_id: 'user-1',
            title: 'Test PAT access',
            status: 'todo',
            priority: 'high',
            version: 1,
            deleted_at: null
        }
    ];

    return {
        tokens,
        shares,
        usage,
        audit,
        async listRows(table, userId) {
            if (table === 'atlas_tasks') return tasks.filter((t) => t.user_id === userId && !t.deleted_at);
            if (table === 'atlas_memories') {
                return [
                    {
                        id: 'mem-1',
                        user_id: userId,
                        title: 'ATLAS Architecture Review',
                        content: 'Zero latency local RAG notes for Friday meeting',
                        category: 'work',
                        tags: ['architecture', 'v2'],
                        updated_at: '2026-12-11T05:00:00Z',
                        deleted_at: null
                    }
                ];
            }
            return [];
        },
        async insertRow(table, row) {
            if (table === 'atlas_tasks') tasks.push(row);
            return row;
        },
        async findRow(table, userId, entityId) {
            if (table === 'atlas_tasks') return tasks.find((t) => t.user_id === userId && t.id === entityId) || null;
            return null;
        },
        async findPreferences() { return null; },
        async isStateInitialized() { return true; },
        async findSyncOperation() { return null; },
        async recordSyncOperation() {},
        async getCursorSeq() { return 42; },
        async listDevicePushTokens(userId) {
            return devices.filter((d) => d.user_id === userId);
        },
        async listApiTokens(userId) {
            return tokens.filter((t) => t.user_id === userId);
        },
        async insertApiToken(row) {
            tokens.push(row);
            return row;
        },
        async revokeApiToken(userId, id, ts) {
            const match = tokens.find((t) => t.user_id === userId && t.id === id && !t.revoked_at);
            if (!match) return null;
            match.revoked_at = ts;
            return match;
        },
        async listSharedSnapshots(userId) {
            return shares.filter((s) => s.user_id === userId);
        },
        async insertSharedSnapshot(row) {
            shares.push(row);
            return row;
        },
        async findSharedSnapshot(slug) {
            return shares.find((s) => s.slug === slug) || null;
        },
        async deleteSharedSnapshot(userId, slug) {
            const idx = shares.findIndex((s) => s.user_id === userId && s.slug === slug);
            if (idx < 0) return false;
            shares.splice(idx, 1);
            return true;
        },
        async listInferenceUsage(userId) {
            return usage.filter((u) => u.user_id === userId);
        },
        async insertInferenceUsage(row) {
            usage.push(row);
            return row;
        },
        async listAuditEvents(userId) {
            return audit.filter((a) => a.user_id === userId);
        },
        async insertAuditEvent(row) {
            audit.push(row);
            return row;
        }
    };
}

test('Personal API tokens hash secret, omit token_hash on list, and enforce PAT boundary & scopes', async () => {
    const db = makeInMemoryPortalDb();
    const { dispatch } = createAuthoritativeHandler(db);
    const jwtUser = async () => ({ userId: 'user-1', email: 'test@wwwatlasai.com', amr: [{ method: 'password' }] });

    const created = await dispatch(
        { headers: new Headers() },
        { method: 'POST', path: '/api/tokens', query: new URLSearchParams(), payload: { name: 'Cursor MCP', scopes: ['read'] } },
        jwtUser
    );
    assert.equal(created.status, 201);
    assert.ok(created.body.plaintext_token.startsWith('atlas_pat_'));
    assert.equal(created.body.token.token_hash, undefined);

    const expectedHash = await sha256Hex(created.body.plaintext_token);
    assert.equal(db.tokens[0].token_hash, expectedHash);

    const listed = await dispatch(
        { headers: new Headers() },
        { method: 'GET', path: '/api/tokens', query: new URLSearchParams(), payload: {} },
        jwtUser
    );
    assert.equal(listed.status, 200);
    assert.equal(listed.body.tokens.length, 1);
    assert.equal(listed.body.tokens[0].token_hash, undefined);
    assert.equal(listed.body.tokens[0].user_id, undefined);

    const patReadOnly = async () => ({ userId: 'user-1', amr: ['pat'], tokenScopes: ['read'] });
    const patTasks = await dispatch(
        { headers: new Headers() },
        { method: 'GET', path: '/api/tasks', query: new URLSearchParams(), payload: {} },
        patReadOnly
    );
    assert.equal(patTasks.status, 200);
    assert.equal(patTasks.body.tasks.length, 1);

    await assert.rejects(
        dispatch(
            { headers: new Headers() },
            { method: 'POST', path: '/api/tasks', query: new URLSearchParams(), payload: { title: 'Blocked' } },
            patReadOnly
        ),
        (err) => err.status === 403
    );

    const patReadWrite = async () => ({ userId: 'user-1', amr: ['pat'], tokenScopes: ['read', 'write'] });
    await assert.rejects(
        dispatch(
            { headers: new Headers() },
            { method: 'GET', path: '/api/billing/status', query: new URLSearchParams(), payload: {} },
            patReadWrite
        ),
        (err) => err.status === 403
    );
    await assert.rejects(
        dispatch(
            { headers: new Headers() },
            { method: 'GET', path: '/api/tokens', query: new URLSearchParams(), payload: {} },
            patReadWrite
        ),
        (err) => err.status === 403
    );

    const revoked = await dispatch(
        { headers: new Headers() },
        { method: 'DELETE', path: `/api/tokens/${created.body.token.id}`, query: new URLSearchParams(), payload: {} },
        jwtUser
    );
    assert.equal(revoked.status, 200);
    assert.equal(revoked.body.revoked, true);
});

test('Devices endpoint lists devices without exposing user_id', async () => {
    const db = makeInMemoryPortalDb();
    const { dispatch } = createAuthoritativeHandler(db);
    const jwtUser = async () => ({ userId: 'user-1', email: 'test@wwwatlasai.com', amr: [] });

    const res = await dispatch(
        { headers: new Headers() },
        { method: 'GET', path: '/api/devices', query: new URLSearchParams(), payload: {} },
        jwtUser
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.sync_seq, 42);
    assert.equal(res.body.devices.length, 1);
    assert.equal(res.body.devices[0].device_id, 'macbook-pro-m3');
    assert.equal(res.body.devices[0].user_id, undefined);
});

test('Shared snapshots publish, resolve anonymously without user_id, block expired, and delete cleanly', async () => {
    const db = makeInMemoryPortalDb();
    const { dispatch } = createAuthoritativeHandler(db);
    const jwtUser = async () => ({ userId: 'user-1', email: 'test@wwwatlasai.com', amr: [] });
    const anonUser = async () => null;

    const created = await dispatch(
        { headers: new Headers() },
        {
            method: 'POST',
            path: '/api/shares',
            query: new URLSearchParams(),
            payload: {
                kind: 'arena',
                title: 'Astryv vs Claude 架构对比',
                model: 'Atlas Astryv vs Claude',
                summary: '对比结论摘要',
                payload: { leftTitle: 'Astryv', rightTitle: 'Claude' }
            }
        },
        jwtUser
    );
    assert.equal(created.status, 201);
    const slug = created.body.share.slug;
    assert.ok(created.body.share_url.endsWith(`/share.html?s=${slug}`));

    const publicRes = await dispatch(
        { headers: new Headers() },
        { method: 'GET', path: '/api/shares/public', query: new URLSearchParams(`slug=${slug}`), payload: {} },
        anonUser
    );
    assert.equal(publicRes.status, 200);
    assert.equal(publicRes.body.share.title, 'Astryv vs Claude 架构对比');
    assert.equal(publicRes.body.share.user_id, undefined);

    db.shares[0].expires_at = new Date(Date.now() - 10_000).toISOString();
    await assert.rejects(
        dispatch(
            { headers: new Headers() },
            { method: 'GET', path: '/api/shares/public', query: new URLSearchParams(`slug=${slug}`), payload: {} },
            anonUser
        ),
        (err) => err.status === 404
    );

    const del = await dispatch(
        { headers: new Headers() },
        { method: 'DELETE', path: `/api/shares/${slug}`, query: new URLSearchParams(), payload: {} },
        jwtUser
    );
    assert.equal(del.status, 200);
});

test('mapDirectRestRequest normalizes v1 REST and public share routes', () => {
    assert.deepEqual(mapDirectRestRequest('GET', '/functions/v1/atlas-os-api/v1/tasks'), {
        method: 'GET',
        path: '/api/tasks'
    });
    assert.deepEqual(mapDirectRestRequest('POST', '/functions/v1/atlas-os-api/v1/briefings'), {
        method: 'POST',
        path: '/api/briefings/generate'
    });
    assert.deepEqual(mapDirectRestRequest('GET', '/atlas-os-api/v1/shares/public'), {
        method: 'GET',
        path: '/api/shares/public'
    });
    assert.equal(mapDirectRestRequest('POST', '/functions/v1/atlas-os-api'), null);
    assert.deepEqual(mapDirectRestRequest('GET', '/functions/v1/atlas-os-api/v1/search'), {
        method: 'GET',
        path: '/api/search'
    });
    assert.deepEqual(mapDirectRestRequest('GET', '/functions/v1/atlas-os-api/v1/usage'), {
        method: 'GET',
        path: '/api/usage'
    });
});

test('Unified /api/search ranks exact & keyword hits across tasks and memories, supporting read PAT', async () => {
    const db = makeInMemoryPortalDb();
    const { dispatch } = createAuthoritativeHandler(db);
    const patRead = async () => ({ userId: 'user-1', amr: ['pat'], tokenScopes: ['read'] });

    const res = await dispatch(
        { headers: new Headers() },
        { method: 'GET', path: '/api/search', query: new URLSearchParams('q=architecture&types=memory,task'), payload: {} },
        patRead
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.count, 1);
    assert.equal(res.body.results[0].entity_type, 'memory');
    assert.equal(res.body.results[0].id, 'mem-1');
    assert.ok(res.body.results[0].score >= 60);
});

test('Hosted /api/chat relays authenticated inference with AtlasOS grounding, records /api/usage ledger & enforces quota', async () => {
    const db = makeInMemoryPortalDb();
    let capturedBody = null;
    const fakeFetch = async (_url, opts) => {
        capturedBody = JSON.parse(opts.body);
        return new Response(
            JSON.stringify({ choices: [{ message: { content: '已结合你的架构评审记忆给出建议：优先验证边界校验。' } }] }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
    };
    const { dispatch } = createAuthoritativeHandler(db, {
        getEnv: (k) => (k === 'DEEPSEEK_API_KEY' ? 'sk-test-secret' : ''),
        fetchFn: fakeFetch
    });
    const jwtUser = async () => ({ userId: 'user-1', email: 'test@wwwatlasai.com', amr: [] });

    const chatRes = await dispatch(
        { headers: new Headers() },
        {
            method: 'POST',
            path: '/api/chat',
            query: new URLSearchParams(),
            payload: {
                model: 'atlas-orvynt',
                reasoning_depth: 'high',
                persona: 'architect',
                messages: [{ role: 'user', content: '结合 architecture 记忆安排下一步' }]
            }
        },
        jwtUser
    );
    assert.equal(chatRes.status, 200);
    assert.ok(chatRes.body.reply.includes('边界校验'));
    assert.ok(capturedBody.messages[0].content.includes('ATLAS Architecture Review'));
    assert.equal(db.usage.length, 1);
    assert.equal(db.audit.length, 1);
    assert.equal(db.audit[0].event_type, 'hosted_chat');

    const usageRes = await dispatch(
        { headers: new Headers() },
        { method: 'GET', path: '/api/usage', query: new URLSearchParams(), payload: {} },
        jwtUser
    );
    assert.equal(usageRes.status, 200);
    assert.equal(usageRes.body.usage.daily_used, 1);
    assert.equal(usageRes.body.usage.daily_limit, 40);
    assert.equal(usageRes.body.usage.daily_remaining, 39);
    assert.equal(usageRes.body.usage.recent_audit[0].user_id, undefined);

    // Quota exhaustion check for free tier (40/day)
    const todayPrefix = new Date().toISOString().slice(0, 10);
    for (let i = 0; i < 39; i += 1) {
        db.usage.push({ id: `inf-q-${i}`, user_id: 'user-1', model: 'atlas-astryv', estimated_tokens: 50, latency_ms: 80, created_at: `${todayPrefix}T01:00:00Z` });
    }
    await assert.rejects(
        dispatch(
            { headers: new Headers() },
            { method: 'POST', path: '/api/chat', query: new URLSearchParams(), payload: { model: 'atlas-astryv', messages: [{ role: 'user', content: 'quota check' }] } },
            jwtUser
        ),
        (err) => err.status === 429
    );
});

test('Hosted /api/chat routes atlas-orvynt to ATLAS_ORVYNT_ENDPOINT and preserves DeepSeek fallback for other models', async () => {
    const db = makeInMemoryPortalDb();
    const calls = [];
    const fakeFetch = async (url, opts) => {
        calls.push({ url, headers: opts.headers, body: JSON.parse(opts.body) });
        return new Response(
            JSON.stringify({ choices: [{ message: { content: 'Orvynt remote reply OK' } }] }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
    };
    const envMap = {
        ATLAS_ORVYNT_ENDPOINT: 'https://example-tunnel.trycloudflare.com/v1/chat/completions',
        ATLAS_ORVYNT_REMOTE_MODEL: 'atlas-orvynt-custom',
        DEEPSEEK_API_KEY: 'sk-ds-test'
    };
    const { dispatch } = createAuthoritativeHandler(db, {
        getEnv: (k) => envMap[k] || '',
        fetchFn: fakeFetch
    });
    const jwtUser = async () => ({ userId: 'user-1', email: 'test@wwwatlasai.com', amr: [] });

    const orvyntRes = await dispatch(
        { headers: new Headers() },
        {
            method: 'POST',
            path: '/api/chat',
            query: new URLSearchParams(),
            payload: {
                model: 'atlas-orvynt',
                reasoning_depth: 'max',
                messages: [{ role: 'user', content: 'Hello Orvynt' }]
            }
        },
        jwtUser
    );
    assert.equal(orvyntRes.status, 200);
    assert.equal(calls[0].url, 'https://example-tunnel.trycloudflare.com/v1/chat/completions');
    assert.equal(calls[0].body.model, 'atlas-orvynt-custom');
    assert.equal(calls[0].headers.Authorization, undefined);

    const astryvRes = await dispatch(
        { headers: new Headers() },
        {
            method: 'POST',
            path: '/api/chat',
            query: new URLSearchParams(),
            payload: {
                model: 'atlas-astryv',
                reasoning_depth: 'fast',
                messages: [{ role: 'user', content: 'Hello Astryv' }]
            }
        },
        jwtUser
    );
    assert.equal(astryvRes.status, 200);
    assert.equal(calls[1].url, 'https://api.deepseek.com/chat/completions');
    assert.equal(calls[1].headers.Authorization, 'Bearer sk-ds-test');

    // When optional ATLAS_ORVYNT_API_KEY is configured, forward it as Bearer token.
    envMap.ATLAS_ORVYNT_API_KEY = 'orv-secret';
    await dispatch(
        { headers: new Headers() },
        {
            method: 'POST',
            path: '/api/chat',
            query: new URLSearchParams(),
            payload: {
                model: 'atlas-orvynt',
                messages: [{ role: 'user', content: 'With key' }]
            }
        },
        jwtUser
    );
    assert.equal(calls[2].headers.Authorization, 'Bearer orv-secret');
});

test('Hosted /api/chat injects Tavily real-time web search RAG on recency queries and skips when disabled', async () => {
    const db = makeInMemoryPortalDb();
    const calls = [];
    const orvyntUrl = ['https://', 'example.com', '/v1/chat/completions'].join('');
    const releaseUrl = ['https://', 'example.com', '/release-2026'].join('');
    const fakeFetch = async (url, opts) => {
        const parsedBody = JSON.parse(opts.body);
        calls.push({ url, body: parsedBody });
        if (url.includes('tavily.com')) {
            return new Response(
                JSON.stringify({
                    results: [
                        {
                            title: 'ATLAS 2.0 Release Notes 2026',
                            url: releaseUrl,
                            content: 'ATLAS 2.0 launched in late 2026 with Orvynt 120B.'
                        }
                    ]
                }),
                { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
        }
        return new Response(
            JSON.stringify({ choices: [{ message: { content: '2026 live answer OK' } }] }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
    };
    const envMap = {
        TAVILY_API_KEY: 'tvly-test-key',
        ATLAS_ORVYNT_ENDPOINT: orvyntUrl
    };
    const { dispatch } = createAuthoritativeHandler(db, {
        getEnv: (k) => envMap[k] || '',
        fetchFn: fakeFetch
    });
    const jwtUser = async () => ({ userId: 'user-1', email: 'test@wwwatlasai.com', amr: [] });

    const res = await dispatch(
        { headers: new Headers() },
        {
            method: 'POST',
            path: '/api/chat',
            query: new URLSearchParams(),
            payload: {
                model: 'atlas-orvynt',
                messages: [{ role: 'user', content: '2026 年最新 ATLAS 2.0 发布了什么？' }]
            }
        },
        jwtUser
    );
    assert.equal(res.status, 200);
    assert.equal(calls.length, 2);
    assert.ok(calls[0].url.includes('tavily.com'));
    assert.equal(calls[0].body.api_key, 'tvly-test-key');
    assert.ok(calls[1].body.messages[0].content.includes('实时联网检索结果（Tavily）'));
    assert.ok(calls[1].body.messages[0].content.includes('ATLAS 2.0 Release Notes 2026'));
    assert.equal(res.body.web_sources.length, 1);

    calls.length = 0;
    await dispatch(
        { headers: new Headers() },
        {
            method: 'POST',
            path: '/api/chat',
            query: new URLSearchParams(),
            payload: {
                model: 'atlas-orvynt',
                web_search: false,
                messages: [{ role: 'user', content: '2026 年最新动态' }]
            }
        },
        jwtUser
    );
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, orvyntUrl);
});
