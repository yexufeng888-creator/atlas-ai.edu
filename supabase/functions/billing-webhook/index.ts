import { BillingError, processPaymentWebhook } from "../atlas-os-api/billing.mjs";
import { sha256Hex } from "../atlas-os-api/portal.mjs";
import {
    generateSupportTicketId,
    generateTicketAccessToken,
    notifyRefundGraceEmail,
} from "../atlas-os-api/support.mjs";

function envOrThrow(name: string): string {
    const val = Deno.env.get(name);
    if (!val) throw new BillingError(503, `Supabase ${name} is not configured.`);
    return val;
}

function serviceHeaders(prefer?: string) {
    const rawDict = Deno.env.get("SUPABASE_SECRET_KEYS");
    let secretKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!secretKey && rawDict) {
        try {
            const parsed = JSON.parse(rawDict);
            if (typeof parsed?.default === "string" && parsed.default) secretKey = parsed.default;
            else {
                const vals = Object.values(parsed || {}).filter((v) => typeof v === "string" && v);
                if (vals.length === 1) secretKey = String(vals[0]);
            }
        } catch (_) {}
    }
    if (!secretKey) throw new BillingError(503, "Supabase service role key is not configured.");
    const headers = new Headers({
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        Accept: "application/json",
    });
    if (prefer) headers.set("Prefer", prefer);
    return headers;
}

async function dbRest(path: string, opts: { method?: string; body?: unknown; prefer?: string } = {}) {
    const baseUrl = envOrThrow("SUPABASE_URL").replace(/\/+$/, "");
    const headers = serviceHeaders(opts.prefer);
    if (opts.body !== undefined) headers.set("Content-Type", "application/json");
    const response = await fetch(`${baseUrl}/rest/v1/${path}`, {
        method: opts.method || "GET",
        headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
        signal: AbortSignal.timeout(10_000),
    });
    const raw = await response.text();
    const parsed = raw ? JSON.parse(raw) : null;
    if (!response.ok) {
        throw new BillingError(503, parsed?.message || `Webhook database request failed (${response.status}).`);
    }
    return parsed;
}

