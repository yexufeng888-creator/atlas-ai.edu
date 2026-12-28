import { analyzeNaturalInput, normalizeLocalState } from './logic.mjs';
import {
    CONFLICT_POLICIES,
    computeRequestHash,
    evaluateEntityMutation,
    makeConflictDescriptor,
    sanitizePreferencesPatch
} from './sync-engine.mjs';
import {
    EXTENDED_ENTITY_SPECS,
    VALID_MESSAGE_ROLES,
    buildExportBundle,
    extractMemoryExtensionFields,
    extractTaskExtensionCreateFields
} from './extended-entities.mjs';
import { V3_ENTITY_SPECS } from './v3-entities.mjs';

const ALL_ENTITY_SPECS = Object.freeze({ ...EXTENDED_ENTITY_SPECS, ...V3_ENTITY_SPECS });
import {
    buildInboxTriageProposals,
    buildServerBriefing,
    sanitizeAutomationRuleInput
} from './automations.mjs';
import {
    runReadOnlyConnectorQuery,
    sanitizeConnectorInput
} from './connectors.mjs';
import {
    BILLING_PLANS,
    BillingError,
    TIER_RANK,
    createExternalCheckout,
    dispatchNotificationEmail,
    executeMerchantRefund,
    expireRefundGraceIfNeeded,
    issueSiteGatePass,
    resolvePlanPricing,
    verifyAdminStepUpClaim,
    verifySiteGatePass,
    verifyStepUpOtpClaim,
    verifyStoreKitSignedTransaction,
    verifyTurnstileToken
} from './billing.mjs';
import {
    assertPatAuthorization,
    generatePersonalApiToken,
    makeShareSlug,
    normalizeShareInput,
    sanitizeScopes,
    sanitizeShareSlug,
    sha256Hex
} from './portal.mjs';
import {
    buildHostedChatPrompt,
    resolveDailyHostedQuota,
    runTavilyWebSearch,
    runUpstreamHostedChat,
    searchUserEntities,
    shouldAutoWebSearch,
    summarizeUsageAndAudit
} from './cloud-services.mjs';
import {
    clientFingerprintHash,
    enforceRateLimit,
    verifyAndConsumeTurnstile
} from './security.mjs';
import {
    MAX_AI_REPLIES_PER_TICKET,
    SUPPORT_STATUSES,
    filterMessagesForCaller,
    generateSupportTicketId,
    generateTicketAccessToken,
    isSupportStaff,
    notifyRefundDecisionEmail,
    notifySupportTeamEmail,
    runSupportAiDraft,
    runSupportAiReply,
    runSupportAssistantQuickAnswer,
    validateTicketSubmission,
    verifyTicketAccess,
    withoutTicketSecret
} from './support.mjs';
import {
    REFUND_REASON_CODES,
    evaluateRefundRiskAndSuggestion,
    extractEdgeTelemetry,
    sanitizeDeviceHash,
    sanitizeTelemetryForAdmin
} from './refund-risk.mjs';
import {
    USER_OWNED_TABLES_DELETE_ORDER,
    dispatchLiveActivityApnsPush,
    issueVectisSessionToken,
    sanitizeBotInboundEvent
} from './account-and-relay.mjs';

export class APIError extends Error {
    constructor(status, message, details = null) {
        super(message);
        this.status = status;
        this.details = details;
    }
}

export const VALID_MEMORY_CATEGORIES = new Set(['personal', 'preferences', 'work', 'relationships']);
export const VALID_TASK_STATUSES = new Set(['todo', 'in_progress', 'done']);
export const VALID_TASK_PRIORITIES = new Set(['high', 'medium', 'low']);
export const VALID_PROJECT_STATUSES = new Set(['active', 'archived']);
export const VALID_ACTION_TYPES = new Set(['create_task', 'create_memory']);
export const VALID_ACTION_STATUSES = new Set(['pending', 'executed', 'deferred']);
export const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;
export const SAFE_IDEMPOTENCY_KEY = /^[A-Za-z0-9_.:-]{8,128}$/;

export function validId(value, label = 'id') {
    if (typeof value !== 'string' || !SAFE_ID.test(value)) {
        throw new APIError(400, `${label} is invalid.`);
    }
    return value;
}

export function makeId(prefix, cryptoObj = globalThis.crypto) {
    return `${prefix}-${cryptoObj.randomUUID().replaceAll('-', '').slice(0, 10)}`;
}

export function text(value, label, maxLength, fallback = '') {
    if (value == null) return fallback;
    if (typeof value !== 'string') throw new APIError(400, `${label} must be a string.`);
    const result = value.trim();
    if (result.length > maxLength) throw new APIError(400, `${label} is too long.`);
    return result;
}

export function objectPayload(value, label = 'payload') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new APIError(400, `${label} must be an object.`);
    }
    return value;
}

export function isoDate(value) {
    if (typeof value === 'string' && Number.isFinite(Date.parse(value))) {
        return new Date(value).toISOString();
    }
    return new Date().toISOString();
}

export function sanitizeTags(value, maxCount = 8) {
    if (value == null) return [];
    if (!Array.isArray(value)) throw new APIError(400, 'tags must be an array.');
    return value
        .map((tag) => String(tag).trim().slice(0, 32))
        .filter(Boolean)
        .slice(0, maxCount);
}

export function validEntityId(value, prefix) {
    if (value == null || value === '') return makeId(prefix);
    return validId(value);
}

export function sanitizeDeviceId(value, fallback = 'web') {
    if (typeof value !== 'string' || !value.trim()) return fallback;
    return value.trim().replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 64) || fallback;
}

export function optionalIdempotencyKey(payload, headers) {
    const raw = payload?.idempotency_key ??
        headers?.get?.('Idempotency-Key') ??
        headers?.['idempotency-key'] ??
        null;
    if (raw == null || raw === '') return null;
    if (typeof raw !== 'string' || !SAFE_IDEMPOTENCY_KEY.test(raw)) {
        throw new APIError(400, 'idempotency_key is invalid.');
    }
    return raw;
}

export function optionalBaseVersion(payload) {
    if (payload?.base_version == null) return null;
    const num = Number(payload.base_version);
    if (!Number.isInteger(num) || num < 0) {
        throw new APIError(400, 'base_version must be a non-negative integer.');
    }
    return num;
}

export function withoutUserId(row) {
    if (!row || typeof row !== 'object') return row;
    const { user_id: _userId, _user_id: _legacyMarker, last_idempotency_key: _idem, ...result } = row;
    return result;
}

export function sortTasks(rows) {
    const order = { in_progress: 0, todo: 1, done: 2 };
    return [...rows].sort((a, b) =>
        (order[a.status] ?? 3) - (order[b.status] ?? 3) ||
        String(b.updated_at).localeCompare(String(a.updated_at))
    );
}

export function sortActions(rows) {
    const order = { pending: 0, executed: 1, deferred: 2 };
    return [...rows].sort((a, b) =>
        (order[a.status] ?? 3) - (order[b.status] ?? 3) ||
        String(b.updated_at).localeCompare(String(a.updated_at))
    );
}

export function defaultPreferences(_userId) {
    return {
        theme_mode: 'system',
        language: 'zh',
        accent_color: 'blue',
        layout_density: 'standard',
        ai_reasoning_depth: 'balanced',
        execution_policy: 'medium',
        overview_widgets: [],
        field_timestamps: {},
        version: 0,
        sync_seq: 0,
        updated_by_device: 'server',
        updated_at: null
    };
}

function buildSummary({ memories, projects, tasks, inbox, actions, habits = [], focusSessions = [], documents = [] }) {
    const activeMemories = memories.filter((m) => !m.deleted_at);
    const activeProjects = projects.filter((p) => !p.deleted_at && p.status !== 'archived');
    const activeTasks = tasks.filter((t) => !t.deleted_at);
    const activeInbox = inbox.filter((i) => !i.deleted_at);
    const activeActions = actions.filter((a) => !a.deleted_at);
    const activeHabits = habits.filter((h) => !h.deleted_at && !h.archived_at);
    const activeDocs = documents.filter((d) => !d.deleted_at);
    const focusMinutesTotal = focusSessions
        .filter((s) => !s.deleted_at)
        .reduce((acc, s) => acc + (Number(s.duration_minutes) || 0), 0);
    return {
        total_memories: activeMemories.length,
        total_projects: activeProjects.length,
        active_tasks: activeTasks.filter((task) => task.status !== 'done').length,
        completed_tasks: activeTasks.filter((task) => task.status === 'done').length,
        pending_inbox: activeInbox.filter((item) => item.status === 'pending').length,
        pending_actions: activeActions.filter((action) => action.status === 'pending').length,
        total_habits: activeHabits.length,
        total_documents: activeDocs.length,
        focus_minutes_total: focusMinutesTotal
    };
}

