export const HOSTED_DAILY_QUOTAS = Object.freeze({
    free: 40,
    plus: 200,
    pro: 600,
    pro_plus: 1000,
    max: 2000,
    ultra: 3000,
    enterprise: 10000
});

export const ATLAS_HOSTED_MODELS = Object.freeze({
    'atlas-astryv': { name: 'Atlas Astryv · 128K', context: '128K', maxTokens: 1400, temperature: 0.45 },
    'atlas-kerovi': { name: 'Atlas Kerovi · 256K', context: '256K', maxTokens: 2000, temperature: 0.55 },
    'atlas-velqor': { name: 'Atlas Velqor · 512K', context: '512K', maxTokens: 2800, temperature: 0.6 },
    'atlas-orvynt': { name: 'Atlas Orvynt · 1M', context: '1M', maxTokens: 3600, temperature: 0.65 },
    'atlas': { name: 'ATLAS Engine', context: '256K', maxTokens: 2000, temperature: 0.55 }
});

const REASONING_SPEC = Object.freeze({
    fast: { label: 'Fast · 直觉速答', promptHint: '直接给出清晰结论与要点，避免冗长铺垫。', maxTokens: 900 },
    medium: { label: 'Medium · 均衡', promptHint: '兼顾结论清晰与必要步骤及边界说明。', maxTokens: 1600 },
    high: { label: 'High · 深度推演', promptHint: '系统分析问题根因、边界情况与多步可行路径。', maxTokens: 2200 },
    extra: { label: 'Extra · 工程规划', promptHint: '提供结构化架构或代码排查方案，显式标识风险与权衡。', maxTokens: 2800 },
    ultra: { label: 'Ultra · 全局推理', promptHint: '跨多个约束与个人上下文综合推导，必要时给出对比方案。', maxTokens: 3400 },
    max: { label: 'Max · 红队验证', promptHint: '进行对抗性自检，揭示潜在漏洞、盲区与可验证检查清单。', maxTokens: 4000 }
});

const ENTITY_CATALOG = Object.freeze([
    { stateKey: 'tasks', type: 'task', route: 'life-tasks.html', textFields: ['title', 'project', 'priority', 'due_date'] },
    { stateKey: 'memories', type: 'memory', route: 'memory.html', textFields: ['title', 'content', 'category'] },
    { stateKey: 'projects', type: 'project', route: 'life-projects.html', textFields: ['title', 'summary', 'goal'] },
    { stateKey: 'documents', type: 'document', route: 'life-documents.html', textFields: ['title', 'content', 'category'] },
    { stateKey: 'threads', type: 'thread', route: 'ask.html', textFields: ['title', 'model'] },
    { stateKey: 'inbox', type: 'inbox', route: 'home.html', textFields: ['content'] },
    { stateKey: 'habits', type: 'habit', route: 'life-tasks.html', textFields: ['title', 'category'] },
    { stateKey: 'trips', type: 'trip', route: 'life-trips.html', textFields: ['title', 'destination', 'notes'] }
]);

function makeSnippet(item, spec) {
    const raw = spec.textFields
        .slice(1)
        .map((field) => item?.[field])
        .find((val) => typeof val === 'string' && val.trim());
    if (raw) return raw.trim().slice(0, 140);
    if (Array.isArray(item?.tags) && item.tags.length) return item.tags.slice(0, 4).join(' · ');
    return '';
}