const webhookDb = {
    async findWebhookEvent(provider: string, eventId: string) {
        const query = new URLSearchParams({
            select: "*",
            provider: `eq.${provider}`,
            event_id: `eq.${eventId}`,
            limit: "1",
        });
        const rows = await dbRest(`atlas_payment_webhook_events?${query.toString()}`);
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async recordWebhookEvent(row: Record<string, unknown>) {
        const query = new URLSearchParams({ on_conflict: "provider,event_id" });
        await dbRest(`atlas_payment_webhook_events?${query.toString()}`, {
            method: "POST",
            body: row,
            prefer: "resolution=ignore-duplicates",
        });
    },

    async findBillingOrder(userId: string, orderId: string) {
        const query = new URLSearchParams({
            select: "*",
            user_id: `eq.${userId}`,
            id: `eq.${orderId}`,
            limit: "1",
        });
        const rows = await dbRest(`atlas_billing_orders?${query.toString()}`);
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async updateBillingOrder(orderId: string, patch: Record<string, unknown>) {
        const query = new URLSearchParams({ id: `eq.${orderId}` });
        const rows = await dbRest(`atlas_billing_orders?${query.toString()}`, {
            method: "PATCH",
            body: patch,
            prefer: "return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async upsertEntitlement(_userId: string, row: Record<string, unknown>) {
        const query = new URLSearchParams({ on_conflict: "user_id" });
        const rows = await dbRest(`atlas_user_entitlements?${query.toString()}`, {
            method: "POST",
            body: row,
            prefer: "resolution=merge-duplicates,return=representation",
        });
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async findLatestRefundDecisionByOrder(orderId: string) {
        const query = new URLSearchParams({
            select: "*",
            order_id: `eq.${orderId}`,
            order: "created_at.desc",
            limit: "1",
        });
        const rows = await dbRest(`atlas_refund_decisions?${query.toString()}`).catch(() => []);
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async updateRefundDecision(decisionId: string, patch: Record<string, unknown>) {
        const query = new URLSearchParams({ id: `eq.${decisionId}` });
        const rows = await dbRest(`atlas_refund_decisions?${query.toString()}`, {
            method: "PATCH",
            body: patch,
            prefer: "return=representation",
        }).catch(() => []);
        return Array.isArray(rows) ? (rows[0] || null) : null;
    },

    async insertGraceAlertTicket({
        order,
        provider,
        refundedAmountMinor,
        graceUntilIso,
        nowIso,
    }: {
        order: Record<string, unknown>;
        provider: string;
        refundedAmountMinor: number;
        graceUntilIso: string;
        nowIso: string;
    }) {
        const ticketId = generateSupportTicketId();
        const secretHash = await sha256Hex(generateTicketAccessToken());
        const userEmail = await resolveUserEmail(String(order.user_id || "")) || "unknown@wwwatlasai.com";
        const amountText = `${String(order.currency || "cny").toUpperCase()} ${(Number(refundedAmountMinor || 0) / 100).toFixed(2)}`;
        await dbRest("atlas_support_tickets", {
            method: "POST",
            body: {
                id: ticketId,
                user_id: order.user_id || null,
                requester_name: userEmail.split("@")[0].slice(0, 80) || "ATLAS User",
                requester_email: userEmail,
                category: "billing",
                priority: "high",
                subject: `后台直退部分款 24h 宽限提醒 · ${String(order.id)}`,
                status: "waiting_user",
                source_page: "billing-webhook",
                locale: "zh-cn",
                ticket_secret_hash: secretHash,
                ai_reply_count: 0,
                email_notified: false,
                order_id: String(order.id),
                order_provider: provider,
                refund_channel: "out_of_band_grace",
                metadata: { grace_until: graceUntilIso, refunded_amount_minor: refundedAmountMinor },
                created_at: nowIso,
                updated_at: nowIso,
            },
            prefer: "return=minimal",
        });
        await dbRest("atlas_support_messages", {
            method: "POST",
            body: {
                id: `msg-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
                ticket_id: ticketId,
                sender_role: "system",
                sender_label: "账单风控通知",
                body: `系统检测到订单 ${String(order.id)} 在 ${provider} 商户后台发生部分退款（${amountText}）。请在 24 小时内（截止 ${graceUntilIso} UTC）联系客服确认套餐状态，否则订阅将自动降级为 Free。`,
                is_internal: false,
                metadata: { event: "out_of_band_partial_refund_grace", grace_until: graceUntilIso },
                created_at: nowIso,
            },
            prefer: "return=minimal",
        });
    },
};

async function resolveUserEmail(userId: string): Promise<string | null> {
    if (!userId) return null;
    try {
        const baseUrl = envOrThrow("SUPABASE_URL").replace(/\/+$/, "");
        const res = await fetch(`${baseUrl}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
            method: "GET",
            headers: serviceHeaders(),
            signal: AbortSignal.timeout(6_000),
        });
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        return typeof data?.email === "string" && data.email.trim() ? data.email.trim() : null;
    } catch {
        return null;
    }
}

function resolveProvider(request: Request): "creem" | "lemonsqueezy" {
    const url = new URL(request.url);
    const param = (url.searchParams.get("provider") || "").trim().toLowerCase();
    if (param === "creem" || param === "lemonsqueezy") return param;
    if (request.headers.has("creem-signature")) return "creem";
    if (request.headers.has("x-signature")) return "lemonsqueezy";
    throw new BillingError(400, "Specify ?provider=creem or ?provider=lemonsqueezy on webhook URL.");
}

Deno.serve(async (request) => {
    if (request.method !== "POST") {
        return new Response(JSON.stringify({ error: "Method not allowed." }), {
            status: 405,
            headers: { "Content-Type": "application/json; charset=utf-8" },
        });
    }

    try {
        const provider = resolveProvider(request);
        const secret = provider === "creem"
            ? (Deno.env.get("CREEM_WEBHOOK_SECRET") || "")
            : (Deno.env.get("LEMON_SQUEEZY_WEBHOOK_SECRET") || "");
        // Read untouched raw text stream before JSON parsing so HMAC-SHA256 matches exactly.
        const rawBody = await request.text();
        const result = await processPaymentWebhook({
            provider,
            rawBody,
            headers: request.headers,
            secret,
            db: webhookDb,
            onGraceStarted: async ({ order, refundedAmountMinor, graceUntilIso }) => {
                const email = await resolveUserEmail(String(order?.user_id || ""));
                if (!email) return;
                await notifyRefundGraceEmail({
                    recipientEmail: email,
                    orderId: String(order.id),
                    graceUntilIso,
                    currency: String(order.currency || "cny"),
                    refundedAmountMinor,
                    getEnv: (name: string) => Deno.env.get(name),
                    fetchFn: fetch,
                });
            },
        });
        return new Response(JSON.stringify(result), {
            status: 200,
            headers: { "Content-Type": "application/json; charset=utf-8" },
        });
    } catch (err) {
        const status = err instanceof BillingError ? err.status : 500;
        const message = err instanceof Error ? err.message : "Webhook processing failed.";
        return new Response(JSON.stringify({ error: message }), {
            status,
            headers: { "Content-Type": "application/json; charset=utf-8" },
        });
    }
});
