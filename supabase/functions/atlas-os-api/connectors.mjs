export const VALID_CONNECTOR_KINDS = new Set(['web_search', 'github_readonly', 'webhook_out']);

export function sanitizeConnectorInput(payload, { APIError, text }) {
    const kind = text(payload.kind || 'github_readonly', 'kind', 32).toLowerCase();
    if (!VALID_CONNECTOR_KINDS.has(kind)) {
        throw new APIError(400, 'kind must be web_search, github_readonly, or webhook_out.');
    }
    const title = text(payload.title || kind, 'title', 120);
    const config = payload.config && typeof payload.config === 'object' && !Array.isArray(payload.config)
        ? { ...payload.config }
        : {};
    // Enforce zero-secret persistence on config: strip any accidental bearer/token keys
    for (const bad of ['token', 'secret', 'api_key', 'apiKey', 'authorization']) {
        delete config[bad];
    }
    if (kind === 'webhook_out' && config.endpoint_url) {
        let parsed;
        try {
            parsed = new URL(String(config.endpoint_url));
        } catch {
            throw new APIError(400, 'Webhook endpoint_url must be a valid URL.');
        }
        if (parsed.protocol !== 'https:') {
            throw new APIError(400, 'Webhook endpoint_url must use https://.');
        }
    }
    return {
        kind,
        title,
        config,
        is_enabled: payload.is_enabled === undefined ? true : Boolean(payload.is_enabled)
    };
}

export async function runReadOnlyConnectorQuery({ connector, query, fetchImpl = globalThis.fetch }) {
    const q = String(query || '').trim();
    if (!q) {
        throw new Error('Query cannot be empty.');
    }
    if (connector.kind === 'github_readonly') {
        const repo = String(connector.config?.repo || q).trim();
        if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
            throw new Error('GitHub repo must follow owner/repo format.');
        }
        const res = await fetchImpl(`https://api.github.com/repos/${repo}`, {
            headers: {
                Accept: 'application/vnd.github+json',
                'User-Agent': 'ATLAS-OS-API/2.0'
            }
        });
        if (!res.ok) {
            throw new Error(`GitHub lookup returned HTTP ${res.status}`);
        }
        const data = await res.json();
        return {
            source: 'github_readonly',
            title: data.full_name || repo,
            summary: data.description || 'Repository metadata retrieved.',
            metadata: {
                stars: data.stargazers_count ?? 0,
                open_issues: data.open_issues_count ?? 0,
                default_branch: data.default_branch || 'main',
                html_url: data.html_url || ''
            }
        };
    }

    if (connector.kind === 'web_search') {
        const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`;
        const res = await fetchImpl(url, { headers: { 'User-Agent': 'ATLAS-OS-API/2.0' } });
        if (!res.ok) {
            throw new Error(`Web search proxy returned HTTP ${res.status}`);
        }
        const data = await res.json();
        const related = Array.isArray(data.RelatedTopics)
            ? data.RelatedTopics
                .filter((r) => r && r.Text)
                .slice(0, 4)
                .map((r) => ({ text: r.Text, url: r.FirstURL || '' }))
            : [];
        return {
            source: 'web_search',
            title: data.Heading || q,
            summary: data.AbstractText || related[0]?.text || `已检索关键词：${q}`,
            metadata: {
                abstract_url: data.AbstractURL || '',
                related
            }
        };
    }

    throw new Error('Write/Webhook connectors require explicit user approval via /api/connectors/:id/webhook-proposal.');
}
