export const VALID_RECURRENCE_RULES = new Set(['none', 'daily', 'weekdays', 'weekly', 'monthly']);
export const VALID_DOC_SOURCES = new Set(['manual', 'ocr_image', 'pdf_import', 'markdown_import', 'meeting_audio']);
export const VALID_MESSAGE_ROLES = new Set(['user', 'assistant', 'system']);

export function sanitizeIdList(value, maxCount = 32, label = 'ids') {
    if (value == null) return [];
    if (!Array.isArray(value)) throw new Error(`${label} must be an array.`);
    return Array.from(
        new Set(
            value
                .map((item) => String(item || '').trim())
                .filter((id) => /^[A-Za-z0-9_.:-]{1,80}$/.test(id))
        )
    ).slice(0, maxCount);
}

export function sanitizeDayKeys(value, maxCount = 730) {
    if (value == null) return [];
    if (!Array.isArray(value)) throw new Error('completed_day_keys must be an array.');
    return Array.from(
        new Set(
            value
                .map((item) => String(item || '').trim())
                .filter((key) => /^\d{4}-\d{2}-\d{2}$/.test(key))
        )
    )
        .sort()
        .slice(-maxCount);
}

export function sanitizeSubtasks(value, maxCount = 40) {
    if (value == null) return [];
    if (!Array.isArray(value)) throw new Error('subtasks must be an array.');
    const out = [];
    for (const entry of value.slice(0, maxCount)) {
        if (!entry || typeof entry !== 'object') continue;
        const title = String(entry.title || '').trim().slice(0, 160);
        if (!title) continue;
        const id = /^[A-Za-z0-9_-]{1,64}$/.test(String(entry.id || ''))
            ? String(entry.id)
            : `sub-${out.length + 1}`;
        out.push({ id, title, is_done: Boolean(entry.is_done ?? entry.isDone) });
    }
    return out;
}

export function extractTaskExtensionCreateFields(payload, { APIError, isoDate, text }) {
    const out = {};
    if (Object.hasOwn(payload, 'subtasks')) {
        try {
            out.subtasks = sanitizeSubtasks(payload.subtasks);
        } catch (err) {
            throw new APIError(400, err.message);
        }
    }
    if (Object.hasOwn(payload, 'recurrence_rule')) {
        const rule = text(payload.recurrence_rule || 'none', 'recurrence_rule', 24).toLowerCase();
        if (!VALID_RECURRENCE_RULES.has(rule)) {
            throw new APIError(400, 'recurrence_rule is invalid.');
        }
        out.recurrence_rule = rule;
    }
    if (Object.hasOwn(payload, 'blocked_by_task_ids')) {
        try {
            out.blocked_by_task_ids = sanitizeIdList(payload.blocked_by_task_ids, 24, 'blocked_by_task_ids');
        } catch (err) {
            throw new APIError(400, err.message);
        }
    }
    if (Object.hasOwn(payload, 'scheduled_start_at')) {
        out.scheduled_start_at = payload.scheduled_start_at == null ? null : isoDate(payload.scheduled_start_at);
    }
    if (Object.hasOwn(payload, 'scheduled_duration_minutes')) {
        if (payload.scheduled_duration_minutes == null) {
            out.scheduled_duration_minutes = null;
        } else {
            const mins = Number(payload.scheduled_duration_minutes);
            if (!Number.isInteger(mins) || mins < 5 || mins > 1440) {
                throw new APIError(400, 'scheduled_duration_minutes must be between 5 and 1440.');
            }
            out.scheduled_duration_minutes = mins;
        }
    }
    if (Object.hasOwn(payload, 'calendar_event_id')) {
        out.calendar_event_id = payload.calendar_event_id == null
            ? null
            : text(payload.calendar_event_id, 'calendar_event_id', 160);
    }
    if (Object.hasOwn(payload, 'reminder_id')) {
        out.reminder_id = payload.reminder_id == null
            ? null
            : text(payload.reminder_id, 'reminder_id', 160);
    }
    return out;
}

export function extractMemoryExtensionFields(payload, { APIError }) {
    const out = {};
    for (const field of ['related_task_ids', 'related_memory_ids', 'related_document_ids', 'related_thread_ids']) {
        if (Object.hasOwn(payload, field)) {
            try {
                out[field] = sanitizeIdList(payload[field], 48, field);
            } catch (err) {
                throw new APIError(400, err.message);
            }
        }
    }
    return out;
}

