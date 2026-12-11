import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthoritativeHandler } from './server-handler.mjs';
import { sha256Hex } from './portal.mjs';

function makeFakeReq(headersMap = {}) {
    const normalized = new Map(Object.entries(headersMap).map(([k, v]) => [k.toLowerCase(), v]));
    return {
        headers: {
            get(name) {
                return normalized.get(String(name).toLowerCase()) || null;
            }
        }
    };
}

function makeSupportSecurityDb() {
    const tickets = [];
    const messages = [];
    const audit = [];
    const usedTurnstile = new Set();
    const rateLimits = new Map();

    return {
        tickets,
        messages,
        audit,
        async consumeRateLimit(bucket, windowSec, maxHits) {
            const existing = rateLimits.get(bucket) || 0;
            const next = existing + 1;
            rateLimits.set(bucket, next);
            return {
                allowed: next <= maxHits,
                current_hits: next,
                retry_after_seconds: windowSec
            };
        },
        async consumeTurnstileToken(tokenHash) {
            if (usedTurnstile.has(tokenHash)) return false;
            usedTurnstile.add(tokenHash);
            return true;
        },
        async insertSupportTicket(row) {
            tickets.push({ ...row });
            return row;
        },
        async findSupportTicket(ticketId) {
            return tickets.find((t) => t.id === ticketId) || null;
        },
        async listSupportTickets({ userId = null, includeAll = false, status = '', limit = 30 } = {}) {
            return tickets
                .filter((t) => (includeAll || (userId && t.user_id === userId)))
                .filter((t) => (!status || t.status === status))
                .slice(0, limit);
        },
        async updateSupportTicket(ticketId, patch) {
            const idx = tickets.findIndex((t) => t.id === ticketId);
            if (idx < 0) return null;
            tickets[idx] = { ...tickets[idx], ...patch };
            return tickets[idx];
        },
        async insertSupportMessage(row) {
            messages.push({ ...row });
            return row;
        },
        async listSupportMessages(ticketId) {
            return messages.filter((m) => m.ticket_id === ticketId);
        },
        async insertAuditEvent(row) {
            audit.push(row);
            return row;
        },
        async findSyncOperation() { return null; },
        async recordSyncOperation() {}
    };
}

test('Turnstile anti-replay rejects reused tokens and enforces rate limits on public endpoints', async () => {
    const db = makeSupportSecurityDb();
    const { dispatch } = createAuthoritativeHandler(db, {
        getEnv: (k) => ({
            TURNSTILE_SECRET_KEY: 'ts-secret-key',
            TURNSTILE_ALLOWED_HOSTNAMES: 'wwwatlasai.com',
            ATLAS_SITE_GATE_SECRET: 'gate-hmac-secret-123'
        })[k] || '',
        fetchFn: async (url) => {
            if (String(url).includes('challenges.cloudflare.com/turnstile')) {
                return new Response(JSON.stringify({ success: true, hostname: 'wwwatlasai.com', action: 'atlas_site_entry' }), { status: 200 });
            }
            throw new Error(`Unexpected fetch URL: ${url}`);
        }
    });

    const req = makeFakeReq({ 'cf-connecting-ip': '198.51.100.44' });

    const first = await dispatch(
        req,
        {
            method: 'POST',
            path: '/api/security/verify-turnstile',
            query: new URLSearchParams(),
            payload: { turnstile_token: 'unique_ts_token_alpha', action: 'atlas_site_entry' }
        },
        async () => null
    );
    assert.equal(first.status, 200);
    assert.equal(first.body.verified, true);
    assert.ok(first.body.gate_token);

    // Same Turnstile token replayed must fail with 403 turnstile_replay_rejected
    await assert.rejects(
        () => dispatch(
            req,
            {
                method: 'POST',
                path: '/api/security/verify-turnstile',
                query: new URLSearchParams(),
                payload: { turnstile_token: 'unique_ts_token_alpha', action: 'atlas_site_entry' }
            },
            async () => null
        ),
        (err) => err.status === 403 && err.details?.code === 'turnstile_replay_rejected'
    );

    // /api/analyze enforces 30 requests per window
    for (let i = 0; i < 30; i++) {
        const res = await dispatch(
            req,
            { method: 'POST', path: '/api/analyze', query: new URLSearchParams(), payload: { text: `Plan sprint task ${i}` } },
            async () => null
        );
        assert.equal(res.status, 200);
    }
    await assert.rejects(
        () => dispatch(
            req,
            { method: 'POST', path: '/api/analyze', query: new URLSearchParams(), payload: { text: 'One too many' } },
            async () => null
        ),
        (err) => err.status === 429 && err.details?.code === 'rate_limited'
    );
});

