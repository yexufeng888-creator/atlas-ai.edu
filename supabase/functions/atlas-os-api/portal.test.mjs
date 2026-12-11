import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthoritativeHandler } from './server-handler.mjs';
import { mapDirectRestRequest, sha256Hex } from './portal.mjs';

function makeInMemoryPortalDb() {
    const tokens = [];
    const shares = [];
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
        async listRows(table, userId) {
            if (table === 'atlas_tasks') return tasks.filter((t) => t.user_id === userId && !t.deleted_at);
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
});
