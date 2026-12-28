import { APIError, createAuthoritativeHandler, objectPayload } from "./server-handler.mjs";
import { decodeVerifiedJwtClaims } from "./billing.mjs";
import { mapDirectRestRequest, sha256Hex } from "./portal.mjs";

const MAX_REQUEST_BYTES = 5 * 1024 * 1024;
const ALLOWED_ORIGINS = new Set([
    "https://wwwatlasai.com",
    "https://ops.wwwatlasai.com",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]);

function responseHeaders(request) {
    const origin = request.headers.get("Origin");
    const headers = new Headers({
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Vary": "Origin",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "no-referrer",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
        "Cross-Origin-Resource-Policy": "cross-origin",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    });
    if (origin && ALLOWED_ORIGINS.has(origin)) {
        headers.set("Access-Control-Allow-Origin", origin);
    }
    return headers;
}

function jsonResponse(request, body, status = 200) {
    return new Response(JSON.stringify(body), { status, headers: responseHeaders(request) });
}

function requiredEnv(name) {
    const value = Deno.env.get(name);
    if (!value) throw new APIError(503, `Supabase ${name} is not configured.`);
    return value;
}

function projectKey(dictionaryName, legacyNames) {
    const raw = Deno.env.get(dictionaryName);
    if (raw) {
        try {
            const keys = JSON.parse(raw);
            if (typeof keys?.default === "string" && keys.default) return keys.default;
            const values = Object.values(keys || {}).filter((value) =>
                typeof value === "string" && value
            );
            if (values.length === 1) return values[0];
        } catch (error) {
            console.error(`Unable to parse Supabase ${dictionaryName}.`, error);
        }
    }
    for (const name of legacyNames) {
        const value = Deno.env.get(name);
        if (value) return value;
    }
    throw new APIError(503, `Supabase ${dictionaryName} is not configured.`);
}

async function readEnvelope(request) {
    if (request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") {
        throw new APIError(415, "Content-Type must be application/json.");
    }
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_REQUEST_BYTES) {
        throw new APIError(413, "Request body is too large.");
    }
    let envelope;
    try {
        envelope = JSON.parse(raw);
    } catch {
        throw new APIError(400, "Invalid JSON request.");
    }
    objectPayload(envelope, "request");
    const method = typeof envelope.method === "string" ? envelope.method.toUpperCase() : "";
    if (!["GET", "POST", "PATCH", "DELETE"].includes(method)) {
        throw new APIError(400, "Unsupported API method.");
    }
    if (typeof envelope.path !== "string" || envelope.path.length > 512) {
        throw new APIError(400, "Invalid API path.");
    }
    let pathUrl;
    try {
        pathUrl = new URL(envelope.path, "https://atlas-api.invalid");
    } catch {
        throw new APIError(400, "Invalid API path.");
    }
    if (pathUrl.origin !== "https://atlas-api.invalid" || !pathUrl.pathname.startsWith("/api/")) {
        throw new APIError(400, "Invalid API path.");
    }
    const payload = envelope.payload == null ? {} : objectPayload(envelope.payload);
    return { method, path: pathUrl.pathname, query: pathUrl.searchParams, payload };
}

