import { sha256Hex } from './portal.mjs';
import { BillingError, verifyTurnstileToken } from './billing.mjs';

const DB_FALLBACK_STATE = new WeakMap();
const DEFAULT_FALLBACK_KEY = {};

function getFallbackState(db) {
    const key = db && typeof db === 'object' ? db : DEFAULT_FALLBACK_KEY;
    let entry = DB_FALLBACK_STATE.get(key);
    if (!entry) {
        entry = { rateWindows: new Map(), usedTurnstile: new Map() };
        DB_FALLBACK_STATE.set(key, entry);
    }
    return entry;
}

export function extractClientIp(request) {
    const cf = request?.headers?.get?.('cf-connecting-ip') || '';
    if (cf.trim()) return cf.trim().slice(0, 64);
    const realIp = request?.headers?.get?.('x-real-ip') || '';
    if (realIp.trim()) return realIp.trim().slice(0, 64);
    const fwd = request?.headers?.get?.('x-forwarded-for') || '';
    const first = fwd.split(',')[0]?.trim() || '';
    return first.slice(0, 64);
}

export async function clientFingerprintHash(request) {
    const ip = extractClientIp(request) || 'anon-edge';
    const ua = String(request?.headers?.get?.('user-agent') || '').slice(0, 120);
    return (await sha256Hex(`${ip}|${ua}`)).slice(0, 32);
}

export async function enforceRateLimit({
    db,
    scope,
    subject,
    windowSeconds = 300,
    maxHits = 20,
    APIError
}) {
    const cleanScope = String(scope || 'global').replace(/[^a-zA-Z0-9_:-]/g, '').slice(0, 48);
    const cleanSubject = String(subject || 'anon').replace(/[^a-zA-Z0-9_:-]/g, '').slice(0, 80);
    const bucketKey = `rl:${cleanScope}:${cleanSubject}`;

    if (db && typeof db.consumeRateLimit === 'function') {
        try {
            const res = await db.consumeRateLimit(bucketKey, windowSeconds, maxHits);
            if (res && res.allowed === false) {
                throw new APIError(
                    429,
                    `请求过于频繁，请在 ${res.retry_after_seconds || windowSeconds} 秒后重试。`,
                    {
                        code: 'rate_limited',
                        scope: cleanScope,
                        retry_after_seconds: res.retry_after_seconds || windowSeconds
                    }
                );
            }
            return res;
        } catch (err) {
            if (err?.status === 429) throw err;
            // Fall back to in-memory window only if DB RPC fails transiently.
        }
    }

    const fallback = getFallbackState(db);
    const nowMs = Date.now();
    const windowMs = Math.max(1000, windowSeconds * 1000);
    const existing = fallback.rateWindows.get(bucketKey);
    if (!existing || existing.startedAt + windowMs <= nowMs) {
        if (fallback.rateWindows.size > 4096) fallback.rateWindows.clear();
        fallback.rateWindows.set(bucketKey, { hits: 1, startedAt: nowMs });
        return { allowed: true, current_hits: 1, retry_after_seconds: windowSeconds };
    }
    existing.hits += 1;
    if (existing.hits > maxHits) {
        const retryAfter = Math.max(1, Math.ceil((existing.startedAt + windowMs - nowMs) / 1000));
        throw new APIError(
            429,
            `请求过于频繁，请在 ${retryAfter} 秒后重试。`,
            {
                code: 'rate_limited',
                scope: cleanScope,
                retry_after_seconds: retryAfter
            }
        );
    }
    return { allowed: true, current_hits: existing.hits, retry_after_seconds: windowSeconds };
}

export async function verifyAndConsumeTurnstile({
    secretKey,
    token,
    request,
    expectedAction = '',
    allowedHostnames = [],
    fetchFn = globalThis.fetch,
    db = null,
    APIError
}) {
    const cleanToken = typeof token === 'string' ? token.trim() : '';
    if (!cleanToken || cleanToken.length > 4096) {
        throw new APIError(400, '缺少或无效的 Cloudflare Turnstile 人机验证凭证。', {
            code: 'turnstile_required'
        });
    }

    const tokenHash = await sha256Hex(cleanToken);
    const nowMs = Date.now();

    const fallback = getFallbackState(db);
    const cachedExp = fallback.usedTurnstile.get(tokenHash);
    if (cachedExp && cachedExp > nowMs) {
        throw new APIError(403, '该人机验证凭证已被使用，请重新完成 Cloudflare Turnstile 验证。', {
            code: 'turnstile_replay_rejected'
        });
    }

    let verified;
    try {
        verified = await verifyTurnstileToken({
            secretKey,
            token: cleanToken,
            remoteIp: extractClientIp(request),
            allowedHostnames,
            fetchFn
        });
    } catch (err) {
        if (err instanceof BillingError) {
            throw new APIError(err.status, err.message, err.details);
        }
        throw err;
    }

    if (expectedAction && verified?.action && String(verified.action).trim() !== expectedAction) {
        throw new APIError(403, '人机验证动作上下文不匹配，请刷新页面后重试。', {
            code: 'turnstile_action_mismatch'
        });
    }

    const expiresAtMs = nowMs + 10 * 60 * 1000;
    if (fallback.usedTurnstile.size > 4096) fallback.usedTurnstile.clear();
    fallback.usedTurnstile.set(tokenHash, expiresAtMs);

    if (db && typeof db.consumeTurnstileToken === 'function') {
        const accepted = await db.consumeTurnstileToken(
            tokenHash,
            String(verified?.action || expectedAction || 'unknown').slice(0, 64),
            new Date(expiresAtMs).toISOString()
        );
        if (accepted === false) {
            throw new APIError(403, '该人机验证凭证已被使用，请重新完成验证。', {
                code: 'turnstile_replay_rejected'
            });
        }
    }

    return verified;
}
