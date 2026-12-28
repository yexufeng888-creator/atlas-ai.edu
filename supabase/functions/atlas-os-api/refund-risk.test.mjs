import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createAuthoritativeHandler } from './server-handler.mjs';
import { processPaymentWebhook, executeMerchantRefund } from './billing.mjs';
import { evaluateRefundRiskAndSuggestion, maskIpPrefix } from './refund-risk.mjs';
import { USER_OWNED_TABLES_DELETE_ORDER } from './account-and-relay.mjs';

function makeReq(headers = {}, cf = null) {
    const map = new Map(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
    return {
        headers: {
            get(name) {
                return map.get(String(name).toLowerCase()) ?? null;
            },
            has(name) {
                return map.has(String(name).toLowerCase());
            }
        },
        ...(cf ? { cf } : {})
    };
}

function createInMemoryRefundDb() {
    const tickets = new Map();
    const messages = new Map();
    const orders = new Map();
    const entitlements = new Map();
    const decisions = new Map();
    const telemetry = [];
    const audits = [];
    const webhooks = new Map();
    const appStoreTxs = new Map();
    const graceAlerts = [];
    let scrubbedUsers = [];

    return {
        _state: { tickets, messages, orders, entitlements, decisions, telemetry, audits, webhooks, appStoreTxs, graceAlerts, scrubbedUsers },
        async consumeRateLimit() { return { allowed: true, current_hits: 1, retry_after_seconds: 60 }; },
        async consumeTurnstileToken() { return true; },
        async insertSupportTicket(row) { tickets.set(row.id, { ...row }); return { ...row }; },
        async findSupportTicket(id) { return tickets.get(id) ? { ...tickets.get(id) } : null; },
        async updateSupportTicket(id, patch) {
            const cur = tickets.get(id);
            if (!cur) return null;
            const next = { ...cur, ...patch };
            tickets.set(id, next);
            return { ...next };
        },
        async listSupportTickets({ userId = null, includeAll = false } = {}) {
            return Array.from(tickets.values()).filter((t) => includeAll || t.user_id === userId);
        },
        async insertSupportMessage(row) {
            const list = messages.get(row.ticket_id) || [];
            list.push({ ...row });
            messages.set(row.ticket_id, list);
            return { ...row };
        },
        async listSupportMessages(ticketId) { return (messages.get(ticketId) || []).map((m) => ({ ...m })); },
        async insertBillingOrder(row) { orders.set(row.id, { ...row }); return { ...row }; },
        async findBillingOrder(userId, id) {
            const o = orders.get(id);
            return o && o.user_id === userId ? { ...o } : null;
        },
        async findBillingOrderById(id) { return orders.get(id) ? { ...orders.get(id) } : null; },
        async listBillingOrders(userId) { return Array.from(orders.values()).filter((o) => o.user_id === userId); },
        async updateBillingOrder(id, patch) {
            const cur = orders.get(id);
            if (!cur) return null;
            const next = { ...cur, ...patch };
            orders.set(id, next);
            return { ...next };
        },
        async listAppStoreTransactionsForUser(userId) {
            return Array.from(appStoreTxs.values()).filter((t) => t.user_id === userId);
        },
        async findAppStoreTransaction(origId) { return appStoreTxs.get(origId) || null; },
        async findEntitlement(userId) { return entitlements.get(userId) ? { ...entitlements.get(userId) } : null; },
        async getUserEntitlement(userId) { return this.findEntitlement(userId); },
        async upsertEntitlement(userId, row) {
            const next = { ...(entitlements.get(userId) || {}), ...row, user_id: userId };
            entitlements.set(userId, next);
            return { ...next };
        },
        async listExpiredGraceEntitlements(nowIso) {
            const nowMs = Date.parse(nowIso);
            return Array.from(entitlements.values()).filter((e) => e.refund_grace_until && Date.parse(e.refund_grace_until) <= nowMs);
        },
        async insertSecurityTelemetry(row) { telemetry.push({ ...row }); return { ...row }; },
        async listSecurityTelemetryForUser(userId) { return telemetry.filter((t) => t.user_id === userId); },
        async countRelatedTelemetryAccounts({ userId, deviceHashes = [], ipAddresses = [] }) {
            const set = new Set();
            for (const row of telemetry) {
                if (!row.user_id || row.user_id === userId) continue;
                if ((row.device_hash && deviceHashes.includes(row.device_hash)) || (row.ip_address && ipAddresses.includes(row.ip_address))) {
                    set.add(row.user_id);
                }
            }
            return set.size;
        },
        async summarizeUsageSince() { return { request_count: 10, total_tokens: 7_000_000 }; },
        async listInferenceUsage() { return []; },
        async insertRefundDecision(row) { decisions.set(row.id, { ...row }); return { ...row }; },
        async findRefundDecision(id) { return decisions.get(id) ? { ...decisions.get(id) } : null; },
        async findRefundDecisionsByOrder(orderId) {
            return Array.from(decisions.values()).filter((d) => d.order_id === orderId).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
        },
        async findLatestRefundDecisionByOrder(orderId) {
            const rows = await this.findRefundDecisionsByOrder(orderId);
            return rows[0] || null;
        },
        async findRefundDecisionsByUser(userId) {
            return Array.from(decisions.values()).filter((d) => d.user_id === userId);
        },
        async updateRefundDecision(id, patch) {
            const cur = decisions.get(id);
            if (!cur) return null;
            const next = { ...cur, ...patch };
            decisions.set(id, next);
            return { ...next };
        },
        async scrubRefundDecisionsForUser(userId) {
            scrubbedUsers.push(userId);
            for (const [id, d] of decisions.entries()) {
                if (d.user_id === userId) {
                    decisions.set(id, { ...d, user_id: null, ticket_id: null, risk_snapshot: {}, reason_note: '[account deleted]' });
                }
            }
        },
        async insertAuditEvent(row) { audits.push({ ...row }); return { ...row }; },
        async listAuditEvents(userId) { return audits.filter((a) => a.user_id === userId); },
        async findWebhookEvent(provider, eventId) { return webhooks.get(`${provider}:${eventId}`) || null; },
        async recordWebhookEvent(row) { webhooks.set(`${row.provider}:${row.event_id}`, { ...row }); },
        async insertGraceAlertTicket(args) { graceAlerts.push(args); },
        async deleteAccountData(userId, orderedTables) {
            assert.ok(orderedTables.includes('atlas_security_telemetry'));
            for (let i = telemetry.length - 1; i >= 0; i--) {
                if (telemetry[i].user_id === userId) telemetry.splice(i, 1);
            }
            return { ok: true };
        },
        async deleteAuthUser() { return { ok: true }; }
    };
}

test('maskIpPrefix masks IPv4 /24 and IPv6 /48 cleanly', () => {
    assert.equal(maskIpPrefix('116.231.42.99'), '116.231.42.0/24');
    assert.equal(maskIpPrefix('2001:db8:abcd:0012::1'), '2001:db8:abcd::/48');
    assert.equal(maskIpPrefix('invalid'), null);
});

test('Annual Plus order uses monthly pool for risk alert without wiping months 2-12', () => {
    const nowMs = Date.parse('2026-12-25T12:00:00Z');
    const paidAt = new Date(nowMs - 5 * 86_400_000).toISOString();
    const result = evaluateRefundRiskAndSuggestion({
        order: {
            id: 'ord_annual_1',
            tier_id: 'plus',
            billing_cycle: 'annual',
            currency: 'cny',
            expected_amount_minor: 58800,
            paid_amount_minor: 58800,
            refunded_amount_minor: 0,
            paid_at: paidAt
        },
        usageSincePaid: { request_count: 14, total_tokens: 7_000_000 }, // 7M / 8M monthly pool = 87.5%
        telemetryEvents: [
            { country: 'CN', asn: '4134', as_org: 'China Telecom', is_datacenter_hint: false },
            { country: 'SG', asn: '14061', as_org: 'DigitalOcean, LLC', is_datacenter_hint: true }
        ],
        relatedAccountsCount: 0,
        priorRefundCount: 0,
        isFirstPaidOrder: true,
        policyEffectiveAt: '2026-12-01T00:00:00Z',
        nowMs
    });

    assert.equal(result.usage.usage_percent, 87.5);
    assert.equal(result.risk_level, 'high');
    assert.equal(result.is_legacy_14d_full_guarantee, false);
    assert.ok(result.flags.some((f) => f.code === 'high_quota_usage'));
    assert.ok(result.flags.some((f) => f.code === 'datacenter_or_proxy_asn'));
    assert.ok(result.flags.some((f) => f.code === 'geo_ip_switch'));
    // Monthly share = 58800 / 12 = 4900; 87.5% of month 1 = 4288 deducted -> ~54512 left (months 2-12 protected!)
    assert.equal(result.suggestions.by_usage_minor, 54512);
    assert.ok(result.suggestions.by_time_minor > 57000);
});

test('Legacy 14-day orders paid before policy effective date are flagged as grandfathered', () => {
    const nowMs = Date.parse('2026-12-25T12:00:00Z');
    const result = evaluateRefundRiskAndSuggestion({
        order: {
            id: 'ord_legacy',
            tier_id: 'pro',
            billing_cycle: 'monthly',
            currency: 'cny',
            expected_amount_minor: 14900,
            paid_at: new Date(nowMs - 3 * 86_400_000).toISOString()
        },
        usageSincePaid: { request_count: 1, total_tokens: 1000 },
        telemetryEvents: [{ country: 'CN', asn: null, as_org: null, is_datacenter_hint: false }],
        policyEffectiveAt: '2026-12-25T00:00:00Z',
        nowMs
    });
    assert.equal(result.is_legacy_14d_full_guarantee, true);
    assert.ok(result.flags.some((f) => f.code === 'legacy_14d_full_guarantee'));
    assert.ok(result.flags.some((f) => f.code === 'asn_metadata_unavailable'));
});

test('Admin RBAC, Step-Up, internal note redaction, IP reveal audit, refund adapters, and account deletion', async () => {
    const db = createInMemoryRefundDb();
    const apiCalls = [];
    const { dispatch } = createAuthoritativeHandler(db, {
        getEnv: (k) => ({
            ATLAS_ADMIN_EMAILS: 'ops@wwwatlasai.com',
            TURNSTILE_SECRET_KEY: 'ts-secret',
            CREEM_API_KEY: 'creem_test_key',
            LEMON_SQUEEZY_API_KEY: 'ls_test_key',
            ATLAS_PARTIAL_REFUND_POLICY_EFFECTIVE_AT: '2026-12-01T00:00:00Z'
        })[k] || '',
        fetchFn: async (url, init) => {
            apiCalls.push({ url: String(url), method: init?.method, body: init?.body });
            if (String(url).includes('api.lemonsqueezy.com/v1/orders/ls_ord_1/refund')) {
                return new Response(JSON.stringify({ data: { id: 'ls_rfd_1' } }), { status: 200 });
            }
            if (String(url).includes('test-api.creem.io/v1/refunds')) {
                return new Response(JSON.stringify({ id: 'creem_rfd_1' }), { status: 200 });
            }
            return new Response(JSON.stringify({ success: true }), { status: 200 });
        }
    });

    const userSession = { userId: 'u-buyer', email: 'buyer@example.com', emailVerified: true, amr: ['password'] };
    const patSession = { userId: 'u-buyer', email: 'ops@wwwatlasai.com', emailVerified: true, amr: ['pat'], tokenScopes: ['read', 'write'] };
    const staffNoStepUp = { userId: 'u-staff', email: 'ops@wwwatlasai.com', emailVerified: true, amr: ['password'] };
    const staffTotp = {
        userId: 'u-staff',
        email: 'ops@wwwatlasai.com',
        emailVerified: true,
        amr: [{ method: 'totp', timestamp: Math.floor(Date.now() / 1000) }]
    };

    const reqCf = makeReq(
        { 'cf-connecting-ip': '103.21.244.7', 'cf-ipcountry': 'SG' },
        { asn: 14061, asOrganization: 'DigitalOcean, LLC', country: 'SG' }
    );

    // Seed orders (Lemon Squeezy, Creem, App Store, WeChat Pay slot)
    await db.insertBillingOrder({
        id: 'ord_ls_1',
        user_id: 'u-buyer',
        provider: 'lemonsqueezy',
        tier_id: 'pro',
        billing_cycle: 'monthly',
        currency: 'usd',
        expected_amount_minor: 2000,
        paid_amount_minor: 2200, // incl. tax
        refunded_amount_minor: 0,
        provider_order_id: 'ls_ord_1',
        status: 'paid',
        refund_status: 'none',
        paid_at: new Date().toISOString()
    });
    await db.insertBillingOrder({
        id: 'ord_creem_1',
        user_id: 'u-buyer',
        provider: 'creem',
        tier_id: 'plus',
        billing_cycle: 'monthly',
        currency: 'cny',
        expected_amount_minor: 6800,
        paid_amount_minor: 6800,
        refunded_amount_minor: 0,
        provider_transaction_id: 'tran_creem_1',
        status: 'paid',
        refund_status: 'none',
        paid_at: new Date().toISOString()
    });
    db._state.appStoreTxs.set('200000123456', {
        original_transaction_id: '200000123456',
        user_id: 'u-buyer',
        transaction_id: '200000123456',
        tier_id: 'pro',
        billing_cycle: 'monthly',
        updated_at: new Date().toISOString()
    });

    // 1. Authenticated login telemetry endpoint works; PAT rejected
    await assert.rejects(
        () => dispatch(reqCf, { method: 'POST', path: '/api/security/telemetry/event', query: new URLSearchParams(), payload: { event_kind: 'login' } }, async () => patSession),
        (err) => err.status === 403
    );
    const telRes = await dispatch(reqCf, { method: 'POST', path: '/api/security/telemetry/event', query: new URLSearchParams(), payload: { event_kind: 'login', device_hash: 'devhash_buyer_01' } }, async () => userSession);
    assert.equal(telRes.body.accepted, true);

    // 2. Authenticated non-PAT ticket submission bypasses Turnstile & records telemetry
    const lsTicketRes = await dispatch(reqCf, {
        method: 'POST',
        path: '/api/support/tickets',
        query: new URLSearchParams(),
        payload: {
            category: 'billing',
            order_id: 'ord_ls_1',
            subject: 'Request partial refund',
            message: 'Please refund part of my Pro order',
            device_hash: 'devhash_buyer_01'
        }
    }, async () => userSession);
    assert.equal(lsTicketRes.status, 201);
    assert.equal(lsTicketRes.body.refund_channel, 'merchant_review');
    const lsTicketId = lsTicketRes.body.ticket.id;

    // 3. App Store ticket automatically tags apple_managed
    const appleTicketRes = await dispatch(reqCf, {
        method: 'POST',
        path: '/api/support/tickets',
        query: new URLSearchParams(),
        payload: { category: 'billing', order_id: '200000123456', order_provider: 'app_store', subject: 'iOS refund', message: 'Want refund on iPhone' }
    }, async () => userSession);
    assert.equal(appleTicketRes.body.refund_channel, 'apple_managed');
    assert.equal(appleTicketRes.body.ticket.status, 'resolved');

    // 4. PAT & non-staff strictly denied from /api/admin/*
    await assert.rejects(
        () => dispatch(reqCf, { method: 'GET', path: '/api/admin/support/queue', query: new URLSearchParams(), payload: {} }, async () => patSession),
        (err) => err.status === 403
    );
    await assert.rejects(
        () => dispatch(reqCf, { method: 'GET', path: '/api/admin/support/queue', query: new URLSearchParams(), payload: {} }, async () => userSession),
        (err) => err.status === 403
    );

    // 5. Internal note visible to staff, hidden from buyer lookup & reply
    const noteRes = await dispatch(reqCf, {
        method: 'POST',
        path: `/api/admin/support/tickets/${lsTicketId}/note`,
        query: new URLSearchParams(),
        payload: { body: 'Internal note: verify ASN before deciding.' }
    }, async () => staffNoStepUp);
    assert.equal(noteRes.status, 201);

    const buyerLookup = await dispatch(reqCf, {
        method: 'POST',
        path: '/api/support/tickets/lookup',
        query: new URLSearchParams(),
        payload: { ticket_id: lsTicketId }
    }, async () => userSession);
    assert.ok(buyerLookup.body.messages.every((m) => m.is_internal !== true));

    // 6. Detail masks raw IP; ip-reveal exposes raw IP and writes audit log
    const detailMasked = await dispatch(reqCf, {
        method: 'GET',
        path: `/api/admin/support/tickets/${lsTicketId}`,
        query: new URLSearchParams(),
        payload: {}
    }, async () => staffNoStepUp);
    assert.equal(detailMasked.body.telemetry[0].ip_address, undefined);
    assert.equal(detailMasked.body.telemetry[0].ip_display, '103.21.244.0/24');
    assert.ok(detailMasked.body.messages.some((m) => m.is_internal === true));

    const revealed = await dispatch(reqCf, {
        method: 'POST',
        path: `/api/admin/support/tickets/${lsTicketId}/ip-reveal`,
        query: new URLSearchParams(),
        payload: {}
    }, async () => staffNoStepUp);
    assert.equal(revealed.body.telemetry[0].ip_address, '103.21.244.7');
    assert.ok(db._state.audits.some((a) => a.event_type === 'support.ip_revealed'));

    // 7. Refund decision requires Step-Up OTP/TOTP; enforces refundable cap
    await assert.rejects(
        () => dispatch(reqCf, {
            method: 'POST',
            path: '/api/admin/refunds/decide',
            query: new URLSearchParams(),
            payload: { ticket_id: lsTicketId, decision_type: 'partial', approved_amount_minor: 500, reason_code: 'partial_usage' }
        }, async () => staffNoStepUp),
        (err) => err.status === 403 && err.details?.code === 'admin_step_up_required'
    );
    await assert.rejects(
        () => dispatch(reqCf, {
            method: 'POST',
            path: '/api/admin/refunds/decide',
            query: new URLSearchParams(),
            payload: { ticket_id: lsTicketId, decision_type: 'partial', approved_amount_minor: 2500, reason_code: 'partial_usage', idempotency_key: 'rfd_over_cap_1' }
        }, async () => staffTotp),
        (err) => err.status === 400 && err.details?.code === 'refund_exceeds_refundable'
    );

    // 8. Lemon Squeezy partial refund via API with keep entitlement
    const lsRefund = await dispatch(reqCf, {
        method: 'POST',
        path: '/api/admin/refunds/decide',
        query: new URLSearchParams(),
        payload: {
            ticket_id: lsTicketId,
            decision_type: 'partial',
            approved_amount_minor: 600,
            entitlement_action: 'keep',
            reason_code: 'partial_usage',
            idempotency_key: 'rfd_ls_partial_01'
        }
    }, async () => staffTotp);
    assert.equal(lsRefund.status, 200);
    assert.equal(lsRefund.body.execution_mode, 'api_executed');
    assert.equal(db._state.orders.get('ord_ls_1').refunded_amount_minor, 600);
    assert.equal(db._state.entitlements.get('u-buyer').tier_id, 'pro');
    assert.ok(apiCalls.some((c) => c.url.includes('lemonsqueezy.com/v1/orders/ls_ord_1/refund') && c.body.includes('"amount":600')));

    // 9. Creem partial refund enters manual_dashboard_pending -> confirm-manual completes
    const creemTicket = await dispatch(reqCf, {
        method: 'POST',
        path: '/api/support/tickets',
        query: new URLSearchParams(),
        payload: { category: 'billing', order_id: 'ord_creem_1', subject: 'Creem partial', message: 'Need partial refund' }
    }, async () => userSession);
    const creemPartial = await dispatch(reqCf, {
        method: 'POST',
        path: '/api/admin/refunds/decide',
        query: new URLSearchParams(),
        payload: {
            ticket_id: creemTicket.body.ticket.id,
            decision_type: 'partial',
            approved_amount_minor: 2000,
            entitlement_action: 'keep',
            reason_code: 'goodwill',
            idempotency_key: 'rfd_creem_partial_01'
        }
    }, async () => staffTotp);
    assert.equal(creemPartial.body.execution_mode, 'manual_dashboard_pending');
    const confirmManual = await dispatch(reqCf, {
        method: 'POST',
        path: `/api/admin/refunds/${creemPartial.body.decision.id}/confirm-manual`,
        query: new URLSearchParams(),
        payload: { provider_refund_id: 'creem_dash_rfd_99', note: 'Done in dashboard' }
    }, async () => staffTotp);
    assert.equal(confirmManual.body.decision.execution_mode, 'manual_dashboard_confirmed');
    assert.equal(db._state.orders.get('ord_creem_1').refunded_amount_minor, 2000);

    // 10. DELETE /api/account deletes telemetry & scrubs refund decision PII cleanly
    assert.ok(USER_OWNED_TABLES_DELETE_ORDER.includes('atlas_security_telemetry'));
    const delRes = await dispatch(reqCf, { method: 'DELETE', path: '/api/account', query: new URLSearchParams(), payload: {} }, async () => userSession);
    assert.equal(delRes.status, 200);
    assert.equal(db._state.telemetry.filter((t) => t.user_id === 'u-buyer').length, 0);
    assert.ok(db._state.scrubbedUsers.includes('u-buyer'));
    assert.equal(db._state.decisions.get(lsRefund.body.decision.id).user_id, null);
    assert.equal(db._state.decisions.get(lsRefund.body.decision.id).approved_amount_minor, 600);
    assert.equal(db._state.decisions.get(lsRefund.body.decision.id).reason_note, '[account deleted]');
});

test('Out-of-band partial refund triggers 24h grace hold and auto-downgrades after expiry', async () => {
    const db = createInMemoryRefundDb();
    const secret = 'wh_secret_123';
    const graceEmails = [];
    const baseMs = Date.parse('2026-12-25T10:00:00Z');

    await db.insertBillingOrder({
        id: 'ord_oob_1',
        user_id: 'u-oob',
        provider: 'lemonsqueezy',
        tier_id: 'pro',
        billing_cycle: 'monthly',
        currency: 'usd',
        expected_amount_minor: 2000,
        paid_amount_minor: 2000,
        refunded_amount_minor: 0,
        status: 'paid',
        refund_status: 'none',
        paid_at: new Date(baseMs - 86_400_000).toISOString()
    });
    await db.upsertEntitlement('u-oob', {
        tier_id: 'pro',
        billing_cycle: 'monthly',
        status: 'active',
        provider: 'lemonsqueezy',
        last_order_id: 'ord_oob_1'
    });

    const rawBody = JSON.stringify({
        meta: {
            event_name: 'order_refunded',
            webhook_id: 'wh_oob_partial_1',
            custom_data: { order_id: 'ord_oob_1', user_id: 'u-oob', tier_id: 'pro', billing_cycle: 'monthly' }
        },
        data: {
            id: 'ls_99',
            attributes: { total: 2000, refunded_amount: 500, refunded: false }
        }
    });
    const sig = createHmac('sha256', secret).update(rawBody).digest('hex');

    const hookRes = await processPaymentWebhook({
        provider: 'lemonsqueezy',
        rawBody,
        headers: new Headers({ 'x-signature': sig }),
        secret,
        db,
        nowMs: baseMs,
        onGraceStarted: async (info) => { graceEmails.push(info); }
    });
    assert.equal(hookRes.graceStarted, true);
    assert.equal(db._state.orders.get('ord_oob_1').refund_status, 'partial_grace_pending');
    assert.equal(db._state.entitlements.get('u-oob').tier_id, 'pro');
    assert.ok(db._state.entitlements.get('u-oob').refund_grace_until);
    assert.equal(db._state.graceAlerts.length, 1);
    assert.equal(graceEmails.length, 1);

    // Move entitlement grace window to the past and confirm lazy expiry on GET /api/billing/status
    await db.upsertEntitlement('u-oob', {
        refund_grace_until: new Date(Date.now() - 60_000).toISOString()
    });
    const { dispatch } = createAuthoritativeHandler(db, { getEnv: () => '' });
    const statusRes = await dispatch(
        makeReq({}),
        { method: 'GET', path: '/api/billing/status', query: new URLSearchParams(), payload: {} },
        async () => ({ userId: 'u-oob', email: 'oob@example.com', emailVerified: true, amr: ['password'] })
    );
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.entitlement.tier_id, 'free');
    assert.equal(statusRes.body.entitlement.status, 'refunded');
    assert.equal(statusRes.body.refund_grace, null);

    // Direct adapter guards: app_store -> 400, wechat_pay -> 501
    await assert.rejects(
        () => executeMerchantRefund({ provider: 'app_store', order: { provider: 'app_store' }, amountMinor: 100, isFullRefund: true }),
        (err) => err.status === 400 && err.details?.code === 'apple_managed_refund'
    );
    await assert.rejects(
        () => executeMerchantRefund({ provider: 'wechat_pay', order: { provider: 'wechat_pay' }, amountMinor: 100, isFullRefund: true }),
        (err) => err.status === 501 && err.details?.code === 'provider_not_configured'
    );
});