test('Customer support ticket lifecycle, strict isolation, Turnstile guard & staff queue', async () => {
    const db = makeSupportSecurityDb();
    const { dispatch } = createAuthoritativeHandler(db, {
        getEnv: (k) => ({
            TURNSTILE_SECRET_KEY: 'ts-secret',
            TURNSTILE_ALLOWED_HOSTNAMES: 'wwwatlasai.com',
            ATLAS_SITE_GATE_SECRET: 'gate-secret-xyz',
            DEEPSEEK_API_KEY: 'ds-key-mock',
            ATLAS_ADMIN_EMAILS: 'staff@wwwatlasai.com'
        })[k] || '',
        fetchFn: async (url) => {
            if (String(url).includes('challenges.cloudflare.com/turnstile')) {
                return new Response(JSON.stringify({ success: true, hostname: 'wwwatlasai.com', action: 'atlas_support_ticket' }), { status: 200 });
            }
            if (String(url).includes('api.deepseek.com')) {
                return new Response(JSON.stringify({
                    choices: [{ message: { content: '建议在访达中右键 ATLAS 应用选择「打开」以通过 macOS Gatekeeper 首次校验。' } }]
                }), { status: 200 });
            }
            throw new Error(`Unexpected URL: ${url}`);
        }
    });

    const req = makeFakeReq({ 'cf-connecting-ip': '203.0.113.10' });

    // 1. Reject creating ticket without Turnstile
    await assert.rejects(
        () => dispatch(
            req,
            {
                method: 'POST',
                path: '/api/support/tickets',
                query: new URLSearchParams(),
                payload: { name: '林峰', email: 'lin@example.com', subject: 'Mac 安装问题', message: 'DMG 打开提示' }
            },
            async () => null
        ),
        (err) => err.status === 400 && err.details?.code === 'turnstile_required'
    );

    // 2. Create authenticated user ticket with valid Turnstile + AI auto first response
    const ownerSession = { userId: 'user-owner-1', email: 'lin@example.com', emailVerified: true, amr: ['password'] };
    const created = await dispatch(
        req,
        {
            method: 'POST',
            path: '/api/support/tickets',
            query: new URLSearchParams(),
            payload: {
                name: '林峰',
                email: 'lin@example.com',
                category: 'technical',
                priority: 'high',
                subject: 'macOS 2.0.1 安装打不开',
                message: '下载 DMG 后提示无法验证开发者，如何打开？',
                turnstile_token: 'valid_support_ts_1'
            }
        },
        async () => ownerSession
    );
    assert.equal(created.status, 201);
    assert.ok(created.body.ticket.id.startsWith('TKT-'));
    assert.equal(created.body.ticket.ticket_secret_hash, undefined);
    assert.ok(created.body.ticket_token.startsWith('atlas_tkt_'));
    assert.equal(created.body.ai_replied, true);
    assert.equal(created.body.ticket.status, 'ai_replied');
    assert.equal(created.body.messages.length, 2);

    const ticketId = created.body.ticket.id;
    const ticketToken = created.body.ticket_token;

    // 3. Another user or anonymous caller without secret token cannot read/reply
    await assert.rejects(
        () => dispatch(
            req,
            {
                method: 'POST',
                path: '/api/support/tickets/lookup',
                query: new URLSearchParams(),
                payload: { ticket_id: ticketId, ticket_token: 'wrong_secret' }
            },
            async () => ({ userId: 'attacker-user', email: 'other@example.com', emailVerified: true, amr: ['password'] })
        ),
        (err) => err.status === 403
    );

    // 4. Verified secret token holder can lookup & escalate to human engineer
    const tokenLookup = await dispatch(
        req,
        {
            method: 'POST',
            path: '/api/support/tickets/lookup',
            query: new URLSearchParams(),
            payload: { ticket_id: ticketId, ticket_token: ticketToken }
        },
        async () => null
    );
    assert.equal(tokenLookup.status, 200);
    assert.equal(tokenLookup.body.messages.length, 2);

    const escalated = await dispatch(
        req,
        {
            method: 'POST',
            path: '/api/support/tickets/reply',
            query: new URLSearchParams(),
            payload: { ticket_id: ticketId, ticket_token: ticketToken, escalate_to_human: true }
        },
        async () => null
    );
    assert.equal(escalated.status, 200);
    assert.equal(escalated.body.ticket.status, 'waiting_human');

    // 5. Unverified email claiming to match staff email cannot open staff queue
    const spoofedStaff = await dispatch(
        req,
        {
            method: 'GET',
            path: '/api/support/tickets',
            query: new URLSearchParams('scope=all'),
            payload: {}
        },
        async () => ({ userId: 'attacker-2', email: 'staff@wwwatlasai.com', emailVerified: false, amr: ['password'] })
    );
    assert.equal(spoofedStaff.body.is_staff, false);
    assert.equal(spoofedStaff.body.tickets.length, 0);

    // 6. Verified support staff sees queue and posts official response
    const staffSession = { userId: 'staff-uid', email: 'staff@wwwatlasai.com', emailVerified: true, amr: ['password'] };
    const queue = await dispatch(
        req,
        {
            method: 'GET',
            path: '/api/support/tickets',
            query: new URLSearchParams('scope=all'),
            payload: {}
        },
        async () => staffSession
    );
    assert.equal(queue.body.is_staff, true);
    assert.equal(queue.body.tickets.length, 1);

    const staffReply = await dispatch(
        req,
        {
            method: 'POST',
            path: '/api/support/tickets/reply',
            query: new URLSearchParams(),
            payload: { ticket_id: ticketId, message: '您好，已为您核实 DMG 签名，请按右键打开即可。', next_status: 'waiting_user' }
        },
        async () => staffSession
    );
    assert.equal(staffReply.status, 200);
    assert.equal(staffReply.body.ticket.status, 'waiting_user');
    assert.equal(staffReply.body.messages.at(-1).sender_role, 'human_staff');

    // 7. Personal API Token (PAT) is isolated from /api/support and /api/security
    const patSession = { userId: 'user-owner-1', email: null, amr: ['pat'], tokenScopes: ['read', 'write'] };
    await assert.rejects(
        () => dispatch(
            req,
            { method: 'GET', path: '/api/support/tickets', query: new URLSearchParams(), payload: {} },
            async () => patSession
        ),
        (err) => err.status === 403
    );

    // 8. Instant /api/support/assistant blocks unverified anonymous caller, allows gate_token
    await assert.rejects(
        () => dispatch(
            req,
            { method: 'POST', path: '/api/support/assistant', query: new URLSearchParams(), payload: { question: '如何下载？' } },
            async () => null
        ),
        (err) => err.status === 403 && err.details?.code === 'human_verification_required'
    );
});
