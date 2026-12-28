import { sha256Hex } from './portal.mjs';

export const SUPPORT_CATEGORIES = new Set([
    'general',
    'billing',
    'technical',
    'account',
    'enterprise',
    'privacy',
    'feedback',
    'security'
]);

export const SUPPORT_PRIORITIES = new Set(['low', 'normal', 'high', 'urgent']);
export const SUPPORT_STATUSES = new Set([
    'open',
    'ai_replied',
    'waiting_human',
    'waiting_user',
    'resolved',
    'closed'
]);

export const MAX_AI_REPLIES_PER_TICKET = 8;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const ATLAS_PRODUCT_KB = [
    '你是 ATLAS 官方线上客服工程师（ATLAS Cloud Support Specialist）。请用真诚、简洁、可直接照做的步骤解答，勿编造未公布的联系方式、退款承诺或人工后台特权。',
    '关于 ATLAS 2.0.1 的真实线上信息：',
    '1. 网站与客户端：',
    '   - 官网为 https://wwwatlasai.com/ ；macOS 2.0.1 Universal (Build 201, .dmg, 35.8 MB) 可在 download.html 完成 Cloudflare Turnstile 验证后直接下载（兼容 Apple Silicon 与 Intel，macOS 14.0+；Gatekeeper 首次打开如遇提示请在访达右键"打开"或"系统设置 -> 隐私与安全性"放行）。',
    '   - iOS 端涵盖 iPhone、iPhone Duo 与 iPad，正式推出时间依据 Apple 官方审批进度而定，暂未在 App Store 公开前可在官网和 Mac 端使用全部能力（账号权益与云端数据同号互通）。',
    '2. 订阅与配额（pricing.html & account.html）：',
    '   - 七档方案：Free / Plus / Pro / Pro+ / Max / Ultra / Enterprise，支持按月/按年，支持 Creem（Web 信用卡/Apple Pay/Google Pay 等）与 Apple App Store StoreKit 2 订阅互通。',
    '   - 重要：Apple Silicon 本机 MLX 模型（Astryv / Kerovi 端侧）与用户自备 BYOK Key（DeepSeek / OpenAI / Claude / Gemini / Kimi / GLM / Qwen / 火山方舟）永远消耗 0 ATLAS 云端托管额度。',
    '   - 如需退款申请，可在订阅 14 天内通过当前客服工单提交订单号（ord_...）并选择“订阅与账单”分类申请。',
    '3. 云端能力与开发者接口（ask.html / developers.html / api.html）：',
    '   - 已上线 Ask 三栏工作台（普通对话 / Codex & Work / 双模型 Arena 对比 / 上下文 X-Ray /triage /review /architect 技能 / 只读公开快照 share.html）。',
    '   - 已上线个人 REST API（/v1/tasks, /v1/memories, /v1/briefings, /v1/search, /v1/usage, /v1/chat, /v1/export）和 Claude Desktop / Cursor MCP 桥接；Personal API Token（atlas_pat_...）在 developers.html / api.html 签发，严禁访问账单、客服工单、设备推送或账号安全修改接口。',
    '4. 账户、安全与数据主权（account.html & login.html）：',
    '   - 支持邮箱 OTP/密码、手机号、Sign in with Apple、Google/GitHub 登录与 Authenticator TOTP 两步验证。',
    '   - 支持一键导出全量 JSON 备份、日程 .ics 以及发送每日简报邮件（如后台未配发信通道则先保存工单并展示凭据）。',
    '5. 当问题涉及：修改生产账单金额/手动退款、企业合同一对一部署、安全漏洞报告（yexufeng888@gmail.com）或账户人工申诉时，请先说明建议动作，并明确告知用户当前工单已自动记录，或点击“转人工工程师跟进”。'
].join('\n');

export function isSupportStaff(authSession, getEnv = () => '') {
    if (!authSession?.userId || authSession?.emailVerified !== true || !authSession?.email) {
        return false;
    }
    const configured = String(getEnv('ATLAS_ADMIN_EMAILS') || 'yexufeng888@gmail.com')
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
    return configured.includes(String(authSession.email).trim().toLowerCase());
}

