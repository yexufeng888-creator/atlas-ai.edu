export const CONFLICT_POLICIES = Object.freeze({
    task: 'field_merge_or_prompt',
    project: 'preserve_and_prompt_rename',
    memory: 'preserve_both_or_prompt',
    preferences: 'per_field_merge_and_prompt',
    inbox: 'server_authoritative_prompt',
    agent_action: 'server_authoritative_prompt',
    habit: 'field_merge_or_prompt',
    focus_session: 'field_merge_or_prompt',
    document: 'preserve_both_or_prompt',
    trip: 'field_merge_or_prompt',
    thread: 'field_merge_or_prompt',
    automation_rule: 'field_merge_or_prompt',
    horizon_goal: 'field_merge_or_prompt',
    horizon_branch: 'field_merge_or_prompt',
    horizon_run: 'field_merge_or_prompt',
    fabric_record: 'preserve_both_or_prompt',
    fabric_snapshot: 'server_authoritative_prompt',
    studio_artifact: 'preserve_both_or_prompt'
});

export const ENTITY_TRACKED_FIELDS = Object.freeze({
    task: [
        'title', 'notes', 'status', 'priority', 'due_date', 'project', 'project_id', 'archived_at',
        'subtasks', 'recurrence_rule', 'blocked_by_task_ids',
        'scheduled_start_at', 'scheduled_duration_minutes', 'calendar_event_id', 'reminder_id'
    ],
    project: ['name', 'description', 'color_hex', 'status'],
    memory: [
        'category', 'title', 'content', 'tags', 'confidence',
        'related_task_ids', 'related_memory_ids', 'related_document_ids', 'related_thread_ids'
    ],
    preferences: [
        'theme_mode',
        'language',
        'accent_color',
        'layout_density',
        'ai_reasoning_depth',
        'execution_policy',
        'overview_widgets'
    ],
    inbox: ['text', 'parsed_type', 'status', 'promoted_task_id'],
    habit: ['title', 'icon', 'target_days_per_week', 'completed_day_keys', 'archived_at'],
    focus_session: ['task_id', 'task_title', 'project_name', 'duration_minutes', 'ambient_sound', 'started_at', 'completed_at'],
    document: ['title', 'category', 'content_markdown', 'extracted_text', 'source_kind', 'is_starred', 'related_task_ids', 'related_memory_ids'],
    trip: ['destination', 'date_range', 'purpose', 'transport_hint', 'is_upcoming', 'calendar_event_id'],
    thread: ['title', 'mode', 'reasoning_depth', 'persona', 'archived_at'],
    automation_rule: ['kind', 'is_enabled', 'schedule_hour', 'schedule_minute', 'weekdays', 'last_run_at'],
    horizon_goal: ['title', 'raw_intent', 'target_deadline', 'allow_private_cloud', 'status', 'selected_branch_id', 'committed_branch_id', 'revision', 'context_summary'],
    horizon_branch: ['label', 'title', 'thesis', 'status', 'milestones_json', 'risks_json', 'estimated_completion', 'conflict_count', 'revision'],
    horizon_run: ['status', 'attempt_count', 'locality', 'requires_approval', 'rollback_note'],
    fabric_record: ['title', 'content', 'trust_state', 'access_scope', 'version', 'contradiction_note', 'excluded_by_user'],
    fabric_snapshot: ['included_record_ids_json', 'excluded_record_ids_json', 'blocked_private_count', 'contradicted_count', 'provenance_summary'],
    studio_artifact: ['title', 'kind', 'current_content', 'current_revision', 'cited_context_ids_json', 'pending_proposal_json', 'comments_json']
});

export const ALLOWED_RESOLUTIONS_BY_POLICY = Object.freeze({
    field_merge_or_prompt: ['keep_local', 'keep_server', 'keep_both', 'custom_merge'],
    preserve_and_prompt_rename: ['keep_local', 'keep_server', 'keep_both', 'custom_merge'],
    preserve_both_or_prompt: ['keep_both', 'keep_local', 'keep_server', 'custom_merge'],
    per_field_merge_and_prompt: ['keep_local', 'keep_server', 'custom_merge'],
    server_authoritative_prompt: ['keep_server', 'keep_local']
});

