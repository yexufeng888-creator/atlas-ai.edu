/**
 * First-party refund risk flagging, edge telemetry extraction, and dual-dimension
 * partial-refund suggestion math for the ATLAS developer support workbench.
 *
 * Advisory only: datacenter/proxy/VPN IP hints MUST NEVER auto-reject refunds.
 */

import { extractClientIp } from './security.mjs';

export const MONTHLY_CLOUD_TOKEN_POOLS = Object.freeze({
    free: 1_000_000,
    plus: 8_000_000,
    pro: 30_000_000,
    pro_plus: 100_000_000,
    max: 300_000_000,
    ultra: 1_000_000_000,
    enterprise: 3_000_000_000,
});

export const VALID_TELEMETRY_EVENTS = new Set([
    'login',
    'checkout',
    'ticket_create',
    'refund_request',
    'api_token_create',
]);

export const REFUND_REASON_CODES = new Set([
    'within_policy',
    'partial_usage',
    'duplicate_charge',
    'technical_issue',
    'goodwill',
    'abuse_suspected',
    'aup_violation',
    'outside_window',
    'apple_managed',
    'grace_resolved_keep',
    'grace_resolved_revoke',
]);

export const DEFAULT_HIGH_USAGE_THRESHOLD = 0.7;
export const DEFAULT_MEDIUM_USAGE_THRESHOLD = 0.4;
export const REFUND_WINDOW_DAYS = 14;
export const REFUND_GRACE_HOURS = 24;

const DATACENTER_ASN_KEYWORDS = Object.freeze([
    'amazon',
    'aws',
    'google cloud',
    'microsoft',
    'azure',
    'digitalocean',
    'linode',
    'akamai connected cloud',
    'vultr',
    'choopa',
    'hetzner',
    'ovh',
    'contabo',
    'leaseweb',
    'oracle cloud',
    'alibaba cloud',
    'aliyun',
    'tencent cloud',
    'huawei cloud',
    'cloudflare',
    'fastly',
    'kamatera',
    'hostinger',
    'bandwagon',
    'it7',
    'mullvad',
    'nordvpn',
    'expressvpn',
    'proton',
    'surfshark',
    'tzulo',
    'datacamp',
    'm247',
    'zenlayer',
    'dmit',
    'colocrossing',
    'racknerd',
    'fly.io',
]);

export function resolveMonthlyCloudTokenPool(tierId) {
    const key = String(tierId || 'free').trim().toLowerCase();
    return MONTHLY_CLOUD_TOKEN_POOLS[key] || MONTHLY_CLOUD_TOKEN_POOLS.free;
}

export function maskIpPrefix(ip) {
    const raw = String(ip || '').trim();
    if (!raw) return null;
    if (raw.includes(':')) {
        const clean = raw.split('%')[0];
        const parts = clean.split(':').filter((p, idx, arr) => idx < 3 || (p === '' && arr.length < 4));
        const head = clean.split('::')[0].split(':').filter(Boolean).slice(0, 3);
        if (!head.length) return '::/48';
        return `${head.join(':')}::/48`;
    }
    const octets = raw.split('.');
    if (octets.length === 4 && octets.every((o) => /^\d{1,3}$/.test(o) && Number(o) <= 255)) {
        return `${octets[0]}.${octets[1]}.${octets[2]}.0/24`;
    }
    return null;
}

export function isDatacenterAsnHint(asOrg) {
    const clean = String(asOrg || '').trim().toLowerCase();
    if (!clean) return false;
    return DATACENTER_ASN_KEYWORDS.some((kw) => clean.includes(kw));
}

export function sanitizeDeviceHash(raw) {
    const clean = String(raw || '').trim();
    if (!clean) return null;
    if (!/^[A-Za-z0-9:_-]{8,128}$/.test(clean)) return null;
    return clean;
}

function readHeader(request, name) {
    try {
        const val = request?.headers?.get?.(name);
        return typeof val === 'string' && val.trim() ? val.trim() : null;
    } catch {
        return null;
    }
}