async function authenticatedUserId(request) {
    const authorization = request.headers.get("Authorization") ?? "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match || match[1].length > 8192) return null;

    if (match[1].startsWith("atlas_pat_")) {
        const tokenHash = await sha256Hex(match[1]);
        const tokenRow = await postgrestAdapter.findApiTokenByHash(tokenHash);
        if (!tokenRow || tokenRow.revoked_at) return null;
        postgrestAdapter.touchApiTokenUsage(tokenRow.id, new Date().toISOString()).catch(() => {});
        return {
            userId: tokenRow.user_id,
            email: null,
            phone: null,
            amr: ["pat"],
            tokenScopes: Array.isArray(tokenRow.scopes) ? tokenRow.scopes : ["read"],
        };
    }

    const supabaseUrl = requiredEnv("SUPABASE_URL").replace(/\/+$/, "");
    const publicKey = projectKey("SUPABASE_PUBLISHABLE_KEYS", [
        "SUPABASE_PUBLISHABLE_KEY",
        "SUPABASE_ANON_KEY",
    ]);

    let response;
    try {
        response = await fetch(`${supabaseUrl}/auth/v1/user`, {
            headers: {
                apikey: publicKey,
                Authorization: `Bearer ${match[1]}`,
            },
            signal: AbortSignal.timeout(10_000),
        });
    } catch {
        throw new APIError(503, "Supabase authentication is temporarily unavailable.");
    }
    if (response.status === 401 || response.status === 403) return null;
    if (!response.ok) {
        throw new APIError(503, `Supabase authentication returned HTTP ${response.status}.`);
    }

    let user;
    try {
        user = await response.json();
    } catch {
        throw new APIError(503, "Supabase authentication returned an invalid response.");
    }
    const userId = user?.id;
    if (
        typeof userId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)
    ) {
        return null;
    }
    const claims = decodeVerifiedJwtClaims(match[1]);
    return {
        userId,
        email: typeof user?.email === "string" ? user.email : null,
        emailVerified: Boolean(user?.email_confirmed_at),
        phone: typeof user?.phone === "string" ? user.phone : null,
        amr: Array.isArray(claims?.amr) ? claims.amr : [],
    };
}

function serviceHeaders(prefer) {
    const key = projectKey("SUPABASE_SECRET_KEYS", ["SUPABASE_SERVICE_ROLE_KEY"]);
    const headers = new Headers({
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
    });
    if (prefer) headers.set("Prefer", prefer);
    return headers;
}

async function databaseRequest(path, { method = "GET", body, prefer } = {}) {
    const baseUrl = requiredEnv("SUPABASE_URL").replace(/\/+$/, "");
    const headers = serviceHeaders(prefer);
    if (body !== undefined) headers.set("Content-Type", "application/json");

    let response;
    try {
        response = await fetch(`${baseUrl}/rest/v1/${path}`, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(10_000),
        });
    } catch {
        throw new APIError(503, "Supabase data service is temporarily unavailable.");
    }

    const raw = await response.text();
    let data = null;
    if (raw) {
        try {
            data = JSON.parse(raw);
        } catch {
            throw new APIError(503, "Supabase returned an unreadable data response.");
        }
    }
    if (!response.ok) {
        const detail = typeof data?.message === "string" ? data.message : "";
        const status = response.status === 409
            ? 409
            : response.status === 400
                ? 400
                : 503;
        throw new APIError(
            status,
            detail || `Supabase data request failed (HTTP ${response.status}).`
        );
    }
    return data;
}

function tablePath(table, userId, filters = {}) {
    const query = new URLSearchParams({
        select: "*",
        user_id: `eq.${userId}`,
    });
    for (const [key, value] of Object.entries(filters)) {
        query.set(key, value);
    }
    return `${table}?${query.toString()}`;
}