export const EXTENDED_ENTITY_SPECS = {
    habit: {
        entityType: 'habit',
        table: 'atlas_habits',
        prefix: 'hab',
        responseKey: 'habit',
        listKey: 'habits',
        order: 'updated_at.desc',
        resolutionFields: ['title', 'icon', 'target_days_per_week', 'completed_day_keys', 'archived_at'],
        sanitizeCreate(payload, { APIError, text, isoDate }) {
            const title = text(payload.title, 'title', 120);
            if (!title) throw new APIError(400, 'title is required.');
            const icon = text(payload.icon || 'flame.fill', 'icon', 64) || 'flame.fill';
            const targetDays = payload.target_days_per_week == null ? 7 : Number(payload.target_days_per_week);
            if (!Number.isInteger(targetDays) || targetDays < 1 || targetDays > 7) {
                throw new APIError(400, 'target_days_per_week must be between 1 and 7.');
            }
            let completedDayKeys = [];
            try {
                completedDayKeys = sanitizeDayKeys(payload.completed_day_keys);
            } catch (err) {
                throw new APIError(400, err.message);
            }
            return {
                title,
                icon,
                target_days_per_week: targetDays,
                completed_day_keys: completedDayKeys,
                archived_at: payload.archived_at ? isoDate(payload.archived_at) : null
            };
        },
        sanitizePatch(payload, { APIError, text, isoDate }) {
            const patch = {};
            if (Object.hasOwn(payload, 'title')) {
                const title = text(payload.title, 'title', 120);
                if (!title) throw new APIError(400, 'title cannot be empty.');
                patch.title = title;
            }
            if (Object.hasOwn(payload, 'icon')) {
                patch.icon = text(payload.icon || 'flame.fill', 'icon', 64) || 'flame.fill';
            }
            if (Object.hasOwn(payload, 'target_days_per_week')) {
                const targetDays = Number(payload.target_days_per_week);
                if (!Number.isInteger(targetDays) || targetDays < 1 || targetDays > 7) {
                    throw new APIError(400, 'target_days_per_week must be between 1 and 7.');
                }
                patch.target_days_per_week = targetDays;
            }
            if (Object.hasOwn(payload, 'completed_day_keys')) {
                try {
                    patch.completed_day_keys = sanitizeDayKeys(payload.completed_day_keys);
                } catch (err) {
                    throw new APIError(400, err.message);
                }
            }
            if (Object.hasOwn(payload, 'archived_at')) {
                patch.archived_at = payload.archived_at == null ? null : isoDate(payload.archived_at);
            }
            return patch;
        }
    },

    focus_session: {
        entityType: 'focus_session',
        table: 'atlas_focus_sessions',
        prefix: 'foc',
        responseKey: 'focus_session',
        listKey: 'focus_sessions',
        order: 'completed_at.desc',
        resolutionFields: ['task_id', 'task_title', 'project_name', 'duration_minutes', 'ambient_sound', 'started_at', 'completed_at'],
        sanitizeCreate(payload, { APIError, text, isoDate }) {
            const mins = Number(payload.duration_minutes ?? 25);
            if (!Number.isInteger(mins) || mins < 1 || mins > 480) {
                throw new APIError(400, 'duration_minutes must be between 1 and 480.');
            }
            return {
                task_id: payload.task_id ? text(payload.task_id, 'task_id', 80) : null,
                task_title: text(payload.task_title || '深度专注', 'task_title', 200),
                project_name: text(payload.project_name || '工作台', 'project_name', 64),
                duration_minutes: mins,
                ambient_sound: text(payload.ambient_sound || 'off', 'ambient_sound', 32) || 'off',
                started_at: isoDate(payload.started_at),
                completed_at: isoDate(payload.completed_at)
            };
        },
        sanitizePatch(payload, { APIError, text, isoDate }) {
            const patch = {};
            if (Object.hasOwn(payload, 'task_id')) {
                patch.task_id = payload.task_id == null ? null : text(payload.task_id, 'task_id', 80);
            }
            if (Object.hasOwn(payload, 'task_title')) {
                patch.task_title = text(payload.task_title, 'task_title', 200);
            }
            if (Object.hasOwn(payload, 'project_name')) {
                patch.project_name = text(payload.project_name, 'project_name', 64);
            }
            if (Object.hasOwn(payload, 'duration_minutes')) {
                const mins = Number(payload.duration_minutes);
                if (!Number.isInteger(mins) || mins < 1 || mins > 480) {
                    throw new APIError(400, 'duration_minutes must be between 1 and 480.');
                }
                patch.duration_minutes = mins;
            }
            if (Object.hasOwn(payload, 'ambient_sound')) {
                patch.ambient_sound = text(payload.ambient_sound, 'ambient_sound', 32);
            }
            if (Object.hasOwn(payload, 'completed_at')) {
                patch.completed_at = isoDate(payload.completed_at);
            }
            return patch;
        }
    },

    document: {
        entityType: 'document',
        table: 'atlas_documents',
        prefix: 'doc',
        responseKey: 'document',
        listKey: 'documents',
        order: 'updated_at.desc',
        resolutionFields: [
            'title', 'category', 'content_markdown', 'extracted_text',
            'source_kind', 'is_starred', 'related_task_ids', 'related_memory_ids'
        ],
        sanitizeCreate(payload, { APIError, text, objectPayload }) {
            const title = text(payload.title, 'title', 200);
            if (!title) throw new APIError(400, 'title is required.');
            const sourceKind = text(payload.source_kind || 'manual', 'source_kind', 32);
            if (!VALID_DOC_SOURCES.has(sourceKind)) {
                throw new APIError(400, 'source_kind is invalid.');
            }
            let relatedTasks = [];
            let relatedMemories = [];
            try {
                relatedTasks = sanitizeIdList(payload.related_task_ids, 40, 'related_task_ids');
                relatedMemories = sanitizeIdList(payload.related_memory_ids, 40, 'related_memory_ids');
            } catch (err) {
                throw new APIError(400, err.message);
            }
            const fileMeta = payload.file_meta == null ? {} : objectPayload(payload.file_meta, 'file_meta');
            return {
                title,
                category: text(payload.category || '工作文档', 'category', 48) || '工作文档',
                content_markdown: text(payload.content_markdown || '', 'content_markdown', 40_000),
                extracted_text: text(payload.extracted_text || '', 'extracted_text', 60_000),
                source_kind: sourceKind,
                file_meta: fileMeta,
                is_starred: Boolean(payload.is_starred),
                related_task_ids: relatedTasks,
                related_memory_ids: relatedMemories
            };
        },
        sanitizePatch(payload, { APIError, text, objectPayload }) {
            const patch = {};
            if (Object.hasOwn(payload, 'title')) {
                const title = text(payload.title, 'title', 200);
                if (!title) throw new APIError(400, 'title cannot be empty.');
                patch.title = title;
            }
            if (Object.hasOwn(payload, 'category')) {
                patch.category = text(payload.category, 'category', 48);
            }
            if (Object.hasOwn(payload, 'content_markdown')) {
                patch.content_markdown = text(payload.content_markdown, 'content_markdown', 40_000);
            }
            if (Object.hasOwn(payload, 'extracted_text')) {
                patch.extracted_text = text(payload.extracted_text, 'extracted_text', 60_000);
            }
            if (Object.hasOwn(payload, 'source_kind')) {
                const sourceKind = text(payload.source_kind, 'source_kind', 32);
                if (!VALID_DOC_SOURCES.has(sourceKind)) throw new APIError(400, 'source_kind is invalid.');
                patch.source_kind = sourceKind;
            }
            if (Object.hasOwn(payload, 'file_meta')) {
                patch.file_meta = payload.file_meta == null ? {} : objectPayload(payload.file_meta, 'file_meta');
            }
            if (Object.hasOwn(payload, 'is_starred')) {
                patch.is_starred = Boolean(payload.is_starred);
            }
            if (Object.hasOwn(payload, 'related_task_ids')) {
                try {
                    patch.related_task_ids = sanitizeIdList(payload.related_task_ids, 40, 'related_task_ids');
                } catch (err) {
                    throw new APIError(400, err.message);
                }
            }
            if (Object.hasOwn(payload, 'related_memory_ids')) {
                try {
                    patch.related_memory_ids = sanitizeIdList(payload.related_memory_ids, 40, 'related_memory_ids');
                } catch (err) {
                    throw new APIError(400, err.message);
                }
            }
            return patch;
        }
    },

    trip: {
        entityType: 'trip',
        table: 'atlas_trips',
        prefix: 'trp',
        responseKey: 'trip',
        listKey: 'trips',
        order: 'updated_at.desc',
        resolutionFields: ['destination', 'date_range', 'purpose', 'transport_hint', 'is_upcoming', 'calendar_event_id'],
        sanitizeCreate(payload, { APIError, text }) {
            const destination = text(payload.destination, 'destination', 120);
            if (!destination) throw new APIError(400, 'destination is required.');
            return {
                destination,
                date_range: text(payload.date_range || '', 'date_range', 80),
                purpose: text(payload.purpose || '', 'purpose', 200),
                transport_hint: text(payload.transport_hint || '', 'transport_hint', 80),
                is_upcoming: payload.is_upcoming == null ? true : Boolean(payload.is_upcoming),
                calendar_event_id: payload.calendar_event_id == null
                    ? null
                    : text(payload.calendar_event_id, 'calendar_event_id', 160)
            };
        },
        sanitizePatch(payload, { APIError, text }) {
            const patch = {};
            if (Object.hasOwn(payload, 'destination')) {
                const destination = text(payload.destination, 'destination', 120);
                if (!destination) throw new APIError(400, 'destination cannot be empty.');
                patch.destination = destination;
            }
            if (Object.hasOwn(payload, 'date_range')) patch.date_range = text(payload.date_range, 'date_range', 80);
            if (Object.hasOwn(payload, 'purpose')) patch.purpose = text(payload.purpose, 'purpose', 200);
            if (Object.hasOwn(payload, 'transport_hint')) patch.transport_hint = text(payload.transport_hint, 'transport_hint', 80);
            if (Object.hasOwn(payload, 'is_upcoming')) patch.is_upcoming = Boolean(payload.is_upcoming);
            if (Object.hasOwn(payload, 'calendar_event_id')) {
                patch.calendar_event_id = payload.calendar_event_id == null
                    ? null
                    : text(payload.calendar_event_id, 'calendar_event_id', 160);
            }
            return patch;
        }
    },

    thread: {
        entityType: 'thread',
        table: 'atlas_conversation_threads',
        prefix: 'thr',
        responseKey: 'thread',
        listKey: 'threads',
        order: 'updated_at.desc',
        resolutionFields: ['title', 'mode', 'reasoning_depth', 'persona', 'archived_at'],
        sanitizeCreate(payload, { text, isoDate }) {
            return {
                title: text(payload.title || '新对话', 'title', 160) || '新对话',
                mode: text(payload.mode || '对话模式', 'mode', 32) || '对话模式',
                reasoning_depth: text(payload.reasoning_depth || 'medium', 'reasoning_depth', 24) || 'medium',
                persona: text(payload.persona || 'general', 'persona', 32) || 'general',
                archived_at: payload.archived_at ? isoDate(payload.archived_at) : null
            };
        },
        sanitizePatch(payload, { APIError, text, isoDate }) {
            const patch = {};
            if (Object.hasOwn(payload, 'title')) {
                const title = text(payload.title, 'title', 160);
                if (!title) throw new APIError(400, 'title cannot be empty.');
                patch.title = title;
            }
            if (Object.hasOwn(payload, 'mode')) patch.mode = text(payload.mode, 'mode', 32);
            if (Object.hasOwn(payload, 'reasoning_depth')) patch.reasoning_depth = text(payload.reasoning_depth, 'reasoning_depth', 24);
            if (Object.hasOwn(payload, 'persona')) patch.persona = text(payload.persona, 'persona', 32);
            if (Object.hasOwn(payload, 'archived_at')) {
                patch.archived_at = payload.archived_at == null ? null : isoDate(payload.archived_at);
            }
            return patch;
        }
    }
};