export function extractEdgeTelemetry(request, {
    eventKind = 'ticket_create',
    userId = null,
    deviceHash = null,
    orderId = null,
    ticketId = null,
    nowIso = new Date().toISOString(),
    id = null,
} = {}) {
    const safeKind = VALID_TELEMETRY_EVENTS.has(eventKind) ? eventKind : 'ticket_create';
    const rawIp = extractClientIp(request) || null;
    const cfObj = request?.cf && typeof request.cf === 'object' ? request.cf : null;

    const country = (readHeader(request, 'cf-ipcountry') || (cfObj?.country ? String(cfObj.country).trim() : null) || null)?.slice(0, 16)?.toUpperCase() || null;
    const region = (readHeader(request, 'cf-region') || readHeader(request, 'cf-region-code') || (cfObj?.region ? String(cfObj.region).trim() : null) || null)?.slice(0, 64) || null;
    const rawAsn = cfObj?.asn != null ? String(cfObj.asn).trim() : readHeader(request, 'cf-asn');
    const asn = rawAsn ? rawAsn.replace(/^AS/i, '').slice(0, 32) : null;
    const asOrg = (cfObj?.asOrganization ? String(cfObj.asOrganization).trim() : readHeader(request, 'cf-as-organization'))?.slice(0, 128) || null;

    return {
        id: id || `tel-${globalThis.crypto.randomUUID().replaceAll('-', '').slice(0, 16)}`,
        user_id: userId || null,
        event_kind: safeKind,
        ip_address: rawIp ? rawIp.slice(0, 64) : null,
        ip_prefix: maskIpPrefix(rawIp),
        country: country && country !== 'XX' && country !== 'T1' ? country : (country || null),
        region,
        asn,
        as_org: asOrg,
        is_datacenter_hint: isDatacenterAsnHint(asOrg),
        device_hash: sanitizeDeviceHash(deviceHash),
        order_id: orderId ? String(orderId).trim().slice(0, 80) : null,
        ticket_id: ticketId ? String(ticketId).trim().slice(0, 32) : null,
        created_at: nowIso,
    };
}

export function sanitizeTelemetryForAdmin(row, { revealIp = false } = {}) {
    if (!row || typeof row !== 'object') return row;
    const { ip_address: rawIp, ...rest } = row;
    return {
        ...rest,
        ip_display: revealIp ? (rawIp || row.ip_prefix || null) : (row.ip_prefix || null),
        ...(revealIp ? { ip_address: rawIp || null } : {}),
        metadata_status: (row.asn || row.as_org) ? 'cf_enriched' : (row.country ? 'country_only' : 'no_edge_metadata'),
    };
}

function clamp01(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(1, n));
}

export function parsePolicyEffectiveAtMs(raw) {
    const str = String(raw || '').trim();
    if (!str) return null;
    const ms = Date.parse(str);
    return Number.isFinite(ms) ? ms : null;
}