export function generateSupportTicketId(cryptoObj = globalThis.crypto) {
    const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    const bytes = new Uint8Array(8);
    cryptoObj.getRandomValues(bytes);
    const suffix = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
    return `TKT-${suffix}`;
}

export function generateTicketAccessToken(cryptoObj = globalThis.crypto) {
    const bytes = new Uint8Array(18);
    cryptoObj.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `atlas_tkt_${hex}`;
}

export function withoutTicketSecret(ticket) {
    if (!ticket || typeof ticket !== 'object') return ticket;
    const { ticket_secret_hash: _secretHash, ...clean } = ticket;
    return clean;
}

export function validateTicketSubmission(payload, authSession, { APIError, text }) {
    const rawName = payload?.name || authSession?.email?.split?.('@')?.[0] || '';
    const requesterName = text(rawName, 'name', 80);
    if (!requesterName) {
        throw new APIError(400, '请填写您的称呼。');
    }
    const rawEmail = String(payload?.email || authSession?.email || '').trim().toLowerCase();
    if (!rawEmail || rawEmail.length > 160 || !EMAIL_RE.test(rawEmail)) {
        throw new APIError(400, '请填写有效的联系邮箱地址，便于跟进与接收工单通知。');
    }
    const categoryRaw = text(payload?.category || 'general', 'category', 24).toLowerCase() || 'general';
    const category = SUPPORT_CATEGORIES.has(categoryRaw) ? categoryRaw : 'general';
    const priorityRaw = text(payload?.priority || 'normal', 'priority', 16).toLowerCase() || 'normal';
    const priority = SUPPORT_PRIORITIES.has(priorityRaw) ? priorityRaw : 'normal';
    const message = text(payload?.message, 'message', 4000);
    if (!message || message.length < 4) {
        throw new APIError(400, '请填写具体的问题或需求描述（至少 4 个字符）。');
    }
    const subjectFallback = message.split(/\r?\n/)[0].slice(0, 72);
    const subject = text(payload?.subject || subjectFallback, 'subject', 180) || subjectFallback;
    const sourcePage = text(payload?.source_page || 'contact.html', 'source_page', 64).replace(/[^A-Za-z0-9_./-]/g, '') || 'contact.html';
    const locale = text(payload?.locale || 'zh-cn', 'locale', 16).toLowerCase() || 'zh-cn';

    return {
        requester_name: requesterName,
        requester_email: rawEmail,
        category,
        priority,
        subject,
        message,
        source_page: sourcePage,
        locale,
        escalate_only: payload?.escalate_only === true
    };
}

export async function verifyTicketAccess({
    ticket,
    ticketToken,
    authSession,
    getEnv,
    APIError
}) {
    if (!ticket) {
        throw new APIError(404, '未找到对应客服工单。');
    }
    if (isSupportStaff(authSession, getEnv)) {
        return { role: 'human_staff', isStaff: true };
    }
    if (authSession?.userId && ticket.user_id && authSession.userId === ticket.user_id) {
        return { role: 'owner', isStaff: false };
    }
    const cleanToken = typeof ticketToken === 'string' ? ticketToken.trim() : '';
    if (cleanToken) {
        const providedHash = await sha256Hex(cleanToken);
        if (providedHash === ticket.ticket_secret_hash) {
            return { role: 'token_holder', isStaff: false };
        }
    }
    throw new APIError(403, '无权访问该工单：请使用提交时保存的工单查询密钥，或登录建单账户查看。');
}

