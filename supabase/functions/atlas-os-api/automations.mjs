export const VALID_RULE_KINDS = new Set(['morning_briefing', 'evening_review', 'inbox_triage']);
export const VALID_BRIEFING_TYPES = new Set(['morning', 'evening', 'triage']);

export function sanitizeAutomationRuleInput(payload, { APIError, text }) {
    const title = text(payload.title || '每日智能简报', 'title', 120);
    const ruleKind = text(payload.rule_kind || 'morning_briefing', 'rule_kind', 32).toLowerCase();
    if (!VALID_RULE_KINDS.has(ruleKind)) {
        throw new APIError(400, 'rule_kind must be morning_briefing, evening_review, or inbox_triage.');
    }
    const hour = payload.schedule_hour == null ? 8 : Number(payload.schedule_hour);
    const minute = payload.schedule_minute == null ? 30 : Number(payload.schedule_minute);
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
        throw new APIError(400, 'schedule_hour must be an integer between 0 and 23.');
    }
    if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
        throw new APIError(400, 'schedule_minute must be an integer between 0 and 59.');
    }
    return {
        title,
        rule_kind: ruleKind,
        schedule_hour: hour,
        schedule_minute: minute,
        is_enabled: payload.is_enabled === undefined ? true : Boolean(payload.is_enabled)
    };
}

export function buildServerBriefing({
    type = 'morning',
    tasks = [],
    memories = [],
    inbox = [],
    habits = [],
    focusSessions = [],
    dayKey = new Date().toISOString().slice(0, 10)
}) {
    const briefingType = VALID_BRIEFING_TYPES.has(type) ? type : 'morning';
    const activeTasks = tasks.filter((t) => !t.deleted_at && t.status !== 'done');
    const highTasks = activeTasks.filter((t) => t.priority === 'high');
    const doneToday = tasks.filter(
        (t) => !t.deleted_at && t.status === 'done' && String(t.updated_at || '').startsWith(dayKey)
    );
    const pendingInbox = inbox.filter((i) => !i.deleted_at && i.status === 'pending');
    const focusTodayMinutes = focusSessions
        .filter((s) => !s.deleted_at && String(s.completed_at || s.created_at || '').startsWith(dayKey))
        .reduce((sum, s) => sum + Number(s.duration_minutes || 0), 0);
    const activeHabits = habits.filter((h) => !h.deleted_at && !h.archived_at);
    const habitsDoneToday = activeHabits.filter((h) =>
        Array.isArray(h.completed_day_keys) && h.completed_day_keys.includes(dayKey)
    );

    const topFocus = (highTasks.length ? highTasks : activeTasks).slice(0, 3);
    const recommendedActions = topFocus.map((t) => ({
        task_id: t.id,
        title: t.title,
        project: t.project || '个人工作台',
        priority: t.priority || 'medium'
    }));

    const title = briefingType === 'evening'
        ? `晚间复盘 (${dayKey})`
        : (briefingType === 'triage' ? `收集箱分诊建议 (${dayKey})` : `晨间简报 (${dayKey})`);

    const lines = [
        `### ${title}`,
        `- **活跃任务**: ${activeTasks.length} 项（高优 ${highTasks.length} 项 · 今日已完成 ${doneToday.length} 项）`,
        `- **今日专注**: ${focusTodayMinutes} 分钟 · **习惯打卡**: ${habitsDoneToday.length}/${activeHabits.length}`,
        `- **待整理收集箱**: ${pendingInbox.length} 条 · **长期记忆库**: ${memories.filter((m) => !m.deleted_at).length} 条`
    ];
    if (topFocus.length) {
        lines.push('', '#### 建议优先推进');
        for (const t of topFocus) {
            lines.push(`- [${t.priority || 'medium'}] **${t.title}** _(${t.project || '个人工作台'})_`);
        }
    }
    if (pendingInbox.length > 0) {
        lines.push('', `> 提示：收集箱内有 ${pendingInbox.length} 条待分诊灵感，可一键生成待审批提案。`);
    }

    return {
        briefing_type: briefingType,
        day_key: dayKey,
        title,
        summary_markdown: lines.join('\n'),
        recommended_actions: recommendedActions
    };
}

export function inferProjectAndPriorityForInboxText(rawText, projects = []) {
    const text = String(rawText || '').trim();
    const lower = text.toLowerCase();
    let priority = 'medium';
    if (/(紧急|立刻|马上|今天|高优|urgent|asap|today|p0|bug|阻塞)/i.test(lower)) {
        priority = 'high';
    } else if (/(以后|有空|灵感|later|someday|maybe)/i.test(lower)) {
        priority = 'low';
    }

    let project = '个人工作台';
    for (const p of projects) {
        if (!p.deleted_at && p.name && text.toLowerCase().includes(String(p.name).toLowerCase())) {
            project = p.name;
            break;
        }
    }
    return { priority, project, lower };
}

export function buildInboxTriageProposals({ userId, inboxItems = [], projects = [], nowIso }) {
    const pending = inboxItems.filter((i) => !i.deleted_at && i.status === 'pending').slice(0, 12);
    return pending.map((item) => {
        const text = String(item.text || '').trim();
        const isMemoryHint = /(偏好|记住|喜欢|习惯|原则|prefer|remember|note to self)/i.test(text);
        const { priority, project } = inferProjectAndPriorityForInboxText(text, projects);
        const actionType = isMemoryHint ? 'create_memory' : 'create_task';
        return {
            id: `act-triage-${item.id}`,
            user_id: userId,
            agent_name: 'Inbox Triage Agent',
            action_type: actionType,
            title: String(text.slice(0, 120)),
            summary: isMemoryHint
                ? `自动分诊识别为长期记忆偏好（建议审批后归档）`
                : `自动分诊识别为「${project}」${priority === 'high' ? '高优' : ''}任务`,
            rationale: `来源于收集箱条目「${text.slice(0, 60)}」，需人工批准后写入。`,
            status: 'pending',
            payload: isMemoryHint
                ? { category: 'preferences', title: text.slice(0, 60), content: text, source_inbox_id: item.id }
                : { title: text.slice(0, 140), project, priority, due_date: priority === 'high' ? '今日待办' : '本周待办', source_inbox_id: item.id },
            version: 1,
            created_at: nowIso,
            updated_at: nowIso
        };
    });
}