export function searchUserEntities(queryStr, state = {}, options = {}) {
    const rawQuery = String(queryStr || '').trim();
    const limit = Math.max(1, Math.min(40, Number(options.limit || 18)));
    const allowedTypes = Array.isArray(options.types) && options.types.length
        ? new Set(options.types.map((t) => String(t || '').trim().toLowerCase()))
        : null;

    if (!rawQuery) return [];
    const lowerQ = rawQuery.toLowerCase();
    const tokens = lowerQ.split(/\s+/).filter(Boolean).slice(0, 6);
    const hits = [];

    for (const spec of ENTITY_CATALOG) {
        if (allowedTypes && !allowedTypes.has(spec.type)) continue;
        const list = Array.isArray(state[spec.stateKey]) ? state[spec.stateKey] : [];
        for (const item of list) {
            if (!item || item.deleted_at) continue;
            const titleRaw = String(item.title || item.content || item.destination || '').trim();
            if (!titleRaw) continue;
            const lowerTitle = titleRaw.toLowerCase();
            const haystack = [
                ...spec.textFields.map((f) => String(item[f] || '')),
                Array.isArray(item.tags) ? item.tags.join(' ') : ''
            ].join(' ').toLowerCase();

            let score = 0;
            if (lowerTitle === lowerQ) score += 120;
            else if (lowerTitle.startsWith(lowerQ)) score += 85;
            else if (lowerTitle.includes(lowerQ)) score += 60;

            if (Array.isArray(item.tags) && item.tags.some((t) => String(t).toLowerCase().includes(lowerQ))) {
                score += 42;
            }
            if (score === 0 && haystack.includes(lowerQ)) {
                score += 28;
            }
            if (tokens.length > 1) {
                let matchedTokens = 0;
                for (const tok of tokens) {
                    if (haystack.includes(tok)) matchedTokens += 1;
                }
                if (matchedTokens === tokens.length) score += matchedTokens * 14;
            }
            if (score <= 0) continue;

            hits.push({
                id: String(item.id || ''),
                entity_type: spec.type,
                title: titleRaw.slice(0, 120),
                snippet: makeSnippet(item, spec),
                route: spec.route,
                status: item.status || null,
                priority: item.priority || null,
                tags: Array.isArray(item.tags) ? item.tags.slice(0, 6) : [],
                updated_at: item.updated_at || item.created_at || null,
                score
            });
        }
    }

    hits.sort((a, b) =>
        b.score - a.score ||
        String(b.updated_at || '').localeCompare(String(a.updated_at || ''))
    );
    return hits.slice(0, limit);
}

export function resolveDailyHostedQuota(entitlement) {
    const tierId = entitlement?.status === 'active'
        ? String(entitlement.tier_id || 'free').toLowerCase()
        : 'free';
    return HOSTED_DAILY_QUOTAS[tierId] || HOSTED_DAILY_QUOTAS.free;
}

export function summarizeUsageAndAudit({
    usageRows = [],
    auditRows = [],
    entitlement = null,
    nowMs = Date.now(),
    withoutUserId = (r) => r
}) {
    const dayPrefix = new Date(nowMs).toISOString().slice(0, 10);
    const dailyLimit = resolveDailyHostedQuota(entitlement);
    const activeTier = entitlement?.status === 'active' ? (entitlement.tier_id || 'free') : 'free';

    let dailyUsed = 0;
    let totalTokens = 0;
    let totalLatency = 0;
    const byModel = new Map();

    for (const row of usageRows) {
        if (!row) continue;
        const created = String(row.created_at || '');
        if (created.startsWith(dayPrefix)) dailyUsed += 1;
        const tokens = Math.max(0, Number(row.estimated_tokens || 0));
        const latency = Math.max(0, Number(row.latency_ms || 0));
        totalTokens += tokens;
        totalLatency += latency;

        const modelKey = String(row.model || 'atlas-astryv');
        const prev = byModel.get(modelKey) || { model: modelKey, requests: 0, tokens: 0 };
        prev.requests += 1;
        prev.tokens += tokens;
        byModel.set(modelKey, prev);
    }

    return {
        tier_id: activeTier,
        daily_limit: dailyLimit,
        daily_used: dailyUsed,
        daily_remaining: Math.max(0, dailyLimit - dailyUsed),
        total_requests: usageRows.length,
        total_tokens: totalTokens,
        avg_latency_ms: usageRows.length ? Math.round(totalLatency / usageRows.length) : 0,
        models: Array.from(byModel.values()).sort((a, b) => b.requests - a.requests),
        recent_audit: (auditRows || []).slice(0, 20).map((row) => withoutUserId(row))
    };
}