export function createAuthoritativeHandler(db, runtimeDeps = {}) {
    const getEnv = typeof runtimeDeps.getEnv === 'function'
        ? runtimeDeps.getEnv
        : ((name) => globalThis.Deno?.env?.get?.(name) || '');
    const fetchFn = typeof runtimeDeps.fetchFn === 'function'
        ? runtimeDeps.fetchFn
        : globalThis.fetch;
    async function executeIdempotent({
        userId,
        idempotencyKey,
        entityType,
        entityId,
        operation,
        requestPayload,
        handler
    }) {
        if (!idempotencyKey) {
            const result = await handler();
            return { ...result, idempotentReplay: false };
        }
        const requestHash = await computeRequestHash({
            entityType,
            entityId,
            operation,
            payload: requestPayload
        });
        const existingOp = await db.findSyncOperation(userId, idempotencyKey);
        if (existingOp) {
            if (existingOp.request_hash !== requestHash) {
                throw new APIError(422, 'Idempotency key reused with a different request payload.');
            }
            return {
                status: existingOp.response_status,
                body: existingOp.response_body,
                idempotentReplay: true
            };
        }

        const result = await handler();
        if (result.status >= 200 && result.status < 300) {
            await db.recordSyncOperation({
                user_id: userId,
                idempotency_key: idempotencyKey,
                entity_type: entityType,
                entity_id: entityId,
                operation,
                request_hash: requestHash,
                response_status: result.status,
                response_body: result.body
            });
        }
        return { ...result, idempotentReplay: false };
    }

    async function listOptionalRows(table, userId, options) {
        try {
            return await db.listRows(table, userId, options);
        } catch {
            return [];
        }
    }

    async function listOptionalChanges(table, userId, sinceSeq, limit) {
        try {
            return await db.listChangesSince(table, userId, sinceSeq, limit);
        } catch {
            return [];
        }
    }

    async function getState(userId) {
        const [
            memories, projects, tasks, inbox, actions,
            habits, focusSessions, documents, trips, threads,
            horizonGoals, horizonBranches, horizonRuns,
            fabricRecords, fabricSnapshots, studioArtifacts,
            prefsRow, imports, cursorSeq
        ] = await Promise.all([
            db.listRows('atlas_memories', userId, { activeOnly: true, order: 'updated_at.desc' }),
            db.listRows('atlas_projects', userId, { activeOnly: true, order: 'updated_at.desc' }),
            db.listRows('atlas_tasks', userId, { activeOnly: true, order: 'updated_at.desc' }),
            db.listRows('atlas_inbox_items', userId, { activeOnly: true, order: 'created_at.desc' }),
            db.listRows('atlas_agent_actions', userId, { activeOnly: true, order: 'updated_at.desc' }),
            listOptionalRows('atlas_habits', userId, { activeOnly: true, order: 'updated_at.desc' }),
            listOptionalRows('atlas_focus_sessions', userId, { activeOnly: true, order: 'completed_at.desc' }),
            listOptionalRows('atlas_documents', userId, { activeOnly: true, order: 'updated_at.desc' }),
            listOptionalRows('atlas_trips', userId, { activeOnly: true, order: 'updated_at.desc' }),
            listOptionalRows('atlas_conversation_threads', userId, { activeOnly: true, order: 'updated_at.desc' }),
            listOptionalRows('atlas_horizon_goals', userId, { activeOnly: true, order: 'updated_at.desc' }),
            listOptionalRows('atlas_horizon_branches', userId, { activeOnly: true, order: 'updated_at.desc' }),
            listOptionalRows('atlas_horizon_runs', userId, { activeOnly: true, order: 'updated_at.desc' }),
            listOptionalRows('atlas_fabric_records', userId, { activeOnly: true, order: 'updated_at.desc' }),
            listOptionalRows('atlas_fabric_snapshots', userId, { activeOnly: true, order: 'updated_at.desc' }),
            listOptionalRows('atlas_studio_artifacts', userId, { activeOnly: true, order: 'updated_at.desc' }),
            db.findPreferences(userId),
            db.isStateInitialized(userId),
            db.getCursorSeq(userId)
        ]);
        const cleanMemories = memories.map(withoutUserId);
        const cleanProjects = projects.map(withoutUserId);
        const cleanTasks = sortTasks(tasks).map(withoutUserId);
        const cleanInbox = inbox.map(withoutUserId);
        const cleanActions = sortActions(actions).map(withoutUserId);
        const cleanHabits = habits.map(withoutUserId);
        const cleanFocus = focusSessions.map(withoutUserId);
        const cleanDocs = documents.map(withoutUserId);
        const cleanTrips = trips.map(withoutUserId);
        const cleanThreads = threads.map(withoutUserId);
        const cleanHorizonGoals = horizonGoals.map(withoutUserId);
        const cleanHorizonBranches = horizonBranches.map(withoutUserId);
        const cleanHorizonRuns = horizonRuns.map(withoutUserId);
        const cleanFabricRecords = fabricRecords.map(withoutUserId);
        const cleanFabricSnapshots = fabricSnapshots.map(withoutUserId);
        const cleanStudioArtifacts = studioArtifacts.map(withoutUserId);
        const cleanPrefs = prefsRow ? withoutUserId(prefsRow) : withoutUserId(defaultPreferences(userId));
        return {
            initialized: Boolean(imports),
            sync_seq: cursorSeq,
            server_time: new Date().toISOString(),
            memories: cleanMemories,
            projects: cleanProjects,
            tasks: cleanTasks,
            inbox: cleanInbox,
            agent_actions: cleanActions,
            habits: cleanHabits,
            focus_sessions: cleanFocus,
            documents: cleanDocs,
            trips: cleanTrips,
            threads: cleanThreads,
            horizon_goals: cleanHorizonGoals,
            horizon_branches: cleanHorizonBranches,
            horizon_runs: cleanHorizonRuns,
            fabric_records: cleanFabricRecords,
            fabric_snapshots: cleanFabricSnapshots,
            studio_artifacts: cleanStudioArtifacts,
            preferences: cleanPrefs,
            summary: buildSummary({
                memories: cleanMemories,
                projects: cleanProjects,
                tasks: cleanTasks,
                inbox: cleanInbox,
                actions: cleanActions,
                habits: cleanHabits,
                focusSessions: cleanFocus,
                documents: cleanDocs
            })
        };
    }

    async function getSyncChanges(userId, query) {
        const sinceSeq = Math.max(0, Number.parseInt(query.get('since_seq') || '0', 10) || 0);
        const limit = Math.min(500, Math.max(1, Number.parseInt(query.get('limit') || '200', 10) || 200));

        const [
            memories, projects, tasks, inbox, actions,
            habits, focusSessions, documents, trips, threads, messages,
            horizonGoals, horizonBranches, horizonRuns,
            fabricRecords, fabricSnapshots, studioArtifacts,
            prefsRow, initialized, latestSeq
        ] = await Promise.all([
            db.listChangesSince('atlas_memories', userId, sinceSeq, limit + 1),
            db.listChangesSince('atlas_projects', userId, sinceSeq, limit + 1),
            db.listChangesSince('atlas_tasks', userId, sinceSeq, limit + 1),
            db.listChangesSince('atlas_inbox_items', userId, sinceSeq, limit + 1),
            db.listChangesSince('atlas_agent_actions', userId, sinceSeq, limit + 1),
            listOptionalChanges('atlas_habits', userId, sinceSeq, limit + 1),
            listOptionalChanges('atlas_focus_sessions', userId, sinceSeq, limit + 1),
            listOptionalChanges('atlas_documents', userId, sinceSeq, limit + 1),
            listOptionalChanges('atlas_trips', userId, sinceSeq, limit + 1),
            listOptionalChanges('atlas_conversation_threads', userId, sinceSeq, limit + 1),
            listOptionalChanges('atlas_conversation_messages', userId, sinceSeq, limit + 1),
            listOptionalChanges('atlas_horizon_goals', userId, sinceSeq, limit + 1),
            listOptionalChanges('atlas_horizon_branches', userId, sinceSeq, limit + 1),
            listOptionalChanges('atlas_horizon_runs', userId, sinceSeq, limit + 1),
            listOptionalChanges('atlas_fabric_records', userId, sinceSeq, limit + 1),
            listOptionalChanges('atlas_fabric_snapshots', userId, sinceSeq, limit + 1),
            listOptionalChanges('atlas_studio_artifacts', userId, sinceSeq, limit + 1),
            db.findPreferences(userId),
            db.isStateInitialized(userId),
            db.getCursorSeq(userId)
        ]);

        const tagged = [];
        for (const row of memories) tagged.push({ type: 'memory', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of projects) tagged.push({ type: 'project', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of tasks) tagged.push({ type: 'task', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of inbox) tagged.push({ type: 'inbox', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of actions) tagged.push({ type: 'agent_action', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of habits) tagged.push({ type: 'habit', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of focusSessions) tagged.push({ type: 'focus_session', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of documents) tagged.push({ type: 'document', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of trips) tagged.push({ type: 'trip', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of threads) tagged.push({ type: 'thread', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of messages) tagged.push({ type: 'message', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of horizonGoals) tagged.push({ type: 'horizon_goal', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of horizonBranches) tagged.push({ type: 'horizon_branch', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of horizonRuns) tagged.push({ type: 'horizon_run', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of fabricRecords) tagged.push({ type: 'fabric_record', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of fabricSnapshots) tagged.push({ type: 'fabric_snapshot', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        for (const row of studioArtifacts) tagged.push({ type: 'studio_artifact', seq: Number(row.sync_seq || 0), row: withoutUserId(row) });
        if (prefsRow && Number(prefsRow.sync_seq || 0) > sinceSeq) {
            tagged.push({ type: 'preferences', seq: Number(prefsRow.sync_seq || 0), row: withoutUserId(prefsRow) });
        }

        tagged.sort((a, b) => a.seq - b.seq);
        const hasMore = tagged.length > limit;
        const pageItems = hasMore ? tagged.slice(0, limit) : tagged;

        const out = {
            memories: [],
            projects: [],
            tasks: [],
            inbox: [],
            agent_actions: [],
            habits: [],
            focus_sessions: [],
            documents: [],
            trips: [],
            threads: [],
            messages: [],
            horizon_goals: [],
            horizon_branches: [],
            horizon_runs: [],
            fabric_records: [],
            fabric_snapshots: [],
            studio_artifacts: [],
            preferences: null
        };
        for (const entry of pageItems) {
            if (entry.type === 'memory') out.memories.push(entry.row);
            else if (entry.type === 'project') out.projects.push(entry.row);
            else if (entry.type === 'task') out.tasks.push(entry.row);
            else if (entry.type === 'inbox') out.inbox.push(entry.row);
            else if (entry.type === 'agent_action') out.agent_actions.push(entry.row);
            else if (entry.type === 'habit') out.habits.push(entry.row);
            else if (entry.type === 'focus_session') out.focus_sessions.push(entry.row);
            else if (entry.type === 'document') out.documents.push(entry.row);
            else if (entry.type === 'trip') out.trips.push(entry.row);
            else if (entry.type === 'thread') out.threads.push(entry.row);
            else if (entry.type === 'message') out.messages.push(entry.row);
            else if (entry.type === 'horizon_goal') out.horizon_goals.push(entry.row);
            else if (entry.type === 'horizon_branch') out.horizon_branches.push(entry.row);
            else if (entry.type === 'horizon_run') out.horizon_runs.push(entry.row);
            else if (entry.type === 'fabric_record') out.fabric_records.push(entry.row);
            else if (entry.type === 'fabric_snapshot') out.fabric_snapshots.push(entry.row);
            else if (entry.type === 'studio_artifact') out.studio_artifacts.push(entry.row);
            else if (entry.type === 'preferences') out.preferences = entry.row;
        }

        const pageMaxSeq = pageItems.length ? pageItems[pageItems.length - 1].seq : sinceSeq;
        const cursorSeq = hasMore ? pageMaxSeq : Math.max(sinceSeq, latestSeq, pageMaxSeq);
        const fullState = await getState(userId);

        return {
            initialized,
            since_seq: sinceSeq,
            cursor_seq: cursorSeq,
            latest_seq: Math.max(latestSeq, cursorSeq),
            has_more: hasMore,
            server_time: new Date().toISOString(),
            changes: out,
            summary: fullState.summary
        };
    }

    async function importLocalState(userId, payload) {
        let state;
        try {
            state = normalizeLocalState(payload);
        } catch (error) {
            throw new APIError(400, error instanceof Error ? error.message : 'Invalid local state.');
        }
        const imported = await db.importLocalState(userId, state);
        if (imported !== true) {
            throw new APIError(409, 'Cloud state was already initialized; local import was not applied.');
        }
        return getState(userId);
    }

    // --- Task CRUD ---

    async function createTask(userId, payload, headers) {
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const taskId = validEntityId(payload.id, 'task');
        const title = text(payload.title, 'title', 200);
        if (!title) throw new APIError(400, 'title is required.');
        const status = text(payload.status || 'todo', 'status', 24);
        const priority = text(payload.priority || 'medium', 'priority', 24);
        if (!VALID_TASK_STATUSES.has(status) || !VALID_TASK_PRIORITIES.has(priority)) {
            throw new APIError(400, 'task status or priority is invalid.');
        }
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);
        const notes = text(payload.notes, 'notes', 800);
        const due_date = text(payload.due_date ?? '待排期', 'due_date', 64);
        const project = text(payload.project || '个人工作台', 'project', 64);
        const project_id = payload.project_id ? validId(payload.project_id, 'project_id') : null;
        const source = text(payload.source || 'manual', 'source', 32);
        const archived_at = payload.archived_at ? isoDate(payload.archived_at) : null;
        const extCreateFields = extractTaskExtensionCreateFields(payload, { APIError, isoDate, text });
        const clientBase = { title, notes, status, priority, due_date, project, project_id, archived_at, ...extCreateFields };

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: 'task',
            entityId: taskId,
            operation: 'create',
            requestPayload: {
                id: taskId,
                ...clientBase,
                source
            },
            handler: async () => {
                const existing = await db.findRow('atlas_tasks', userId, taskId);
                const evalResult = evaluateEntityMutation({
                    entityType: 'task',
                    entityId: taskId,
                    operation: 'create',
                    serverRow: existing,
                    clientPayload: clientBase,
                    idempotencyKey
                });
                if (evalResult.outcome === 'idempotent_replay') {
                    return {
                        status: 200,
                        body: { task: withoutUserId(evalResult.record), idempotent_replay: true }
                    };
                }
                if (evalResult.outcome === 'conflict') {
                    throw new APIError(409, 'Task creation conflicts with an existing record.', {
                        conflict: {
                            ...evalResult.conflict,
                            server_record: withoutUserId(evalResult.conflict.server_record)
                        }
                    });
                }

                const now = new Date().toISOString();
                const created = await db.insertRow('atlas_tasks', {
                    user_id: userId,
                    id: taskId,
                    title,
                    notes,
                    status,
                    priority,
                    due_date,
                    project,
                    project_id,
                    source,
                    archived_at,
                    ...extCreateFields,
                    version: 1,
                    deleted_at: null,
                    updated_by_device: deviceId,
                    last_idempotency_key: idempotencyKey,
                    created_at: isoDate(payload.created_at),
                    updated_at: now
                });
                return { status: 201, body: { task: withoutUserId(created) } };
            }
        });
    }

    async function updateTask(userId, taskId, payload, headers) {
        validId(taskId, 'taskId');
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const baseVersion = optionalBaseVersion(payload);
        const baseSnapshot = payload.base_snapshot == null ? null : objectPayload(payload.base_snapshot, 'base_snapshot');
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);

        const patchInput = {};
        for (const field of ['title', 'notes', 'due_date', 'project', 'source']) {
            if (Object.hasOwn(payload, field)) {
                const maxLength = { title: 200, notes: 800, due_date: 64, project: 64, source: 32 }[field];
                const value = text(payload[field], field, maxLength);
                if (field === 'title' && !value) throw new APIError(400, 'title cannot be empty.');
                patchInput[field] = value;
            }
        }
        if (Object.hasOwn(payload, 'project_id')) {
            patchInput.project_id = payload.project_id == null ? null : validId(payload.project_id, 'project_id');
        }
        if (Object.hasOwn(payload, 'archived_at')) {
            patchInput.archived_at = payload.archived_at == null ? null : isoDate(payload.archived_at);
        }
        if (Object.hasOwn(payload, 'status')) {
            const status = text(payload.status, 'status', 24);
            if (!VALID_TASK_STATUSES.has(status)) throw new APIError(400, 'task status is invalid.');
            patchInput.status = status;
        }
        if (Object.hasOwn(payload, 'priority')) {
            const priority = text(payload.priority, 'priority', 24);
            if (!VALID_TASK_PRIORITIES.has(priority)) throw new APIError(400, 'task priority is invalid.');
            patchInput.priority = priority;
        }
        Object.assign(patchInput, extractTaskExtensionCreateFields(payload, { APIError, isoDate, text }));
        if (!Object.keys(patchInput).length) {
            throw new APIError(400, 'No supported task fields were provided.');
        }

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: 'task',
            entityId: taskId,
            operation: 'update',
            requestPayload: { taskId, baseVersion, patchInput },
            handler: async () => {
                const current = await db.findRow('atlas_tasks', userId, taskId);
                const evalResult = evaluateEntityMutation({
                    entityType: 'task',
                    entityId: taskId,
                    operation: 'update',
                    serverRow: current,
                    clientPayload: patchInput,
                    baseVersion,
                    baseSnapshot
                });
                if (evalResult.outcome === 'not_found') {
                    throw new APIError(404, 'Task not found.');
                }
                if (evalResult.outcome === 'converged') {
                    return { status: 200, body: { task: withoutUserId(evalResult.record), converged: true } };
                }
                if (evalResult.outcome === 'conflict') {
                    throw new APIError(409, 'Task update conflicts with a newer server edit.', {
                        conflict: {
                            ...evalResult.conflict,
                            server_record: withoutUserId(evalResult.conflict.server_record)
                        }
                    });
                }
                const saved = await db.updateRowWithVersion(
                    'atlas_tasks',
                    userId,
                    taskId,
                    current.version,
                    {
                        ...evalResult.patch,
                        updated_by_device: deviceId,
                        last_idempotency_key: idempotencyKey
                    }
                );
                if (!saved) {
                    const latest = await db.findRow('atlas_tasks', userId, taskId);
                    throw new APIError(409, 'Task was concurrently updated on the server.', {
                        conflict: makeConflictDescriptor({
                            entityType: 'task',
                            entityId: taskId,
                            reason: latest?.deleted_at ? 'edit_vs_delete' : 'version_mismatch',
                            serverRecord: withoutUserId(latest),
                            clientPayload: patchInput,
                            baseVersion,
                            baseSnapshot,
                            conflictingFields: Object.keys(patchInput)
                        })
                    });
                }
                return {
                    status: 200,
                    body: {
                        task: withoutUserId(saved),
                        merged: evalResult.outcome === 'merged',
                        merged_fields: evalResult.mergedFields || []
                    }
                };
            }
        });
    }

    async function deleteTask(userId, taskId, payload = {}, headers) {
        return softDeleteEntity(userId, 'atlas_tasks', 'task', taskId, payload, headers);
    }

    // --- Project CRUD ---

    async function createProject(userId, payload, headers) {
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const projectId = validEntityId(payload.id, 'proj');
        const name = text(payload.name, 'name', 64);
        if (!name) throw new APIError(400, 'name is required.');
        const description = text(payload.description, 'description', 400);
        const color_hex = text(payload.color_hex || '#0A84FF', 'color_hex', 16);
        const status = text(payload.status || 'active', 'status', 24);
        if (!VALID_PROJECT_STATUSES.has(status)) throw new APIError(400, 'project status is invalid.');
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: 'project',
            entityId: projectId,
            operation: 'create',
            requestPayload: { id: projectId, name, description, color_hex, status },
            handler: async () => {
                const existing = await db.findRow('atlas_projects', userId, projectId);
                if (existing && idempotencyKey && existing.last_idempotency_key === idempotencyKey) {
                    return {
                        status: 200,
                        body: { project: withoutUserId(existing), idempotent_replay: true }
                    };
                }
                if (existing) {
                    const evalResult = evaluateEntityMutation({
                        entityType: 'project',
                        entityId: projectId,
                        operation: 'create',
                        serverRow: existing,
                        clientPayload: { name, description, color_hex, status },
                        idempotencyKey
                    });
                    if (evalResult.outcome === 'idempotent_replay') {
                        return { status: 200, body: { project: withoutUserId(evalResult.record), idempotent_replay: true } };
                    }
                    throw new APIError(409, 'Project ID conflicts with an existing project.', {
                        conflict: {
                            ...evalResult.conflict,
                            server_record: withoutUserId(evalResult.conflict.server_record)
                        }
                    });
                }

                // Check active project with same case-insensitive name
                const activeProjects = await db.listRows('atlas_projects', userId, { activeOnly: true });
                const colliding = activeProjects.find(
                    (p) => p.name.trim().toLowerCase() === name.toLowerCase() && p.id !== projectId
                );
                if (colliding) {
                    throw new APIError(409, `Project "${name}" already exists on server.`, {
                        conflict: makeConflictDescriptor({
                            entityType: 'project',
                            entityId: colliding.id,
                            reason: 'duplicate_name',
                            serverRecord: withoutUserId(colliding),
                            clientPayload: { id: projectId, name, description, color_hex, status },
                            baseVersion: 0,
                            conflictingFields: ['name']
                        })
                    });
                }

                const now = new Date().toISOString();
                const created = await db.insertRow('atlas_projects', {
                    user_id: userId,
                    id: projectId,
                    name,
                    description,
                    color_hex,
                    status,
                    version: 1,
                    deleted_at: null,
                    updated_by_device: deviceId,
                    last_idempotency_key: idempotencyKey,
                    created_at: isoDate(payload.created_at),
                    updated_at: now
                });
                return { status: 201, body: { project: withoutUserId(created) } };
            }
        });
    }

    async function updateProject(userId, projectId, payload, headers) {
        validId(projectId, 'projectId');
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const baseVersion = optionalBaseVersion(payload);
        const baseSnapshot = payload.base_snapshot == null ? null : objectPayload(payload.base_snapshot, 'base_snapshot');
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);

        const patchInput = {};
        if (Object.hasOwn(payload, 'name')) {
            const name = text(payload.name, 'name', 64);
            if (!name) throw new APIError(400, 'name cannot be empty.');
            patchInput.name = name;
        }
        if (Object.hasOwn(payload, 'description')) {
            patchInput.description = text(payload.description, 'description', 400);
        }
        if (Object.hasOwn(payload, 'color_hex')) {
            patchInput.color_hex = text(payload.color_hex, 'color_hex', 16);
        }
        if (Object.hasOwn(payload, 'status')) {
            const status = text(payload.status, 'status', 24);
            if (!VALID_PROJECT_STATUSES.has(status)) throw new APIError(400, 'project status is invalid.');
            patchInput.status = status;
        }
        if (!Object.keys(patchInput).length) {
            throw new APIError(400, 'No supported project fields were provided.');
        }

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: 'project',
            entityId: projectId,
            operation: patchInput.name ? 'rename' : 'update',
            requestPayload: { projectId, baseVersion, patchInput },
            handler: async () => {
                const current = await db.findRow('atlas_projects', userId, projectId);
                const evalResult = evaluateEntityMutation({
                    entityType: 'project',
                    entityId: projectId,
                    operation: 'update',
                    serverRow: current,
                    clientPayload: patchInput,
                    baseVersion,
                    baseSnapshot
                });
                if (evalResult.outcome === 'not_found') throw new APIError(404, 'Project not found.');
                if (evalResult.outcome === 'converged') {
                    return { status: 200, body: { project: withoutUserId(evalResult.record), converged: true } };
                }
                if (evalResult.outcome === 'conflict') {
                    throw new APIError(409, 'Project update conflicts with a newer server edit.', {
                        conflict: {
                            ...evalResult.conflict,
                            server_record: withoutUserId(evalResult.conflict.server_record)
                        }
                    });
                }

                if (evalResult.patch.name) {
                    const activeProjects = await db.listRows('atlas_projects', userId, { activeOnly: true });
                    const colliding = activeProjects.find(
                        (p) => p.id !== projectId && p.name.trim().toLowerCase() === evalResult.patch.name.toLowerCase()
                    );
                    if (colliding) {
                        throw new APIError(409, `Another project named "${evalResult.patch.name}" already exists.`, {
                            conflict: makeConflictDescriptor({
                                entityType: 'project',
                                entityId: projectId,
                                reason: 'duplicate_name',
                                serverRecord: withoutUserId(current),
                                clientPayload: patchInput,
                                baseVersion,
                                baseSnapshot,
                                conflictingFields: ['name']
                            })
                        });
                    }
                }

                const oldName = current.name;
                const saved = await db.updateRowWithVersion(
                    'atlas_projects',
                    userId,
                    projectId,
                    current.version,
                    {
                        ...evalResult.patch,
                        updated_by_device: deviceId,
                        last_idempotency_key: idempotencyKey
                    }
                );
                if (!saved) {
                    const latest = await db.findRow('atlas_projects', userId, projectId);
                    throw new APIError(409, 'Project was concurrently updated on the server.', {
                        conflict: makeConflictDescriptor({
                            entityType: 'project',
                            entityId: projectId,
                            reason: 'project_rename_conflict',
                            serverRecord: withoutUserId(latest),
                            clientPayload: patchInput,
                            baseVersion,
                            baseSnapshot,
                            conflictingFields: Object.keys(patchInput)
                        })
                    });
                }

                // Cascade rename to active tasks linked to project_id or old project name
                const cascadedTasks = [];
                if (evalResult.patch.name && evalResult.patch.name !== oldName) {
                    const activeTasks = await db.listRows('atlas_tasks', userId, { activeOnly: true });
                    for (const task of activeTasks) {
                        if (task.project_id === projectId || task.project === oldName) {
                            const updatedTask = await db.updateRowWithVersion('atlas_tasks', userId, task.id, task.version, {
                                project: evalResult.patch.name,
                                project_id: projectId,
                                version: Number(task.version) + 1,
                                updated_at: new Date().toISOString(),
                                updated_by_device: deviceId
                            });
                            if (updatedTask) cascadedTasks.push(withoutUserId(updatedTask));
                        }
                    }
                }

                return {
                    status: 200,
                    body: {
                        project: withoutUserId(saved),
                        cascaded_tasks: cascadedTasks,
                        merged: evalResult.outcome === 'merged'
                    }
                };
            }
        });
    }

    async function deleteProject(userId, projectId, payload = {}, headers) {
        const result = await softDeleteEntity(userId, 'atlas_projects', 'project', projectId, payload, headers);
        if (result.status === 200 && result.body?.deleted) {
            const activeTasks = await db.listRows('atlas_tasks', userId, { activeOnly: true });
            const now = new Date().toISOString();
            for (const task of activeTasks) {
                if (task.project_id === projectId) {
                    await db.updateRowWithVersion('atlas_tasks', userId, task.id, task.version, {
                        project_id: null,
                        version: Number(task.version) + 1,
                        updated_at: now,
                        updated_by_device: sanitizeDeviceId(payload.device_id)
                    });
                }
            }
        }
        return result;
    }

    // --- Memory CRUD ---

    async function createMemory(userId, payload, headers) {
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const memoryId = validEntityId(payload.id, 'mem');
        const category = text(payload.category || 'personal', 'category', 32).toLowerCase();
        if (!VALID_MEMORY_CATEGORIES.has(category)) {
            throw new APIError(400, 'category must be personal, preferences, work, or relationships.');
        }
        const title = text(payload.title, 'title', 160);
        const content = text(payload.content || title, 'content', 1000);
        if (!title || !content) throw new APIError(400, 'title and content are required.');
        const confidence = payload.confidence == null ? 0.96 : Number(payload.confidence);
        if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
            throw new APIError(400, 'confidence must be between 0 and 1.');
        }
        const tags = sanitizeTags(payload.tags);
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);
        const memExtFields = extractMemoryExtensionFields(payload, { APIError });
        const clientBase = { category, title, content, tags, confidence, ...memExtFields };

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: 'memory',
            entityId: memoryId,
            operation: 'create',
            requestPayload: { id: memoryId, ...clientBase },
            handler: async () => {
                const existing = await db.findRow('atlas_memories', userId, memoryId);
                if (existing) {
                    const evalResult = evaluateEntityMutation({
                        entityType: 'memory',
                        entityId: memoryId,
                        operation: 'create',
                        serverRow: existing,
                        clientPayload: clientBase,
                        idempotencyKey
                    });
                    if (evalResult.outcome === 'idempotent_replay') {
                        return { status: 200, body: { memory: withoutUserId(evalResult.record), idempotent_replay: true } };
                    }
                    throw new APIError(409, 'Memory ID conflicts with an existing record.', {
                        conflict: {
                            ...evalResult.conflict,
                            server_record: withoutUserId(evalResult.conflict.server_record)
                        }
                    });
                }

                const now = new Date().toISOString();
                const created = await db.insertRow('atlas_memories', {
                    user_id: userId,
                    id: memoryId,
                    category,
                    title,
                    content,
                    tags,
                    confidence,
                    ...memExtFields,
                    version: 1,
                    deleted_at: null,
                    updated_by_device: deviceId,
                    last_idempotency_key: idempotencyKey,
                    created_at: isoDate(payload.created_at),
                    updated_at: now
                });
                return { status: 201, body: { memory: withoutUserId(created) } };
            }
        });
    }

    async function updateMemory(userId, memoryId, payload, headers) {
        validId(memoryId, 'memoryId');
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const baseVersion = optionalBaseVersion(payload);
        const baseSnapshot = payload.base_snapshot == null ? null : objectPayload(payload.base_snapshot, 'base_snapshot');
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);

        const patchInput = {};
        if (Object.hasOwn(payload, 'category')) {
            const category = text(payload.category, 'category', 32).toLowerCase();
            if (!VALID_MEMORY_CATEGORIES.has(category)) {
                throw new APIError(400, 'category must be personal, preferences, work, or relationships.');
            }
            patchInput.category = category;
        }
        if (Object.hasOwn(payload, 'title')) {
            const title = text(payload.title, 'title', 160);
            if (!title) throw new APIError(400, 'title cannot be empty.');
            patchInput.title = title;
        }
        if (Object.hasOwn(payload, 'content')) {
            const content = text(payload.content, 'content', 1000);
            if (!content) throw new APIError(400, 'content cannot be empty.');
            patchInput.content = content;
        }
        if (Object.hasOwn(payload, 'tags')) {
            patchInput.tags = sanitizeTags(payload.tags);
        }
        if (Object.hasOwn(payload, 'confidence')) {
            const confidence = Number(payload.confidence);
            if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
                throw new APIError(400, 'confidence must be between 0 and 1.');
            }
            patchInput.confidence = confidence;
        }
        Object.assign(patchInput, extractMemoryExtensionFields(payload, { APIError }));
        if (!Object.keys(patchInput).length) {
            throw new APIError(400, 'No supported memory fields were provided.');
        }

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: 'memory',
            entityId: memoryId,
            operation: 'update',
            requestPayload: { memoryId, baseVersion, patchInput },
            handler: async () => {
                const current = await db.findRow('atlas_memories', userId, memoryId);
                const evalResult = evaluateEntityMutation({
                    entityType: 'memory',
                    entityId: memoryId,
                    operation: 'update',
                    serverRow: current,
                    clientPayload: patchInput,
                    baseVersion,
                    baseSnapshot
                });
                if (evalResult.outcome === 'not_found') throw new APIError(404, 'Memory not found.');
                if (evalResult.outcome === 'converged') {
                    return { status: 200, body: { memory: withoutUserId(evalResult.record), converged: true } };
                }
                if (evalResult.outcome === 'conflict') {
                    throw new APIError(409, 'Memory update conflicts with a newer server edit.', {
                        conflict: {
                            ...evalResult.conflict,
                            server_record: withoutUserId(evalResult.conflict.server_record)
                        }
                    });
                }

                const saved = await db.updateRowWithVersion(
                    'atlas_memories',
                    userId,
                    memoryId,
                    current.version,
                    {
                        ...evalResult.patch,
                        updated_by_device: deviceId,
                        last_idempotency_key: idempotencyKey
                    }
                );
                if (!saved) {
                    const latest = await db.findRow('atlas_memories', userId, memoryId);
                    throw new APIError(409, 'Memory was concurrently updated on the server.', {
                        conflict: makeConflictDescriptor({
                            entityType: 'memory',
                            entityId: memoryId,
                            reason: 'memory_concurrent_edit',
                            serverRecord: withoutUserId(latest),
                            clientPayload: patchInput,
                            baseVersion,
                            baseSnapshot,
                            conflictingFields: Object.keys(patchInput)
                        })
                    });
                }
                return {
                    status: 200,
                    body: { memory: withoutUserId(saved), merged: evalResult.outcome === 'merged' }
                };
            }
        });
    }

    async function deleteMemory(userId, memoryId, payload = {}, headers) {
        return softDeleteEntity(userId, 'atlas_memories', 'memory', memoryId, payload, headers);
    }

    // --- User Preferences ---

    async function getPreferences(userId) {
        const prefsRow = await db.findPreferences(userId);
        return { preferences: prefsRow ? withoutUserId(prefsRow) : withoutUserId(defaultPreferences(userId)) };
    }

    async function updatePreferences(userId, payload, headers) {
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const baseVersion = optionalBaseVersion(payload);
        const baseSnapshot = payload.base_snapshot == null ? null : objectPayload(payload.base_snapshot, 'base_snapshot');
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);

        let patchInput;
        try {
            patchInput = sanitizePreferencesPatch(payload);
        } catch (error) {
            throw new APIError(400, error instanceof Error ? error.message : 'Invalid preferences payload.');
        }
        if (!Object.keys(patchInput).length) {
            throw new APIError(400, 'No supported preference fields were provided.');
        }

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: 'preferences',
            entityId: 'preferences',
            operation: 'update',
            requestPayload: { baseVersion, patchInput },
            handler: async () => {
                const current = await db.findPreferences(userId);
                const now = new Date().toISOString();
                if (!current) {
                    const timestamps = {};
                    for (const key of Object.keys(patchInput)) timestamps[key] = now;
                    const created = await db.upsertPreferences(userId, {
                        ...defaultPreferences(userId),
                        ...patchInput,
                        user_id: userId,
                        field_timestamps: timestamps,
                        version: 1,
                        updated_by_device: deviceId,
                        last_idempotency_key: idempotencyKey,
                        updated_at: now
                    });
                    return { status: 200, body: { preferences: withoutUserId(created) } };
                }

                const evalResult = evaluateEntityMutation({
                    entityType: 'preferences',
                    entityId: 'preferences',
                    operation: 'update',
                    serverRow: current,
                    clientPayload: patchInput,
                    baseVersion: baseVersion ?? 0,
                    baseSnapshot,
                    nowIso: now
                });
                if (evalResult.outcome === 'converged') {
                    return { status: 200, body: { preferences: withoutUserId(evalResult.record), converged: true } };
                }
                if (evalResult.outcome === 'conflict') {
                    throw new APIError(409, 'User preferences conflict with a newer server edit.', {
                        conflict: {
                            ...evalResult.conflict,
                            server_record: withoutUserId(evalResult.conflict.server_record)
                        }
                    });
                }

                const nextFieldTimestamps = { ...(current.field_timestamps || {}) };
                for (const key of Object.keys(evalResult.patch)) {
                    if (key !== 'version' && key !== 'updated_at' && key !== 'field_timestamps') {
                        nextFieldTimestamps[key] = now;
                    }
                }
                const saved = await db.updatePreferencesWithVersion(
                    userId,
                    current.version,
                    {
                        ...evalResult.patch,
                        field_timestamps: nextFieldTimestamps,
                        updated_by_device: deviceId,
                        last_idempotency_key: idempotencyKey
                    }
                );
                if (!saved) {
                    const latest = await db.findPreferences(userId);
                    throw new APIError(409, 'Preferences were concurrently updated on the server.', {
                        conflict: makeConflictDescriptor({
                            entityType: 'preferences',
                            entityId: 'preferences',
                            reason: 'preferences_concurrent_edit',
                            serverRecord: withoutUserId(latest),
                            clientPayload: patchInput,
                            baseVersion,
                            baseSnapshot,
                            conflictingFields: Object.keys(patchInput)
                        })
                    });
                }
                return {
                    status: 200,
                    body: {
                        preferences: withoutUserId(saved),
                        merged: evalResult.outcome === 'merged',
                        merged_fields: evalResult.mergedFields || []
                    }
                };
            }
        });
    }

    // --- Shared Tombstone Delete ---

    async function softDeleteEntity(userId, table, entityType, entityId, payload = {}, headers) {
        validId(entityId, `${entityType}Id`);
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const baseVersion = optionalBaseVersion(payload);
        const baseSnapshot = payload.base_snapshot == null ? null : objectPayload(payload.base_snapshot, 'base_snapshot');
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType,
            entityId,
            operation: 'delete',
            requestPayload: { entityType, entityId, baseVersion },
            handler: async () => {
                const current = await db.findRow(table, userId, entityId);
                const evalResult = evaluateEntityMutation({
                    entityType,
                    entityId,
                    operation: 'delete',
                    serverRow: current,
                    clientPayload: {},
                    baseVersion,
                    baseSnapshot
                });
                if (evalResult.outcome === 'not_found') {
                    throw new APIError(404, 'Item not found.');
                }
                if (evalResult.outcome === 'idempotent_replay') {
                    return {
                        status: 200,
                        body: { deleted: true, tombstone: withoutUserId(evalResult.record), idempotent_replay: true }
                    };
                }
                if (evalResult.outcome === 'conflict') {
                    throw new APIError(409, 'Delete conflicts with a newer edit on the server.', {
                        conflict: {
                            ...evalResult.conflict,
                            server_record: withoutUserId(evalResult.conflict.server_record)
                        }
                    });
                }

                const saved = await db.updateRowWithVersion(table, userId, entityId, current.version, {
                    ...evalResult.patch,
                    updated_by_device: deviceId,
                    last_idempotency_key: idempotencyKey
                });
                if (!saved) {
                    const latest = await db.findRow(table, userId, entityId);
                    throw new APIError(409, 'Item was concurrently modified before deletion.', {
                        conflict: makeConflictDescriptor({
                            entityType,
                            entityId,
                            reason: 'delete_vs_edit',
                            serverRecord: withoutUserId(latest),
                            clientPayload: {},
                            baseVersion,
                            baseSnapshot,
                            conflictingFields: ['deleted_at']
                        })
                    });
                }
                return { status: 200, body: { deleted: true, tombstone: withoutUserId(saved) } };
            }
        });
    }

    // --- Inbox & Agent Actions ---

    async function createInboxItem(userId, payload, headers) {
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const itemId = validEntityId(payload.id, 'inb');
        const itemText = text(payload.text, 'text', 240);
        if (!itemText) throw new APIError(400, 'text is required.');
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: 'inbox',
            entityId: itemId,
            operation: 'create',
            requestPayload: { id: itemId, text: itemText },
            handler: async () => {
                const existing = await db.findRow('atlas_inbox_items', userId, itemId);
                if (existing) {
                    const analysis = analyzeNaturalInput(existing.text);
                    return { status: 200, body: { item: { ...withoutUserId(existing), analysis }, idempotent_replay: true } };
                }
                const analysis = analyzeNaturalInput(itemText);
                const now = new Date().toISOString();
                const item = await db.insertRow('atlas_inbox_items', {
                    user_id: userId,
                    id: itemId,
                    text: itemText,
                    parsed_type: analysis.intent,
                    status: 'pending',
                    version: 1,
                    deleted_at: null,
                    updated_by_device: deviceId,
                    last_idempotency_key: idempotencyKey,
                    created_at: isoDate(payload.created_at),
                    updated_at: now
                });
                return { status: 201, body: { item: { ...withoutUserId(item), analysis } } };
            }
        });
    }

    async function promoteInboxItem(userId, itemId, payload = {}, headers) {
        validId(itemId, 'itemId');
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const suppliedTask = payload?.task;
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: 'inbox',
            entityId: itemId,
            operation: 'promote',
            requestPayload: { itemId, task: suppliedTask || {} },
            handler: async () => {
                const item = await db.findRow('atlas_inbox_items', userId, itemId);
                if (!item || item.deleted_at) throw new APIError(404, 'Inbox item not found.');
                const analysis = analyzeNaturalInput(item.text);
                const taskPayload = suppliedTask == null ? {} : objectPayload(suppliedTask, 'task');
                const task = {
                    id: validEntityId(taskPayload.id, 'task'),
                    title: text(taskPayload.title || analysis.extracted_task.title, 'task.title', 200),
                    notes: text(taskPayload.notes || `由随手收集箱自动结构化升级（原记录：${item.text}）`, 'task.notes', 800),
                    status: text(taskPayload.status || 'todo', 'task.status', 24),
                    priority: text(taskPayload.priority || analysis.extracted_task.priority, 'task.priority', 24),
                    due_date: text(taskPayload.due_date || analysis.extracted_task.due_date, 'task.due_date', 64),
                    project: text(taskPayload.project || analysis.extracted_task.project, 'task.project', 64),
                    project_id: taskPayload.project_id ? validId(taskPayload.project_id, 'task.project_id') : null,
                    source: text(taskPayload.source || 'inbox_promoted', 'task.source', 32),
                    updated_by_device: deviceId,
                    last_idempotency_key: idempotencyKey
                };
                if (!VALID_TASK_STATUSES.has(task.status) || !VALID_TASK_PRIORITIES.has(task.priority)) {
                    throw new APIError(400, 'Promoted task status or priority is invalid.');
                }
                const result = await db.promoteInboxItem(userId, itemId, task);
                if (!result || typeof result !== 'object') throw new APIError(404, 'Inbox item not found.');
                return {
                    status: 200,
                    body: {
                        ...result,
                        task: result.task ? withoutUserId(result.task) : null,
                        inbox: result.inbox ? withoutUserId(result.inbox) : null
                    }
                };
            }
        });
    }

    async function createAgentAction(userId, payload, headers) {
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const goal = text(payload.goal || payload.title, 'goal', 240);
        if (!goal) throw new APIError(400, 'goal must contain 1 to 240 characters.');
        const actionId = validEntityId(payload.id, 'act');
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: 'agent_action',
            entityId: actionId,
            operation: 'create',
            requestPayload: { id: actionId, goal },
            handler: async () => {
                const existing = await db.findRow('atlas_agent_actions', userId, actionId);
                if (existing) {
                    if (existing.last_idempotency_key === idempotencyKey || existing.title) {
                        return { status: 200, body: { action: withoutUserId(existing), idempotent_replay: true } };
                    }
                }

                const memories = (await db.listRows('atlas_memories', userId, { activeOnly: true, order: 'updated_at.desc' }))
                    .map(withoutUserId);
                const analysis = analyzeNaturalInput(goal, memories);
                const isMemory = analysis.intent === 'memory';
                const now = new Date().toISOString();
                const action = {
                    user_id: userId,
                    id: actionId,
                    agent_name: isMemory ? '记忆整理智能体 · Curator' : '规划智能体 · Planner',
                    title: analysis.suggested_action.title,
                    summary: analysis.suggested_action.summary,
                    action_type: isMemory ? 'create_memory' : 'create_task',
                    payload: isMemory ? analysis.extracted_memory : analysis.extracted_task,
                    status: 'pending',
                    version: 1,
                    deleted_at: null,
                    updated_by_device: deviceId,
                    last_idempotency_key: idempotencyKey,
                    created_at: now,
                    updated_at: now
                };
                try {
                    const created = await db.insertRow('atlas_agent_actions', action, { upsert: false });
                    return { status: 201, body: { action: withoutUserId(created) } };
                } catch (error) {
                    if (!(error instanceof APIError) || error.status !== 409) throw error;
                    const found = await db.findRow('atlas_agent_actions', userId, action.id);
                    const sameRequest = found &&
                        found.title === action.title &&
                        found.action_type === action.action_type;
                    if (sameRequest) return { status: 200, body: { action: withoutUserId(found), idempotent_replay: true } };
                    throw new APIError(409, 'This Agent request conflicts with an existing action.');
                }
            }
        });
    }

    async function decideAgentAction(userId, actionId, payload, headers) {
        validId(actionId, 'actionId');
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const decision = text(payload.decision, 'decision', 16).toLowerCase();
        if (decision !== 'approve' && decision !== 'defer') {
            throw new APIError(400, 'decision must be approve or defer.');
        }

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: 'agent_action',
            entityId: actionId,
            operation: 'update',
            requestPayload: { actionId, decision },
            handler: async () => {
                const result = await db.decideAgentAction(userId, actionId, decision);
                if (!result) throw new APIError(404, 'Agent action not found.');
                return {
                    status: 200,
                    body: {
                        action: result.action ? withoutUserId(result.action) : null,
                        created_entity: result.created_entity ? withoutUserId(result.created_entity) : null
                    }
                };
            }
        });
    }

    // --- Generic Extended Entities (Habits, Focus Sessions, Documents, Trips, Threads) ---

    async function createExtendedEntity(userId, spec, payload, headers) {
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const entityId = validEntityId(payload.id, spec.prefix);
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);
        const cleanFields = spec.sanitizeCreate(payload, { APIError, text, isoDate, objectPayload });

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: spec.entityType,
            entityId,
            operation: 'create',
            requestPayload: { id: entityId, ...cleanFields },
            handler: async () => {
                const existing = await db.findRow(spec.table, userId, entityId);
                if (existing) {
                    const evalResult = evaluateEntityMutation({
                        entityType: spec.entityType,
                        entityId,
                        operation: 'create',
                        serverRow: existing,
                        clientPayload: cleanFields,
                        idempotencyKey
                    });
                    if (evalResult.outcome === 'idempotent_replay') {
                        return { status: 200, body: { [spec.responseKey]: withoutUserId(evalResult.record), idempotent_replay: true } };
                    }
                    throw new APIError(409, `${spec.entityType} ID conflicts with an existing record.`, {
                        conflict: {
                            ...evalResult.conflict,
                            server_record: withoutUserId(evalResult.conflict.server_record)
                        }
                    });
                }

                const now = new Date().toISOString();
                const created = await db.insertRow(spec.table, {
                    user_id: userId,
                    id: entityId,
                    ...cleanFields,
                    version: 1,
                    deleted_at: null,
                    updated_by_device: deviceId,
                    last_idempotency_key: idempotencyKey,
                    created_at: isoDate(payload.created_at),
                    updated_at: now
                });
                return { status: 201, body: { [spec.responseKey]: withoutUserId(created) } };
            }
        });
    }

    async function updateExtendedEntity(userId, spec, entityId, payload, headers) {
        validId(entityId, `${spec.entityType}Id`);
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const baseVersion = optionalBaseVersion(payload);
        const baseSnapshot = payload.base_snapshot == null ? null : objectPayload(payload.base_snapshot, 'base_snapshot');
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);
        const patchInput = spec.sanitizePatch(payload, { APIError, text, isoDate, objectPayload });
        if (!Object.keys(patchInput).length) {
            throw new APIError(400, `No supported ${spec.entityType} fields were provided.`);
        }

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: spec.entityType,
            entityId,
            operation: 'update',
            requestPayload: { entityId, baseVersion, patchInput },
            handler: async () => {
                const current = await db.findRow(spec.table, userId, entityId);
                const evalResult = evaluateEntityMutation({
                    entityType: spec.entityType,
                    entityId,
                    operation: 'update',
                    serverRow: current,
                    clientPayload: patchInput,
                    baseVersion,
                    baseSnapshot
                });
                if (evalResult.outcome === 'not_found') throw new APIError(404, `${spec.entityType} not found.`);
                if (evalResult.outcome === 'converged') {
                    return { status: 200, body: { [spec.responseKey]: withoutUserId(evalResult.record), converged: true } };
                }
                if (evalResult.outcome === 'conflict') {
                    throw new APIError(409, `${spec.entityType} update conflicts with a newer server edit.`, {
                        conflict: {
                            ...evalResult.conflict,
                            server_record: withoutUserId(evalResult.conflict.server_record)
                        }
                    });
                }

                const saved = await db.updateRowWithVersion(spec.table, userId, entityId, current.version, {
                    ...evalResult.patch,
                    updated_by_device: deviceId,
                    last_idempotency_key: idempotencyKey
                });
                if (!saved) {
                    const latest = await db.findRow(spec.table, userId, entityId);
                    throw new APIError(409, `${spec.entityType} was concurrently updated on the server.`, {
                        conflict: makeConflictDescriptor({
                            entityType: spec.entityType,
                            entityId,
                            reason: latest?.deleted_at ? 'edit_vs_delete' : 'version_mismatch',
                            serverRecord: withoutUserId(latest),
                            clientPayload: patchInput,
                            baseVersion,
                            baseSnapshot,
                            conflictingFields: Object.keys(patchInput)
                        })
                    });
                }
                return {
                    status: 200,
                    body: {
                        [spec.responseKey]: withoutUserId(saved),
                        merged: evalResult.outcome === 'merged',
                        merged_fields: evalResult.mergedFields || []
                    }
                };
            }
        });
    }

    async function createThreadMessage(userId, threadId, payload, headers) {
        validId(threadId, 'threadId');
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const msgId = validEntityId(payload.id, 'msg');
        const role = text(payload.role || 'user', 'role', 16).toLowerCase();
        if (!VALID_MESSAGE_ROLES.has(role)) throw new APIError(400, 'message role is invalid.');
        const content = text(payload.content, 'content', 40_000);
        const reasoning_used = payload.reasoning_used == null ? null : text(payload.reasoning_used, 'reasoning_used', 64);
        const is_work_mode = Boolean(payload.is_work_mode);
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType: 'message',
            entityId: msgId,
            operation: 'create',
            requestPayload: { id: msgId, thread_id: threadId, role, content, is_work_mode },
            handler: async () => {
                const existing = await db.findRow('atlas_conversation_messages', userId, msgId);
                if (existing) {
                    return { status: 200, body: { message: withoutUserId(existing), idempotent_replay: true } };
                }
                const now = new Date().toISOString();
                const created = await db.insertRow('atlas_conversation_messages', {
                    user_id: userId,
                    id: msgId,
                    thread_id: threadId,
                    role,
                    content,
                    reasoning_used,
                    is_work_mode,
                    version: 1,
                    deleted_at: null,
                    updated_by_device: deviceId,
                    last_idempotency_key: idempotencyKey,
                    created_at: isoDate(payload.created_at),
                    updated_at: now
                });
                return { status: 201, body: { message: withoutUserId(created) } };
            }
        });
    }

    async function importUserBundle(userId, payload, headers) {
        const bundle = objectPayload(payload, 'import_bundle');
        const deviceId = sanitizeDeviceId(bundle.device_id || 'import');
        const imported = { tasks: 0, projects: 0, memories: 0, habits: 0, documents: 0, trips: 0 };
        const errors = [];

        const tryImport = async (items, fn, counterKey) => {
            if (!Array.isArray(items)) return;
            for (const raw of items.slice(0, 200)) {
                if (!raw || typeof raw !== 'object') continue;
                try {
                    const res = await fn({ ...raw, device_id: deviceId });
                    if (res.status === 201) imported[counterKey] += 1;
                } catch (err) {
                    errors.push({ entity: counterKey, id: raw.id || null, error: err?.message || 'Import error' });
                }
            }
        };

        await tryImport(bundle.projects, (item) => createProject(userId, item, headers), 'projects');
        await tryImport(bundle.tasks, (item) => createTask(userId, item, headers), 'tasks');
        await tryImport(bundle.memories, (item) => createMemory(userId, item, headers), 'memories');
        await tryImport(bundle.habits, (item) => createExtendedEntity(userId, EXTENDED_ENTITY_SPECS.habit, item, headers), 'habits');
        await tryImport(bundle.documents, (item) => createExtendedEntity(userId, EXTENDED_ENTITY_SPECS.document, item, headers), 'documents');
        await tryImport(bundle.trips, (item) => createExtendedEntity(userId, EXTENDED_ENTITY_SPECS.trip, item, headers), 'trips');

        return { status: 200, body: { imported, errors, latest_seq: await db.getCursorSeq(userId) } };
    }

    // --- Batch Push (/api/sync/push) ---

    async function pushSyncBatch(userId, payload, headers) {
        const operations = payload.operations;
        if (!Array.isArray(operations) || operations.length > 50) {
            throw new APIError(400, 'operations must be an array with at most 50 items.');
        }
        const deviceId = sanitizeDeviceId(payload.device_id);
        const results = [];

        for (const op of operations) {
            if (!op || typeof op !== 'object' || Array.isArray(op)) {
                results.push({ status: 'error', http_status: 400, error: 'Invalid operation entry.' });
                continue;
            }
            const opKey = optionalIdempotencyKey(op, null);
            const entityType = text(op.entity_type, 'entity_type', 32);
            const entityId = text(op.entity_id || op.payload?.id || '', 'entity_id', 80);
            const operation = text(op.operation, 'operation', 24);
            const opPayload = {
                ...(objectPayload(op.payload || {}, 'op.payload')),
                idempotency_key: opKey || undefined,
                base_version: op.base_version ?? op.payload?.base_version,
                base_snapshot: op.base_snapshot ?? op.payload?.base_snapshot,
                device_id: op.device_id || deviceId
            };
            if (entityId && !opPayload.id) opPayload.id = entityId;

            try {
                let res;
                if (entityType === 'task') {
                    if (operation === 'create') res = await createTask(userId, opPayload, headers);
                    else if (operation === 'update') res = await updateTask(userId, entityId, opPayload, headers);
                    else if (operation === 'delete') res = await deleteTask(userId, entityId, opPayload, headers);
                    else throw new APIError(400, `Unsupported task operation: ${operation}`);
                } else if (entityType === 'project') {
                    if (operation === 'create') res = await createProject(userId, opPayload, headers);
                    else if (operation === 'update' || operation === 'rename') res = await updateProject(userId, entityId, opPayload, headers);
                    else if (operation === 'delete') res = await deleteProject(userId, entityId, opPayload, headers);
                    else throw new APIError(400, `Unsupported project operation: ${operation}`);
                } else if (entityType === 'memory') {
                    if (operation === 'create') res = await createMemory(userId, opPayload, headers);
                    else if (operation === 'update') res = await updateMemory(userId, entityId, opPayload, headers);
                    else if (operation === 'delete') res = await deleteMemory(userId, entityId, opPayload, headers);
                    else throw new APIError(400, `Unsupported memory operation: ${operation}`);
                } else if (entityType === 'inbox') {
                    if (operation === 'create') res = await createInboxItem(userId, opPayload, headers);
                    else if (operation === 'promote') res = await promoteInboxItem(userId, entityId, opPayload, headers);
                    else if (operation === 'delete') res = await softDeleteEntity(userId, 'atlas_inbox_items', 'inbox', entityId, opPayload, headers);
                    else throw new APIError(400, `Unsupported inbox operation: ${operation}`);
                } else if (entityType === 'preferences') {
                    res = await updatePreferences(userId, opPayload, headers);
                } else if (Object.hasOwn(ALL_ENTITY_SPECS, entityType)) {
                    const spec = ALL_ENTITY_SPECS[entityType];
                    if (operation === 'create') res = await createExtendedEntity(userId, spec, opPayload, headers);
                    else if (operation === 'update') res = await updateExtendedEntity(userId, spec, entityId, opPayload, headers);
                    else if (operation === 'delete') res = await softDeleteEntity(userId, spec.table, entityType, entityId, opPayload, headers);
                    else throw new APIError(400, `Unsupported ${entityType} operation: ${operation}`);
                } else if (entityType === 'message' && operation === 'create') {
                    const threadId = text(opPayload.thread_id || '', 'thread_id', 80);
                    res = await createThreadMessage(userId, threadId, opPayload, headers);
                } else {
                    throw new APIError(400, `Unsupported entity_type: ${entityType}`);
                }

                const record =
                    res.body?.task ||
                    res.body?.project ||
                    res.body?.memory ||
                    res.body?.item ||
                    res.body?.preferences ||
                    res.body?.habit ||
                    res.body?.focus_session ||
                    res.body?.document ||
                    res.body?.trip ||
                    res.body?.thread ||
                    res.body?.message ||
                    res.body?.horizon_goal ||
                    res.body?.horizon_branch ||
                    res.body?.horizon_run ||
                    res.body?.fabric_record ||
                    res.body?.fabric_snapshot ||
                    res.body?.studio_artifact ||
                    res.body?.tombstone ||
                    null;
                const statusLabel = res.body?.idempotent_replay || res.idempotentReplay
                    ? 'idempotent_replay'
                    : res.body?.merged
                        ? 'merged'
                        : res.body?.converged
                            ? 'converged'
                            : 'applied';
                results.push({
                    idempotency_key: opKey,
                    entity_type: entityType,
                    entity_id: record?.id || entityId,
                    operation,
                    status: statusLabel,
                    http_status: res.status,
                    record,
                    body: res.body
                });
            } catch (error) {
                if (error instanceof APIError) {
                    results.push({
                        idempotency_key: opKey,
                        entity_type: entityType,
                        entity_id: entityId,
                        operation,
                        status: error.status === 409 ? 'conflict' : error.status === 404 ? 'not_found' : 'rejected',
                        http_status: error.status,
                        error: error.message,
                        conflict: error.details?.conflict || null
                    });
                } else {
                    results.push({
                        idempotency_key: opKey,
                        entity_type: entityType,
                        entity_id: entityId,
                        operation,
                        status: 'error',
                        http_status: 503,
                        error: error instanceof Error ? error.message : 'Unexpected sync push error.'
                    });
                }
            }
        }

        const latestSeq = await db.getCursorSeq(userId);
        return {
            status: 200,
            body: {
                results,
                latest_seq: latestSeq,
                server_time: new Date().toISOString()
            }
        };
    }

    // --- Authoritative Conflict Resolution Endpoint ---

    async function resolveConflict(userId, payload, headers) {
        const idempotencyKey = optionalIdempotencyKey(payload, headers);
        const entityType = text(payload.entity_type, 'entity_type', 32);
        const entityId = validId(payload.entity_id || (entityType === 'preferences' ? 'preferences' : ''), 'entity_id');
        const resolution = text(payload.resolution, 'resolution', 32);
        const baseVersion = optionalBaseVersion(payload);
        const deviceId = sanitizeDeviceId(payload.device_id || payload.updated_by_device);

        const allowed = ALLOWED_RESOLUTIONS_MAP[entityType] || ['keep_local', 'keep_server'];
        if (!allowed.includes(resolution)) {
            throw new APIError(400, `Unsupported resolution "${resolution}" for ${entityType}.`);
        }

        return executeIdempotent({
            userId,
            idempotencyKey,
            entityType,
            entityId,
            operation: 'resolve',
            requestPayload: {
                entityType,
                entityId,
                resolution,
                baseVersion,
                local_payload: payload.local_payload,
                merged_payload: payload.merged_payload,
                duplicate_id: payload.duplicate_id
            },
            handler: async () => {
                if (entityType === 'preferences') {
                    const current = (await db.findPreferences(userId)) || defaultPreferences(userId);
                    if (baseVersion != null && current.version !== baseVersion) {
                        throw new APIError(409, 'Preferences changed again while resolving conflict.', {
                            conflict: makeConflictDescriptor({
                                entityType: 'preferences',
                                entityId: 'preferences',
                                reason: 'preferences_concurrent_edit',
                                serverRecord: withoutUserId(current),
                                clientPayload: payload.local_payload || {},
                                baseVersion
                            })
                        });
                    }
                    if (resolution === 'keep_server') {
                        return { status: 200, body: { resolution, preferences: withoutUserId(current) } };
                    }
                    const chosen = sanitizePreferencesPatch(
                        resolution === 'custom_merge' ? (payload.merged_payload || {}) : (payload.local_payload || {})
                    );
                    const res = await updatePreferences(userId, {
                        ...chosen,
                        base_version: current.version,
                        device_id: deviceId
                    }, headers);
                    return { status: 200, body: { resolution, ...res.body } };
                }

                const tableMap = {
                    task: 'atlas_tasks',
                    project: 'atlas_projects',
                    memory: 'atlas_memories',
                    inbox: 'atlas_inbox_items',
                    habit: 'atlas_habits',
                    focus_session: 'atlas_focus_sessions',
                    document: 'atlas_documents',
                    trip: 'atlas_trips',
                    thread: 'atlas_conversation_threads',
                    horizon_goal: 'atlas_horizon_goals',
                    horizon_branch: 'atlas_horizon_branches',
                    horizon_run: 'atlas_horizon_runs',
                    fabric_record: 'atlas_fabric_records',
                    fabric_snapshot: 'atlas_fabric_snapshots',
                    studio_artifact: 'atlas_studio_artifacts'
                };
                const table = tableMap[entityType];
                if (!table) throw new APIError(400, `Unsupported entity_type: ${entityType}`);

                const current = await db.findRow(table, userId, entityId);
                if (!current) throw new APIError(404, 'Target record no longer exists.');
                if (baseVersion != null && Number(current.version) !== Number(baseVersion)) {
                    throw new APIError(409, 'Server record changed again while resolving conflict.', {
                        conflict: makeConflictDescriptor({
                            entityType,
                            entityId,
                            reason: 'version_mismatch',
                            serverRecord: withoutUserId(current),
                            clientPayload: payload.local_payload || {},
                            baseVersion
                        })
                    });
                }

                if (resolution === 'keep_server') {
                    return {
                        status: 200,
                        body: {
                            resolution,
                            entity_type: entityType,
                            record: withoutUserId(current)
                        }
                    };
                }

                if (resolution === 'keep_both') {
                    const localData = objectPayload(payload.local_payload || {}, 'local_payload');
                    const prefixMap = {
                        memory: 'mem',
                        project: 'proj',
                        task: 'task',
                        document: 'doc',
                        habit: 'hab',
                        trip: 'trp'
                    };
                    const prefix = prefixMap[entityType] || 'rec';
                    const duplicateId = validEntityId(payload.duplicate_id, prefix);
                    let createdRes;
                    if (entityType === 'task') {
                        createdRes = await createTask(userId, {
                            ...localData,
                            id: duplicateId,
                            title: localData.title || current.title,
                            device_id: deviceId
                        }, headers);
                    } else if (entityType === 'memory') {
                        const existingTags = Array.isArray(localData.tags) ? localData.tags : (current.tags || []);
                        const nextTags = existingTags.includes('冲突保留') ? existingTags : [...existingTags, '冲突保留'];
                        createdRes = await createMemory(userId, {
                            ...localData,
                            id: duplicateId,
                            title: localData.title || current.title,
                            content: localData.content || current.content,
                            category: localData.category || current.category,
                            tags: nextTags,
                            device_id: deviceId
                        }, headers);
                    } else if (entityType === 'project') {
                        const baseName = text(localData.name || current.name, 'name', 56);
                        const copyName = baseName.endsWith('(副本)') ? baseName : `${baseName.slice(0, 58)} (副本)`;
                        createdRes = await createProject(userId, {
                            ...localData,
                            id: duplicateId,
                            name: copyName,
                            device_id: deviceId
                        }, headers);
                    } else if (entityType === 'document') {
                        const baseTitle = text(localData.title || current.title, 'title', 180);
                        const copyTitle = baseTitle.endsWith('(副本)') ? baseTitle : `${baseTitle.slice(0, 180)} (副本)`;
                        createdRes = await createExtendedEntity(userId, EXTENDED_ENTITY_SPECS.document, {
                            ...current,
                            ...localData,
                            id: duplicateId,
                            title: copyTitle,
                            device_id: deviceId
                        }, headers);
                    } else if (Object.hasOwn(ALL_ENTITY_SPECS, entityType)) {
                        const spec = ALL_ENTITY_SPECS[entityType];
                        createdRes = await createExtendedEntity(userId, spec, {
                            ...current,
                            ...localData,
                            id: duplicateId,
                            device_id: deviceId
                        }, headers);
                    } else {
                        throw new APIError(400, `keep_both is not supported for ${entityType}.`);
                    }
                    const createdRecord =
                        createdRes.body?.task ||
                        createdRes.body?.memory ||
                        createdRes.body?.project ||
                        createdRes.body?.document ||
                        createdRes.body?.habit ||
                        createdRes.body?.trip ||
                        createdRes.body?.horizon_goal ||
                        createdRes.body?.horizon_branch ||
                        createdRes.body?.horizon_run ||
                        createdRes.body?.fabric_record ||
                        createdRes.body?.studio_artifact ||
                        null;
                    return {
                        status: 200,
                        body: {
                            resolution,
                            entity_type: entityType,
                            server_record: withoutUserId(current),
                            created_record: createdRecord
                        }
                    };
                }

                // keep_local or custom_merge
                const localData = objectPayload(
                    resolution === 'custom_merge' ? (payload.merged_payload || payload.local_payload || {}) : (payload.local_payload || {}),
                    'local_payload'
                );

                // Resolving delete_vs_edit in favor of local deletion
                if (localData.deleted === true) {
                    const delRes = await softDeleteEntity(userId, table, entityType, entityId, {
                        base_version: current.version,
                        device_id: deviceId
                    }, headers);
                    return { status: 200, body: { resolution, entity_type: entityType, ...delRes.body } };
                }

                // Resolving edit_vs_delete (current.deleted_at != null) in favor of keeping local edit -> resurrect cleanly
                const now = new Date().toISOString();
                if (current.deleted_at != null) {
                    const resurrectPatch = {
                        ...sanitizeResolutionFields(entityType, localData),
                        deleted_at: null,
                        version: Number(current.version) + 1,
                        updated_at: now,
                        updated_by_device: deviceId,
                        last_idempotency_key: idempotencyKey
                    };
                    const restored = await db.updateRowWithVersion(table, userId, entityId, current.version, resurrectPatch);
                    if (!restored) throw new APIError(409, 'Conflict occurred while restoring record.');
                    return { status: 200, body: { resolution, entity_type: entityType, record: withoutUserId(restored) } };
                }

                // Standard keep_local / custom_merge on active row
                const cleanFields = sanitizeResolutionFields(entityType, localData);
                if (entityType === 'task') {
                    const res = await updateTask(userId, entityId, { ...cleanFields, base_version: current.version, device_id: deviceId }, headers);
                    return { status: 200, body: { resolution, entity_type: entityType, record: res.body.task } };
                }
                if (entityType === 'project') {
                    const res = await updateProject(userId, entityId, { ...cleanFields, base_version: current.version, device_id: deviceId }, headers);
                    return { status: 200, body: { resolution, entity_type: entityType, record: res.body.project, cascaded_tasks: res.body.cascaded_tasks } };
                }
                if (entityType === 'memory') {
                    const res = await updateMemory(userId, entityId, { ...cleanFields, base_version: current.version, device_id: deviceId }, headers);
                    return { status: 200, body: { resolution, entity_type: entityType, record: res.body.memory } };
                }
                if (Object.hasOwn(ALL_ENTITY_SPECS, entityType)) {
                    const spec = ALL_ENTITY_SPECS[entityType];
                    const res = await updateExtendedEntity(userId, spec, entityId, { ...cleanFields, base_version: current.version, device_id: deviceId }, headers);
                    return { status: 200, body: { resolution, entity_type: entityType, record: res.body[spec.responseKey] } };
                }
                throw new APIError(400, `Unsupported conflict resolution for ${entityType}.`);
            }
        });
    }

    function sanitizeResolutionFields(entityType, data) {
        if (entityType === 'task') {
            const out = {};
            for (const f of [
                'title', 'notes', 'status', 'priority', 'due_date', 'project', 'project_id', 'archived_at',
                'subtasks', 'recurrence_rule', 'blocked_by_task_ids', 'scheduled_start_at',
                'scheduled_duration_minutes', 'calendar_event_id', 'reminder_id'
            ]) {
                if (Object.hasOwn(data, f)) out[f] = data[f];
            }
            return out;
        }
        if (entityType === 'project') {
            const out = {};
            for (const f of ['name', 'description', 'color_hex', 'status']) {
                if (Object.hasOwn(data, f)) out[f] = data[f];
            }
            return out;
        }
        if (entityType === 'memory') {
            const out = {};
            for (const f of [
                'category', 'title', 'content', 'tags', 'confidence',
                'related_task_ids', 'related_memory_ids', 'related_document_ids', 'related_thread_ids'
            ]) {
                if (Object.hasOwn(data, f)) out[f] = data[f];
            }
            return out;
        }
        if (Object.hasOwn(ALL_ENTITY_SPECS, entityType)) {
            const out = {};
            for (const f of ALL_ENTITY_SPECS[entityType].resolutionFields) {
                if (Object.hasOwn(data, f)) out[f] = data[f];
            }
            return out;
        }
        return {};
    }

    const ALLOWED_RESOLUTIONS_MAP = {
        task: ['keep_local', 'keep_server', 'keep_both', 'custom_merge'],
        project: ['keep_local', 'keep_server', 'keep_both', 'custom_merge'],
        memory: ['keep_both', 'keep_local', 'keep_server', 'custom_merge'],
        preferences: ['keep_local', 'keep_server', 'custom_merge'],
        inbox: ['keep_local', 'keep_server'],
        habit: ['keep_local', 'keep_server', 'keep_both', 'custom_merge'],
        focus_session: ['keep_local', 'keep_server'],
        document: ['keep_both', 'keep_local', 'keep_server', 'custom_merge'],
        trip: ['keep_local', 'keep_server', 'keep_both', 'custom_merge'],
        thread: ['keep_local', 'keep_server', 'custom_merge'],
        horizon_goal: ['keep_local', 'keep_server', 'keep_both', 'custom_merge'],
        horizon_branch: ['keep_local', 'keep_server', 'keep_both', 'custom_merge'],
        horizon_run: ['keep_local', 'keep_server', 'custom_merge'],
        fabric_record: ['keep_both', 'keep_local', 'keep_server', 'custom_merge'],
        fabric_snapshot: ['keep_server', 'keep_local'],
        studio_artifact: ['keep_both', 'keep_local', 'keep_server', 'custom_merge']
    };

    async function dispatch(request, envelope, authenticateUser) {
        const { method, path, query, payload } = envelope;
        async function recordAudit(userId, authSession, eventType, resource, summary, metadata = {}) {
            if (typeof db.insertAuditEvent !== 'function') return;
            try {
                await db.insertAuditEvent({
                    id: makeId('aud'),
                    user_id: userId,
                    event_type: String(eventType || 'event').slice(0, 64),
                    actor_type: Array.isArray(authSession?.amr) && authSession.amr.includes('pat') ? 'pat' : 'session',
                    resource: String(resource || '').slice(0, 160),
                    summary: String(summary || '').slice(0, 280),
                    metadata,
                    created_at: new Date().toISOString()
                });
            } catch (_) {
                // best-effort audit telemetry must never block user workflows
            }
        }

        const clientHash = await clientFingerprintHash(request);

        if (path === '/api/analyze' && method === 'POST') {
            await enforceRateLimit({
                db,
                scope: 'analyze',
                subject: clientHash,
                windowSeconds: 300,
                maxHits: 30,
                APIError
            });
            try {
                return { status: 200, body: { analysis: analyzeNaturalInput(payload.text) } };
            } catch (error) {
                throw new APIError(400, error instanceof Error ? error.message : 'Invalid analysis input.');
            }
        }
        if (path === '/api/security/verify-turnstile' && method === 'POST') {
            await enforceRateLimit({
                db,
                scope: 'turnstile',
                subject: clientHash,
                windowSeconds: 300,
                maxHits: 20,
                APIError
            });
            const secretKey = String(getEnv('TURNSTILE_SECRET_KEY') || '').trim();
            const allowedHosts = String(getEnv('TURNSTILE_ALLOWED_HOSTNAMES') || '')
                .split(',')
                .map((item) => item.trim())
                .filter(Boolean);
            const expectedAction = typeof payload.action === 'string' && payload.action.trim()
                ? payload.action.trim().slice(0, 64)
                : '';
            const verified = await verifyAndConsumeTurnstile({
                secretKey,
                token: payload.turnstile_token,
                request,
                expectedAction,
                allowedHostnames: allowedHosts,
                fetchFn,
                db,
                APIError
            });
            const signingSecret = String(getEnv('ATLAS_SITE_GATE_SECRET') || secretKey).trim();
            const pass = await issueSiteGatePass({
                secretKey: signingSecret,
                hostname: verified.hostname || allowedHosts[0] || 'wwwatlasai.com',
                ttlSeconds: 3600
            });
            return {
                status: 200,
                body: {
                    verified: true,
                    ...pass
                }
            };
        }
        if (path === '/api/security/verify-gate-pass' && method === 'POST') {
            await enforceRateLimit({
                db,
                scope: 'gate_pass',
                subject: clientHash,
                windowSeconds: 300,
                maxHits: 60,
                APIError
            });
            const signingSecret = String(getEnv('ATLAS_SITE_GATE_SECRET') || getEnv('TURNSTILE_SECRET_KEY') || '').trim();
            const check = await verifySiteGatePass(payload.gate_token, signingSecret);
            return {
                status: 200,
                body: check
            };
        }
        if (path === '/api/shares/public' && method === 'GET') {
            await enforceRateLimit({
                db,
                scope: 'shares_public',
                subject: clientHash,
                windowSeconds: 300,
                maxHits: 45,
                APIError
            });
            const slug = sanitizeShareSlug(query.get('slug') || payload.slug || '');
            if (!slug) throw new APIError(400, 'Valid share slug is required.');
            if (typeof db.findSharedSnapshot !== 'function') {
                throw new APIError(503, 'Shared snapshots storage is not enabled.');
            }
            const snapshot = await db.findSharedSnapshot(slug);
            if (!snapshot || (snapshot.expires_at && Date.parse(snapshot.expires_at) <= Date.now())) {
                throw new APIError(404, 'Shared snapshot was not found or has expired.');
            }
            return {
                status: 200,
                body: { share: withoutUserId(snapshot) }
            };
        }

        // ── Customer Support Public + Ticket-Token / Owner Endpoints ─────────────
        if (path === '/api/support/assistant' && method === 'POST') {
            await enforceRateLimit({
                db,
                scope: 'support_assistant',
                subject: clientHash,
                windowSeconds: 600,
                maxHits: 15,
                APIError
            });
            const optionalAuth = await authenticateUser(request).catch(() => null);
            const optionalSession = typeof optionalAuth === 'string'
                ? { userId: optionalAuth, email: null, emailVerified: false, amr: [] }
                : optionalAuth;
            const isPat = Array.isArray(optionalSession?.amr) && optionalSession.amr.includes('pat');

            let humanVerified = Boolean(optionalSession?.userId && !isPat);
            if (!humanVerified && payload.turnstile_token) {
                const allowedHosts = String(getEnv('TURNSTILE_ALLOWED_HOSTNAMES') || '')
                    .split(',')
                    .map((item) => item.trim())
                    .filter(Boolean);
                await verifyAndConsumeTurnstile({
                    secretKey: String(getEnv('TURNSTILE_SECRET_KEY') || '').trim(),
                    token: payload.turnstile_token,
                    request,
                    expectedAction: 'atlas_support_assistant',
                    allowedHostnames: allowedHosts,
                    fetchFn,
                    db,
                    APIError
                });
                humanVerified = true;
            }
            if (!humanVerified) {
                const rawGate = payload.gate_token || request.headers?.get?.('x-site-gate') || '';
                const signingSecret = String(getEnv('ATLAS_SITE_GATE_SECRET') || getEnv('TURNSTILE_SECRET_KEY') || '').trim();
                if (rawGate && signingSecret) {
                    const gateRes = await verifySiteGatePass(rawGate, signingSecret);
                    if (gateRes?.valid === true) humanVerified = true;
                }
            }
            if (!humanVerified) {
                throw new APIError(403, '请先完成 Cloudflare Turnstile 人机验证后使用在线智能客服。', {
                    code: 'human_verification_required'
                });
            }

            const question = text(payload.question || payload.message, 'question', 1600);
            if (!question || question.length < 2) {
                throw new APIError(400, '请输入您想咨询的问题。');
            }
            const locale = text(payload.locale || 'zh-cn', 'locale', 16).toLowerCase() || 'zh-cn';
            const reply = await runSupportAssistantQuickAnswer({
                question,
                history: Array.isArray(payload.history) ? payload.history : [],
                locale,
                getEnv,
                fetchFn
            });
            return {
                status: 200,
                body: {
                    answer: reply.answer || '在线智能客服暂时繁忙，您可直接点击下方按钮提交正式工单，系统将立即为您建单留存。',
                    mode: reply.mode
                }
            };
        }

        if (path === '/api/support/tickets' && method === 'POST') {
            if (typeof db.insertSupportTicket !== 'function' || typeof db.insertSupportMessage !== 'function') {
                throw new APIError(503, 'Customer support storage is not enabled.');
            }
            const optionalAuth = await authenticateUser(request).catch(() => null);
            const optionalSession = typeof optionalAuth === 'string'
                ? { userId: optionalAuth, email: null, emailVerified: false, amr: [] }
                : optionalAuth;
            if (Array.isArray(optionalSession?.amr) && optionalSession.amr.includes('pat')) {
                throw new APIError(403, 'Personal API tokens cannot submit customer support tickets.');
            }

            const isAuthenticatedSession = Boolean(optionalSession?.userId);
            await enforceRateLimit({
                db,
                scope: isAuthenticatedSession ? 'support_ticket_create_auth' : 'support_ticket_create',
                subject: isAuthenticatedSession ? optionalSession.userId : clientHash,
                windowSeconds: 900,
                maxHits: isAuthenticatedSession ? 12 : 6,
                APIError
            });

            // Authenticated non-PAT sessions are exempt from Turnstile (JWT + strict per-user limit);
            // unauthenticated / guest Web callers must still pass anti-replay Turnstile.
            if (!isAuthenticatedSession) {
                const secretKey = String(getEnv('TURNSTILE_SECRET_KEY') || '').trim();
                const allowedHosts = String(getEnv('TURNSTILE_ALLOWED_HOSTNAMES') || '')
                    .split(',')
                    .map((item) => item.trim())
                    .filter(Boolean);
                await verifyAndConsumeTurnstile({
                    secretKey,
                    token: payload.turnstile_token,
                    request,
                    expectedAction: 'atlas_support_ticket',
                    allowedHostnames: allowedHosts,
                    fetchFn,
                    db,
                    APIError
                });
            }

            const clean = validateTicketSubmission(payload, optionalSession, { APIError, text });
            const requestedOrderId = text(payload.order_id || '', 'order_id', 120);
            const requestedProviderRaw = text(payload.order_provider || '', 'order_provider', 32).toLowerCase();
            const deviceHash = sanitizeDeviceHash(payload.device_hash);

            let linkedOrderId = requestedOrderId || null;
            let linkedOrderProvider = ['app_store', 'creem', 'lemonsqueezy', 'wechat_pay'].includes(requestedProviderRaw)
                ? requestedProviderRaw
                : null;
            let refundChannel = 'none';

            if (linkedOrderId && isAuthenticatedSession) {
                if (linkedOrderProvider === 'app_store' && typeof db.findAppStoreTransaction === 'function') {
                    const tx = await db.findAppStoreTransaction(linkedOrderId).catch(() => null);
                    if (tx && tx.user_id === optionalSession.userId) {
                        linkedOrderProvider = 'app_store';
                    }
                } else if (typeof db.findBillingOrder === 'function') {
                    const ord = await db.findBillingOrder(optionalSession.userId, linkedOrderId).catch(() => null);
                    if (ord) {
                        linkedOrderProvider = ord.provider;
                    } else if (typeof db.findAppStoreTransaction === 'function') {
                        const tx = await db.findAppStoreTransaction(linkedOrderId).catch(() => null);
                        if (tx && tx.user_id === optionalSession.userId) {
                            linkedOrderProvider = 'app_store';
                        }
                    }
                }
            }

            if (clean.category === 'billing' || linkedOrderId) {
                if (linkedOrderProvider === 'app_store') {
                    refundChannel = 'apple_managed';
                } else {
                    refundChannel = 'merchant_review';
                }
            }

            const ticketId = generateSupportTicketId();
            const accessToken = generateTicketAccessToken();
            const secretHash = await sha256Hex(accessToken);
            const nowIso = new Date().toISOString();
            const initialStatus = refundChannel === 'apple_managed'
                ? 'resolved'
                : (refundChannel === 'merchant_review' || clean.escalate_only ? 'waiting_human' : 'open');

            const savedTicket = await db.insertSupportTicket({
                id: ticketId,
                user_id: optionalSession?.userId || null,
                requester_name: clean.requester_name,
                requester_email: clean.requester_email,
                category: clean.category,
                priority: refundChannel === 'merchant_review' ? 'high' : clean.priority,
                subject: clean.subject,
                status: initialStatus,
                source_page: clean.source_page,
                locale: clean.locale,
                ticket_secret_hash: secretHash,
                ai_reply_count: 0,
                email_notified: false,
                order_id: linkedOrderId,
                order_provider: linkedOrderProvider,
                refund_channel: refundChannel,
                device_hash: deviceHash,
                metadata: {
                    client_hash: clientHash,
                    ...(payload.diagnostics && typeof payload.diagnostics === 'string'
                        ? { diagnostics: payload.diagnostics.slice(0, 3000) }
                        : {})
                },
                created_at: nowIso,
                updated_at: nowIso
            });

            if (typeof db.insertSecurityTelemetry === 'function') {
                const telRow = extractEdgeTelemetry(request, {
                    eventKind: refundChannel !== 'none' ? 'refund_request' : 'ticket_create',
                    userId: optionalSession?.userId || null,
                    deviceHash,
                    orderId: linkedOrderId,
                    ticketId,
                    nowIso
                });
                await db.insertSecurityTelemetry(telRow).catch(() => null);
            }

            const userMessage = await db.insertSupportMessage({
                id: makeId('msg'),
                ticket_id: ticketId,
                sender_role: 'user',
                sender_label: clean.requester_name,
                body: clean.message,
                is_internal: false,
                metadata: { source_page: clean.source_page },
                created_at: nowIso
            });

            const messages = [userMessage];
            let finalTicket = savedTicket;

            if (refundChannel === 'apple_managed') {
                const appleMsg = await db.insertSupportMessage({
                    id: makeId('msg'),
                    ticket_id: ticketId,
                    sender_role: 'system',
                    sender_label: 'Apple 退款通道引导',
                    body: '已识别为 Apple App Store 内购订单。根据 Apple 平台规则，退款由 Apple 官方统一审核处理，请通过 App 内「申请退款」或前往 https://reportaproblem.apple.com 提交，本工单已为您保留记录。',
                    is_internal: false,
                    metadata: { event: 'apple_managed_refund' },
                    created_at: new Date().toISOString()
                });
                messages.push(appleMsg);
            } else if (!clean.escalate_only && refundChannel !== 'merchant_review') {
                const aiAnswer = await runSupportAiReply({
                    ticket: savedTicket,
                    messages,
                    question: clean.message,
                    getEnv,
                    fetchFn
                });
                if (aiAnswer) {
                    const aiMsgIso = new Date().toISOString();
                    const aiMsg = await db.insertSupportMessage({
                        id: makeId('msg'),
                        ticket_id: ticketId,
                        sender_role: 'ai_support',
                        sender_label: 'ATLAS 智能客服工程师',
                        body: aiAnswer,
                        is_internal: false,
                        metadata: { kind: 'first_response' },
                        created_at: aiMsgIso
                    });
                    messages.push(aiMsg);
                    if (typeof db.updateSupportTicket === 'function') {
                        finalTicket = (await db.updateSupportTicket(ticketId, {
                            status: 'ai_replied',
                            ai_reply_count: 1,
                            updated_at: aiMsgIso
                        })) || { ...savedTicket, status: 'ai_replied', ai_reply_count: 1 };
                    }
                } else if (typeof db.updateSupportTicket === 'function') {
                    finalTicket = (await db.updateSupportTicket(ticketId, {
                        status: 'waiting_human',
                        updated_at: new Date().toISOString()
                    })) || { ...savedTicket, status: 'waiting_human' };
                }
            }

            const emailNotified = await notifySupportTeamEmail({
                ticket: finalTicket,
                initialMessage: clean.message,
                getEnv,
                fetchFn
            });
            if (emailNotified && typeof db.updateSupportTicket === 'function') {
                finalTicket = (await db.updateSupportTicket(ticketId, {
                    email_notified: true
                })) || { ...finalTicket, email_notified: true };
            }

            if (optionalSession?.userId) {
                await recordAudit(
                    optionalSession.userId,
                    optionalSession,
                    'support_ticket_created',
                    ticketId,
                    `Submitted support ticket (${clean.category}): ${clean.subject}`
                );
            }

            return {
                status: 201,
                body: {
                    ticket: withoutTicketSecret(finalTicket),
                    ticket_token: accessToken,
                    messages: filterMessagesForCaller(messages, false),
                    ai_replied: messages.some((m) => m.sender_role === 'ai_support'),
                    refund_channel: refundChannel,
                    email_notified: emailNotified
                }
            };
        }

        if (path === '/api/support/tickets/lookup' && method === 'POST') {
            if (typeof db.findSupportTicket !== 'function' || typeof db.listSupportMessages !== 'function') {
                throw new APIError(503, 'Customer support storage is not enabled.');
            }
            await enforceRateLimit({
                db,
                scope: 'support_ticket_lookup',
                subject: clientHash,
                windowSeconds: 600,
                maxHits: 30,
                APIError
            });
            const ticketId = text(payload.ticket_id, 'ticket_id', 32).toUpperCase();
            if (!/^TKT-[A-Z0-9]{6,16}$/.test(ticketId)) {
                throw new APIError(400, '无效的工单编号格式（示例：TKT-XXXXXXXX）。');
            }
            const optionalAuth = await authenticateUser(request).catch(() => null);
            const optionalSession = typeof optionalAuth === 'string'
                ? { userId: optionalAuth, email: null, emailVerified: false, amr: [] }
                : optionalAuth;
            if (Array.isArray(optionalSession?.amr) && optionalSession.amr.includes('pat')) {
                throw new APIError(403, 'Personal API tokens cannot access customer support tickets.');
            }
            const ticket = await db.findSupportTicket(ticketId);
            const rawToken = payload.ticket_token || request.headers?.get?.('x-ticket-token') || '';
            const access = await verifyTicketAccess({
                ticket,
                ticketToken: rawToken,
                authSession: optionalSession,
                getEnv,
                APIError
            });
            const messages = await db.listSupportMessages(ticketId, 100);
            return {
                status: 200,
                body: {
                    ticket: withoutTicketSecret(ticket),
                    messages: filterMessagesForCaller(messages, access.isStaff),
                    is_staff: access.isStaff
                }
            };
        }

        if (path === '/api/support/tickets/reply' && method === 'POST') {
            if (typeof db.findSupportTicket !== 'function' || typeof db.insertSupportMessage !== 'function') {
                throw new APIError(503, 'Customer support storage is not enabled.');
            }
            await enforceRateLimit({
                db,
                scope: 'support_ticket_reply',
                subject: clientHash,
                windowSeconds: 900,
                maxHits: 20,
                APIError
            });
            const ticketId = text(payload.ticket_id, 'ticket_id', 32).toUpperCase();
            if (!/^TKT-[A-Z0-9]{6,16}$/.test(ticketId)) {
                throw new APIError(400, '无效的工单编号。');
            }
            const optionalAuth = await authenticateUser(request).catch(() => null);
            const optionalSession = typeof optionalAuth === 'string'
                ? { userId: optionalAuth, email: null, emailVerified: false, amr: [] }
                : optionalAuth;
            if (Array.isArray(optionalSession?.amr) && optionalSession.amr.includes('pat')) {
                throw new APIError(403, 'Personal API tokens cannot reply to support tickets.');
            }
            const ticket = await db.findSupportTicket(ticketId);
            const rawToken = payload.ticket_token || request.headers?.get?.('x-ticket-token') || '';
            const access = await verifyTicketAccess({
                ticket,
                ticketToken: rawToken,
                authSession: optionalSession,
                getEnv,
                APIError
            });
            const escalateToHuman = payload.escalate_to_human === true;
            const bodyText = text(
                payload.message || (escalateToHuman ? '请求人工工程师介入跟进当前工单。' : ''),
                'message',
                4000
            );
            if (!bodyText || bodyText.length < 2) {
                throw new APIError(400, '请输入回复内容。');
            }

            const nowIso = new Date().toISOString();
            const userReply = await db.insertSupportMessage({
                id: makeId('msg'),
                ticket_id: ticketId,
                sender_role: access.isStaff ? 'human_staff' : 'user',
                sender_label: access.isStaff ? 'ATLAS 官方支持工程师' : ticket.requester_name,
                body: bodyText,
                metadata: escalateToHuman ? { escalate_to_human: true } : {},
                created_at: nowIso
            });

            const existingMessages = typeof db.listSupportMessages === 'function'
                ? await db.listSupportMessages(ticketId, 100)
                : [userReply];
            if (!existingMessages.some((m) => m.id === userReply.id)) {
                existingMessages.push(userReply);
            }

            let nextStatus = access.isStaff
                ? (SUPPORT_STATUSES.has(payload.next_status) ? payload.next_status : 'waiting_user')
                : (escalateToHuman ? 'waiting_human' : 'open');
            let nextAiCount = Number(ticket.ai_reply_count || 0);

            if (!access.isStaff && escalateToHuman) {
                const sysMsg = await db.insertSupportMessage({
                    id: makeId('msg'),
                    ticket_id: ticketId,
                    sender_role: 'system',
                    sender_label: '工单流转通知',
                    body: `已为您优先转接人工支持队列。工作时间（周一至周五 09:00–18:00 GMT+8）将重点跟进工单 ${ticketId}，并在有新回复时通过工单与邮箱（${ticket.requester_email}）通知您。`,
                    metadata: { event: 'escalated_human' },
                    created_at: new Date().toISOString()
                });
                existingMessages.push(sysMsg);
            } else if (!access.isStaff && payload.request_ai !== false && nextAiCount < MAX_AI_REPLIES_PER_TICKET) {
                const aiAnswer = await runSupportAiReply({
                    ticket,
                    messages: existingMessages,
                    question: bodyText,
                    getEnv,
                    fetchFn
                });
                if (aiAnswer) {
                    const aiMsg = await db.insertSupportMessage({
                        id: makeId('msg'),
                        ticket_id: ticketId,
                        sender_role: 'ai_support',
                        sender_label: 'ATLAS 智能客服工程师',
                        body: aiAnswer,
                        metadata: { turn: nextAiCount + 1 },
                        created_at: new Date().toISOString()
                    });
                    existingMessages.push(aiMsg);
                    nextAiCount += 1;
                    nextStatus = 'ai_replied';
                }
            }

            const updatedTicket = typeof db.updateSupportTicket === 'function'
                ? (await db.updateSupportTicket(ticketId, {
                    status: nextStatus,
                    ai_reply_count: nextAiCount,
                    updated_at: new Date().toISOString()
                }))
                : { ...ticket, status: nextStatus, ai_reply_count: nextAiCount };

            return {
                status: 200,
                body: {
                    ticket: withoutTicketSecret(updatedTicket || ticket),
                    messages: filterMessagesForCaller(existingMessages, access.isStaff)
                }
            };
        }

        if (path === '/api/support/tickets/status' && method === 'POST') {
            if (typeof db.findSupportTicket !== 'function' || typeof db.updateSupportTicket !== 'function') {
                throw new APIError(503, 'Customer support storage is not enabled.');
            }
            const ticketId = text(payload.ticket_id, 'ticket_id', 32).toUpperCase();
            if (!/^TKT-[A-Z0-9]{6,16}$/.test(ticketId)) {
                throw new APIError(400, '无效的工单编号。');
            }
            const nextStatus = text(payload.status, 'status', 24).toLowerCase();
            if (!SUPPORT_STATUSES.has(nextStatus)) {
                throw new APIError(400, '无效的工单状态。');
            }
            const optionalAuth = await authenticateUser(request).catch(() => null);
            const optionalSession = typeof optionalAuth === 'string'
                ? { userId: optionalAuth, email: null, emailVerified: false, amr: [] }
                : optionalAuth;
            if (Array.isArray(optionalSession?.amr) && optionalSession.amr.includes('pat')) {
                throw new APIError(403, 'Personal API tokens cannot modify support ticket status.');
            }
            const ticket = await db.findSupportTicket(ticketId);
            const rawToken = payload.ticket_token || request.headers?.get?.('x-ticket-token') || '';
            const access = await verifyTicketAccess({
                ticket,
                ticketToken: rawToken,
                authSession: optionalSession,
                getEnv,
                APIError
            });
            if (!access.isStaff && !['waiting_human', 'resolved', 'closed', 'open'].includes(nextStatus)) {
                throw new APIError(403, '无权将该工单变更为人工内部状态。');
            }
            const updated = await db.updateSupportTicket(ticketId, {
                status: nextStatus,
                updated_at: new Date().toISOString()
            });
            return {
                status: 200,
                body: { ticket: withoutTicketSecret(updated || ticket) }
            };
        }

        const authResult = await authenticateUser(request);
        const authSession = typeof authResult === 'string'
            ? { userId: authResult, email: null, phone: null, amr: [] }
            : authResult;
        const userId = authSession?.userId;
        if (!userId) throw new APIError(401, 'Please sign in to use ATLAS.');
        assertPatAuthorization(authSession, method, path, APIError);

        if (path === '/api/support/tickets' && method === 'GET') {
            if (typeof db.listSupportTickets !== 'function') {
                throw new APIError(503, 'Customer support storage is not enabled.');
            }
            const staff = isSupportStaff(authSession, getEnv);
            const includeAll = staff && query.get('scope') === 'all';
            const statusFilter = text(query.get('status') || '', 'status', 24).toLowerCase();
            const rows = await db.listSupportTickets({
                userId,
                includeAll,
                status: SUPPORT_STATUSES.has(statusFilter) ? statusFilter : '',
                limit: includeAll ? 50 : 25
            });
            return {
                status: 200,
                body: {
                    tickets: (rows || []).map(withoutTicketSecret),
                    is_staff: staff
                }
            };
        }

        if (path === '/api/search' && (method === 'GET' || method === 'POST')) {
            const rawQ = method === 'GET' ? (query.get('q') || '') : (payload.q || payload.query || '');
            const q = text(String(rawQ), 'query', 120);
            if (!q) throw new APIError(400, 'Search query q is required.');
            const rawTypes = method === 'GET'
                ? (query.get('types') ? query.get('types').split(',') : null)
                : (Array.isArray(payload.types) ? payload.types : null);
            const rawLimit = method === 'GET' ? Number(query.get('limit') || 18) : Number(payload.limit || 18);
            const state = await getState(userId);
            const results = searchUserEntities(q, state, { types: rawTypes, limit: rawLimit });
            return {
                status: 200,
                body: {
                    query: q,
                    count: results.length,
                    results
                }
            };
        }

        if (path === '/api/usage' && method === 'GET') {
            const [usageRows, auditRows, rawEntitlement] = await Promise.all([
                typeof db.listInferenceUsage === 'function' ? db.listInferenceUsage(userId, 120) : Promise.resolve([]),
                typeof db.listAuditEvents === 'function' ? db.listAuditEvents(userId, 20) : Promise.resolve([]),
                typeof db.getUserEntitlement === 'function'
                    ? db.getUserEntitlement(userId)
                    : (typeof db.findEntitlement === 'function' ? db.findEntitlement(userId) : Promise.resolve(null))
            ]);
            const { entitlement } = await expireRefundGraceIfNeeded({
                entitlement: rawEntitlement,
                db,
                makeIdFn: makeId
            });
            const summary = summarizeUsageAndAudit({
                usageRows,
                auditRows,
                entitlement,
                withoutUserId
            });
            return { status: 200, body: { usage: summary } };
        }

        if (path === '/api/security/telemetry/event' && method === 'POST') {
            await enforceRateLimit({
                db,
                scope: 'security_telemetry',
                subject: userId,
                windowSeconds: 300,
                maxHits: 20,
                APIError
            });
            const eventKind = text(payload.event_kind || 'login', 'event_kind', 32).toLowerCase();
            if (eventKind !== 'login') {
                throw new APIError(400, 'Only login telemetry events may be reported by clients.');
            }
            if (typeof db.insertSecurityTelemetry === 'function') {
                const telRow = extractEdgeTelemetry(request, {
                    eventKind: 'login',
                    userId,
                    deviceHash: sanitizeDeviceHash(payload.device_hash)
                });
                await db.insertSecurityTelemetry(telRow).catch(() => null);
            }
            return { status: 200, body: { accepted: true } };
        }

        if (path.startsWith('/api/admin/')) {
            if (!isSupportStaff(authSession, getEnv)) {
                throw new APIError(403, 'Administrator support privileges are required.');
            }

            const buildAdminTicketContext = async (ticketId, { revealIp = false } = {}) => {
                if (typeof db.findSupportTicket !== 'function') {
                    throw new APIError(503, 'Customer support storage is not enabled.');
                }
                const ticket = await db.findSupportTicket(ticketId);
                if (!ticket) {
                    throw new APIError(404, '未找到对应客服工单。');
                }
                const messages = typeof db.listSupportMessages === 'function'
                    ? await db.listSupportMessages(ticketId, 200)
                    : [];

                let order = null;
                let userOrders = [];
                if (ticket.user_id && typeof db.listBillingOrders === 'function') {
                    userOrders = await db.listBillingOrders(ticket.user_id, 20).catch(() => []);
                }
                if (ticket.order_id) {
                    if (ticket.user_id && typeof db.findBillingOrder === 'function') {
                        order = await db.findBillingOrder(ticket.user_id, ticket.order_id).catch(() => null);
                    }
                    if (!order && typeof db.findBillingOrderById === 'function') {
                        order = await db.findBillingOrderById(ticket.order_id).catch(() => null);
                    }
                }
                if (!order && userOrders.length) {
                    order = userOrders.find((o) => o.status === 'paid' || o.status === 'refunded') || userOrders[0];
                }

                const ownerUserId = ticket.user_id || order?.user_id || null;
                const [rawEnt, rawTelemetry, pastDecisions, auditRows] = await Promise.all([
                    ownerUserId && typeof db.findEntitlement === 'function'
                        ? db.findEntitlement(ownerUserId).catch(() => null)
                        : Promise.resolve(null),
                    ownerUserId && typeof db.listSecurityTelemetryForUser === 'function'
                        ? db.listSecurityTelemetryForUser(ownerUserId, 40).catch(() => [])
                        : Promise.resolve([]),
                    order?.id && typeof db.findRefundDecisionsByOrder === 'function'
                        ? db.findRefundDecisionsByOrder(order.id, 20).catch(() => [])
                        : (ownerUserId && typeof db.findRefundDecisionsByUser === 'function'
                            ? db.findRefundDecisionsByUser(ownerUserId, 20).catch(() => [])
                            : Promise.resolve([])),
                    ownerUserId && typeof db.listAuditEvents === 'function'
                        ? db.listAuditEvents(ownerUserId, 25).catch(() => [])
                        : Promise.resolve([])
                ]);

                const { entitlement } = await expireRefundGraceIfNeeded({
                    entitlement: rawEnt,
                    db,
                    makeIdFn: makeId
                });

                const paidWindowStart = order?.paid_at || order?.created_at || new Date(Date.now() - 14 * 86_400_000).toISOString();
                let usageSincePaid = { request_count: 0, total_tokens: 0 };
                if (ownerUserId) {
                    if (typeof db.summarizeUsageSince === 'function') {
                        usageSincePaid = await db.summarizeUsageSince(ownerUserId, paidWindowStart).catch(() => usageSincePaid);
                    } else if (typeof db.listInferenceUsage === 'function') {
                        const rows = await db.listInferenceUsage(ownerUserId, 500).catch(() => []);
                        const sinceMs = Date.parse(paidWindowStart);
                        const filtered = rows.filter((r) => !Number.isFinite(sinceMs) || Date.parse(String(r.created_at || '')) >= sinceMs);
                        usageSincePaid = {
                            request_count: filtered.length,
                            total_tokens: filtered.reduce((sum, r) => sum + Math.max(0, Number(r.estimated_tokens || 0)), 0)
                        };
                    }
                }

                let relatedAccountsCount = 0;
                if (ownerUserId && typeof db.countRelatedTelemetryAccounts === 'function') {
                    const deviceHashes = Array.from(new Set(
                        [ticket.device_hash, ...(rawTelemetry || []).map((t) => t.device_hash)].filter(Boolean)
                    ));
                    const ipAddresses = Array.from(new Set(
                        (rawTelemetry || []).map((t) => t.ip_address).filter(Boolean)
                    ));
                    if (deviceHashes.length || ipAddresses.length) {
                        relatedAccountsCount = await db.countRelatedTelemetryAccounts({
                            userId: ownerUserId,
                            deviceHashes,
                            ipAddresses,
                            sinceIso: new Date(Date.now() - 30 * 86_400_000).toISOString()
                        }).catch(() => 0);
                    }
                }

                const paidOrders = userOrders.filter((o) => o.paid_at || o.status === 'paid' || o.status === 'refunded');
                const isFirstPaidOrder = order
                    ? paidOrders.filter((o) => o.id !== order.id && Date.parse(String(o.paid_at || o.created_at || 0)) < Date.parse(String(order.paid_at || order.created_at || 0))).length === 0
                    : true;
                const priorRefundCount = (pastDecisions || []).filter((d) =>
                    ['full', 'partial', 'reject'].includes(d.decision_type) && d.order_id !== order?.id
                ).length;

                const risk = order
                    ? evaluateRefundRiskAndSuggestion({
                        order,
                        usageSincePaid,
                        telemetryEvents: rawTelemetry || [],
                        relatedAccountsCount,
                        priorRefundCount,
                        isFirstPaidOrder,
                        policyEffectiveAt: getEnv('ATLAS_PARTIAL_REFUND_POLICY_EFFECTIVE_AT') || ''
                    })
                    : null;

                return {
                    ticket: withoutTicketSecret(ticket),
                    messages,
                    order: order ? withoutUserId(order) : null,
                    entitlement: entitlement ? withoutUserId(entitlement) : null,
                    usage_since_paid: usageSincePaid,
                    telemetry: (rawTelemetry || []).map((row) => sanitizeTelemetryForAdmin(row, { revealIp })),
                    risk,
                    refund_decisions: pastDecisions || [],
                    audit_events: (auditRows || []).map(withoutUserId)
                };
            };

            if (path === '/api/admin/support/queue' && method === 'GET') {
                if (typeof db.listSupportTickets !== 'function') {
                    throw new APIError(503, 'Customer support storage is not enabled.');
                }
                const tab = text(query.get('tab') || 'waiting_human', 'tab', 32).toLowerCase();
                const search = text(query.get('q') || '', 'q', 80).toLowerCase();
                const limit = Math.min(100, Math.max(1, Number(query.get('limit')) || 60));
                const allRows = await db.listSupportTickets({ userId, includeAll: true, limit: 150 });
                let filtered = (allRows || []).map(withoutTicketSecret);

                if (tab === 'waiting_human') {
                    filtered = filtered.filter((t) => ['open', 'waiting_human', 'ai_replied'].includes(t.status) && t.refund_channel !== 'apple_managed');
                } else if (tab === 'refund') {
                    filtered = filtered.filter((t) => t.category === 'billing' || t.refund_channel === 'merchant_review' || t.refund_channel === 'out_of_band_grace');
                } else if (tab === 'grace_24h') {
                    filtered = filtered.filter((t) => t.refund_channel === 'out_of_band_grace' && t.status !== 'resolved' && t.status !== 'closed');
                } else if (tab === 'apple_redirect') {
                    filtered = filtered.filter((t) => t.refund_channel === 'apple_managed' || t.order_provider === 'app_store');
                } else if (tab === 'other') {
                    filtered = filtered.filter((t) => t.category !== 'billing' && (!t.refund_channel || t.refund_channel === 'none'));
                } else if (tab === 'resolved') {
                    filtered = filtered.filter((t) => t.status === 'resolved' || t.status === 'closed');
                } else if (tab === 'high_risk') {
                    filtered = filtered.filter((t) => t.priority === 'high' || t.priority === 'urgent' || t.refund_channel === 'out_of_band_grace');
                }

                if (search) {
                    filtered = filtered.filter((t) =>
                        String(t.id || '').toLowerCase().includes(search) ||
                        String(t.requester_email || '').toLowerCase().includes(search) ||
                        String(t.order_id || '').toLowerCase().includes(search) ||
                        String(t.subject || '').toLowerCase().includes(search)
                    );
                }

                return {
                    status: 200,
                    body: {
                        tab,
                        tickets: filtered.slice(0, limit),
                        total_count: filtered.length
                    }
                };
            }

            const ticketDetailMatch = path.match(/^\/api\/admin\/support\/tickets\/(TKT-[A-Z0-9]{6,16})$/i);
            if (ticketDetailMatch && method === 'GET') {
                const detail = await buildAdminTicketContext(ticketDetailMatch[1].toUpperCase(), { revealIp: false });
                return { status: 200, body: detail };
            }

            const ipRevealMatch = path.match(/^\/api\/admin\/support\/tickets\/(TKT-[A-Z0-9]{6,16})\/ip-reveal$/i);
            if (ipRevealMatch && method === 'POST') {
                const ticketId = ipRevealMatch[1].toUpperCase();
                const detail = await buildAdminTicketContext(ticketId, { revealIp: true });
                await recordAudit(
                    userId,
                    authSession,
                    'support.ip_revealed',
                    ticketId,
                    `Staff ${authSession.email} revealed full IP addresses for ticket ${ticketId}.`
                );
                return { status: 200, body: { ticket_id: ticketId, telemetry: detail.telemetry } };
            }

            const noteMatch = path.match(/^\/api\/admin\/support\/tickets\/(TKT-[A-Z0-9]{6,16})\/note$/i);
            if (noteMatch && method === 'POST') {
                const ticketId = noteMatch[1].toUpperCase();
                if (typeof db.findSupportTicket !== 'function' || typeof db.insertSupportMessage !== 'function') {
                    throw new APIError(503, 'Customer support storage is not enabled.');
                }
                const ticket = await db.findSupportTicket(ticketId);
                if (!ticket) throw new APIError(404, '未找到对应客服工单。');
                const noteBody = text(payload.body || payload.message, 'body', 4000);
                if (!noteBody || noteBody.length < 2) {
                    throw new APIError(400, '请输入内部备注内容。');
                }
                const nowIso = new Date().toISOString();
                const note = await db.insertSupportMessage({
                    id: makeId('msg'),
                    ticket_id: ticketId,
                    sender_role: 'human_staff',
                    sender_label: `${authSession.email?.split('@')[0] || 'Staff'}（内部备注）`,
                    body: noteBody,
                    is_internal: true,
                    metadata: { internal: true, author_email: authSession.email || null },
                    created_at: nowIso
                });
                return { status: 201, body: { note } };
            }

            const draftMatch = path.match(/^\/api\/admin\/support\/tickets\/(TKT-[A-Z0-9]{6,16})\/ai-draft$/i);
            if (draftMatch && method === 'POST') {
                const ticketId = draftMatch[1].toUpperCase();
                const detail = await buildAdminTicketContext(ticketId, { revealIp: false });
                const result = await runSupportAiDraft({
                    ticket: detail.ticket,
                    messages: detail.messages,
                    riskSummary: detail.risk,
                    getEnv,
                    fetchFn
                });
                return { status: 200, body: result };
            }

            if (path === '/api/admin/refunds/decide' && method === 'POST') {
                let stepUp;
                try {
                    stepUp = verifyAdminStepUpClaim(authSession);
                } catch (err) {
                    if (err instanceof BillingError) throw new APIError(err.status, err.message, err.details);
                    throw err;
                }
                const ticketId = text(payload.ticket_id, 'ticket_id', 32).toUpperCase();
                const decisionType = text(payload.decision_type, 'decision_type', 32).toLowerCase();
                if (!['full', 'partial', 'reject', 'resolve_grace_keep', 'resolve_grace_revoke'].includes(decisionType)) {
                    throw new APIError(400, 'Invalid refund decision_type.');
                }
                const reasonCode = text(payload.reason_code || 'within_policy', 'reason_code', 64).toLowerCase();
                if (!REFUND_REASON_CODES.has(reasonCode)) {
                    throw new APIError(400, 'Invalid refund reason_code.');
                }
                const reasonNote = text(payload.reason_note || '', 'reason_note', 2000);
                const idempotencyKey = text(payload.idempotency_key || `rfd:${ticketId}:${decisionType}:${payload.approved_amount_minor ?? 0}`, 'idempotency_key', 160);
                if (idempotencyKey.length < 8) {
                    throw new APIError(400, 'idempotency_key must be at least 8 characters.');
                }

                const ctx = await buildAdminTicketContext(ticketId, { revealIp: false });
                if (!ctx.order) {
                    throw new APIError(400, '当前工单未关联任何可审核的支付订单。');
                }
                const order = ctx.order;
                if (order.provider === 'app_store') {
                    throw new APIError(400, 'Apple App Store 内购订单仅由 Apple 官方审核退款，禁止后台直接执行。', {
                        code: 'apple_managed_refund'
                    });
                }

                const ownerUserId = ctx.ticket.user_id || ctx.entitlement?.user_id || null;
                const nowIso = new Date().toISOString();
                const chargedMinor = Math.max(0, Math.round(Number(order.paid_amount_minor ?? order.expected_amount_minor ?? 0)));
                const alreadyRefunded = Math.max(0, Math.round(Number(order.refunded_amount_minor || 0)));
                const remainingRefundable = Math.max(0, chargedMinor - alreadyRefunded);

                // Resolve 24h out-of-band partial refund grace hold directly
                if (decisionType === 'resolve_grace_keep' || decisionType === 'resolve_grace_revoke') {
                    const keep = decisionType === 'resolve_grace_keep';
                    if (ownerUserId && typeof db.upsertEntitlement === 'function') {
                        await db.upsertEntitlement(ownerUserId, {
                            user_id: ownerUserId,
                            tier_id: keep ? order.tier_id : 'free',
                            billing_cycle: order.billing_cycle,
                            status: keep ? 'active' : 'refunded',
                            provider: order.provider,
                            provider_subscription_id: ctx.entitlement?.provider_subscription_id || null,
                            provider_customer_id: ctx.entitlement?.provider_customer_id || null,
                            current_period_end: keep ? (ctx.entitlement?.current_period_end || null) : null,
                            last_order_id: order.id,
                            refund_grace_until: null,
                            refund_grace_order_id: null,
                            refund_grace_notified_at: null,
                            updated_at: nowIso
                        });
                    }
                    if (typeof db.updateBillingOrder === 'function') {
                        await db.updateBillingOrder(order.id, {
                            refund_status: 'partial',
                            updated_at: nowIso
                        });
                    }
                    const decision = typeof db.insertRefundDecision === 'function'
                        ? await db.insertRefundDecision({
                            id: makeId('rfd'),
                            ticket_id: ticketId,
                            order_id: order.id,
                            user_id: ownerUserId,
                            provider: order.provider,
                            decision_type: 'partial',
                            execution_mode: 'manual_dashboard_confirmed',
                            entitlement_action: keep ? 'keep' : 'revoke_to_free',
                            currency: order.currency || 'cny',
                            order_amount_minor: Math.round(Number(order.expected_amount_minor || 0)),
                            paid_amount_minor: chargedMinor,
                            suggested_by_usage_minor: ctx.risk?.suggestions?.by_usage_minor ?? null,
                            suggested_by_time_minor: ctx.risk?.suggestions?.by_time_minor ?? null,
                            approved_amount_minor: alreadyRefunded,
                            reason_code: keep ? 'grace_resolved_keep' : 'grace_resolved_revoke',
                            reason_note: reasonNote,
                            risk_snapshot: ctx.risk || {},
                            provider_refund_id: null,
                            actor_user_id: userId,
                            actor_email: authSession.email,
                            step_up_method: stepUp.method,
                            step_up_verified_at: stepUp.verifiedAt,
                            idempotency_key: idempotencyKey,
                            error_detail: null,
                            created_at: nowIso,
                            completed_at: nowIso
                        })
                        : null;
                    if (typeof db.updateSupportTicket === 'function') {
                        await db.updateSupportTicket(ticketId, { status: 'resolved', updated_at: nowIso });
                    }
                    await recordAudit(userId, authSession, 'support.refund_grace_resolved', order.id, `Resolved 24h grace (${decisionType})`);
                    return { status: 200, body: { decision, execution_mode: 'manual_dashboard_confirmed', entitlement_action: keep ? 'keep' : 'revoke_to_free' } };
                }

                if (decisionType === 'reject') {
                    const decision = typeof db.insertRefundDecision === 'function'
                        ? await db.insertRefundDecision({
                            id: makeId('rfd'),
                            ticket_id: ticketId,
                            order_id: order.id,
                            user_id: ownerUserId,
                            provider: order.provider,
                            decision_type: 'reject',
                            execution_mode: 'rejected',
                            entitlement_action: 'keep',
                            currency: order.currency || 'cny',
                            order_amount_minor: Math.round(Number(order.expected_amount_minor || 0)),
                            paid_amount_minor: chargedMinor,
                            suggested_by_usage_minor: ctx.risk?.suggestions?.by_usage_minor ?? null,
                            suggested_by_time_minor: ctx.risk?.suggestions?.by_time_minor ?? null,
                            approved_amount_minor: 0,
                            reason_code: reasonCode,
                            reason_note: reasonNote,
                            risk_snapshot: ctx.risk || {},
                            provider_refund_id: null,
                            actor_user_id: userId,
                            actor_email: authSession.email,
                            step_up_method: stepUp.method,
                            step_up_verified_at: stepUp.verifiedAt,
                            idempotency_key: idempotencyKey,
                            error_detail: null,
                            created_at: nowIso,
                            completed_at: nowIso
                        })
                        : null;
                    if (typeof db.updateBillingOrder === 'function') {
                        await db.updateBillingOrder(order.id, { refund_status: 'rejected', updated_at: nowIso });
                    }
                    if (payload.reply_to_user && typeof db.insertSupportMessage === 'function') {
                        await db.insertSupportMessage({
                            id: makeId('msg'),
                            ticket_id: ticketId,
                            sender_role: 'human_staff',
                            sender_label: 'ATLAS 官方支持工程师',
                            body: text(payload.reply_to_user, 'reply_to_user', 4000),
                            is_internal: false,
                            metadata: { event: 'refund_rejected', decision_id: decision?.id || null },
                            created_at: nowIso
                        });
                    }
                    if (typeof db.updateSupportTicket === 'function') {
                        await db.updateSupportTicket(ticketId, { status: 'resolved', updated_at: nowIso });
                    }
                    await notifyRefundDecisionEmail({
                        recipientEmail: ctx.ticket.requester_email,
                        ticketId,
                        orderId: order.id,
                        decisionType: 'reject',
                        currency: order.currency || 'cny',
                        amountMinor: 0,
                        reasonNote: payload.reply_to_user || '',
                        getEnv,
                        fetchFn
                    }).catch(() => false);
                    await recordAudit(userId, authSession, 'support.refund_rejected', order.id, `Rejected refund for ${order.id} (${reasonCode})`);
                    return { status: 200, body: { decision, execution_mode: 'rejected' } };
                }

                // Full or partial refund execution
                const isFull = decisionType === 'full';
                const requestedMinor = isFull
                    ? remainingRefundable
                    : Math.round(Number(payload.approved_amount_minor || 0));
                if (!Number.isFinite(requestedMinor) || requestedMinor <= 0) {
                    throw new APIError(400, '退款金额必须大于 0。');
                }
                if (requestedMinor > remainingRefundable) {
                    throw new APIError(400, `退款金额超出剩余可退上限（${remainingRefundable} 分）。`, {
                        code: 'refund_exceeds_refundable',
                        remaining_refundable_minor: remainingRefundable
                    });
                }

                const entitlementAction = isFull
                    ? 'revoke_to_free'
                    : (payload.entitlement_action === 'revoke_to_free' ? 'revoke_to_free' : 'keep');

                let providerResult;
                try {
                    providerResult = await executeMerchantRefund({
                        provider: order.provider,
                        order,
                        amountMinor: requestedMinor,
                        isFullRefund: isFull,
                        reason: reasonNote || reasonCode,
                        idempotencyKey,
                        getEnv,
                        fetchFn
                    });
                } catch (err) {
                    if (err instanceof BillingError) {
                        throw new APIError(err.status, err.message, err.details);
                    }
                    throw err;
                }

                const decision = typeof db.insertRefundDecision === 'function'
                    ? await db.insertRefundDecision({
                        id: makeId('rfd'),
                        ticket_id: ticketId,
                        order_id: order.id,
                        user_id: ownerUserId,
                        provider: order.provider,
                        decision_type: decisionType,
                        execution_mode: providerResult.executionMode,
                        entitlement_action: entitlementAction,
                        currency: order.currency || 'cny',
                        order_amount_minor: Math.round(Number(order.expected_amount_minor || 0)),
                        paid_amount_minor: chargedMinor,
                        suggested_by_usage_minor: ctx.risk?.suggestions?.by_usage_minor ?? null,
                        suggested_by_time_minor: ctx.risk?.suggestions?.by_time_minor ?? null,
                        approved_amount_minor: requestedMinor,
                        reason_code: reasonCode,
                        reason_note: reasonNote,
                        risk_snapshot: ctx.risk || {},
                        provider_refund_id: providerResult.providerRefundId || null,
                        actor_user_id: userId,
                        actor_email: authSession.email,
                        step_up_method: stepUp.method,
                        step_up_verified_at: stepUp.verifiedAt,
                        idempotency_key: idempotencyKey,
                        error_detail: null,
                        created_at: nowIso,
                        completed_at: providerResult.executionMode === 'api_executed' ? nowIso : null
                    })
                    : null;

                if (providerResult.executionMode === 'api_executed') {
                    const nextRefunded = alreadyRefunded + requestedMinor;
                    if (typeof db.updateBillingOrder === 'function') {
                        await db.updateBillingOrder(order.id, {
                            status: isFull ? 'refunded' : 'paid',
                            refund_status: isFull ? 'full' : 'partial',
                            refunded_amount_minor: nextRefunded,
                            updated_at: nowIso
                        });
                    }
                    if (ownerUserId && typeof db.upsertEntitlement === 'function') {
                        await db.upsertEntitlement(ownerUserId, {
                            user_id: ownerUserId,
                            tier_id: entitlementAction === 'revoke_to_free' ? 'free' : order.tier_id,
                            billing_cycle: order.billing_cycle,
                            status: entitlementAction === 'revoke_to_free' ? 'refunded' : 'active',
                            provider: order.provider,
                            provider_subscription_id: ctx.entitlement?.provider_subscription_id || null,
                            provider_customer_id: ctx.entitlement?.provider_customer_id || null,
                            current_period_end: entitlementAction === 'revoke_to_free' ? null : (ctx.entitlement?.current_period_end || null),
                            last_order_id: order.id,
                            refund_grace_until: null,
                            refund_grace_order_id: null,
                            refund_grace_notified_at: null,
                            updated_at: nowIso
                        });
                    }
                    if (typeof db.updateSupportTicket === 'function') {
                        await db.updateSupportTicket(ticketId, { status: 'resolved', updated_at: nowIso });
                    }
                    await notifyRefundDecisionEmail({
                        recipientEmail: ctx.ticket.requester_email,
                        ticketId,
                        orderId: order.id,
                        decisionType,
                        currency: order.currency || 'cny',
                        amountMinor: requestedMinor,
                        entitlementAction,
                        reasonNote: payload.reply_to_user || '',
                        getEnv,
                        fetchFn
                    }).catch(() => false);
                } else if (typeof db.updateBillingOrder === 'function') {
                    await db.updateBillingOrder(order.id, {
                        refund_status: 'partial_pending_manual',
                        updated_at: nowIso
                    });
                }

                if (payload.reply_to_user && typeof db.insertSupportMessage === 'function') {
                    await db.insertSupportMessage({
                        id: makeId('msg'),
                        ticket_id: ticketId,
                        sender_role: 'human_staff',
                        sender_label: 'ATLAS 官方支持工程师',
                        body: text(payload.reply_to_user, 'reply_to_user', 4000),
                        is_internal: false,
                        metadata: { event: `refund_${decisionType}`, execution_mode: providerResult.executionMode },
                        created_at: nowIso
                    });
                }

                await recordAudit(
                    userId,
                    authSession,
                    `support.refund_${providerResult.executionMode}`,
                    order.id,
                    `${decisionType} refund ${requestedMinor} (${order.currency}) via ${order.provider} [${providerResult.executionMode}]`
                );

                return {
                    status: 200,
                    body: {
                        decision,
                        execution_mode: providerResult.executionMode,
                        provider_refund_id: providerResult.providerRefundId || null,
                        message: providerResult.message,
                        entitlement_action: entitlementAction
                    }
                };
            }

            const confirmManualMatch = path.match(/^\/api\/admin\/refunds\/([A-Za-z0-9_-]{4,80})\/confirm-manual$/i);
            if (confirmManualMatch && method === 'POST') {
                try {
                    verifyAdminStepUpClaim(authSession);
                } catch (err) {
                    if (err instanceof BillingError) throw new APIError(err.status, err.message, err.details);
                    throw err;
                }
                const decisionId = confirmManualMatch[1];
                if (typeof db.findRefundDecision !== 'function' || typeof db.updateRefundDecision !== 'function') {
                    throw new APIError(503, 'Refund decision storage is not enabled.');
                }
                const decision = await db.findRefundDecision(decisionId);
                if (!decision) throw new APIError(404, '未找到对应退款审批记录。');
                if (decision.execution_mode !== 'manual_dashboard_pending') {
                    throw new APIError(409, '该退款决策不处于待人工确认状态。');
                }
                const providerRefundId = text(payload.provider_refund_id, 'provider_refund_id', 160);
                if (!providerRefundId) {
                    throw new APIError(400, '请填写渠道后台的退款单号（provider_refund_id）。');
                }
                const nowIso = new Date().toISOString();
                const updated = await db.updateRefundDecision(decisionId, {
                    execution_mode: 'manual_dashboard_confirmed',
                    provider_refund_id: providerRefundId,
                    reason_note: payload.note ? `${decision.reason_note}\n[人工回填] ${text(payload.note, 'note', 500)}`.trim() : decision.reason_note,
                    completed_at: nowIso
                });
                const order = typeof db.findBillingOrderById === 'function'
                    ? await db.findBillingOrderById(decision.order_id).catch(() => null)
                    : null;
                if (order && typeof db.updateBillingOrder === 'function') {
                    const isFull = decision.decision_type === 'full';
                    await db.updateBillingOrder(order.id, {
                        status: isFull ? 'refunded' : 'paid',
                        refund_status: isFull ? 'full' : 'partial',
                        refunded_amount_minor: Math.max(0, Number(order.refunded_amount_minor || 0)) + Math.max(0, Number(decision.approved_amount_minor || 0)),
                        updated_at: nowIso
                    });
                }
                if (decision.user_id && order && typeof db.upsertEntitlement === 'function') {
                    const shouldRevoke = decision.entitlement_action === 'revoke_to_free';
                    const existingEnt = typeof db.findEntitlement === 'function'
                        ? await db.findEntitlement(decision.user_id).catch(() => null)
                        : null;
                    await db.upsertEntitlement(decision.user_id, {
                        user_id: decision.user_id,
                        tier_id: shouldRevoke ? 'free' : order.tier_id,
                        billing_cycle: order.billing_cycle,
                        status: shouldRevoke ? 'refunded' : 'active',
                        provider: order.provider,
                        provider_subscription_id: existingEnt?.provider_subscription_id || null,
                        provider_customer_id: existingEnt?.provider_customer_id || null,
                        current_period_end: shouldRevoke ? null : (existingEnt?.current_period_end || null),
                        last_order_id: order.id,
                        refund_grace_until: null,
                        refund_grace_order_id: null,
                        refund_grace_notified_at: null,
                        updated_at: nowIso
                    });
                }
                if (decision.ticket_id && typeof db.updateSupportTicket === 'function') {
                    await db.updateSupportTicket(decision.ticket_id, { status: 'resolved', updated_at: nowIso });
                }
                await recordAudit(userId, authSession, 'support.refund_manual_confirmed', decision.order_id, `Confirmed manual refund ${providerRefundId}`);
                return { status: 200, body: { decision: updated } };
            }

            if (path === '/api/admin/refunds/sweep-grace' && method === 'POST') {
                const expiredRows = typeof db.listExpiredGraceEntitlements === 'function'
                    ? await db.listExpiredGraceEntitlements(new Date().toISOString(), 100)
                    : [];
                let downgraded = 0;
                for (const ent of expiredRows) {
                    const res = await expireRefundGraceIfNeeded({ entitlement: ent, db, makeIdFn: makeId });
                    if (res.expired) downgraded += 1;
                }
                return { status: 200, body: { scanned: expiredRows.length, downgraded } };
            }

            throw new APIError(404, 'Admin route not found.');
        }

        if (path === '/api/chat' && method === 'POST') {
            const modelId = text(payload.model || 'atlas-astryv', 'model', 80) || 'atlas-astryv';
            const reasoningDepth = text(payload.reasoning_depth || 'medium', 'reasoning_depth', 24).toLowerCase() || 'medium';
            const persona = text(payload.persona || 'general', 'persona', 32).toLowerCase() || 'general';
            const rawMessages = Array.isArray(payload.messages) ? payload.messages : [];
            if (!rawMessages.length || rawMessages.length > 24) {
                throw new APIError(400, 'messages must contain between 1 and 24 turns.');
            }
            const cleanMessages = rawMessages.map((m) => ({
                role: m?.role === 'assistant' ? 'assistant' : 'user',
                content: text(String(m?.content || ''), 'message content', 16000)
            })).filter((m) => m.content);
            if (!cleanMessages.length || cleanMessages[cleanMessages.length - 1].role !== 'user') {
                throw new APIError(400, 'Final message turn must be a non-empty user prompt.');
            }

            const [entitlement, recentUsage, state] = await Promise.all([
                typeof db.getUserEntitlement === 'function' ? db.getUserEntitlement(userId) : Promise.resolve(null),
                typeof db.listInferenceUsage === 'function' ? db.listInferenceUsage(userId, 200) : Promise.resolve([]),
                getState(userId)
            ]);

            const dayPrefix = new Date().toISOString().slice(0, 10);
            const dailyLimit = resolveDailyHostedQuota(entitlement);
            const dailyUsed = (recentUsage || []).filter((r) => String(r?.created_at || '').startsWith(dayPrefix)).length;
            if (dailyUsed >= dailyLimit) {
                throw new APIError(429, `Daily hosted inference quota reached (${dailyUsed}/${dailyLimit}). Add a BYOK key or upgrade plan.`);
            }

            const tavilyKey = String(getEnv('TAVILY_API_KEY') || '').trim();
            const latestUserText = cleanMessages[cleanMessages.length - 1]?.content || '';
            const webResults = (tavilyKey && shouldAutoWebSearch(cleanMessages, payload.web_search))
                ? await runTavilyWebSearch({ query: latestUserText, apiKey: tavilyKey, fetchFn })
                : [];

            const { modelSpec, systemPrompt, contextRefs } = buildHostedChatPrompt({
                messages: cleanMessages,
                modelId,
                reasoningDepth,
                persona,
                state,
                webResults
            });

            const wantStream = Boolean(payload.stream);
            const startedAt = Date.now();
            const orvyntEndpoint = String(getEnv('ATLAS_ORVYNT_ENDPOINT') || '').trim();
            const orvyntRemoteModel = String(getEnv('ATLAS_ORVYNT_REMOTE_MODEL') || '').trim();
            const orvyntApiKey = String(getEnv('ATLAS_ORVYNT_API_KEY') || '').trim();
            const deepseekKey = String(getEnv('DEEPSEEK_API_KEY') || '').trim();
            const openaiKey = String(getEnv('OPENAI_API_KEY') || '').trim();

            const upstream = await runUpstreamHostedChat({
                messages: cleanMessages,
                systemPrompt,
                modelId,
                modelSpec,
                reasoningDepth,
                stream: wantStream,
                orvyntEndpoint,
                orvyntRemoteModel,
                orvyntApiKey,
                deepseekKey,
                openaiKey,
                fetchFn
            });

            if (!upstream.configured) {
                throw new APIError(503, 'Server hosted AI relay key is not configured.');
            }
            if (!upstream.response.ok) {
                throw new APIError(
                    upstream.response.status === 429 ? 429 : 502,
                    `Hosted AI upstream failed (HTTP ${upstream.response.status}).`
                );
            }

            const inputChars = cleanMessages.reduce((sum, m) => sum + m.content.length, 0);
            const ctype = (upstream.response.headers?.get?.('Content-Type') || '').toLowerCase();

            const recordUsage = async (outputText) => {
                const outputChars = String(outputText || '').length;
                const estimatedTokens = Math.max(32, Math.round((inputChars + outputChars) * 0.75));
                const latencyMs = Math.max(40, Date.now() - startedAt);
                if (typeof db.insertInferenceUsage === 'function') {
                    await db.insertInferenceUsage({
                        id: makeId('inf'),
                        user_id: userId,
                        model: modelId,
                        reasoning_depth: reasoningDepth,
                        input_chars: inputChars,
                        output_chars: outputChars,
                        estimated_tokens: estimatedTokens,
                        latency_ms: latencyMs,
                        source: 'cloud_relay',
                        created_at: new Date().toISOString()
                    }).catch(() => {});
                }
                await recordAudit(
                    userId,
                    authSession,
                    'hosted_chat',
                    modelId,
                    `Cloud inference (${reasoningDepth}) · ${estimatedTokens} est. tokens`,
                    { context_refs: contextRefs.length }
                );
                return { estimatedTokens, latencyMs };
            };

            if (wantStream && ctype.includes('text/event-stream') && upstream.response.body) {
                let collected = '';
                const decoder = new TextDecoder();
                const transform = new TransformStream({
                    transform(chunk, controller) {
                        controller.enqueue(chunk);
                        try {
                            const txt = decoder.decode(chunk, { stream: true });
                            for (const line of txt.split(/\r?\n/)) {
                                const t = line.trim();
                                if (!t.startsWith('data:') || t === 'data: [DONE]') continue;
                                const parsed = JSON.parse(t.slice(5).trim());
                                const delta = parsed?.choices?.[0]?.delta?.content;
                                if (typeof delta === 'string') collected += delta;
                            }
                        } catch (_) {}
                    },
                    async flush() {
                        await recordUsage(collected);
                    }
                });
                return {
                    status: 200,
                    stream: upstream.response.body.pipeThrough(transform),
                    headers: {
                        'Content-Type': 'text/event-stream; charset=utf-8',
                        'X-Atlas-Context-Count': String(contextRefs.length),
                        'X-Atlas-Web-Search-Count': String(webResults.length)
                    }
                };
            }

            const data = await upstream.response.json().catch(() => null);
            const reply = String(data?.choices?.[0]?.message?.content || '').trim();
            if (!reply) {
                throw new APIError(502, 'Hosted AI upstream returned an empty completion.');
            }
            const stats = await recordUsage(reply);
            return {
                status: 200,
                body: {
                    reply,
                    model: modelId,
                    upstream_model: upstream.upstreamModel,
                    context_refs: contextRefs,
                    web_sources: webResults,
                    usage: {
                        estimated_tokens: stats.estimatedTokens,
                        latency_ms: stats.latencyMs,
                        daily_used: dailyUsed + 1,
                        daily_limit: dailyLimit,
                        daily_remaining: Math.max(0, dailyLimit - dailyUsed - 1)
                    }
                }
            };
        }

        if (path === '/api/state' && method === 'GET') {
            return { status: 200, body: await getState(userId) };
        }
        if (path === '/api/state' && method === 'POST') {
            return { status: 200, body: await importLocalState(userId, payload) };
        }
        if (path === '/api/sync/changes' && method === 'GET') {
            return { status: 200, body: await getSyncChanges(userId, query) };
        }
        if (path === '/api/sync/push' && method === 'POST') {
            return pushSyncBatch(userId, payload, request.headers);
        }
        if (path === '/api/conflicts/resolve' && method === 'POST') {
            return resolveConflict(userId, payload, request.headers);
        }

        if (path === '/api/preferences' && method === 'GET') {
            return { status: 200, body: await getPreferences(userId) };
        }
        if (path === '/api/preferences' && (method === 'PATCH' || method === 'POST')) {
            return updatePreferences(userId, payload, request.headers);
        }

        if (path === '/api/projects' && method === 'GET') {
            const rows = await db.listRows('atlas_projects', userId, { activeOnly: true, order: 'updated_at.desc' });
            return { status: 200, body: { projects: rows.map(withoutUserId) } };
        }
        if (path === '/api/projects' && method === 'POST') {
            return createProject(userId, payload, request.headers);
        }
        const projectMatch = path.match(/^\/api\/projects\/([A-Za-z0-9_-]+)$/);
        if (projectMatch && method === 'PATCH') {
            return updateProject(userId, projectMatch[1], payload, request.headers);
        }
        if (projectMatch && method === 'DELETE') {
            return deleteProject(userId, projectMatch[1], payload, request.headers);
        }

        if (path === '/api/memories' && method === 'GET') {
            const category = query.get('category');
            const filters = category && VALID_MEMORY_CATEGORIES.has(category)
                ? { activeOnly: true, category, order: 'updated_at.desc' }
                : { activeOnly: true, order: 'updated_at.desc' };
            const rows = await db.listRows('atlas_memories', userId, filters);
            return { status: 200, body: { memories: rows.map(withoutUserId) } };
        }
        if (path === '/api/memories' && method === 'POST') {
            return createMemory(userId, payload, request.headers);
        }
        const memoryMatch = path.match(/^\/api\/memories\/([A-Za-z0-9_-]+)$/);
        if (memoryMatch && method === 'PATCH') {
            return updateMemory(userId, memoryMatch[1], payload, request.headers);
        }
        if (memoryMatch && method === 'DELETE') {
            return deleteMemory(userId, memoryMatch[1], payload, request.headers);
        }

        if (path === '/api/tasks' && method === 'GET') {
            const rows = await db.listRows('atlas_tasks', userId, { activeOnly: true, order: 'updated_at.desc' });
            return { status: 200, body: { tasks: sortTasks(rows).map(withoutUserId) } };
        }
        if (path === '/api/tasks' && method === 'POST') {
            return createTask(userId, payload, request.headers);
        }
        const taskMatch = path.match(/^\/api\/tasks\/([A-Za-z0-9_-]+)$/);
        if (taskMatch && method === 'PATCH') {
            return updateTask(userId, taskMatch[1], payload, request.headers);
        }
        if (taskMatch && method === 'DELETE') {
            return deleteTask(userId, taskMatch[1], payload, request.headers);
        }

        if (path === '/api/inbox' && method === 'GET') {
            const rows = await db.listRows('atlas_inbox_items', userId, { activeOnly: true, order: 'created_at.desc' });
            return { status: 200, body: { inbox: rows.map(withoutUserId) } };
        }
        if (path === '/api/inbox' && method === 'POST') {
            return createInboxItem(userId, payload, request.headers);
        }
        const inboxMatch = path.match(/^\/api\/inbox\/([A-Za-z0-9_-]+)$/);
        if (inboxMatch && method === 'DELETE') {
            return softDeleteEntity(userId, 'atlas_inbox_items', 'inbox', inboxMatch[1], payload, request.headers);
        }
        const promoteMatch = path.match(/^\/api\/inbox\/([A-Za-z0-9_-]+)\/promote$/);
        if (promoteMatch && method === 'POST') {
            return promoteInboxItem(userId, promoteMatch[1], payload, request.headers);
        }

        if (path === '/api/agents/actions' && method === 'GET') {
            const rows = await db.listRows('atlas_agent_actions', userId, { activeOnly: true, order: 'updated_at.desc' });
            return { status: 200, body: { agent_actions: sortActions(rows).map(withoutUserId) } };
        }
        if (path === '/api/agents/actions' && method === 'POST') {
            return createAgentAction(userId, payload, request.headers);
        }
        const decisionMatch = path.match(/^\/api\/agents\/actions\/([A-Za-z0-9_-]+)\/decision$/);
        if (decisionMatch && method === 'POST') {
            return decideAgentAction(userId, decisionMatch[1], payload, request.headers);
        }

        // Phase 7 & V3 Extended Entity Routes (habits, focus-sessions, documents, trips, threads, Horizon, Fabric, Studio)
        const extendedRoutes = [
            { base: '/api/habits', spec: EXTENDED_ENTITY_SPECS.habit },
            { base: '/api/focus-sessions', spec: EXTENDED_ENTITY_SPECS.focus_session },
            { base: '/api/documents', spec: EXTENDED_ENTITY_SPECS.document },
            { base: '/api/trips', spec: EXTENDED_ENTITY_SPECS.trip },
            { base: '/api/threads', spec: EXTENDED_ENTITY_SPECS.thread },
            { base: '/api/horizon-goals', spec: V3_ENTITY_SPECS.horizon_goal },
            { base: '/api/horizon-branches', spec: V3_ENTITY_SPECS.horizon_branch },
            { base: '/api/horizon-runs', spec: V3_ENTITY_SPECS.horizon_run },
            { base: '/api/fabric-records', spec: V3_ENTITY_SPECS.fabric_record },
            { base: '/api/fabric-snapshots', spec: V3_ENTITY_SPECS.fabric_snapshot },
            { base: '/api/studio-artifacts', spec: V3_ENTITY_SPECS.studio_artifact }
        ];
        if (path === '/api/horizon-runs/pending-approvals' && method === 'GET') {
            const rows = await listOptionalRows('atlas_horizon_runs', userId, { activeOnly: true, order: 'updated_at.asc' });
            const pending = rows
                .filter((r) => r.status === 'awaitingApproval' || r.status === 'awaitingPermission')
                .map(withoutUserId);
            return { status: 200, body: { pending_approvals: pending } };
        }
        const horizonRunDecisionMatch = path.match(/^\/api\/horizon-runs\/([A-Za-z0-9_-]+)\/decision$/);
        if (horizonRunDecisionMatch && method === 'POST') {
            const decision = String(payload.decision || '').trim().toLowerCase();
            if (!['approve', 'reject', 'cancel'].includes(decision)) {
                throw new APIError(400, 'decision must be approve, reject, or cancel.');
            }
            const nextStatus = decision === 'approve' ? 'pending' : 'cancelled';
            const updated = await updateExtendedEntity(userId, V3_ENTITY_SPECS.horizon_run, horizonRunDecisionMatch[1], {
                status: nextStatus,
                base_version: payload.base_version,
                device_id: payload.device_id
            }, request.headers);
            return { status: updated.status, body: { decision, horizon_run: updated.body.horizon_run } };
        }
        for (const route of extendedRoutes) {
            if (path === route.base && method === 'GET') {
                const rows = await listOptionalRows(route.spec.table, userId, { activeOnly: true, order: route.spec.order });
                return { status: 200, body: { [route.spec.listKey]: rows.map(withoutUserId) } };
            }
            if (path === route.base && method === 'POST') {
                return createExtendedEntity(userId, route.spec, payload, request.headers);
            }
            const itemMatch = path.match(new RegExp(`^${route.base}/([A-Za-z0-9_-]+)$`));
            if (itemMatch && method === 'PATCH') {
                return updateExtendedEntity(userId, route.spec, itemMatch[1], payload, request.headers);
            }
            if (itemMatch && method === 'DELETE') {
                return softDeleteEntity(userId, route.spec.table, route.spec.entityType, itemMatch[1], payload, request.headers);
            }
        }

        const threadMsgMatch = path.match(/^\/api\/threads\/([A-Za-z0-9_-]+)\/messages$/);
        if (threadMsgMatch && method === 'GET') {
            const rows = await listOptionalRows('atlas_conversation_messages', userId, { activeOnly: true, order: 'created_at.asc' });
            const filtered = rows.filter((m) => m.thread_id === threadMsgMatch[1]).map(withoutUserId);
            return { status: 200, body: { messages: filtered } };
        }
        if (threadMsgMatch && method === 'POST') {
            return createThreadMessage(userId, threadMsgMatch[1], payload, request.headers);
        }

        if (path === '/api/export' && method === 'GET') {
            const state = await getState(userId);
            const format = query.get('format') || 'json';
            return { status: 200, body: buildExportBundle(format, state) };
        }
        if (path === '/api/import' && method === 'POST') {
            return importUserBundle(userId, payload, request.headers);
        }

        // Phase 10 Proactive Automations, Briefings & Approval-Gated Inbox Triage
        if (path === '/api/automations' && method === 'GET') {
            const rows = await listOptionalRows('atlas_automation_rules', userId, { activeOnly: true, order: 'updated_at.desc' });
            return { status: 200, body: { automations: rows.map(withoutUserId) } };
        }
        if (path === '/api/automations' && method === 'POST') {
            const spec = sanitizeAutomationRuleInput(payload, { APIError, text });
            const ruleId = payload.id ? validId(payload.id, 'id') : makeId('aut');
            const ts = new Date().toISOString();
            const saved = await db.insertRow(
                'atlas_automation_rules',
                {
                    user_id: userId,
                    id: ruleId,
                    ...spec,
                    last_run_at: payload.last_run_at ? isoDate(payload.last_run_at) : null,
                    version: 1,
                    created_at: ts,
                    updated_at: ts
                },
                { upsert: true }
            );
            return { status: 201, body: { automation: withoutUserId(saved) } };
        }
        const autoMatch = path.match(/^\/api\/automations\/([A-Za-z0-9_-]+)$/);
        if (autoMatch && method === 'PATCH') {
            const existing = await db.findRow('atlas_automation_rules', userId, autoMatch[1]);
            if (!existing || existing.deleted_at) throw new APIError(404, 'Automation rule not found.');
            const patch = { updated_at: new Date().toISOString(), version: Number(existing.version || 1) + 1 };
            if (Object.hasOwn(payload, 'title')) patch.title = text(payload.title, 'title', 120);
            if (Object.hasOwn(payload, 'is_enabled')) patch.is_enabled = Boolean(payload.is_enabled);
            if (Object.hasOwn(payload, 'schedule_hour')) patch.schedule_hour = Number(payload.schedule_hour);
            if (Object.hasOwn(payload, 'schedule_minute')) patch.schedule_minute = Number(payload.schedule_minute);
            if (Object.hasOwn(payload, 'last_run_at')) patch.last_run_at = payload.last_run_at ? isoDate(payload.last_run_at) : null;
            const updated = await db.updateRowWithVersion('atlas_automation_rules', userId, autoMatch[1], existing.version, patch);
            return { status: 200, body: { automation: withoutUserId(updated || { ...existing, ...patch }) } };
        }
        if (autoMatch && method === 'DELETE') {
            const existing = await db.findRow('atlas_automation_rules', userId, autoMatch[1]);
            if (!existing) throw new APIError(404, 'Automation rule not found.');
            await db.updateRowWithVersion('atlas_automation_rules', userId, autoMatch[1], existing.version || 1, {
                deleted_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                version: Number(existing.version || 1) + 1
            });
            return { status: 200, body: { deleted: true, id: autoMatch[1] } };
        }

        if (path === '/api/briefings' && method === 'GET') {
            const rows = await listOptionalRows('atlas_briefings', userId, { activeOnly: true, order: 'created_at.desc' });
            return { status: 200, body: { briefings: rows.map(withoutUserId) } };
        }
        if (path === '/api/briefings/generate' && method === 'POST') {
            const state = await getState(userId);
            const dayKey = payload.day_key && /^\d{4}-\d{2}-\d{2}$/.test(String(payload.day_key))
                ? String(payload.day_key)
                : new Date().toISOString().slice(0, 10);
            const generated = buildServerBriefing({
                type: String(payload.briefing_type || 'morning'),
                tasks: state.tasks,
                memories: state.memories,
                inbox: state.inbox,
                habits: state.habits,
                focusSessions: state.focus_sessions,
                dayKey
            });
            const ts = new Date().toISOString();
            const saved = await db.insertRow(
                'atlas_briefings',
                {
                    id: makeId('brf'),
                    user_id: userId,
                    ...generated,
                    generated_by: 'server',
                    created_at: ts,
                    updated_at: ts
                },
                { upsert: true }
            );
            return { status: 201, body: { briefing: withoutUserId(saved) } };
        }
        if (path === '/api/agents/triage-inbox' && method === 'POST') {
            const [inboxItems, projects, existingActions] = await Promise.all([
                db.listRows('atlas_inbox_items', userId, { activeOnly: true, order: 'created_at.desc' }),
                db.listRows('atlas_projects', userId, { activeOnly: true, order: 'updated_at.desc' }),
                db.listRows('atlas_agent_actions', userId, { activeOnly: true, order: 'updated_at.desc' })
            ]);
            const existingIds = new Set(existingActions.map((a) => a.id));
            const candidates = buildInboxTriageProposals({
                userId,
                inboxItems,
                projects,
                nowIso: new Date().toISOString()
            });
            const created = [];
            for (const candidate of candidates) {
                if (existingIds.has(candidate.id)) continue;
                const saved = await db.insertRow('atlas_agent_actions', candidate, { upsert: true });
                created.push(withoutUserId(saved));
            }
            return { status: 201, body: { proposals: created, pending_count: existingActions.filter((a) => a.status === 'pending').length + created.length } };
        }

        if (path === '/api/connectors' && method === 'GET') {
            const rows = await listOptionalRows('atlas_external_connectors', userId, { activeOnly: true, order: 'updated_at.desc' });
            return { status: 200, body: { connectors: rows.map(withoutUserId) } };
        }
        if (path === '/api/connectors' && method === 'POST') {
            const clean = sanitizeConnectorInput(payload, { APIError, text });
            const requestedId = payload.id ? validId(String(payload.id), 'connectorId') : makeId('conn');
            const existing = await db.findRow('atlas_external_connectors', userId, requestedId);
            const ts = new Date().toISOString();
            if (existing && !existing.deleted_at) {
                const updated = await db.updateRowWithVersion('atlas_external_connectors', userId, requestedId, existing.version || 1, {
                    ...clean,
                    version: Number(existing.version || 1) + 1,
                    updated_at: ts
                });
                return { status: 200, body: { connector: withoutUserId(updated || { ...existing, ...clean }) } };
            }
            const created = await db.insertRow(
                'atlas_external_connectors',
                {
                    id: requestedId,
                    user_id: userId,
                    ...clean,
                    version: 1,
                    deleted_at: null,
                    created_at: ts,
                    updated_at: ts
                },
                { upsert: true }
            );
            return { status: 201, body: { connector: withoutUserId(created) } };
        }
        const connectorQueryMatch = path.match(/^\/api\/connectors\/([A-Za-z0-9_-]{1,80})\/query$/);
        if (connectorQueryMatch && method === 'POST') {
            const connectorId = connectorQueryMatch[1];
            const connector = await db.findRow('atlas_external_connectors', userId, connectorId);
            if (!connector || connector.deleted_at) throw new APIError(404, 'Connector not found.');
            if (connector.is_enabled === false) throw new APIError(403, 'Connector is disabled.');
            if (connector.kind === 'webhook_out') {
                throw new APIError(403, 'Write/Webhook connectors require approval via /api/connectors/:id/webhook-proposal.');
            }
            const queryText = text(payload.query || connector.config?.repo || '', 'query', 240);
            try {
                const result = await runReadOnlyConnectorQuery({ connector, query: queryText });
                return { status: 200, body: { result } };
            } catch (err) {
                throw new APIError(400, err instanceof Error ? err.message : 'Connector query failed.');
            }
        }
        const connectorWebhookMatch = path.match(/^\/api\/connectors\/([A-Za-z0-9_-]{1,80})\/webhook-proposal$/);
        if (connectorWebhookMatch && method === 'POST') {
            const connectorId = connectorWebhookMatch[1];
            const connector = await db.findRow('atlas_external_connectors', userId, connectorId);
            if (!connector || connector.deleted_at) throw new APIError(404, 'Connector not found.');
            if (connector.kind !== 'webhook_out') {
                throw new APIError(400, 'Only webhook_out connectors can queue webhook dispatch proposals.');
            }
            const ts = new Date().toISOString();
            const proposalTitle = text(payload.title || `外发 Webhook · ${connector.title}`, 'title', 160);
            const endpointUrl = String(connector.config?.endpoint_url || '').trim();
            const bodyPayload = objectPayload(payload.body, 'body');
            const action = {
                id: makeId('act'),
                user_id: userId,
                agent_name: '外部连接器 · Webhook',
                title: proposalTitle,
                summary: endpointUrl
                    ? `目标端点：${endpointUrl}（外发出站操作，必须经您人工核准后才会记录执行）`
                    : '外发 Webhook 提案，请先检查目标域名并确认批准。',
                action_type: 'create_memory',
                payload: {
                    content: `[Webhook Proposal] ${connector.title} -> ${endpointUrl || 'unconfigured'}`,
                    category: 'work',
                    tags: ['webhook_out', connector.id],
                    webhook_out: true,
                    connector_id: connector.id,
                    endpoint_url: endpointUrl,
                    body: bodyPayload
                },
                status: 'pending',
                version: 1,
                deleted_at: null,
                created_at: ts,
                updated_at: ts
            };
            const created = await db.insertRow('atlas_agent_actions', action, { upsert: true });
            return { status: 201, body: { proposal: withoutUserId(created), requires_approval: true } };
        }
        const connectorMatch = path.match(/^\/api\/connectors\/([A-Za-z0-9_-]{1,80})$/);
        if (connectorMatch && method === 'DELETE') {
            const existing = await db.findRow('atlas_external_connectors', userId, connectorMatch[1]);
            if (!existing) throw new APIError(404, 'Connector not found.');
            await db.updateRowWithVersion('atlas_external_connectors', userId, connectorMatch[1], existing.version || 1, {
                deleted_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                version: Number(existing.version || 1) + 1
            });
            return { status: 200, body: { deleted: true, id: connectorMatch[1] } };
        }

        if (path === '/api/billing/status' && method === 'GET') {
            const [rawEntitlement, orders] = await Promise.all([
                typeof db.findEntitlement === 'function' ? db.findEntitlement(userId) : Promise.resolve(null),
                typeof db.listBillingOrders === 'function' ? db.listBillingOrders(userId, 10) : Promise.resolve([])
            ]);
            const { entitlement } = await expireRefundGraceIfNeeded({
                entitlement: rawEntitlement,
                db,
                makeIdFn: makeId
            });
            const configuredProvider = String(getEnv('ATLAS_BILLING_PROVIDER') || 'creem').trim().toLowerCase();
            const refundGrace = entitlement?.refund_grace_until
                ? { order_id: entitlement.refund_grace_order_id || entitlement.last_order_id || null, grace_until: entitlement.refund_grace_until }
                : null;
            return {
                status: 200,
                body: {
                    entitlement: entitlement ? withoutUserId(entitlement) : { tier_id: 'free', status: 'inactive' },
                    refund_grace: refundGrace,
                    orders: (orders || []).map(withoutUserId),
                    provider: configuredProvider === 'lemonsqueezy' ? 'lemonsqueezy' : 'creem',
                    plans: Object.values(BILLING_PLANS)
                }
            };
        }
        if (path === '/api/billing/orders' && method === 'GET') {
            const [webOrders, appStoreTxs] = await Promise.all([
                typeof db.listBillingOrders === 'function' ? db.listBillingOrders(userId, 30) : Promise.resolve([]),
                typeof db.listAppStoreTransactionsForUser === 'function' ? db.listAppStoreTransactionsForUser(userId, 30) : Promise.resolve([])
            ]);
            const normalized = [
                ...(webOrders || []).map((o) => ({
                    id: o.id,
                    provider: o.provider,
                    tier_id: o.tier_id,
                    billing_cycle: o.billing_cycle,
                    currency: o.currency,
                    amount_minor: o.paid_amount_minor ?? o.expected_amount_minor,
                    refunded_amount_minor: o.refunded_amount_minor ?? 0,
                    status: o.status,
                    refund_status: o.refund_status || 'none',
                    paid_at: o.paid_at || o.created_at || null,
                    created_at: o.created_at || null
                })),
                ...(appStoreTxs || []).map((tx) => ({
                    id: tx.original_transaction_id,
                    transaction_id: tx.transaction_id,
                    provider: 'app_store',
                    tier_id: tx.tier_id,
                    billing_cycle: tx.billing_cycle,
                    currency: 'apple_iap',
                    amount_minor: null,
                    refunded_amount_minor: 0,
                    status: tx.revoked_at ? 'refunded' : 'paid',
                    refund_status: tx.revoked_at ? 'full' : 'none',
                    paid_at: tx.updated_at || null,
                    created_at: tx.updated_at || null
                }))
            ];
            return { status: 200, body: { orders: normalized } };
        }
        if (path === '/api/billing/order' && method === 'GET') {
            const orderId = validId(query.get('id') || payload.id || '', 'orderId');
            if (typeof db.findBillingOrder !== 'function') {
                throw new APIError(503, 'Billing ledger storage is not enabled.');
            }
            const order = await db.findBillingOrder(userId, orderId);
            if (!order) throw new APIError(404, 'Billing order not found.');
            return { status: 200, body: { order: withoutUserId(order) } };
        }
        if (path === '/api/billing/app-store/sync' && method === 'POST') {
            try {
                const allowXcode = String(getEnv('ALLOW_XCODE_STOREKIT_SYNC') || '').trim().toLowerCase() === 'true';
                const verified = await verifyStoreKitSignedTransaction({
                    signedTransaction: payload.signed_transaction,
                    allowXcodeEnvironment: allowXcode,
                    allowUnsignedSpkiOverride: payload._test_spki_key || null,
                });

                if (typeof db.findAppStoreTransaction === 'function') {
                    const existingTx = await db.findAppStoreTransaction(verified.originalTransactionId);
                    if (existingTx && existingTx.user_id !== userId) {
                        throw new APIError(409, 'This App Store subscription is already linked to another ATLAS account.');
                    }
                }

                const nowIso = new Date().toISOString();
                if (typeof db.upsertAppStoreTransaction === 'function') {
                    await db.upsertAppStoreTransaction({
                        original_transaction_id: verified.originalTransactionId,
                        user_id: userId,
                        transaction_id: verified.transactionId,
                        product_id: verified.productId,
                        tier_id: verified.tierId,
                        billing_cycle: verified.billingCycle,
                        environment: verified.environment,
                        expires_at: verified.expiresAt,
                        revoked_at: verified.revokedAt,
                        updated_at: nowIso,
                    });
                }

                const currentEnt = typeof db.findEntitlement === 'function' ? await db.findEntitlement(userId) : null;
                let finalEntitlement = currentEnt;
                const currentRank = currentEnt?.status === 'active' ? (TIER_RANK[currentEnt.tier_id] || 0) : 0;
                const incomingRank = verified.isActive ? (TIER_RANK[verified.tierId] || 0) : 0;

                if (typeof db.upsertEntitlement === 'function') {
                    if (verified.isActive && (incomingRank >= currentRank || currentEnt?.provider === 'app_store')) {
                        finalEntitlement = await db.upsertEntitlement(userId, {
                            user_id: userId,
                            tier_id: verified.tierId,
                            billing_cycle: verified.billingCycle,
                            status: 'active',
                            provider: 'app_store',
                            provider_subscription_id: verified.originalTransactionId,
                            provider_customer_id: null,
                            current_period_end: verified.expiresAt,
                            last_order_id: currentEnt?.last_order_id || null,
                            updated_at: nowIso,
                        });
                    } else if (!verified.isActive && currentEnt?.provider === 'app_store' &&
                               currentEnt?.provider_subscription_id === verified.originalTransactionId) {
                        finalEntitlement = await db.upsertEntitlement(userId, {
                            user_id: userId,
                            tier_id: 'free',
                            billing_cycle: verified.billingCycle,
                            status: verified.revokedAt ? 'refunded' : 'canceled',
                            provider: 'app_store',
                            provider_subscription_id: verified.originalTransactionId,
                            provider_customer_id: null,
                            current_period_end: verified.expiresAt,
                            last_order_id: currentEnt?.last_order_id || null,
                            updated_at: nowIso,
                        });
                    }
                }

                return {
                    status: 200,
                    body: {
                        synced: true,
                        transaction: verified,
                        entitlement: finalEntitlement ? withoutUserId(finalEntitlement) : { tier_id: 'free', status: 'inactive' },
                    },
                };
            } catch (err) {
                if (err instanceof BillingError) {
                    throw new APIError(err.status, err.message, err.details);
                }
                throw err;
            }
        }
        if (path === '/api/notifications/email' && method === 'POST') {
            try {
                const idempotencyKey = optionalIdempotencyKey(payload, request.headers);
                const result = await dispatchNotificationEmail({
                    userId,
                    authEmail: authSession.email,
                    payload,
                    idempotencyKey,
                    getEnv,
                    fetchFn,
                    db,
                });
                return { status: 200, body: result };
            } catch (err) {
                if (err instanceof BillingError) {
                    throw new APIError(err.status, err.message, err.details);
                }
                throw err;
            }
        }
        if (path === '/api/devices' && method === 'GET') {
            const [devices, syncSeq] = await Promise.all([
                typeof db.listDevicePushTokens === 'function' ? db.listDevicePushTokens(userId) : Promise.resolve([]),
                typeof db.getCursorSeq === 'function' ? db.getCursorSeq(userId) : Promise.resolve(0)
            ]);
            return {
                status: 200,
                body: {
                    devices: (devices || []).map(withoutUserId),
                    sync_seq: syncSeq
                }
            };
        }
        if (path === '/api/tokens' && method === 'GET') {
            if (typeof db.listApiTokens !== 'function') {
                throw new APIError(503, 'Personal API token storage is not enabled.');
            }
            const rows = await db.listApiTokens(userId);
            return {
                status: 200,
                body: {
                    tokens: (rows || []).map((row) => {
                        const clean = withoutUserId(row);
                        delete clean.token_hash;
                        return clean;
                    })
                }
            };
        }
        if (path === '/api/tokens' && method === 'POST') {
            if (typeof db.insertApiToken !== 'function') {
                throw new APIError(503, 'Personal API token storage is not enabled.');
            }
            const name = text(payload.name, 'name', 80);
            if (!name) throw new APIError(400, 'Token name is required.');
            const scopes = sanitizeScopes(payload.scopes);
            if (!scopes) throw new APIError(400, 'scopes must contain read or write.');
            const existing = typeof db.listApiTokens === 'function' ? await db.listApiTokens(userId) : [];
            const activeCount = (existing || []).filter((t) => !t.revoked_at).length;
            if (activeCount >= 10) {
                throw new APIError(409, 'Maximum 10 active personal API tokens allowed; revoke an unused token first.');
            }
            const generated = generatePersonalApiToken();
            const tokenHash = await sha256Hex(generated.plaintext);
            const nowIso = new Date().toISOString();
            const saved = await db.insertApiToken({
                id: generated.id,
                user_id: userId,
                name,
                token_prefix: generated.prefix,
                token_hash: tokenHash,
                scopes,
                created_at: nowIso,
                last_used_at: null,
                revoked_at: null
            });
            const clean = withoutUserId(saved || {
                id: generated.id,
                name,
                token_prefix: generated.prefix,
                scopes,
                created_at: nowIso
            });
            delete clean.token_hash;
            await recordAudit(userId, authSession, 'token_issued', clean.id, `Issued PAT "${name}" (${scopes.join('+')})`);
            return {
                status: 201,
                body: {
                    token: clean,
                    plaintext_token: generated.plaintext
                }
            };
        }
        const tokenMatch = path.match(/^\/api\/tokens\/([A-Za-z0-9_-]{4,80})$/);
        if (tokenMatch && method === 'DELETE') {
            if (typeof db.revokeApiToken !== 'function') {
                throw new APIError(503, 'Personal API token storage is not enabled.');
            }
            const revoked = await db.revokeApiToken(userId, tokenMatch[1], new Date().toISOString());
            if (!revoked) throw new APIError(404, 'API token not found or already revoked.');
            await recordAudit(userId, authSession, 'token_revoked', tokenMatch[1], `Revoked PAT ${tokenMatch[1]}`);
            return { status: 200, body: { revoked: true, id: tokenMatch[1] } };
        }
        if (path === '/api/shares' && method === 'GET') {
            if (typeof db.listSharedSnapshots !== 'function') {
                throw new APIError(503, 'Shared snapshots storage is not enabled.');
            }
            const rows = await db.listSharedSnapshots(userId, 20);
            return {
                status: 200,
                body: { shares: (rows || []).map(withoutUserId) }
            };
        }
        if (path === '/api/shares' && method === 'POST') {
            if (typeof db.insertSharedSnapshot !== 'function') {
                throw new APIError(503, 'Shared snapshots storage is not enabled.');
            }
            const clean = normalizeShareInput(payload, { APIError, text });
            const slug = makeShareSlug();
            const created = await db.insertSharedSnapshot({
                slug,
                user_id: userId,
                ...clean,
                created_at: new Date().toISOString()
            });
            await recordAudit(userId, authSession, 'share_created', slug, `Published public share (${clean.kind}): ${clean.title}`);
            return {
                status: 201,
                body: {
                    share: withoutUserId(created || { slug, ...clean }),
                    share_url: `https://wwwatlasai.com/share.html?s=${slug}`
                }
            };
        }
        const shareMatch = path.match(/^\/api\/shares\/([A-Za-z0-9_-]{8,48})$/);
        if (shareMatch && method === 'DELETE') {
            if (typeof db.deleteSharedSnapshot !== 'function') {
                throw new APIError(503, 'Shared snapshots storage is not enabled.');
            }
            const deleted = await db.deleteSharedSnapshot(userId, shareMatch[1]);
            if (!deleted) throw new APIError(404, 'Shared snapshot not found.');
            await recordAudit(userId, authSession, 'share_deleted', shareMatch[1], `Deleted shared snapshot ${shareMatch[1]}`);
            return { status: 200, body: { deleted: true, slug: shareMatch[1] } };
        }

        if (path === '/api/devices/push-token' && method === 'POST') {
            const deviceId = sanitizeDeviceId(payload.device_id, '');
            if (!deviceId || deviceId.length < 4) {
                throw new APIError(400, 'device_id is invalid.');
            }
            const platform = text(payload.platform || 'ios', 'platform', 16).toLowerCase();
            if (!['ios', 'ipados', 'macos', 'web'].includes(platform)) {
                throw new APIError(400, 'platform is invalid.');
            }
            const tokenKind = text(payload.token_kind || 'live_activity', 'token_kind', 32).toLowerCase();
            if (!['live_activity', 'apns_alert'].includes(tokenKind)) {
                throw new APIError(400, 'token_kind is invalid.');
            }
            const pushToken = text(payload.push_token, 'push_token', 512);
            if (pushToken.length < 16) {
                throw new APIError(400, 'push_token is too short.');
            }
            const activityId = payload.activity_id == null ? null : text(payload.activity_id, 'activity_id', 128);
            const threadId = payload.thread_id == null ? null : validId(String(payload.thread_id), 'thread_id');
            if (typeof db.upsertDevicePushToken === 'function') {
                const saved = await db.upsertDevicePushToken({
                    user_id: userId,
                    device_id: deviceId,
                    platform,
                    token_kind: tokenKind,
                    push_token: pushToken,
                    activity_id: activityId || null,
                    thread_id: threadId || null,
                    updated_at: new Date().toISOString(),
                });
                return { status: 200, body: { registered: true, device: withoutUserId(saved) } };
            }
            return { status: 200, body: { registered: true } };
        }
        if (path === '/api/devices/push-token' && method === 'DELETE') {
            const deviceId = sanitizeDeviceId(payload.device_id || query.get('device_id'), '');
            const tokenKind = text(payload.token_kind || query.get('token_kind') || 'live_activity', 'token_kind', 32).toLowerCase();
            if (!deviceId) throw new APIError(400, 'device_id is required.');
            if (typeof db.deleteDevicePushToken === 'function') {
                await db.deleteDevicePushToken(userId, deviceId, tokenKind);
            }
            return { status: 200, body: { deleted: true } };
        }
        if (path === '/api/devices/push-token/dispatch' && method === 'POST') {
            if (Array.isArray(authSession?.amr) && authSession.amr.includes('pat')) {
                throw new APIError(403, 'Live Activity push dispatch requires a signed-in user session.');
            }
            const pushToken = text(payload.push_token, 'push_token', 512);
            const contentState = payload.content_state && typeof payload.content_state === 'object'
                ? payload.content_state
                : {};
            const event = payload.event === 'end' ? 'end' : 'update';
            const alert = payload.alert && typeof payload.alert === 'object' ? payload.alert : null;
            const dispatchResult = await dispatchLiveActivityApnsPush({
                pushToken,
                bundleId: payload.bundle_id ? text(payload.bundle_id, 'bundle_id', 160) : undefined,
                contentState,
                event,
                alert,
                getEnv,
                fetchFn
            });
            return { status: dispatchResult.dispatched ? 200 : 202, body: dispatchResult };
        }
        if (path === '/api/bots/inbound' && method === 'POST') {
            const parsed = sanitizeBotInboundEvent(payload);
            if (!parsed.ok) {
                throw new APIError(400, parsed.error);
            }
            if (typeof db.insertBotInboundEvent !== 'function') {
                return {
                    status: 202,
                    body: {
                        accepted: false,
                        reason: 'bot_relay_storage_unconfigured',
                        event: parsed
                    }
                };
            }
            const row = {
                id: makeId('bin'),
                user_id: userId,
                channel: parsed.channel,
                external_event_id: parsed.external_event_id,
                sender_name: parsed.sender_name,
                summary_text: parsed.summary_text,
                payload_metadata: parsed.payload_metadata,
                processed_at: null,
                created_at: new Date().toISOString()
            };
            const saved = await db.insertBotInboundEvent(row);
            return {
                status: saved ? 201 : 200,
                body: {
                    accepted: true,
                    deduplicated: !saved,
                    event: saved ? withoutUserId(saved) : null
                }
            };
        }
        if (path === '/api/bots/inbound' && method === 'GET') {
            if (typeof db.listBotInboundEvents !== 'function') {
                return { status: 200, body: { events: [] } };
            }
            const limit = Math.min(50, Math.max(1, Number(query.get('limit')) || 20));
            const rows = await db.listBotInboundEvents(userId, limit);
            return { status: 200, body: { events: rows.map(withoutUserId) } };
        }
        if (path === '/api/vectis/token' && method === 'POST') {
            if (Array.isArray(authSession?.amr) && authSession.amr.includes('pat')) {
                throw new APIError(403, 'Vectis session tokens require an interactive user session JWT.');
            }
            const issued = await issueVectisSessionToken({ getEnv, fetchFn });
            if (!issued.ok) {
                throw new APIError(issued.status, issued.error, { message: issued.message });
            }
            return { status: issued.status, body: issued.body };
        }
        if (path === '/api/account' && method === 'DELETE') {
            if (Array.isArray(authSession?.amr) && authSession.amr.includes('pat')) {
                throw new APIError(403, 'Account deletion requires an interactive user session JWT.');
            }
            if (typeof db.deleteAccountData !== 'function' || typeof db.deleteAuthUser !== 'function') {
                throw new APIError(501, 'Authoritative account deletion backend is not configured.');
            }
            if (typeof db.scrubRefundDecisionsForUser === 'function') {
                await db.scrubRefundDecisionsForUser(userId).catch(() => null);
            }
            const stageResult = await db.deleteAccountData(userId, USER_OWNED_TABLES_DELETE_ORDER);
            if (!stageResult?.ok) {
                throw new APIError(500, 'account_deletion_failed', { stage: stageResult?.stage || 'data' });
            }
            const authResult = await db.deleteAuthUser(userId);
            if (!authResult?.ok) {
                throw new APIError(500, 'account_deletion_failed', { stage: 'auth' });
            }
            return { status: 200, body: { ok: true, deleted: true } };
        }
        if (path === '/api/billing/checkout' && method === 'POST') {
            if (typeof db.insertBillingOrder !== 'function') {
                throw new APIError(503, 'Billing ledger storage is not enabled.');
            }
            try {
                await enforceRateLimit({
                    db,
                    scope: 'billing_checkout',
                    subject: userId,
                    windowSeconds: 900,
                    maxHits: 10,
                    APIError
                });
                const stepUpVerifiedAt = verifyStepUpOtpClaim(authSession);
                const allowedHosts = String(getEnv('TURNSTILE_ALLOWED_HOSTNAMES') || '')
                    .split(',')
                    .map((item) => item.trim())
                    .filter(Boolean);
                const turnstileRes = await verifyAndConsumeTurnstile({
                    secretKey: getEnv('TURNSTILE_SECRET_KEY'),
                    token: payload.turnstile_token,
                    request,
                    allowedHostnames: allowedHosts,
                    fetchFn,
                    db,
                    APIError
                });

                const { tierId, billingCycle, currency, expectedAmountMinor } = resolvePlanPricing(
                    payload.tier_id,
                    payload.billing_cycle,
                    payload.currency
                );
                const provider = String(payload.provider || getEnv('ATLAS_BILLING_PROVIDER') || 'creem').trim().toLowerCase();
                if (provider !== 'creem' && provider !== 'lemonsqueezy') {
                    throw new APIError(400, 'Unsupported payment provider.');
                }

                const orderId = makeId('ord');
                const checkout = await createExternalCheckout({
                    provider,
                    orderId,
                    userId,
                    email: authSession.email,
                    tierId,
                    billingCycle,
                    currency,
                    successUrl: payload.success_url,
                    getEnv,
                    fetchFn
                });

                const ts = new Date().toISOString();
                const savedOrder = await db.insertBillingOrder({
                    id: orderId,
                    user_id: userId,
                    provider,
                    tier_id: tierId,
                    billing_cycle: billingCycle,
                    currency,
                    expected_amount_minor: expectedAmountMinor,
                    provider_checkout_id: checkout.providerCheckoutId || null,
                    provider_order_id: null,
                    checkout_url: checkout.checkoutUrl,
                    status: 'pending',
                    turnstile_verified_at: turnstileRes.verifiedAt,
                    step_up_verified_at: stepUpVerifiedAt,
                    paid_at: null,
                    metadata: { hostname: turnstileRes.hostname || null },
                    created_at: ts,
                    updated_at: ts
                });

                if (typeof db.insertSecurityTelemetry === 'function') {
                    const telRow = extractEdgeTelemetry(request, {
                        eventKind: 'checkout',
                        userId,
                        deviceHash: sanitizeDeviceHash(payload.device_hash),
                        orderId,
                        nowIso: ts
                    });
                    await db.insertSecurityTelemetry(telRow).catch(() => null);
                }

                return {
                    status: 201,
                    body: {
                        order: withoutUserId(savedOrder),
                        checkout_url: checkout.checkoutUrl
                    }
                };
            } catch (err) {
                if (err instanceof BillingError) {
                    throw new APIError(err.status, err.message, err.details);
                }
                throw err;
            }
        }

        throw new APIError(404, 'Not found.');
    }

    return {
        dispatch,
        policies: CONFLICT_POLICIES
    };
}