export async function runSupportAiReply({
    ticket,
    messages = [],
    question = '',
    getEnv,
    fetchFn = globalThis.fetch
}) {
    const deepseekKey = String(getEnv('DEEPSEEK_API_KEY') || '').trim();
    const openaiKey = String(getEnv('OPENAI_API_KEY') || '').trim();
    const useDeepSeek = Boolean(deepseekKey);
    const apiKey = useDeepSeek ? deepseekKey : openaiKey;
    if (!apiKey) return null;

    const endpoint = useDeepSeek
        ? 'https://api.deepseek.com/v1/chat/completions'
        : 'https://api.openai.com/v1/chat/completions';
    const upstreamModel = useDeepSeek ? 'deepseek-chat' : 'gpt-4o-mini';

    const localeHint = ticket?.locale ? `请优先使用语言区域 ${ticket.locale} 回复；中文咨询请用简体或对应繁体。` : '';
    const systemPrompt = `${ATLAS_PRODUCT_KB}\n${localeHint}\n当前工单分类：${ticket?.category || 'general'}，标题：${ticket?.subject || ''}`;

    const chatHistory = [
        { role: 'system', content: systemPrompt }
    ];
    for (const msg of (messages || []).slice(-10)) {
        if (!msg?.body) continue;
        const role = msg.sender_role === 'user' ? 'user' : 'assistant';
        chatHistory.push({ role, content: String(msg.body).slice(0, 2000) });
    }
    if (question && (!messages.length || messages[messages.length - 1]?.body !== question)) {
        chatHistory.push({ role: 'user', content: String(question).slice(0, 2000) });
    }

    try {
        const res = await fetchFn(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: upstreamModel,
                messages: chatHistory,
                temperature: 0.3,
                max_tokens: 900,
                stream: false
            }),
            signal: AbortSignal.timeout(14_000)
        });
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        const content = data?.choices?.[0]?.message?.content;
        if (typeof content !== 'string' || !content.trim()) return null;
        return content.trim().slice(0, 5000);
    } catch {
        return null;
    }
}

export async function runSupportAssistantQuickAnswer({
    question,
    history = [],
    locale = 'zh-cn',
    getEnv,
    fetchFn = globalThis.fetch
}) {
    const deepseekKey = String(getEnv('DEEPSEEK_API_KEY') || '').trim();
    const openaiKey = String(getEnv('OPENAI_API_KEY') || '').trim();
    const useDeepSeek = Boolean(deepseekKey);
    const apiKey = useDeepSeek ? deepseekKey : openaiKey;
    if (!apiKey) {
        return {
            answer: '在线智能客服暂未连接大模型引擎，您可直接填写下方的【正式客服工单】，系统将立即入库并生成工单追踪凭据交由团队人工处理。',
            mode: 'offline_fallback'
        };
    }

    const endpoint = useDeepSeek
        ? 'https://api.deepseek.com/v1/chat/completions'
        : 'https://api.openai.com/v1/chat/completions';
    const upstreamModel = useDeepSeek ? 'deepseek-chat' : 'gpt-4o-mini';

    const msgs = [
        { role: 'system', content: `${ATLAS_PRODUCT_KB}\n回复语言倾向：${locale}。回答控制在 250 字以内，清晰分点，并在合适时提醒可点击“转为人工工单”获得专人跟进。` }
    ];
    for (const h of (Array.isArray(history) ? history.slice(-6) : [])) {
        if (!h || typeof h.content !== 'string' || !h.content.trim()) continue;
        msgs.push({
            role: h.role === 'assistant' ? 'assistant' : 'user',
            content: h.content.slice(0, 1200)
        });
    }
    msgs.push({ role: 'user', content: String(question).slice(0, 1600) });

    try {
        const res = await fetchFn(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: upstreamModel,
                messages: msgs,
                temperature: 0.25,
                max_tokens: 700,
                stream: false
            }),
            signal: AbortSignal.timeout(14_000)
        });
        if (!res.ok) return { answer: null, mode: 'upstream_error' };
        const data = await res.json().catch(() => null);
        const textOut = data?.choices?.[0]?.message?.content;
        if (typeof textOut !== 'string' || !textOut.trim()) {
            return { answer: null, mode: 'empty_response' };
        }
        return { answer: textOut.trim().slice(0, 3500), mode: 'ai_assistant' };
    } catch {
        return { answer: null, mode: 'timeout' };
    }
}