const postgrestAdapter = {
    async listRows(table, userId, { activeOnly = true, category, order } = {}) {
        const filters = {};
        if (activeOnly) filters.deleted_at = "is.null";
        if (category) filters.category = `eq.${category}`;
        if (order) filters.order = order;
        const result = await databaseRequest(tablePath(table, userId, filters));
        if (!Array.isArray(result)) throw new APIError(503, "Supabase returned an invalid collection.");
        return result;
    },

    async listChangesSince(table, userId, sinceSeq, limit) {
        const result = await databaseRequest(
            tablePath(table, userId, {
                sync_seq: `gt.${sinceSeq}`,
                order: "sync_seq.asc",
                limit: String(limit),
            })
        );
        if (!Array.isArray(result)) throw new APIError(503, "Supabase returned an invalid delta collection.");
        return result;
    },

    async findRow(table, userId, entityId) {
        const rows = await databaseRequest(
            tablePath(table, userId, {
                id: `eq.${entityId}`,
                limit: "1",
            })
        );
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async insertRow(table, row, { upsert = false } = {}) {
        const path = upsert
            ? `${table}?${new URLSearchParams({ on_conflict: "user_id,id" }).toString()}`
            : table;
        const rows = await databaseRequest(path, {
            method: "POST",
            body: row,
            prefer: upsert ? "resolution=merge-duplicates,return=representation" : "return=representation",
        });
        if (!Array.isArray(rows) || !rows[0]) {
            throw new APIError(503, "Supabase did not return the saved record.");
        }
        return rows[0];
    },

    async updateRowWithVersion(table, userId, entityId, expectedVersion, patch) {
        const path = tablePath(table, userId, {
            id: `eq.${entityId}`,
            version: `eq.${expectedVersion}`,
        });
        const rows = await databaseRequest(path, {
            method: "PATCH",
            body: patch,
            prefer: "return=representation",
        });
        if (!Array.isArray(rows) || !rows[0]) return null;
        return rows[0];
    },

    async findPreferences(userId) {
        const rows = await databaseRequest(tablePath("atlas_user_preferences", userId, { limit: "1" }));
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async upsertPreferences(userId, row) {
        const { _user_id: _ignoredUserId, ...cleanRow } = row || {};
        const path = `atlas_user_preferences?${new URLSearchParams({ on_conflict: "user_id" }).toString()}`;
        const rows = await databaseRequest(path, {
            method: "POST",
            body: { ...cleanRow, user_id: userId },
            prefer: "resolution=merge-duplicates,return=representation",
        });
        if (!Array.isArray(rows) || !rows[0]) {
            throw new APIError(503, "Supabase did not return saved preferences.");
        }
        return rows[0];
    },

    async updatePreferencesWithVersion(userId, expectedVersion, patch) {
        const path = tablePath("atlas_user_preferences", userId, {
            version: `eq.${expectedVersion}`,
        });
        const rows = await databaseRequest(path, {
            method: "PATCH",
            body: patch,
            prefer: "return=representation",
        });
        if (!Array.isArray(rows) || !rows[0]) return null;
        return rows[0];
    },

    async findSyncOperation(userId, idempotencyKey) {
        const rows = await databaseRequest(
            tablePath("atlas_sync_operations", userId, {
                idempotency_key: `eq.${idempotencyKey}`,
                limit: "1",
            })
        );
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async recordSyncOperation(op) {
        const path = `atlas_sync_operations?${new URLSearchParams({ on_conflict: "user_id,idempotency_key" }).toString()}`;
        await databaseRequest(path, {
            method: "POST",
            body: op,
            prefer: "resolution=ignore-duplicates",
        });
    },

    async isStateInitialized(userId) {
        const rows = await databaseRequest(tablePath("atlas_state_imports", userId, { limit: "1" }));
        return Array.isArray(rows) && rows.length > 0;
    },

    async getCursorSeq(userId) {
        const rows = await databaseRequest(tablePath("atlas_user_sync_cursors", userId, { limit: "1" }));
        if (!Array.isArray(rows) || !rows[0]) return 0;
        return Number(rows[0].last_seq || 0);
    },

    async importLocalState(userId, state) {
        return databaseRequest("rpc/import_atlas_local_state", {
            method: "POST",
            body: { p_user_id: userId, p_state: state },
        });
    },

    async promoteInboxItem(userId, itemId, task) {
        return databaseRequest("rpc/promote_atlas_inbox_item", {
            method: "POST",
            body: { p_user_id: userId, p_item_id: itemId, p_task: task },
        });
    },

    async decideAgentAction(userId, actionId, decision) {
        return databaseRequest("rpc/decide_atlas_agent_action", {
            method: "POST",
            body: { p_user_id: userId, p_action_id: actionId, p_decision: decision },
        });
    },

    async findEntitlement(userId) {
        const rows = await databaseRequest(tablePath("atlas_user_entitlements", userId, { limit: "1" }));
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async listBillingOrders(userId, limit = 10) {
        const rows = await databaseRequest(
            tablePath("atlas_billing_orders", userId, {
                order: "created_at.desc",
                limit: String(limit),
            })
        );
        return Array.isArray(rows) ? rows : [];
    },

    async findBillingOrder(userId, orderId) {
        const rows = await databaseRequest(
            tablePath("atlas_billing_orders", userId, {
                id: `eq.${orderId}`,
                limit: "1",
            })
        );
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async findBillingOrderById(orderId) {
        const query = new URLSearchParams({
            select: "*",
            id: `eq.${orderId}`,
            limit: "1",
        });
        const rows = await databaseRequest(`atlas_billing_orders?${query.toString()}`);
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async updateBillingOrder(orderId, patch) {
        const query = new URLSearchParams({ id: `eq.${orderId}` });
        const rows = await databaseRequest(`atlas_billing_orders?${query.toString()}`, {
            method: "PATCH",
            body: patch,
            prefer: "return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async listAppStoreTransactionsForUser(userId, limit = 20) {
        const rows = await databaseRequest(
            tablePath("atlas_app_store_transactions", userId, {
                order: "updated_at.desc",
                limit: String(limit),
            })
        );
        return Array.isArray(rows) ? rows : [];
    },

    async listExpiredGraceEntitlements(nowIso, limit = 100) {
        const query = new URLSearchParams({
            select: "*",
            refund_grace_until: `lte.${nowIso}`,
            limit: String(limit),
        });
        const rows = await databaseRequest(`atlas_user_entitlements?${query.toString()}`);
        return Array.isArray(rows) ? rows : [];
    },

    async summarizeUsageSince(userId, sinceIso) {
        const rows = await databaseRequest("rpc/atlas_summarize_usage_since", {
            method: "POST",
            body: {
                p_user_id: userId,
                p_since: sinceIso,
            },
        });
        const entry = Array.isArray(rows) ? rows[0] : rows;
        return entry || { request_count: 0, total_tokens: 0, total_input_chars: 0, total_output_chars: 0, last_used_at: null };
    },

    async insertSecurityTelemetry(row) {
        const rows = await databaseRequest("atlas_security_telemetry", {
            method: "POST",
            body: row,
            prefer: "return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async listSecurityTelemetryForUser(userId, limit = 40) {
        const rows = await databaseRequest(
            tablePath("atlas_security_telemetry", userId, {
                order: "created_at.desc",
                limit: String(limit),
            })
        );
        return Array.isArray(rows) ? rows : [];
    },

    async countRelatedTelemetryAccounts({ userId, deviceHashes = [], ipAddresses = [], sinceIso }) {
        const related = new Set();
        for (const hash of deviceHashes.slice(0, 5)) {
            if (!hash) continue;
            const q = new URLSearchParams({
                select: "user_id",
                device_hash: `eq.${hash}`,
                created_at: `gte.${sinceIso}`,
                limit: "25",
            });
            const rows = await databaseRequest(`atlas_security_telemetry?${q.toString()}`).catch(() => []);
            if (Array.isArray(rows)) {
                for (const r of rows) {
                    if (r?.user_id && r.user_id !== userId) related.add(r.user_id);
                }
            }
        }
        for (const ip of ipAddresses.slice(0, 5)) {
            if (!ip) continue;
            const q = new URLSearchParams({
                select: "user_id",
                ip_address: `eq.${ip}`,
                created_at: `gte.${sinceIso}`,
                limit: "25",
            });
            const rows = await databaseRequest(`atlas_security_telemetry?${q.toString()}`).catch(() => []);
            if (Array.isArray(rows)) {
                for (const r of rows) {
                    if (r?.user_id && r.user_id !== userId) related.add(r.user_id);
                }
            }
        }
        return related.size;
    },

    async insertRefundDecision(row) {
        const rows = await databaseRequest("atlas_refund_decisions", {
            method: "POST",
            body: row,
            prefer: "return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async findRefundDecision(decisionId) {
        const query = new URLSearchParams({
            select: "*",
            id: `eq.${decisionId}`,
            limit: "1",
        });
        const rows = await databaseRequest(`atlas_refund_decisions?${query.toString()}`);
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async findRefundDecisionsByOrder(orderId, limit = 20) {
        const query = new URLSearchParams({
            select: "*",
            order_id: `eq.${orderId}`,
            order: "created_at.desc",
            limit: String(limit),
        });
        const rows = await databaseRequest(`atlas_refund_decisions?${query.toString()}`);
        return Array.isArray(rows) ? rows : [];
    },

    async findLatestRefundDecisionByOrder(orderId) {
        const rows = await this.findRefundDecisionsByOrder(orderId, 1);
        return rows[0] || null;
    },

    async findRefundDecisionsByUser(userId, limit = 30) {
        const query = new URLSearchParams({
            select: "*",
            user_id: `eq.${userId}`,
            order: "created_at.desc",
            limit: String(limit),
        });
        const rows = await databaseRequest(`atlas_refund_decisions?${query.toString()}`);
        return Array.isArray(rows) ? rows : [];
    },

    async updateRefundDecision(decisionId, patch) {
        const query = new URLSearchParams({ id: `eq.${decisionId}` });
        const rows = await databaseRequest(`atlas_refund_decisions?${query.toString()}`, {
            method: "PATCH",
            body: patch,
            prefer: "return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async scrubRefundDecisionsForUser(userId) {
        const query = new URLSearchParams({ user_id: `eq.${userId}` });
        await databaseRequest(`atlas_refund_decisions?${query.toString()}`, {
            method: "PATCH",
            body: {
                user_id: null,
                ticket_id: null,
                risk_snapshot: {},
                reason_note: "[account deleted]",
            },
            prefer: "return=minimal",
        }).catch(() => {});
    },

    async listBillingOrdersByUserEmailFallback(_email) {
        return [];
    },

    async insertBillingOrder(orderRow) {
        const rows = await databaseRequest("atlas_billing_orders", {
            method: "POST",
            body: orderRow,
            prefer: "return=representation",
        });
        if (!Array.isArray(rows) || !rows[0]) {
            throw new APIError(503, "Supabase did not return saved billing order.");
        }
        return rows[0];
    },

    async upsertEntitlement(userId, row) {
        const query = new URLSearchParams({ on_conflict: "user_id" });
        const rows = await databaseRequest(`atlas_user_entitlements?${query.toString()}`, {
            method: "POST",
            body: { ...row, user_id: userId },
            prefer: "resolution=merge-duplicates,return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async findAppStoreTransaction(originalTransactionId) {
        const query = new URLSearchParams({
            select: "*",
            original_transaction_id: `eq.${originalTransactionId}`,
            limit: "1",
        });
        const rows = await databaseRequest(`atlas_app_store_transactions?${query.toString()}`);
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async upsertAppStoreTransaction(row) {
        const query = new URLSearchParams({ on_conflict: "original_transaction_id" });
        const rows = await databaseRequest(`atlas_app_store_transactions?${query.toString()}`, {
            method: "POST",
            body: row,
            prefer: "resolution=merge-duplicates,return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async findEmailDelivery(userId, deduplicationKey) {
        const rows = await databaseRequest(
            tablePath("atlas_email_deliveries", userId, {
                deduplication_key: `eq.${deduplicationKey}`,
                limit: "1",
            })
        );
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async recordEmailDelivery(row) {
        const query = new URLSearchParams({ on_conflict: "user_id,deduplication_key" });
        const rows = await databaseRequest(`atlas_email_deliveries?${query.toString()}`, {
            method: "POST",
            body: row,
            prefer: "resolution=ignore-duplicates,return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async upsertDevicePushToken(row) {
        const query = new URLSearchParams({ on_conflict: "user_id,device_id,token_kind" });
        const rows = await databaseRequest(`atlas_device_push_tokens?${query.toString()}`, {
            method: "POST",
            body: row,
            prefer: "resolution=merge-duplicates,return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async deleteDevicePushToken(userId, deviceId, tokenKind) {
        const query = new URLSearchParams({
            user_id: `eq.${userId}`,
            device_id: `eq.${deviceId}`,
            token_kind: `eq.${tokenKind}`,
        });
        await databaseRequest(`atlas_device_push_tokens?${query.toString()}`, {
            method: "DELETE",
        });
    },

    async listDevicePushTokens(userId) {
        const rows = await databaseRequest(
            tablePath("atlas_device_push_tokens", userId, { order: "updated_at.desc" })
        );
        return Array.isArray(rows) ? rows : [];
    },

    async listApiTokens(userId) {
        const rows = await databaseRequest(
            tablePath("atlas_api_tokens", userId, {
                select: "id,user_id,name,token_prefix,scopes,created_at,last_used_at,revoked_at",
                order: "created_at.desc",
                limit: "25",
            })
        );
        return Array.isArray(rows) ? rows : [];
    },

    async insertApiToken(row) {
        const rows = await databaseRequest("atlas_api_tokens", {
            method: "POST",
            body: row,
            prefer: "return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async findApiTokenByHash(tokenHash) {
        const query = new URLSearchParams({
            select: "id,user_id,scopes,revoked_at",
            token_hash: `eq.${tokenHash}`,
            revoked_at: "is.null",
            limit: "1",
        });
        const rows = await databaseRequest(`atlas_api_tokens?${query.toString()}`);
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async touchApiTokenUsage(id, ts) {
        const query = new URLSearchParams({ id: `eq.${id}` });
        await databaseRequest(`atlas_api_tokens?${query.toString()}`, {
            method: "PATCH",
            body: { last_used_at: ts },
        });
    },

    async revokeApiToken(userId, id, ts) {
        const path = tablePath("atlas_api_tokens", userId, {
            id: `eq.${id}`,
            revoked_at: "is.null",
        });
        const rows = await databaseRequest(path, {
            method: "PATCH",
            body: { revoked_at: ts },
            prefer: "return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async findSharedSnapshot(slug) {
        const query = new URLSearchParams({
            select: "*",
            slug: `eq.${slug}`,
            limit: "1",
        });
        const rows = await databaseRequest(`atlas_shared_snapshots?${query.toString()}`);
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async listSharedSnapshots(userId, limit = 20) {
        const rows = await databaseRequest(
            tablePath("atlas_shared_snapshots", userId, {
                order: "created_at.desc",
                limit: String(limit),
            })
        );
        return Array.isArray(rows) ? rows : [];
    },

    async insertSharedSnapshot(row) {
        const rows = await databaseRequest("atlas_shared_snapshots", {
            method: "POST",
            body: row,
            prefer: "return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async deleteSharedSnapshot(userId, slug) {
        const path = tablePath("atlas_shared_snapshots", userId, { slug: `eq.${slug}` });
        const rows = await databaseRequest(path, {
            method: "DELETE",
            prefer: "return=representation",
        });
        return Array.isArray(rows) && rows.length > 0;
    },

    async listInferenceUsage(userId, limit = 120) {
        const rows = await databaseRequest(
            tablePath("atlas_inference_usage", userId, {
                order: "created_at.desc",
                limit: String(limit),
            })
        );
        return Array.isArray(rows) ? rows : [];
    },

    async insertInferenceUsage(row) {
        const rows = await databaseRequest("atlas_inference_usage", {
            method: "POST",
            body: row,
            prefer: "return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async listAuditEvents(userId, limit = 20) {
        const rows = await databaseRequest(
            tablePath("atlas_audit_events", userId, {
                order: "created_at.desc",
                limit: String(limit),
            })
        );
        return Array.isArray(rows) ? rows : [];
    },

    async insertAuditEvent(row) {
        const rows = await databaseRequest("atlas_audit_events", {
            method: "POST",
            body: row,
            prefer: "return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async consumeRateLimit(bucketKey, windowSeconds, maxHits) {
        const rows = await databaseRequest("rpc/atlas_consume_rate_limit", {
            method: "POST",
            body: {
                p_bucket: bucketKey,
                p_window_seconds: windowSeconds,
                p_max_hits: maxHits,
            },
        });
        const entry = Array.isArray(rows) ? rows[0] : rows;
        return entry || { allowed: true, current_hits: 1, retry_after_seconds: windowSeconds };
    },

    async consumeTurnstileToken(tokenHash, action, expiresAt) {
        try {
            await databaseRequest("atlas_turnstile_used_tokens", {
                method: "POST",
                body: {
                    token_hash: tokenHash,
                    action,
                    expires_at: expiresAt,
                },
                prefer: "return=minimal",
            });
            return true;
        } catch (err) {
            if (err instanceof APIError && err.status === 409) {
                return false;
            }
            throw err;
        }
    },

    async insertSupportTicket(row) {
        const rows = await databaseRequest("atlas_support_tickets", {
            method: "POST",
            body: row,
            prefer: "return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async findSupportTicket(ticketId) {
        const query = new URLSearchParams({
            select: "*",
            id: `eq.${ticketId}`,
            limit: "1",
        });
        const rows = await databaseRequest(`atlas_support_tickets?${query.toString()}`);
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async listSupportTickets({ userId = null, includeAll = false, status = "", limit = 30 } = {}) {
        const query = new URLSearchParams({
            select: "*",
            order: "updated_at.desc",
            limit: String(limit),
        });
        if (!includeAll && userId) {
            query.set("user_id", `eq.${userId}`);
        }
        if (status) {
            query.set("status", `eq.${status}`);
        }
        const rows = await databaseRequest(`atlas_support_tickets?${query.toString()}`);
        return Array.isArray(rows) ? rows : [];
    },

    async updateSupportTicket(ticketId, patch) {
        const query = new URLSearchParams({ id: `eq.${ticketId}` });
        const rows = await databaseRequest(`atlas_support_tickets?${query.toString()}`, {
            method: "PATCH",
            body: patch,
            prefer: "return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async insertSupportMessage(row) {
        const rows = await databaseRequest("atlas_support_messages", {
            method: "POST",
            body: row,
            prefer: "return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async listSupportMessages(ticketId, limit = 100) {
        const query = new URLSearchParams({
            select: "*",
            ticket_id: `eq.${ticketId}`,
            order: "created_at.asc",
            limit: String(limit),
        });
        const rows = await databaseRequest(`atlas_support_messages?${query.toString()}`);
        return Array.isArray(rows) ? rows : [];
    },

    async insertBotInboundEvent(row) {
        const query = new URLSearchParams({ on_conflict: "user_id,channel,external_event_id" });
        const rows = await databaseRequest(`atlas_bot_inbound_events?${query.toString()}`, {
            method: "POST",
            body: row,
            prefer: "resolution=ignore-duplicates,return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async listBotInboundEvents(userId, limit = 20) {
        const rows = await databaseRequest(
            tablePath("atlas_bot_inbound_events", userId, {
                order: "created_at.desc",
                limit: String(limit),
            })
        );
        return Array.isArray(rows) ? rows : [];
    },

    async deleteAccountData(userId, orderedTables) {
        for (const table of orderedTables) {
            try {
                const query = new URLSearchParams({ user_id: `eq.${userId}` });
                await databaseRequest(`${table}?${query.toString()}`, {
                    method: "DELETE",
                    prefer: "return=minimal",
                });
            } catch (err) {
                const message = err instanceof Error ? err.message : "";
                if (message.includes("does not exist") || message.includes("42P01")) {
                    continue;
                }
                return { ok: false, stage: table };
            }
        }
        try {
            const baseUrl = requiredEnv("SUPABASE_URL").replace(/\/+$/, "");
            const headers = serviceHeaders();
            await fetch(`${baseUrl}/storage/v1/object/list/avatars`, {
                method: "POST",
                headers: {
                    apikey: headers.get("apikey") || "",
                    Authorization: headers.get("Authorization") || "",
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ prefix: `${userId}/`, limit: 100 }),
                signal: AbortSignal.timeout(10_000),
            }).then(async (res) => {
                if (!res.ok) return;
                const items = await res.json().catch(() => []);
                const names = Array.isArray(items)
                    ? items.map((entry) => entry?.name).filter((n) => typeof n === "string" && n)
                    : [];
                if (!names.length) return;
                await fetch(`${baseUrl}/storage/v1/object/avatars`, {
                    method: "DELETE",
                    headers: {
                        apikey: headers.get("apikey") || "",
                        Authorization: headers.get("Authorization") || "",
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ prefixes: names.map((name) => `${userId}/${name}`) }),
                    signal: AbortSignal.timeout(10_000),
                });
            }).catch(() => {});
        } catch {
            // Avatar storage bucket is optional across deployments.
        }
        return { ok: true };
    },

    async deleteAuthUser(userId) {
        const baseUrl = requiredEnv("SUPABASE_URL").replace(/\/+$/, "");
        const key = projectKey("SUPABASE_SECRET_KEYS", ["SUPABASE_SERVICE_ROLE_KEY"]);
        try {
            const response = await fetch(`${baseUrl}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
                method: "DELETE",
                headers: {
                    apikey: key,
                    Authorization: `Bearer ${key}`,
                },
                signal: AbortSignal.timeout(10_000),
            });
            if (!response.ok) {
                return { ok: false, status: response.status };
            }
            return { ok: true };
        } catch {
            return { ok: false };
        }
    },
};

const { dispatch } = createAuthoritativeHandler(postgrestAdapter, {
    getEnv: (name) => Deno.env.get(name),
    fetchFn: fetch,
});

Deno.serve(async (request) => {
    const origin = request.headers.get("Origin");
    const fetchSite = (request.headers.get("Sec-Fetch-Site") || "").trim().toLowerCase();
    const headers = responseHeaders(request);
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
        return new Response(JSON.stringify({ error: "This website origin is not allowed." }), {
            status: 403,
            headers,
        });
    }
    if (!origin && fetchSite === "cross-site") {
        return new Response(JSON.stringify({ error: "Cross-site requests without an allowed Origin are forbidden." }), {
            status: 403,
            headers,
        });
    }
    if (request.method === "OPTIONS") {
        headers.set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
        headers.set(
            "Access-Control-Allow-Headers",
            "Authorization, apikey, x-client-info, Content-Type, Idempotency-Key, X-Ticket-Token, X-Site-Gate"
        );
        headers.set("Access-Control-Max-Age", "600");
        return new Response(null, { status: 204, headers });
    }
    const reqUrl = new URL(request.url);
    if (request.method === "GET" && reqUrl.pathname.endsWith("/health")) {
        return jsonResponse(request, { status: "ok" });
    }

    const directRoute = mapDirectRestRequest(request.method, reqUrl.pathname);
    if (!directRoute && request.method !== "POST") {
        return jsonResponse(request, { error: "Method not allowed." }, 405);
    }

    try {
        let envelope;
        if (directRoute) {
            let payload = {};
            if (["POST", "PATCH", "PUT"].includes(request.method)) {
                const raw = await request.text();
                if (new TextEncoder().encode(raw).byteLength > MAX_REQUEST_BYTES) {
                    throw new APIError(413, "Request body is too large.");
                }
                if (raw.trim()) {
                    const ctype = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
                    if (ctype !== "application/json") {
                        throw new APIError(415, "Content-Type must be application/json.");
                    }
                    try {
                        payload = objectPayload(JSON.parse(raw), "request");
                    } catch {
                        throw new APIError(400, "Invalid JSON request body.");
                    }
                }
            }
            envelope = {
                method: directRoute.method,
                path: directRoute.path,
                query: reqUrl.searchParams,
                payload,
            };
        } else {
            envelope = await readEnvelope(request);
        }
        const result = await dispatch(request, envelope, authenticatedUserId);
        if (result.stream) {
            const streamHeaders = responseHeaders(request);
            for (const [k, v] of Object.entries(result.headers || {})) {
                streamHeaders.set(k, String(v));
            }
            return new Response(result.stream, {
                status: result.status || 200,
                headers: streamHeaders,
            });
        }
        return jsonResponse(request, result.body, result.status);
    } catch (error) {
        if (error instanceof APIError) {
            return jsonResponse(
                request,
                { error: error.message, ...(error.details || {}) },
                error.status
            );
        }
        console.error(error instanceof Error ? error.message : "Unexpected ATLAS API error");
        return jsonResponse(request, { error: "ATLAS is temporarily unavailable. Please try again later." }, 503);
    }
});