const WEB_SEARCH_INTENT_RE = /(?:2025|2026|2027|最新|今天|今日|昨天|本周|本月|今年|最近|实时|刚刚|新闻|热搜|汇率|股价|价格|多少钱|天气|官网|发布|上线|比分|战绩|谁赢|现任|latest|today|recent|current|news|price|weather|release|score|who is the current)/i;

export function shouldAutoWebSearch(messages = [], explicitFlag = undefined) {
    if (explicitFlag === true) return true;
    if (explicitFlag === false) return false;
    const latestUser = [...(messages || [])].reverse().find((m) => m?.role === 'user')?.content || '';
    return WEB_SEARCH_INTENT_RE.test(String(latestUser));
}

export async function runTavilyWebSearch({
    query,
    apiKey = '',
    maxResults = 5,
    fetchFn = fetch
}) {
    const cleanKey = String(apiKey || '').trim();
    const cleanQuery = String(query || '').trim().slice(0, 400);
    if (!cleanKey || !cleanQuery) return [];
    try {
        const res = await fetchFn('https://api.tavily.com/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                api_key: cleanKey,
                query: cleanQuery,
                search_depth: 'basic',
                max_results: Math.max(1, Math.min(8, Number(maxResults) || 5)),
                include_answer: false
            }),
            signal: AbortSignal.timeout(8_000)
        });
        if (!res.ok) return [];
        const data = await res.json().catch(() => null);
        const rows = Array.isArray(data?.results) ? data.results : [];
        return rows
            .filter((r) => r && (r.title || r.content))
            .slice(0, maxResults)
            .map((r) => ({
                title: String(r.title || '').trim().slice(0, 160),
                url: String(r.url || '').trim().slice(0, 300),
                snippet: String(r.content || '').replace(/\s+/g, ' ').trim().slice(0, 360)
            }));
    } catch {
        return [];
    }
}

export function buildHostedChatPrompt({
    messages = [],
    modelId = 'atlas-astryv',
    reasoningDepth = 'medium',
    persona = 'general',
    state = {},
    webResults = [],
    nowIso = new Date().toISOString()
}) {
    const modelSpec = ATLAS_HOSTED_MODELS[modelId] || ATLAS_HOSTED_MODELS['atlas-astryv'];
    const level = REASONING_SPEC[reasoningDepth] || REASONING_SPEC.medium;
    const latestUser = [...messages].reverse().find((m) => m.role === 'user')?.content || '';

    const matched = latestUser
        ? searchUserEntities(latestUser, state, { limit: 6 })
        : [];
    const topTasks = (state.tasks || []).filter((t) => !t.deleted_at && t.status !== 'done').slice(0, 4);
    const topMemories = (state.memories || []).filter((m) => !m.deleted_at).slice(0, 4);

    const refItems = [];
    const seen = new Set();
    for (const hit of matched) {
        const key = `${hit.entity_type}:${hit.id}`;
        if (!seen.has(key)) {
            seen.add(key);
            refItems.push({ type: hit.entity_type, title: hit.title, snippet: hit.snippet });
        }
    }
    for (const m of topMemories) {
        const key = `memory:${m.id}`;
        if (!seen.has(key) && refItems.length < 8) {
            seen.add(key);
            refItems.push({ type: 'memory', title: m.title, snippet: m.content || '' });
        }
    }
    for (const t of topTasks) {
        const key = `task:${t.id}`;
        if (!seen.has(key) && refItems.length < 10) {
            seen.add(key);
            refItems.push({ type: 'task', title: `${t.title}${t.due_date ? ` (${t.due_date})` : ''}`, snippet: t.project || '' });
        }
    }

    const contextLines = refItems.length
        ? refItems.map((r) => `- [${r.type}] ${r.title}${r.snippet ? ` — ${r.snippet.slice(0, 90)}` : ''}`).join('\n')
        : '（当前工作台暂无已同步记忆或待办）';

    const promptSections = [
        `你是 ATLAS OS 云端推理引擎 (${modelSpec.name})。`,
        `当前日期：${String(nowIso).slice(0, 10)}。`,
        `推理档位：${level.label} — ${level.promptHint}`,
        `角色策略：${persona || 'general'}。`,
        `仅把下方个人 AtlasOS 上下文作为真实参考；如用户询问的工作台事实不在其中，请坦诚说明而不要编造：`,
        contextLines
    ];

    if (Array.isArray(webResults) && webResults.length > 0) {
        const webLines = webResults
            .map((item, idx) => `[${idx + 1}] ${item.title}${item.snippet ? ` — ${item.snippet}` : ''}${item.url ? ` (${item.url})` : ''}`)
            .join('\n');
        promptSections.push(
            `\n【实时联网检索结果（Tavily）】请优先依据以下最新检索信息回答时效性问题，并在合适位置附上来源链接；如结果不足以覆盖问题，请如实说明：\n${webLines}`
        );
    }

    const systemPrompt = promptSections.join('\n');

    return {
        modelSpec,
        level,
        systemPrompt,
        contextRefs: refItems.slice(0, 6).map(({ type, title }) => ({ type, title }))
    };
}