test('Creem webhook arriving before manual confirm reconciles decision and preserves keep entitlement', async () => {
    const db = createInMemoryRefundDb();
    const secret = 'creem_wh_secret';
    await db.insertBillingOrder({
        id: 'ord_creem_pre',
        user_id: 'u-creem',
        provider: 'creem',
        tier_id: 'pro',
        billing_cycle: 'monthly',
        currency: 'cny',
        expected_amount_minor: 14900,
        paid_amount_minor: 14900,
        refunded_amount_minor: 0,
        status: 'paid',
        refund_status: 'partial_pending_manual',
        paid_at: new Date().toISOString()
    });
    await db.upsertEntitlement('u-creem', {
        tier_id: 'pro',
        billing_cycle: 'monthly',
        status: 'active',
        provider: 'creem',
        last_order_id: 'ord_creem_pre'
    });
    await db.insertRefundDecision({
        id: 'rfd_pending_1',
        ticket_id: null,
        order_id: 'ord_creem_pre',
        user_id: 'u-creem',
        provider: 'creem',
        decision_type: 'partial',
        execution_mode: 'manual_dashboard_pending',
        entitlement_action: 'keep',
        currency: 'cny',
        order_amount_minor: 14900,
        paid_amount_minor: 14900,
        approved_amount_minor: 5000,
        reason_code: 'partial_usage',
        reason_note: 'Partial refund via dashboard',
        actor_email: 'ops@wwwatlasai.com',
        idempotency_key: 'idem_creem_pre_1',
        created_at: new Date().toISOString()
    });

    const rawBody = JSON.stringify({
        id: 'evt_creem_partial_1',
        eventType: 'refund.created',
        object: {
            id: 're_creem_99',
            amount: 5000,
            partial: true,
            order: { id: 'creem_ord_99', amount_paid: 14900 },
            metadata: { order_id: 'ord_creem_pre', user_id: 'u-creem', tier_id: 'pro', billing_cycle: 'monthly' }
        }
    });
    const sig = createHmac('sha256', secret).update(rawBody).digest('hex');

    const res = await processPaymentWebhook({
        provider: 'creem',
        rawBody,
        headers: new Headers({ 'creem-signature': sig }),
        secret,
        db
    });
    assert.equal(res.graceStarted, false);
    assert.equal(db._state.orders.get('ord_creem_pre').refund_status, 'partial');
    assert.equal(db._state.orders.get('ord_creem_pre').refunded_amount_minor, 5000);
    assert.equal(db._state.entitlements.get('u-creem').tier_id, 'pro');
    assert.equal(db._state.decisions.get('rfd_pending_1').execution_mode, 'manual_dashboard_confirmed');
});