function escapeIcsText(value) {
    return String(value || '')
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r?\n/g, '\\n');
}

function toIcsTimestamp(iso) {
    const parsed = Date.parse(iso);
    const date = Number.isFinite(parsed) ? new Date(parsed) : new Date();
    return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function buildExportBundle(format, state) {
    const normalized = String(format || 'json').toLowerCase();
    const nowStamp = new Date().toISOString();

    if (normalized === 'markdown' || normalized === 'md') {
        const lines = [
            `# ATLAS Export (${nowStamp})`,
            '',
            `## Tasks (${(state.tasks || []).length})`
        ];
        for (const t of state.tasks || []) {
            const mark = t.status === 'done' ? 'x' : ' ';
            const meta = [t.project, t.priority, t.due_date].filter(Boolean).join(' | ');
            lines.push(`- [${mark}] **${t.title}**${meta ? ` _(${meta})_` : ''}`);
            if (t.notes) lines.push(`  > ${String(t.notes).replace(/\n/g, '\n  > ')}`);
        }
        lines.push('', `## Projects (${(state.projects || []).length})`);
        for (const p of state.projects || []) {
            lines.push(`- **${p.name}** (${p.status}) — ${p.description || ''}`);
        }
        lines.push('', `## Memories (${(state.memories || []).length})`);
        for (const m of state.memories || []) {
            lines.push(`### [${m.category}] ${m.title}`, '', m.content || '', '');
        }
        lines.push(`## Habits (${(state.habits || []).length})`);
        for (const h of state.habits || []) {
            lines.push(`- **${h.title}** — check-ins: ${(h.completed_day_keys || []).length}`);
        }
        lines.push('', `## Documents (${(state.documents || []).length})`);
        for (const d of state.documents || []) {
            lines.push(`### ${d.title} (${d.category})`, '', d.content_markdown || d.extracted_text || '', '');
        }
        return {
            format: 'markdown',
            filename: `atlas-export-${nowStamp.slice(0, 10)}.md`,
            mime_type: 'text/markdown; charset=utf-8',
            content: lines.join('\n')
        };
    }

    if (normalized === 'ics') {
        const events = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//ATLAS AI//Personal Intelligence OS//EN',
            'CALSCALE:GREGORIAN'
        ];
        for (const task of state.tasks || []) {
            if (!task.scheduled_start_at && !task.due_date) continue;
            const startIso = task.scheduled_start_at || task.updated_at || nowStamp;
            const mins = Number(task.scheduled_duration_minutes || 60);
            const endIso = new Date(Date.parse(startIso) + mins * 60_000).toISOString();
            events.push(
                'BEGIN:VEVENT',
                `UID:${escapeIcsText(task.id)}@atlas.yexufeng.com`,
                `DTSTAMP:${toIcsTimestamp(nowStamp)}`,
                `DTSTART:${toIcsTimestamp(startIso)}`,
                `DTEND:${toIcsTimestamp(endIso)}`,
                `SUMMARY:${escapeIcsText(task.title)}`,
                `DESCRIPTION:${escapeIcsText(`[${task.project || 'Workspace'}] ${task.notes || ''}`)}`,
                `STATUS:${task.status === 'done' ? 'COMPLETED' : 'CONFIRMED'}`,
                'END:VEVENT'
            );
        }
        for (const trip of state.trips || []) {
            events.push(
                'BEGIN:VEVENT',
                `UID:${escapeIcsText(trip.id)}@atlas.yexufeng.com`,
                `DTSTAMP:${toIcsTimestamp(nowStamp)}`,
                `DTSTART:${toIcsTimestamp(trip.created_at || nowStamp)}`,
                `DTEND:${toIcsTimestamp(trip.updated_at || nowStamp)}`,
                `SUMMARY:${escapeIcsText(`行程：${trip.destination}`)}`,
                `DESCRIPTION:${escapeIcsText(`${trip.date_range} · ${trip.purpose} · ${trip.transport_hint}`)}`,
                'END:VEVENT'
            );
        }
        events.push('END:VCALENDAR');
        return {
            format: 'ics',
            filename: `atlas-calendar-${nowStamp.slice(0, 10)}.ics`,
            mime_type: 'text/calendar; charset=utf-8',
            content: events.join('\r\n')
        };
    }

    return {
        format: 'json',
        filename: `atlas-backup-${nowStamp.slice(0, 10)}.json`,
        mime_type: 'application/json; charset=utf-8',
        bundle: {
            schema_version: 'atlas-export-v2',
            exported_at: nowStamp,
            sync_seq: state.sync_seq || 0,
            tasks: state.tasks || [],
            projects: state.projects || [],
            memories: state.memories || [],
            inbox: state.inbox || [],
            habits: state.habits || [],
            focus_sessions: state.focus_sessions || [],
            documents: state.documents || [],
            trips: state.trips || [],
            threads: state.threads || [],
            preferences: state.preferences || null
        }
    };
}
