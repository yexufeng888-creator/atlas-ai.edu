export async function sha256Hex(value) {
    const bytes = new TextEncoder().encode(String(value || ''));
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generatePersonalApiToken(cryptoObj = globalThis.crypto) {
    const raw = new Uint8Array(24);
    cryptoObj.getRandomValues(raw);
    const body = Array.from(raw, (b) => b.toString(16).padStart(2, '0')).join('');
    const plaintext = `atlas_pat_${body}`;
    return {
        id: `pat-${body.slice(0, 12)}`,
        prefix: `${plaintext.slice(0, 18)}…`,
        plaintext
    };
}

export function sanitizeScopes(raw) {
    if (raw == null) return ['read', 'write'];
    if (!Array.isArray(raw)) return null;
    const allowed = new Set(['read', 'write']);
    const normalized = Array.from(new Set(
        raw.map((s) => String(s || '').trim().toLowerCase()).filter((s) => allowed.has(s))
    ));
    if (normalized.includes('write') && !normalized.includes('read')) {
        normalized.unshift('read');
    }
    return normalized.length ? normalized : null;
}

export function assertPatAuthorization(authSession, method, path, APIError) {
    if (!Array.isArray(authSession?.amr) || !authSession.amr.includes('pat')) {
        return;
    }
    if (
        path.startsWith('/api/admin') ||
        path.startsWith('/api/billing') ||
        path.startsWith('/api/tokens') ||
        path.startsWith('/api/notifications/email') ||
        path.startsWith('/api/devices') ||
        path.startsWith('/api/support') ||
        path.startsWith('/api/security') ||
        path.startsWith('/api/connectors') ||
        (path === '/api/state' && method === 'POST')
    ) {
        throw new APIError(
            403,
            'Personal API tokens cannot access billing, email relay, device tokens, support, security, connectors, state import, or token management.'
        );
    }
    const scopes = Array.isArray(authSession.tokenScopes) ? authSession.tokenScopes : ['read'];
    if (method === 'GET') {
        if (!scopes.includes('read')) {
            throw new APIError(403, 'Personal API token lacks read permission.');
        }
        return;
    }
    if (!scopes.includes('write')) {
        throw new APIError(403, 'Personal API token lacks write permission.');
    }
}

export function sanitizeShareSlug(raw) {
    const slug = typeof raw === 'string' ? raw.trim() : '';
    return /^[A-Za-z0-9_-]{8,48}$/.test(slug) ? slug : '';
}

export function makeShareSlug(cryptoObj = globalThis.crypto) {
    const raw = new Uint8Array(9);
    cryptoObj.getRandomValues(raw);
    return Array.from(raw, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

export function normalizeShareInput(payload, { APIError, text }) {
    const kind = text(payload.kind || 'chat', 'kind', 24).toLowerCase();
    if (!['chat', 'briefing', 'arena'].includes(kind)) {
        throw new APIError(400, 'Share kind must be chat, briefing, or arena.');
    }
    const title = text(payload.title, 'title', 160);
    if (!title) throw new APIError(400, 'Share title is required.');
    const model = text(payload.model || 'ATLAS', 'model', 80) || 'ATLAS';
    const summary = text(payload.summary || '', 'summary', 20000);
    const rawPayload = payload.payload && typeof payload.payload === 'object' && !Array.isArray(payload.payload)
        ? payload.payload
        : {};
    if (new TextEncoder().encode(JSON.stringify(rawPayload)).byteLength > 48 * 1024) {
        throw new APIError(413, 'Share snapshot payload exceeds 48 KB limit.');
    }
    if (!summary && !Object.keys(rawPayload).length) {
        throw new APIError(400, 'Share snapshot requires summary text or structured payload.');
    }

    let expiresAt = null;
    if (payload.expires_in_days !== 0) {
        const rawDays = payload.expires_in_days == null ? 30 : Number(payload.expires_in_days);
        if (!Number.isFinite(rawDays) || rawDays < 1 || rawDays > 365) {
            throw new APIError(400, 'expires_in_days must be between 1 and 365 (or 0 for no expiry).');
        }
        expiresAt = new Date(Date.now() + Math.round(rawDays) * 86400_000).toISOString();
    }

    return { kind, title, model, summary, payload: rawPayload, expires_at: expiresAt };
}

export function mapDirectRestRequest(method, urlPathname) {
    const normalizedMethod = String(method || 'GET').toUpperCase();
    const match = String(urlPathname || '').match(/^(?:\/functions\/v1)?\/atlas-os-api(\/v1\/.+|\/api\/.+)$/);
    if (!match) return null;
    const rawSubPath = match[1];

    if (rawSubPath.startsWith('/api/')) {
        return { method: normalizedMethod, path: rawSubPath };
    }
    const restPath = rawSubPath.slice(3); // remove '/v1'
    if (restPath === '/briefings' && normalizedMethod === 'POST') {
        return { method: 'POST', path: '/api/briefings/generate' };
    }
    if (restPath === '/shares/public' || restPath.startsWith('/shares/public/')) {
        return { method: normalizedMethod, path: '/api/shares/public' };
    }
    return { method: normalizedMethod, path: `/api${restPath}` };
}
