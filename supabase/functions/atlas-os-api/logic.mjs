const MEMORY_CATEGORIES = new Set(['personal', 'preferences', 'work', 'relationships']);
const TASK_STATUSES = new Set(['todo', 'in_progress', 'done']);
const TASK_PRIORITIES = new Set(['high', 'medium', 'low']);
const ACTION_TYPES = new Set(['create_task', 'create_memory']);
const ACTION_STATUSES = new Set(['pending', 'executed', 'deferred']);
const INBOX_STATUSES = new Set(['pending', 'promoted']);
const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;

function truncateCharacters(value, limit) {
    return Array.from(value).slice(0, limit).join('');
}

function text(value, label, maxLength, { required = false, fallback = '' } = {}) {
    if (value == null) {
        if (required) throw new Error(`${label} is required`);
        return fallback;
    }
    if (typeof value !== 'string') throw new Error(`${label} must be a string`);
    const result = value.trim();
    if (required && !result) throw new Error(`${label} is required`);
    if (result.length > maxLength) throw new Error(`${label} is too long`);
    return result;
}

function record(value, label) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error(`${label} must be an object`);
    }
    return value;
}

function id(value, label) {
    if (typeof value !== 'string' || !SAFE_ID.test(value)) {
        throw new Error(`${label}.id is invalid`);
    }
    return value;
}

function timestamp(value, label) {
    if (value == null) return new Date().toISOString();
    if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
        throw new Error(`${label} timestamp is invalid`);
    }
    return new Date(value).toISOString();
}

function normalizeTags(value, label) {
    if (value == null) return [];
    if (!Array.isArray(value) || value.length > 8) {
        throw new Error(`${label}.tags must be an array with at most 8 items`);
    }
    return value.map((tag) => text(tag, `${label}.tag`, 32, { required: true }));
}

function normalizeArray(value, label, normalizer) {
    if (value == null) return [];
    if (!Array.isArray(value) || value.length > 1000) {
        throw new Error(`${label} must be an array with at most 1000 items`);
    }
    return value.map((item, index) => normalizer(record(item, `${label}[${index}]`), `${label}[${index}]`));
}

export function normalizeLocalState(value) {
    const source = record(value, 'state');
    return {
        memories: normalizeArray(source.memories, 'memories', (item, label) => {
            const category = text(item.category, `${label}.category`, 32, { required: true });
            if (!MEMORY_CATEGORIES.has(category)) throw new Error(`${label}.category is invalid`);
            const confidence = item.confidence == null ? 0.95 : Number(item.confidence);
            if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
                throw new Error(`${label}.confidence is invalid`);
            }
            return {
                id: id(item.id, label),
                category,
                title: text(item.title, `${label}.title`, 160, { required: true }),
                content: text(item.content, `${label}.content`, 1000, { required: true }),
                tags: normalizeTags(item.tags, label),
                confidence,
                created_at: timestamp(item.created_at, label),
                updated_at: timestamp(item.updated_at, label)
            };
        }),
        projects: normalizeArray(source.projects, 'projects', (item, label) => {
            const status = text(item.status, `${label}.status`, 24, { fallback: 'active' });
            if (!['active', 'archived'].includes(status)) {
                throw new Error(`${label}.status is invalid`);
            }
            return {
                id: id(item.id, label),
                name: text(item.name, `${label}.name`, 64, { required: true }),
                description: text(item.description, `${label}.description`, 400),
                color_hex: text(item.color_hex, `${label}.color_hex`, 16, { fallback: '#0A84FF' }),
                status,
                created_at: timestamp(item.created_at, label),
                updated_at: timestamp(item.updated_at, label)
            };
        }),
        tasks: normalizeArray(source.tasks, 'tasks', (item, label) => {
            const status = text(item.status, `${label}.status`, 24, { fallback: 'todo' });
            const priority = text(item.priority, `${label}.priority`, 24, { fallback: 'medium' });
            if (!TASK_STATUSES.has(status) || !TASK_PRIORITIES.has(priority)) {
                throw new Error(`${label} status or priority is invalid`);
            }
            return {
                id: id(item.id, label),
                title: text(item.title, `${label}.title`, 200, { required: true }),
                notes: text(item.notes, `${label}.notes`, 800),
                status,
                priority,
                due_date: text(item.due_date, `${label}.due_date`, 64),
                project: text(item.project, `${label}.project`, 64, { fallback: '个人工作台' }),
                project_id: item.project_id == null ? null : id(item.project_id, `${label}.project_id`),
                source: text(item.source, `${label}.source`, 32, { fallback: 'manual' }),
                created_at: timestamp(item.created_at, label),
                updated_at: timestamp(item.updated_at, label)
            };
        }),
        inbox: normalizeArray(source.inbox, 'inbox', (item, label) => {
            const status = text(item.status, `${label}.status`, 24, { fallback: 'pending' });
            if (!INBOX_STATUSES.has(status)) throw new Error(`${label}.status is invalid`);
            return {
                id: id(item.id, label),
                text: text(item.text, `${label}.text`, 240, { required: true }),
                parsed_type: text(item.parsed_type, `${label}.parsed_type`, 48, { fallback: 'note' }),
                status,
                created_at: timestamp(item.created_at, label)
            };
        }),
        agent_actions: normalizeArray(source.agent_actions, 'agent_actions', (item, label) => {
            const actionType = text(item.action_type, `${label}.action_type`, 32, { required: true });
            const status = text(item.status, `${label}.status`, 24, { fallback: 'pending' });
            if (!ACTION_TYPES.has(actionType) || !ACTION_STATUSES.has(status)) {
                throw new Error(`${label} action type or status is invalid`);
            }
            const payload = item.payload == null ? {} : record(item.payload, `${label}.payload`);
            return {
                id: id(item.id, label),
                agent_name: text(item.agent_name, `${label}.agent_name`, 100, { required: true }),
                title: text(item.title, `${label}.title`, 240, { required: true }),
                summary: text(item.summary, `${label}.summary`, 1000, { required: true }),
                action_type: actionType,
                payload,
                status,
                created_at: timestamp(item.created_at, label),
                updated_at: timestamp(item.updated_at, label)
            };
        })
    };
}

