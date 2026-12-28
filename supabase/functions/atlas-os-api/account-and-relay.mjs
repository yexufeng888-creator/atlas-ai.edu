/**
 * Account deletion (App Store Guideline 5.1.1(v)), BotHub cloud inbound relay,
 * and APNs Live Activity Phase C dispatch helpers.
 * Runtime-agnostic WebCrypto / Fetch helpers compatible with Deno Edge & Node 20+.
 */

export const USER_OWNED_TABLES_DELETE_ORDER = Object.freeze([
    'atlas_studio_artifacts',
    'atlas_fabric_snapshots',
    'atlas_fabric_records',
    'atlas_horizon_runs',
    'atlas_horizon_branches',
    'atlas_horizon_goals',
    'atlas_conversation_messages',
    'atlas_conversation_threads',
    'atlas_agent_actions',
    'atlas_tasks',
    'atlas_memories',
    'atlas_projects',
    'atlas_inbox_items',
    'atlas_documents',
    'atlas_trips',
    'atlas_habits',
    'atlas_focus_sessions',
    'atlas_briefings',
    'atlas_automation_rules',
    'atlas_external_connectors',
    'atlas_bot_inbound_events',
    'atlas_shared_snapshots',
    'atlas_api_tokens',
    'atlas_device_push_tokens',
    'atlas_email_deliveries',
    'atlas_inference_usage',
    'atlas_billing_orders',
    'atlas_app_store_transactions',
    'atlas_state_imports',
    'atlas_sync_operations',
    'atlas_user_sync_cursors',
    'atlas_user_entitlements',
    'atlas_user_preferences',
    'atlas_security_telemetry',
    'atlas_support_messages',
    'atlas_support_tickets',
    'atlas_audit_events'
]);

export const VALID_BOT_RELAY_CHANNELS = new Set([
    'telegram',
    'discord',
    'feishu',
    'wechat_work',
    'slack',
    'custom_webhook'
]);

export function sanitizeBotInboundEvent(payload = {}) {
    const channel = String(payload.channel || '').trim().toLowerCase();
    if (!VALID_BOT_RELAY_CHANNELS.has(channel)) {
        return { ok: false, error: 'Unsupported bot channel.' };
    }
    const externalEventId = String(payload.external_event_id || '').trim().slice(0, 128);
    if (!externalEventId) {
        return { ok: false, error: 'external_event_id is required.' };
    }
    const rawText = String(payload.text || payload.summary_text || '').trim();
    if (!rawText) {
        return { ok: false, error: 'text is required.' };
    }
    const senderName = String(payload.sender_name || 'Bot User').trim().slice(0, 80) || 'Bot User';
    // Strip common secret patterns before persisting relay inbox messages.
    const redactedText = rawText
        .replace(/bearer\s+[A-Za-z0-9._\-]{12,}/gi, '[REDACTED_KEY]')
        .replace(/sk-(?:ant-|proj-)?[A-Za-z0-9._\-]{12,}/g, '[REDACTED_KEY]')
        .replace(/sb_(?:secret|service_role)_[A-Za-z0-9._\-]{10,}/g, '[REDACTED_KEY]')
        .replace(/AIza[0-9A-Za-z\-_]{18,}/g, '[REDACTED_KEY]')
        .slice(0, 1000);

    const metadata = {};
    if (payload.chat_id != null) {
        metadata.chat_id = String(payload.chat_id).trim().slice(0, 80);
    }
    if (payload.bot_profile_id != null) {
        metadata.bot_profile_id = String(payload.bot_profile_id).trim().slice(0, 80);
    }
    return {
        ok: true,
        channel,
        external_event_id: externalEventId,
        sender_name: senderName,
        summary_text: redactedText,
        payload_metadata: metadata
    };
}