export async function notifySupportTeamEmail({
    ticket,
    initialMessage,
    getEnv,
    fetchFn = globalThis.fetch
}) {
    const resendKey = String(getEnv('RESEND_API_KEY') || '').trim();
    if (!resendKey) return false;

    const supportEmail = String(getEnv('ATLAS_SUPPORT_EMAIL') || 'yexufeng888@gmail.com').trim();
    const fromAddr = String(getEnv('ATLAS_EMAIL_FROM') || 'ATLAS Support <notifications@wwwatlasai.com>').trim();

    try {
        const res = await fetchFn('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${resendKey}`,
                'Idempotency-Key': `support_${ticket.id}`
            },
            body: JSON.stringify({
                from: fromAddr,
                to: [supportEmail],
                reply_to: ticket.requester_email,
                subject: `[ATLAS 客服工单 ${ticket.id}] ${ticket.subject}`,
                text: [
                    `工单编号: ${ticket.id}`,
                    `分类: ${ticket.category} | 优先级: ${ticket.priority}`,
                    `来信人: ${ticket.requester_name} <${ticket.requester_email}>`,
                    `来源页面: ${ticket.source_page}`,
                    '',
                    '工单正文：',
                    initialMessage
                ].join('\n')
            }),
            signal: AbortSignal.timeout(8_000)
        });
        return res.ok;
    } catch {
        return false;
    }
}

export function filterMessagesForCaller(messages, isStaff = false) {
    if (!Array.isArray(messages)) return [];
    if (isStaff) return messages;
    return messages.filter((msg) => msg && msg.is_internal !== true);
}

export async function runSupportAiDraft({
    ticket,
    messages = [],
    riskSummary = null,
    getEnv,
    fetchFn = globalThis.fetch
}) {
    const deepseekKey = String(getEnv('DEEPSEEK_API_KEY') || '').trim();
    const openaiKey = String(getEnv('OPENAI_API_KEY') || '').trim();
    const useDeepSeek = Boolean(deepseekKey);
    const apiKey = useDeepSeek ? deepseekKey : openaiKey;
    if (!apiKey) {
        return { draft: null, mode: 'unconfigured' };
    }
    const endpoint = useDeepSeek
        ? 'https://api.deepseek.com/v1/chat/completions'
        : 'https://api.openai.com/v1/chat/completions';
    const upstreamModel = useDeepSeek ? 'deepseek-chat' : 'gpt-4o-mini';

    const internalContextLines = [];
    if (riskSummary) {
        internalContextLines.push(`（仅供内部参考，严禁直接向用户提及“风控标签/机房IP/代理检测/ASN/多号关联/完整IP”）`);
        if (riskSummary.is_legacy_14d_full_guarantee) {
            internalContextLines.push('订单属于旧条款首次 14 天全额承诺范围。');
        }
        if (riskSummary.usage) {
            internalContextLines.push(`当期云端已用 Tokens: ${riskSummary.usage.total_tokens}（${riskSummary.usage.usage_percent}% 月度池）。`);
        }
        if (riskSummary.suggestions) {
            internalContextLines.push(`系统参考建议退额（分）：按算力 ${riskSummary.suggestions.by_usage_minor} / 按天数 ${riskSummary.suggestions.by_time_minor}。`);
        }
    }

    const systemPrompt = [
        ATLAS_PRODUCT_KB,
        '你现在正在为 ATLAS 官方人工客服撰写一封待审核的回复草稿（不会自动发送）。',
        '语气真诚、专业、简洁清晰，直接给出下一步说明或结果确认。',
        '严禁透露内部风控判断、IP/代理/ASN 检测、其他账号关联情况或未公布的后台细节。',
        ...internalContextLines,
        `当前工单分类：${ticket?.category || 'general'}，标题：${ticket?.subject || ''}`
    ].join('\n');

    const chatHistory = [{ role: 'system', content: systemPrompt }];
    for (const msg of (messages || []).filter((m) => m && !m.is_internal).slice(-10)) {
        if (!msg.body) continue;
        chatHistory.push({
            role: msg.sender_role === 'user' ? 'user' : 'assistant',
            content: String(msg.body).slice(0, 2000)
        });
    }
    chatHistory.push({
        role: 'user',
        content: '请帮我起草一条可直接发送给用户的官方回复（不超过 280 字）。'
    });

    try {
        const res = await fetchFn(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: upstreamModel,
                messages: chatHistory,
                temperature: 0.35,
                max_tokens: 700,
                stream: false
            }),
            signal: AbortSignal.timeout(14_000)
        });
        if (!res.ok) return { draft: null, mode: 'upstream_error' };
        const data = await res.json().catch(() => null);
        const content = data?.choices?.[0]?.message?.content;
        if (typeof content !== 'string' || !content.trim()) {
            return { draft: null, mode: 'empty_response' };
        }
        return { draft: content.trim().slice(0, 3000), mode: 'ai_draft' };
    } catch {
        return { draft: null, mode: 'timeout' };
    }
}