export function analyzeNaturalInput(rawValue, memories = []) {
    const input = String(rawValue ?? '').trim();
    if (!input || Array.from(input).length > 500) {
        throw new Error('text must contain 1 to 500 characters');
    }

    const scheduleMatch = input.match(
        /(今天|明天|后天|本周[一二三四五六日天]?|下周[一二三四五六日天]?|周[一二三四五六日天]|\d{1,2}月\d{1,2}日|\d{1,2}:\d{2}|(?:上午|下午|晚上)\s*\d{1,2}\s*[点:：]\d{0,2})/u
    );
    const dueDate = scheduleMatch?.[0] || '今日待办';
    const highPriority = ['紧急', '高优', '评审', '截止', '马上', '立刻', '重要', '上线']
        .some((keyword) => input.includes(keyword));
    const isMemory = ['偏好', '习惯', '喜欢', '原则', '记住'].some((keyword) => input.includes(keyword));
    const isCollaborative = ['会议', '评审', '约', '讨论', '同步', '林峰', '陈晨', '团队']
        .some((keyword) => input.includes(keyword));
    const intent = isMemory ? 'memory' : isCollaborative ? 'collaborative_task' : 'task';
    const category = isMemory ? 'preferences' : 'work';
    const project = input.includes('评审') || input.toUpperCase().includes('V2') ? '产品评审' : '个人工作台';
    const related = Array.isArray(memories)
        ? memories.filter((memory) => {
            const tags = Array.isArray(memory.tags) ? memory.tags : [];
            const title = typeof memory.title === 'string' ? memory.title : '';
            return tags.some((tag) => typeof tag === 'string' && input.includes(tag)) ||
                ['评审', '流程', '访谈', '架构'].some((keyword) =>
                    input.includes(keyword) && title.includes(keyword)
                );
        }).slice(0, 3).map((memory) => ({
            id: memory.id,
            title: memory.title,
            category: memory.category
        }))
        : [];
    if (!related.length) {
        related.push(
            { id: 'ctx-default-1', title: '正在推进 ATLAS V2 产品架构评审', category: 'work' },
            { id: 'ctx-default-2', title: '偏好结构化、结论先行的沟通方式', category: 'preferences' }
        );
    }

    const taskTitle = truncateCharacters(input, 80);
    const memoryTitle = `上下文记录：${truncateCharacters(input, 36)}`;
    return {
        raw_text: input,
        intent,
        extracted_task: {
            title: taskTitle,
            priority: highPriority ? 'high' : 'medium',
            due_date: dueDate,
            project
        },
        extracted_memory: {
            category,
            title: memoryTitle,
            tags: [project, dueDate]
        },
        related_memories: related,
        suggested_action: {
            agent_name: '规划智能体 · Planner',
            title: `将「${truncateCharacters(input, 24)}」加入 ${project} 并关联 ${dueDate} 日程`,
            summary: `已识别时间节点（${dueDate}）与优先级（${highPriority ? '高优' : '常规'}），确认后自动写入工作台任务队列。`
        }
    };
}
