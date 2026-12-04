import { BillingError, processPaymentWebhook } from "../atlas-os-api/billing.mjs";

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
};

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