function base64UrlEncode(input) {
    const bytes = input instanceof Uint8Array ? input : new TextEncoder().encode(String(input));
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem) {
    const clean = String(pem || '')
        .replace(/-----BEGIN PRIVATE KEY-----/g, '')
        .replace(/-----END PRIVATE KEY-----/g, '')
        .replace(/\\n/g, '')
        .replace(/\s+/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
}

export async function createApnsJwt({ teamId, keyId, privateKeyPem, nowEpochSec = Math.floor(Date.now() / 1000) }) {
    const header = base64UrlEncode(JSON.stringify({ alg: 'ES256', kid: keyId }));
    const claims = base64UrlEncode(JSON.stringify({ iss: teamId, iat: nowEpochSec }));
    const signingInput = `${header}.${claims}`;

    const cryptoKey = await crypto.subtle.importKey(
        'pkcs8',
        pemToArrayBuffer(privateKeyPem),
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['sign']
    );
    const signature = await crypto.subtle.sign(
        { name: 'ECDSA', hash: 'SHA-256' },
        cryptoKey,
        new TextEncoder().encode(signingInput)
    );
    return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;
}

export async function dispatchLiveActivityApnsPush({
    pushToken,
    bundleId,
    contentState,
    event = 'update',
    alert = null,
    getEnv = () => undefined,
    fetchFn = fetch,
    nowEpochSec = Math.floor(Date.now() / 1000)
}) {
    const keyId = String(getEnv('APNS_KEY_ID') || '').trim();
    const teamId = String(getEnv('APNS_TEAM_ID') || '').trim();
    const privateKeyPem = String(getEnv('APNS_PRIVATE_KEY') || '').trim();
    const topicBundle = String(bundleId || getEnv('APNS_BUNDLE_ID') || '').trim();
    const useSandbox = String(getEnv('APNS_USE_SANDBOX') || '').trim().toLowerCase() === 'true';

    if (!keyId || !teamId || !privateKeyPem || !topicBundle) {
        return {
            dispatched: false,
            reason: 'apns_unconfigured',
            message: 'Set APNS_KEY_ID, APNS_TEAM_ID, APNS_PRIVATE_KEY, and APNS_BUNDLE_ID to enable Phase C remote Live Activity pushes.'
        };
    }

    const token = String(pushToken || '').trim();
    if (!/^[A-Fa-f0-9]{16,512}$/.test(token)) {
        return { dispatched: false, reason: 'invalid_push_token' };
    }

    const jwt = await createApnsJwt({ teamId, keyId, privateKeyPem, nowEpochSec });
    const host = useSandbox ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com';
    const aps = {
        timestamp: nowEpochSec,
        event: event === 'end' ? 'end' : 'update',
        'content-state': contentState || {}
    };
    if (alert && typeof alert === 'object') {
        aps.alert = {
            title: String(alert.title || 'ATLAS Intelligence').slice(0, 64),
            body: String(alert.body || '').slice(0, 160),
            sound: alert.sound || 'default'
        };
    }

    const res = await fetchFn(`${host}/3/device/${token}`, {
        method: 'POST',
        headers: {
            authorization: `bearer ${jwt}`,
            'apns-push-type': 'liveactivity',
            'apns-topic': `${topicBundle}.push-type.liveactivity`,
            'apns-priority': alert ? '10' : '5',
            'content-type': 'application/json'
        },
        body: JSON.stringify({ aps })
    });

    if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
            dispatched: false,
            reason: 'apns_rejected',
            status: res.status,
            message: errText.slice(0, 240)
        };
    }
    return {
        dispatched: true,
        status: res.status,
        apns_id: res.headers?.get?.('apns-id') || null
    };
}

export async function timingSafeEqualHex(a, b) {
    const strA = String(a || '');
    const strB = String(b || '');
    if (!strA || strA.length !== strB.length) return false;
    let diff = 0;
    for (let i = 0; i < strA.length; i++) {
        diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
    }
    return diff === 0;
}

/**
 * Issues a short-lived Atlas Vectis session token so signed-in clients do not require a BYOK Gemini key.
 * Prefers an explicit proxy relay token (`VECTIS_RELAY_TOKEN`), or mints a constrained Gemini Live
 * ephemeral token via `POST v1beta/auth_tokens` using server-side `GEMINI_API_KEY`.
 * Never returns the raw server `GEMINI_API_KEY` to clients.
 */
export async function issueVectisSessionToken({
    getEnv = () => undefined,
    fetchFn = fetch,
    nowMs = Date.now()
} = {}) {
    const relayToken = String(getEnv('VECTIS_RELAY_TOKEN') || '').trim();
    if (relayToken) {
        const interactionsUrl = String(getEnv('VECTIS_INTERACTIONS_URL') || '').trim() || null;
        const liveWsUrl = String(getEnv('VECTIS_LIVE_WS_URL') || '').trim() || null;
        const expiresAt = new Date(nowMs + 15 * 60 * 1000).toISOString();
        return {
            ok: true,
            status: 200,
            body: {
                token: relayToken,
                expires_at: expiresAt,
                interactions_url: interactionsUrl,
                live_ws_url: liveWsUrl
            }
        };
    }

    const geminiApiKey = String(getEnv('GEMINI_API_KEY') || '').trim();
    if (!geminiApiKey) {
        return {
            ok: false,
            status: 503,
            error: 'vectis_relay_unconfigured',
            message: 'Set GEMINI_API_KEY or VECTIS_RELAY_TOKEN on Supabase Edge secrets to enable keyless Vectis sessions.'
        };
    }

    const expireTime = new Date(nowMs + 15 * 60 * 1000).toISOString();
    const newSessionExpireTime = new Date(nowMs + 2 * 60 * 1000).toISOString();
    const res = await fetchFn('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': geminiApiKey
        },
        body: JSON.stringify({
            uses: 1,
            expireTime,
            newSessionExpireTime
        })
    });

    if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
            ok: false,
            status: 502,
            error: 'vectis_token_mint_failed',
            message: errText.slice(0, 240) || `Upstream HTTP ${res.status}`
        };
    }

    const data = await res.json().catch(() => ({}));
    const tokenName = String(data?.name || '').trim();
    if (!tokenName) {
        return {
            ok: false,
            status: 502,
            error: 'vectis_token_mint_failed',
            message: 'Upstream auth_tokens response did not include a token name.'
        };
    }

    return {
        ok: true,
        status: 200,
        body: {
            token: tokenName,
            expires_at: String(data?.expireTime || expireTime),
            interactions_url: null,
            live_ws_url: 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained'
        }
    };
}