function isAllowedOrvyntEndpoint(rawUrl) {
    try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol === 'https:') return true;
        if (parsed.protocol === 'http:') {
            const host = parsed.hostname.toLowerCase();
            return host === 'localhost' || host === '127.0.0.1' || host === '::1';
        }
        return false;
    } catch {
        return false;
    }
}

export async function runUpstreamHostedChat({
    messages,
    systemPrompt,
    modelId = '',
    modelSpec,
    reasoningDepth,
    stream = false,
    orvyntEndpoint = '',
    orvyntRemoteModel = '',
    orvyntApiKey = '',
    deepseekKey = '',
    openaiKey = '',
    fetchFn = fetch
}) {
    let endpoint = '';
    let apiKey = '';
    let upstreamModel = '';
    let timeoutMs = 30_000;

    const cleanOrvyntEndpoint = String(orvyntEndpoint || '').trim();
    if (modelId === 'atlas-orvynt' && cleanOrvyntEndpoint && isAllowedOrvyntEndpoint(cleanOrvyntEndpoint)) {
        endpoint = cleanOrvyntEndpoint;
        apiKey = String(orvyntApiKey || '').trim();
        upstreamModel = String(orvyntRemoteModel || '').trim() || 'atlas-orvynt';
        timeoutMs = 60_000;
    } else if (deepseekKey) {
        endpoint = 'https://api.deepseek.com/chat/completions';
        apiKey = deepseekKey;
        upstreamModel = (reasoningDepth === 'ultra' || reasoningDepth === 'max')
            ? 'deepseek-chat'
            : 'deepseek-chat';
    } else if (openaiKey) {
        endpoint = 'https://api.openai.com/v1/chat/completions';
        apiKey = openaiKey;
        upstreamModel = 'gpt-4o-mini';
    } else {
        return { configured: false };
    }

    const cleanMessages = [
        { role: 'system', content: systemPrompt },
        ...messages.slice(-16).map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: String(m.content || '').slice(0, 16000)
        }))
    ];

    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) {
        headers.Authorization = `Bearer ${apiKey}`;
    }

    const res = await fetchFn(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
            model: upstreamModel,
            messages: cleanMessages,
            temperature: modelSpec.temperature ?? 0.55,
            max_tokens: Math.min(4000, modelSpec.maxTokens ?? 1800, REASONING_SPEC[reasoningDepth]?.maxTokens ?? 1800),
            stream: Boolean(stream)
        }),
        signal: AbortSignal.timeout(timeoutMs)
    });

    return { configured: true, response: res, upstreamModel };
}