export async function notifyRefundGraceEmail({
    recipientEmail,
    orderId,
    graceUntilIso,
    currency = 'cny',
    refundedAmountMinor = 0,
    getEnv,
    fetchFn = globalThis.fetch
}) {
    const resendKey = String(getEnv('RESEND_API_KEY') || '').trim();
    if (!resendKey || !recipientEmail) return false;
    const fromAddr = String(getEnv('ATLAS_EMAIL_FROM') || 'ATLAS Billing <notifications@wwwatlasai.com>').trim();
    const replyTo = String(getEnv('ATLAS_SUPPORT_EMAIL') || 'yexufeng888@gmail.com').trim();
    const amountText = `${String(currency).toUpperCase()} ${(Math.max(0, Number(refundedAmountMinor || 0)) / 100).toFixed(2)}`;

    try {
        const res = await fetchFn('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${resendKey}`,
                'Idempotency-Key': `grace_${orderId}_${graceUntilIso}`
            },
            body: JSON.stringify({
                from: fromAddr,
                to: [recipientEmail],
                reply_to: replyTo,
                subject: `[ATLAS] 订单 ${orderId} 检测到部分退款，请在 24 小时内联系客服`,
                text: [
                    `您好，系统检测到您的订单 ${orderId} 发生了一笔部分退款（${amountText}）。`,
                    '',
                    `请在 24 小时内（截止时间：${graceUntilIso} UTC）前往 https://wwwatlasai.com/contact.html 或 App 内「支持与工单」联系客服确认您的套餐状态。`,
                    '如逾期未确认，您的当前付费订阅将自动降级为 Free 方案（本机数据与端侧/BYOK 能力不受影响）。',
                ].join('\n')
            }),
            signal: AbortSignal.timeout(8_000)
        });
        return res.ok;
    } catch {
        return false;
    }
}

export async function notifyRefundDecisionEmail({
    recipientEmail,
    ticketId,
    orderId,
    decisionType,
    currency = 'cny',
    amountMinor = 0,
    entitlementAction = 'keep',
    reasonNote = '',
    getEnv,
    fetchFn = globalThis.fetch
}) {
    const resendKey = String(getEnv('RESEND_API_KEY') || '').trim();
    if (!resendKey || !recipientEmail) return false;
    const fromAddr = String(getEnv('ATLAS_EMAIL_FROM') || 'ATLAS Billing <notifications@wwwatlasai.com>').trim();
    const replyTo = String(getEnv('ATLAS_SUPPORT_EMAIL') || 'yexufeng888@gmail.com').trim();
    const amountText = `${String(currency).toUpperCase()} ${(Math.max(0, Number(amountMinor || 0)) / 100).toFixed(2)}`;
    const summaryLine = decisionType === 'full'
        ? `已批准全额退款（${amountText}），对应订阅权益已调整为 Free。`
        : decisionType === 'partial'
            ? `已处理部分退款（${amountText}），订阅状态：${entitlementAction === 'revoke_to_free' ? '已调整为 Free' : '保留当前周期有效'}。`
            : decisionType === 'reject'
                ? '很抱歉，本次退款申请暂未获批。'
                : `已更新您的订单 ${orderId} 退款与套餐状态。`;

    try {
        const res = await fetchFn('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${resendKey}`,
                'Idempotency-Key': `rfd_mail_${ticketId || orderId}_${decisionType}_${amountMinor}`
            },
            body: JSON.stringify({
                from: fromAddr,
                to: [recipientEmail],
                reply_to: replyTo,
                subject: `[ATLAS 退款通知 ${ticketId || orderId}] ${decisionType === 'reject' ? '退款申请审核结果' : '退款处理进度更新'}`,
                text: [
                    summaryLine,
                    reasonNote ? `\n补充说明：\n${reasonNote}` : '',
                    '\n如有疑问，请直接回复本邮件或在 App/Web 客服工单中继续沟通。'
                ].filter(Boolean).join('\n')
            }),
            signal: AbortSignal.timeout(8_000)
        });
        return res.ok;
    } catch {
        return false;
    }
}