export function evaluateRefundRiskAndSuggestion({
    order,
    usageSincePaid = null,
    telemetryEvents = [],
    relatedAccountsCount = 0,
    priorRefundCount = 0,
    isFirstPaidOrder = true,
    policyEffectiveAt = '',
    highUsageThreshold = DEFAULT_HIGH_USAGE_THRESHOLD,
    mediumUsageThreshold = DEFAULT_MEDIUM_USAGE_THRESHOLD,
    nowMs = Date.now(),
} = {}) {
    const flags = [];
    const expectedMinor = Math.max(0, Math.round(Number(order?.expected_amount_minor || 0)));
    const chargedMinor = order?.paid_amount_minor != null && Number.isFinite(Number(order.paid_amount_minor))
        ? Math.max(0, Math.round(Number(order.paid_amount_minor)))
        : expectedMinor;
    const alreadyRefundedMinor = Math.max(0, Math.round(Number(order?.refunded_amount_minor || 0)));
    const remainingRefundableMinor = Math.max(0, chargedMinor - alreadyRefundedMinor);

    const paidAtRaw = order?.paid_at || order?.created_at || null;
    const paidAtMs = paidAtRaw ? Date.parse(String(paidAtRaw)) : NaN;
    const daysElapsed = Number.isFinite(paidAtMs)
        ? Math.max(0, (nowMs - paidAtMs) / 86_400_000)
        : 0;

    const within14d = daysElapsed <= REFUND_WINDOW_DAYS;
    const policyMs = parsePolicyEffectiveAtMs(policyEffectiveAt);
    const isLegacyPolicyOrder = Boolean(
        isFirstPaidOrder &&
        within14d &&
        policyMs != null &&
        Number.isFinite(paidAtMs) &&
        paidAtMs < policyMs
    );

    if (isLegacyPolicyOrder) {
        flags.push({
            code: 'legacy_14d_full_guarantee',
            severity: 'info',
            label: '旧条款兜底：首次付费 14 天全额承诺',
            detail: '订单付款时间早于新部分退款条款生效时间，若无恶意套刷或 AUP 违规应优先按全额处理。',
        });
    }
    flags.push({
        code: within14d ? 'within_14d_window' : 'outside_14d_window',
        severity: within14d ? 'ok' : 'warn',
        label: within14d ? `在 14 天窗口内（已过 ${Math.floor(daysElapsed)} 天）` : `已超过 14 天窗口（已过 ${Math.floor(daysElapsed)} 天）`,
        detail: within14d ? '位于常规退款观察窗口内。' : '超出 14 天常规窗口，可结合实际用量酌情部分退款或拒绝。',
    });
    flags.push({
        code: isFirstPaidOrder ? 'first_paid_order' : 'repeat_subscriber',
        severity: isFirstPaidOrder ? 'ok' : 'info',
        label: isFirstPaidOrder ? '首次付费订单' : '非首次付费/复购订单',
        detail: isFirstPaidOrder ? '账号下首笔已支付订单。' : '账号此前已有已支付订单记录。',
    });

    // Cloud usage ratio: ALWAYS uses single monthly token pool per confirmed policy 2.A
    const monthlyPool = resolveMonthlyCloudTokenPool(order?.tier_id);
    const tokensUsed = Math.max(0, Number(usageSincePaid?.total_tokens || 0));
    const requestCount = Math.max(0, Number(usageSincePaid?.request_count || 0));
    const usageRatio = monthlyPool > 0 ? tokensUsed / monthlyPool : 0;
    const clampedMonthUsage = clamp01(usageRatio);

    if (usageRatio >= highUsageThreshold) {
        flags.push({
            code: 'high_quota_usage',
            severity: 'high',
            label: `高云端算力消耗（${Math.round(usageRatio * 100)}% 月度池）`,
            detail: `自付款起已消耗 ${tokensUsed.toLocaleString('en-US')} / ${monthlyPool.toLocaleString('en-US')} Tokens（端侧 MLX 与 BYOK 计为 0）。`,
        });
    } else if (usageRatio >= mediumUsageThreshold) {
        flags.push({
            code: 'medium_quota_usage',
            severity: 'warn',
            label: `中等云端算力消耗（${Math.round(usageRatio * 100)}% 月度池）`,
            detail: `自付款起已消耗 ${tokensUsed.toLocaleString('en-US')} / ${monthlyPool.toLocaleString('en-US')} Tokens。`,
        });
    }

    const events = Array.isArray(telemetryEvents) ? telemetryEvents : [];
    const hasDatacenterHint = events.some((e) => e?.is_datacenter_hint === true);
    const hasEdgeMetadata = events.some((e) => e?.asn || e?.as_org);
    if (hasDatacenterHint) {
        flags.push({
            code: 'datacenter_or_proxy_asn',
            severity: 'warn',
            label: '疑似机房/代理 IP（可能为正常开发者 VPN）',
            detail: '仅作辅助提示，绝不作为自动拒退依据。',
        });
    } else if (events.length > 0 && !hasEdgeMetadata) {
        flags.push({
            code: 'asn_metadata_unavailable',
            severity: 'info',
            label: '代理 ASN 元数据未知',
            detail: '当前请求未经过带 ASN 信息的 Cloudflare 边缘元数据，无法判断是否为机房/代理 IP。',
        });
    }

    const countries = Array.from(new Set(
        events
            .map((e) => String(e?.country || '').trim().toUpperCase())
            .filter((c) => c && c !== 'XX')
    ));
    if (countries.length >= 2) {
        flags.push({
            code: 'geo_ip_switch',
            severity: 'warn',
            label: `跨国家/地区 IP 切换（${countries.join(' ↔ ')}）`,
            detail: '下单、登录或提单期间出现多个国家/地区 IP 记录（也可能是正常差旅或代理切换）。',
        });
    }

    const sharedAccounts = Math.max(0, Number(relatedAccountsCount || 0));
    if (sharedAccounts >= 1) {
        flags.push({
            code: 'shared_device_or_ip_multi_account',
            severity: 'high',
            label: `同设备/同 IP 关联 ${sharedAccounts + 1} 个账号`,
            detail: '30 天内检测到同一安装指纹或完整 IP 关联其他 ATLAS 账号，建议重点核查是否套刷退款。',
        });
    }

    const priorRefunds = Math.max(0, Number(priorRefundCount || 0));
    if (priorRefunds >= 1) {
        flags.push({
            code: 'prior_refund_history',
            severity: priorRefunds >= 2 ? 'high' : 'warn',
            label: `历史退款/拒退记录 ${priorRefunds} 次`,
            detail: '请结合以往工单与备注核实本次申退原因。',
        });
    }

    // Advisory risk level (for queue triage badge & sorting ONLY — never auto-rejects)
    const highCount = flags.filter((f) => f.severity === 'high').length;
    const warnCount = flags.filter((f) => f.severity === 'warn').length;
    let riskLevel = 'low';
    if (
        sharedAccounts >= 1 ||
        priorRefunds >= 2 ||
        (usageRatio >= highUsageThreshold && (hasDatacenterHint || countries.length >= 2 || !isFirstPaidOrder || !within14d))
    ) {
        riskLevel = 'high';
    } else if (highCount >= 1 || warnCount >= 1) {
        riskLevel = 'medium';
    }

    // Dual-dimension suggested partial refund amounts
    const billingCycle = order?.billing_cycle === 'annual' ? 'annual' : 'monthly';
    const cycleDays = billingCycle === 'annual' ? 365 : 30;
    const timeRatio = clamp01(daysElapsed / cycleDays);
    const suggestedByTimeMinor = Math.round(remainingRefundableMinor * (1 - timeRatio));

    let suggestedByUsageMinor;
    let usageFormulaLabel;
    if (billingCycle === 'annual') {
        // Policy 2.A: risk ratio uses single monthly pool; refund deduction caps at consumed months
        // so burning month 1 never wipes out the unused months 2..12.
        const monthlyShare = chargedMinor / 12;
        const completedMonthsBeforeCurrent = Math.min(11, Math.floor(daysElapsed / 30));
        const consumedMonthsEquivalent = completedMonthsBeforeCurrent + clampedMonthUsage;
        const rawAnnualDeduction = Math.round(monthlyShare * Math.min(12, consumedMonthsEquivalent));
        suggestedByUsageMinor = Math.max(0, Math.min(remainingRefundableMinor, chargedMinor - alreadyRefundedMinor - rawAnnualDeduction));
        usageFormulaLabel = `年付保护：按月池已耗 ${Math.round(clampedMonthUsage * 100)}% 折算当期份额（已过 ${completedMonthsBeforeCurrent} 个整月），不误扣剩余未开月份`;
    } else {
        const rawMonthlySuggested = Math.round(remainingRefundableMinor * (1 - clampedMonthUsage));
        suggestedByUsageMinor = Math.max(0, Math.min(remainingRefundableMinor, rawMonthlySuggested));
        usageFormulaLabel = `按单月云端池剩余比例（1 - ${Math.round(clampedMonthUsage * 100)}%）估算`;
    }

    return {
        risk_level: riskLevel,
        flags,
        is_legacy_14d_full_guarantee: isLegacyPolicyOrder,
        within_14d_window: within14d,
        is_first_paid_order: isFirstPaidOrder,
        days_elapsed: Math.round(daysElapsed * 10) / 10,
        cycle_days: cycleDays,
        currency: order?.currency || 'cny',
        order_amount_minor: expectedMinor,
        charged_amount_minor: chargedMinor,
        refunded_amount_minor: alreadyRefundedMinor,
        remaining_refundable_minor: remainingRefundableMinor,
        usage: {
            request_count: requestCount,
            total_tokens: tokensUsed,
            monthly_token_pool: monthlyPool,
            usage_ratio: Math.round(usageRatio * 1000) / 1000,
            usage_percent: Math.round(usageRatio * 1000) / 10,
            window_start: paidAtRaw,
            note: '端侧 MLX 与 BYOK 密钥调用恒计为 0 云端配额。',
        },
        suggestions: {
            by_usage_minor: suggestedByUsageMinor,
            by_time_minor: suggestedByTimeMinor,
            usage_formula: usageFormulaLabel,
            time_formula: `按周期剩余天数（1 - ${Math.min(cycleDays, Math.round(daysElapsed))}/${cycleDays}）估算`,
        },
        related_accounts_count: sharedAccounts,
        prior_refund_count: priorRefunds,
        countries_seen: countries,
        has_datacenter_hint: hasDatacenterHint,
    };
}