export function canonicalValue(value) {
    if (value === undefined) return null;
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(canonicalValue);
    const out = {};
    for (const key of Object.keys(value).sort()) {
        const v = value[key];
        if (v !== undefined) out[key] = canonicalValue(v);
    }
    return out;
}

export function canonicalStringify(value) {
    return JSON.stringify(canonicalValue(value));
}

export function valuesEqual(a, b) {
    if (a === b) return true;
    if ((a == null) !== (b == null)) return false;
    if (a == null && b == null) return true;
    if (typeof a !== typeof b) return false;
    if (typeof a !== 'object') return a === b;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) {
        if (a.length !== b.length) return false;
        return a.every((item, idx) => valuesEqual(item, b[idx]));
    }
    const keysA = Object.keys(a).filter((k) => a[k] !== undefined);
    const keysB = Object.keys(b).filter((k) => b[k] !== undefined);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((k) => Object.hasOwn(b, k) && valuesEqual(a[k], b[k]));
}

export async function computeRequestHash(value) {
    const bytes = new TextEncoder().encode(canonicalStringify(value));
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function makeConflictDescriptor({
    entityType,
    entityId,
    reason,
    serverRecord,
    clientPayload,
    baseVersion,
    baseSnapshot = null,
    conflictingFields = []
}) {
    const policy = CONFLICT_POLICIES[entityType] || 'server_authoritative_prompt';
    return {
        entity_type: entityType,
        entity_id: entityId,
        policy,
        allowed_resolutions: ALLOWED_RESOLUTIONS_BY_POLICY[policy] || ['keep_server', 'keep_local'],
        reason,
        base_version: baseVersion ?? null,
        server_version: serverRecord?.version ?? null,
        conflicting_fields: conflictingFields,
        server_record: serverRecord,
        client_payload: clientPayload,
        base_snapshot: baseSnapshot
    };
}

const ARRAY_FIELDS = new Set([
    'tags', 'overview_widgets', 'subtasks', 'blocked_by_task_ids',
    'completed_day_keys', 'related_task_ids', 'related_memory_ids',
    'related_document_ids', 'related_thread_ids', 'weekdays'
]);

const NULLABLE_FIELDS = new Set([
    'archived_at', 'project_id', 'promoted_task_id',
    'scheduled_start_at', 'scheduled_duration_minutes',
    'calendar_event_id', 'reminder_id', 'task_id', 'last_run_at'
]);

function normalizedFieldValue(entityType, field, value) {
    if (value === undefined) return undefined;
    if (value === null) {
        if (ARRAY_FIELDS.has(field)) return [];
        if (NULLABLE_FIELDS.has(field)) return null;
        if (field === 'recurrence_rule') return 'none';
        return '';
    }
    if (entityType === 'task' && field === 'notes') return String(value);
    return value;
}

function mergeDayKeySets(baseKeys = [], localKeys = [], serverKeys = []) {
    const baseSet = new Set(Array.isArray(baseKeys) ? baseKeys : []);
    const localSet = new Set(Array.isArray(localKeys) ? localKeys : []);
    const serverSet = new Set(Array.isArray(serverKeys) ? serverKeys : []);
    const merged = new Set(serverSet);
    for (const k of localSet) {
        if (!baseSet.has(k)) merged.add(k);
    }
    for (const k of baseSet) {
        if (!localSet.has(k)) merged.delete(k);
    }
    return Array.from(merged).sort();
}

/**
 * Evaluates a mutation against the authoritative server record and explicit policy rules.
 * Never silently overwrites a conflicting user edit.
 */
export function evaluateEntityMutation({
    entityType,
    entityId,
    operation,
    serverRow,
    clientPayload = {},
    baseVersion = null,
    baseSnapshot = null,
    idempotencyKey = null,
    nowIso = new Date().toISOString()
}) {
    const trackedFields = ENTITY_TRACKED_FIELDS[entityType] || [];
    const policy = CONFLICT_POLICIES[entityType] || 'server_authoritative_prompt';

    if (operation === 'create') {
        if (!serverRow) {
            return { outcome: 'create', version: 1 };
        }
        if (idempotencyKey && serverRow.last_idempotency_key === idempotencyKey) {
            return { outcome: 'idempotent_replay', record: serverRow };
        }
        if (serverRow.deleted_at) {
            return {
                outcome: 'conflict',
                conflict: makeConflictDescriptor({
                    entityType,
                    entityId,
                    reason: 'edit_vs_delete',
                    serverRecord: serverRow,
                    clientPayload,
                    baseVersion: baseVersion ?? 0,
                    baseSnapshot,
                    conflictingFields: ['deleted_at']
                })
            };
        }
        const allMatch = trackedFields.every((field) => {
            if (!Object.hasOwn(clientPayload, field)) return true;
            return valuesEqual(
                normalizedFieldValue(entityType, field, clientPayload[field]),
                normalizedFieldValue(entityType, field, serverRow[field])
            );
        });
        if (allMatch) {
            return { outcome: 'idempotent_replay', record: serverRow };
        }
        return {
            outcome: 'conflict',
            conflict: makeConflictDescriptor({
                entityType,
                entityId,
                reason: 'duplicate_id_conflict',
                serverRecord: serverRow,
                clientPayload,
                baseVersion: baseVersion ?? 0,
                baseSnapshot,
                conflictingFields: trackedFields.filter((f) => Object.hasOwn(clientPayload, f))
            })
        };
    }

    if (operation === 'delete') {
        if (!serverRow) {
            return { outcome: 'not_found' };
        }
        if (serverRow.deleted_at != null) {
            return { outcome: 'idempotent_replay', record: serverRow };
        }
        if (baseVersion != null && Number(baseVersion) < Number(serverRow.version)) {
            return {
                outcome: 'conflict',
                conflict: makeConflictDescriptor({
                    entityType,
                    entityId,
                    reason: 'delete_vs_edit',
                    serverRecord: serverRow,
                    clientPayload,
                    baseVersion,
                    baseSnapshot,
                    conflictingFields: ['deleted_at']
                })
            };
        }
        return {
            outcome: 'delete',
            patch: {
                deleted_at: nowIso,
                version: Number(serverRow.version) + 1,
                updated_at: nowIso
            }
        };
    }

    // update / rename
    if (!serverRow) {
        return { outcome: 'not_found' };
    }
    if (serverRow.deleted_at != null) {
        return {
            outcome: 'conflict',
            conflict: makeConflictDescriptor({
                entityType,
                entityId,
                reason: 'edit_vs_delete',
                serverRecord: serverRow,
                clientPayload,
                baseVersion,
                baseSnapshot,
                conflictingFields: ['deleted_at', ...trackedFields.filter((f) => Object.hasOwn(clientPayload, f))]
            })
        };
    }

    // Determine which fields client modified
    const providedFields = trackedFields.filter((field) => Object.hasOwn(clientPayload, field));
    if (!providedFields.length) {
        return { outcome: 'invalid', message: `No supported ${entityType} fields were provided.` };
    }

    const clientChangedFields = baseSnapshot
        ? providedFields.filter((field) => !valuesEqual(
            normalizedFieldValue(entityType, field, clientPayload[field]),
            normalizedFieldValue(entityType, field, baseSnapshot[field])
        ))
        : providedFields;

    // Check if client values already match server identically
    const differsFromServer = (clientChangedFields.length ? clientChangedFields : providedFields).filter(
        (field) => !valuesEqual(
            normalizedFieldValue(entityType, field, clientPayload[field]),
            normalizedFieldValue(entityType, field, serverRow[field])
        )
    );

    if (!differsFromServer.length) {
        return { outcome: 'converged', record: serverRow };
    }

    const isStaleVersion = baseVersion != null && Number(baseVersion) < Number(serverRow.version);
    if (!isStaleVersion) {
        const patch = {};
        for (const field of providedFields) {
            patch[field] = clientPayload[field];
        }
        patch.version = Number(serverRow.version) + 1;
        patch.updated_at = nowIso;
        return { outcome: 'update', patch, updatedFields: providedFields };
    }

    // Concurrent edit detected (baseVersion < serverRow.version)
    if (!baseSnapshot) {
        return {
            outcome: 'conflict',
            conflict: makeConflictDescriptor({
                entityType,
                entityId,
                reason: 'version_mismatch',
                serverRecord: serverRow,
                clientPayload,
                baseVersion,
                baseSnapshot: null,
                conflictingFields: differsFromServer
            })
        };
    }

    const serverChangedFields = trackedFields.filter((field) => !valuesEqual(
        normalizedFieldValue(entityType, field, serverRow[field]),
        normalizedFieldValue(entityType, field, baseSnapshot[field])
    ));

    const overlappingFields = clientChangedFields.filter(
        (field) =>
            serverChangedFields.includes(field) &&
            !valuesEqual(
                normalizedFieldValue(entityType, field, clientPayload[field]),
                normalizedFieldValue(entityType, field, serverRow[field])
            )
    );

    // Apply per-entity explicit conflict policy!
    if (policy === 'field_merge_or_prompt') {
        let remainingOverlapping = overlappingFields;
        const autoMergedSetFields = {};
        if (entityType === 'habit' && remainingOverlapping.includes('completed_day_keys')) {
            autoMergedSetFields.completed_day_keys = mergeDayKeySets(
                baseSnapshot.completed_day_keys,
                clientPayload.completed_day_keys,
                serverRow.completed_day_keys
            );
            remainingOverlapping = remainingOverlapping.filter((f) => f !== 'completed_day_keys');
        }
        if (remainingOverlapping.length === 0) {
            const patch = {};
            for (const field of clientChangedFields) {
                patch[field] = Object.hasOwn(autoMergedSetFields, field)
                    ? autoMergedSetFields[field]
                    : clientPayload[field];
            }
            patch.version = Number(serverRow.version) + 1;
            patch.updated_at = nowIso;
            return { outcome: 'merged', patch, mergedFields: clientChangedFields };
        }
        return {
            outcome: 'conflict',
            conflict: makeConflictDescriptor({
                entityType,
                entityId,
                reason: 'version_mismatch',
                serverRecord: serverRow,
                clientPayload,
                baseVersion,
                baseSnapshot,
                conflictingFields: remainingOverlapping
            })
        };
    }

    if (policy === 'preserve_and_prompt_rename') {
        const nameTouchedByClient = clientChangedFields.includes('name');
        const nameTouchedByServer = serverChangedFields.includes('name');
        if (overlappingFields.length === 0 && !nameTouchedByClient && !nameTouchedByServer) {
            const patch = {};
            for (const field of clientChangedFields) {
                patch[field] = clientPayload[field];
            }
            patch.version = Number(serverRow.version) + 1;
            patch.updated_at = nowIso;
            return { outcome: 'merged', patch, mergedFields: clientChangedFields };
        }
        const conflicts = overlappingFields.length
            ? overlappingFields
            : clientChangedFields.filter((f) => f === 'name').concat(serverChangedFields.filter((f) => f === 'name'));
        return {
            outcome: 'conflict',
            conflict: makeConflictDescriptor({
                entityType,
                entityId,
                reason: conflicts.includes('name') ? 'project_rename_conflict' : 'version_mismatch',
                serverRecord: serverRow,
                clientPayload,
                baseVersion,
                baseSnapshot,
                conflictingFields: Array.from(new Set(conflicts.length ? conflicts : differsFromServer))
            })
        };
    }

    if (policy === 'preserve_both_or_prompt') {
        const semanticFields = entityType === 'document'
            ? new Set(['title', 'content_markdown'])
            : new Set(['title', 'content', 'category']);
        const clientTouchedSemantic = clientChangedFields.some((f) => semanticFields.has(f));
        const serverTouchedSemantic = serverChangedFields.some((f) => semanticFields.has(f));
        if (overlappingFields.length === 0 && !(clientTouchedSemantic && serverTouchedSemantic)) {
            const patch = {};
            for (const field of clientChangedFields) {
                patch[field] = clientPayload[field];
            }
            patch.version = Number(serverRow.version) + 1;
            patch.updated_at = nowIso;
            return { outcome: 'merged', patch, mergedFields: clientChangedFields };
        }
        const coupledConflicts = clientTouchedSemantic && serverTouchedSemantic
            ? Array.from(new Set([
                ...overlappingFields,
                ...clientChangedFields.filter((f) => semanticFields.has(f))
            ]))
            : overlappingFields;
        return {
            outcome: 'conflict',
            conflict: makeConflictDescriptor({
                entityType,
                entityId,
                reason: entityType === 'document' ? 'document_concurrent_edit' : 'memory_concurrent_edit',
                serverRecord: serverRow,
                clientPayload,
                baseVersion,
                baseSnapshot,
                conflictingFields: coupledConflicts.length ? coupledConflicts : differsFromServer
            })
        };
    }

    if (policy === 'per_field_merge_and_prompt') {
        if (overlappingFields.length === 0) {
            const patch = {};
            const nextFieldTimestamps = { ...(serverRow.field_timestamps || {}) };
            for (const field of clientChangedFields) {
                patch[field] = clientPayload[field];
                nextFieldTimestamps[field] = nowIso;
            }
            patch.field_timestamps = nextFieldTimestamps;
            patch.version = Number(serverRow.version) + 1;
            patch.updated_at = nowIso;
            return { outcome: 'merged', patch, mergedFields: clientChangedFields };
        }
        return {
            outcome: 'conflict',
            conflict: makeConflictDescriptor({
                entityType,
                entityId,
                reason: 'preferences_concurrent_edit',
                serverRecord: serverRow,
                clientPayload,
                baseVersion,
                baseSnapshot,
                conflictingFields: overlappingFields
            })
        };
    }

    return {
        outcome: 'conflict',
        conflict: makeConflictDescriptor({
            entityType,
            entityId,
            reason: 'version_mismatch',
            serverRecord: serverRow,
            clientPayload,
            baseVersion,
            baseSnapshot,
            conflictingFields: overlappingFields.length ? overlappingFields : differsFromServer
        })
    };
}

/**
 * Helper to validate and normalize preference payloads consistently across platforms.
 */
export function sanitizePreferencesPatch(payload = {}) {
    const out = {};
    if (Object.hasOwn(payload, 'theme_mode')) {
        const mode = String(payload.theme_mode || '').trim().toLowerCase();
        if (!['system', 'light', 'dark'].includes(mode)) {
            throw new Error('theme_mode must be system, light, or dark.');
        }
        out.theme_mode = mode;
    }
    if (Object.hasOwn(payload, 'language')) {
        const raw = String(payload.language || '').trim().toLowerCase();
        const normalized = raw.startsWith('en') ? 'en' : raw.startsWith('zh') ? 'zh' : '';
        if (!normalized) {
            throw new Error('language must be zh or en.');
        }
        out.language = normalized;
    }
    if (Object.hasOwn(payload, 'accent_color')) {
        const accent = String(payload.accent_color || '').trim().toLowerCase();
        if (!['blue', 'violet', 'green', 'amber'].includes(accent)) {
            throw new Error('accent_color must be blue, violet, green, or amber.');
        }
        out.accent_color = accent;
    }
    if (Object.hasOwn(payload, 'layout_density')) {
        const density = String(payload.layout_density || '').trim().toLowerCase();
        if (!['compact', 'standard', 'spacious'].includes(density)) {
            throw new Error('layout_density must be compact, standard, or spacious.');
        }
        out.layout_density = density;
    }
    if (Object.hasOwn(payload, 'ai_reasoning_depth')) {
        const depth = String(payload.ai_reasoning_depth || '').trim().toLowerCase();
        if (!['fast', 'balanced', 'deep', 'max'].includes(depth)) {
            throw new Error('ai_reasoning_depth must be fast, balanced, deep, or max.');
        }
        out.ai_reasoning_depth = depth;
    }
    if (Object.hasOwn(payload, 'execution_policy')) {
        const policy = String(payload.execution_policy || '').trim().toLowerCase();
        if (!['manual', 'medium', 'full'].includes(policy)) {
            throw new Error('execution_policy must be manual, medium, or full.');
        }
        out.execution_policy = policy;
    }
    if (Object.hasOwn(payload, 'overview_widgets')) {
        if (!Array.isArray(payload.overview_widgets) || payload.overview_widgets.length > 20) {
            throw new Error('overview_widgets must be an array.');
        }
        out.overview_widgets = payload.overview_widgets
            .filter((item) => item && typeof item.id === 'string')
            .map((item) => ({
                id: String(item.id).slice(0, 48),
                isEnabled: Boolean(item.isEnabled)
            }));
    }
    return out;
}
