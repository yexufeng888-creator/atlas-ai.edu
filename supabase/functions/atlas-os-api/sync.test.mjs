import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

import { createAuthoritativeHandler } from './server-handler.mjs';

const require = createRequire(import.meta.url);
const AtlasSyncCore = require('../../../assets/js/atlas-sync-core.js');

/**
 * Authoritative in-memory Postgres simulator mirroring 20261124100000_atlas_phase6_sync.sql:
 * - Strict CAS (`updateRowWithVersion` / `updatePreferencesWithVersion`)
 * - Monotonic per-user `sync_seq`
 * - Durable `atlas_sync_operations` ledger for idempotency keys
 * - Soft-delete tombstones (`deleted_at` + bumped `sync_seq`)
 * - Deterministic agent action task IDs preventing duplicate creation
 */
function createAuthoritativePostgresSimulator() {
    const tables = {
        atlas_memories: [],
        atlas_projects: [],
        atlas_tasks: [],
        atlas_inbox_items: [],
        atlas_agent_actions: [],
        atlas_habits: [],
        atlas_focus_sessions: [],
        atlas_documents: [],
        atlas_trips: [],
        atlas_conversation_threads: [],
        atlas_conversation_messages: [],
        atlas_automation_rules: [],
        atlas_briefings: [],
        atlas_external_connectors: []
    };
    const preferencesByUser = new Map();
    const syncOpsByUser = new Map();
    const stateImports = new Map();
    const cursorSeqByUser = new Map();

    function nextSeq(userId) {
        const next = (cursorSeqByUser.get(userId) || 0) + 1;
        cursorSeqByUser.set(userId, next);
        return next;
    }

    function clone(value) {
        return value == null ? value : JSON.parse(JSON.stringify(value));
    }

    const db = {
        _tables: tables,
        _preferences: preferencesByUser,
        _cursors: cursorSeqByUser,
        nextSeq,

        async listRows(table, userId, { activeOnly = true, category, order } = {}) {
            let rows = (tables[table] || []).filter((r) => r.user_id === userId);
            if (activeOnly) rows = rows.filter((r) => !r.deleted_at);
            if (category) rows = rows.filter((r) => r.category === category);
            if (order === 'updated_at.desc') {
                rows = [...rows].sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
            } else if (order === 'created_at.desc') {
                rows = [...rows].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
            }
            return rows.map(clone);
        },

        async listChangesSince(table, userId, sinceSeq, limit) {
            const rows = (tables[table] || [])
                .filter((r) => r.user_id === userId && Number(r.sync_seq || 0) > Number(sinceSeq || 0))
                .sort((a, b) => Number(a.sync_seq || 0) - Number(b.sync_seq || 0))
                .slice(0, limit);
            return rows.map(clone);
        },

        async findRow(table, userId, entityId) {
            const found = (tables[table] || []).find((r) => r.user_id === userId && r.id === entityId);
            return clone(found || null);
        },

        async insertRow(table, row, { upsert = false } = {}) {
            const arr = tables[table];
            const idx = arr.findIndex((r) => r.user_id === row.user_id && r.id === row.id);
            const saved = { ...clone(row), sync_seq: nextSeq(row.user_id) };
            if (idx >= 0) {
                if (!upsert) throw new Error(`Duplicate key in ${table}: ${row.id}`);
                arr[idx] = saved;
            } else {
                arr.push(saved);
            }
            return clone(saved);
        },

        async updateRowWithVersion(table, userId, entityId, expectedVersion, patch) {
            const arr = tables[table];
            const idx = arr.findIndex(
                (r) => r.user_id === userId && r.id === entityId && Number(r.version) === Number(expectedVersion)
            );
            if (idx < 0) return null;
            const next = {
                ...arr[idx],
                ...clone(patch),
                sync_seq: nextSeq(userId)
            };
            arr[idx] = next;
            return clone(next);
        },

        async findPreferences(userId) {
            return clone(preferencesByUser.get(userId) || null);
        },

        async upsertPreferences(userId, row) {
            const existing = preferencesByUser.get(userId);
            const saved = {
                ...(existing || {}),
                ...clone(row),
                user_id: userId,
                sync_seq: nextSeq(userId)
            };
            preferencesByUser.set(userId, saved);
            return clone(saved);
        },

        async updatePreferencesWithVersion(userId, expectedVersion, patch) {
            const existing = preferencesByUser.get(userId);
            if (!existing || Number(existing.version) !== Number(expectedVersion)) return null;
            const updated = {
                ...existing,
                ...clone(patch),
                sync_seq: nextSeq(userId)
            };
            preferencesByUser.set(userId, updated);
            return clone(updated);
        },

        async findSyncOperation(userId, idempotencyKey) {
            const userMap = syncOpsByUser.get(userId);
            return clone(userMap?.get(idempotencyKey) || null);
        },

        async recordSyncOperation(op) {
            if (!syncOpsByUser.has(op.user_id)) syncOpsByUser.set(op.user_id, new Map());
            const map = syncOpsByUser.get(op.user_id);
            if (!map.has(op.idempotency_key)) map.set(op.idempotency_key, clone(op));
        },

        async isStateInitialized(userId) {
            return stateImports.has(userId);
        },

        async getCursorSeq(userId) {
            return cursorSeqByUser.get(userId) || 0;
        },

        async importLocalState(userId, state) {
            stateImports.set(userId, { initialized: true, imported_at: new Date().toISOString() });
            for (const p of state.projects || []) {
                await db.insertRow('atlas_projects', { ...p, user_id: userId, version: 1 }, { upsert: true });
            }
            for (const m of state.memories || []) {
                await db.insertRow('atlas_memories', { ...m, user_id: userId, version: 1 }, { upsert: true });
            }
            for (const t of state.tasks || []) {
                await db.insertRow('atlas_tasks', { ...t, user_id: userId, version: 1 }, { upsert: true });
            }
            return { initialized: true };
        },

        async promoteInboxItem(userId, itemId, taskSpec) {
            const item = await db.findRow('atlas_inbox_items', userId, itemId);
            if (!item) return null;
            const updatedItem = await db.updateRowWithVersion('atlas_inbox_items', userId, itemId, item.version, {
                status: 'promoted',
                promoted_task_id: taskSpec.id,
                version: Number(item.version) + 1,
                updated_at: new Date().toISOString()
            });
            const createdTask = await db.insertRow(
                'atlas_tasks',
                {
                    user_id: userId,
                    id: taskSpec.id,
                    title: taskSpec.title,
                    project: taskSpec.project || '个人工作台',
                    priority: taskSpec.priority || 'medium',
                    status: taskSpec.status || 'todo',
                    due_date: taskSpec.due_date || '待排期',
                    source: 'inbox',
                    version: 1,
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                },
                { upsert: true }
            );
            return { item: updatedItem, task: createdTask };
        },

        async decideAgentAction(userId, actionId, decision) {
            const action = await db.findRow('atlas_agent_actions', userId, actionId);
            if (!action) return null;
            const now = new Date().toISOString();
            const updatedAction = await db.updateRowWithVersion('atlas_agent_actions', userId, actionId, action.version, {
                status: decision === 'approve' ? 'executed' : 'deferred',
                version: Number(action.version) + 1,
                updated_at: now
            });
            let createdEntity = null;
            if (decision === 'approve') {
                if (action.action_type === 'create_memory') {
                    const memId = `mem-act-${action.id.slice(-12)}`;
                    createdEntity = await db.findRow('atlas_memories', userId, memId);
                    if (!createdEntity) {
                        createdEntity = await db.insertRow('atlas_memories', {
                            user_id: userId,
                            id: memId,
                            category: action.payload?.category || 'work',
                            title: action.payload?.title || action.title,
                            content: action.payload?.content || action.summary,
                            tags: ['agent'],
                            confidence: 0.9,
                            version: 1,
                            created_at: now,
                            updated_at: now
                        });
                    }
                } else {
                    const taskId = `task-act-${action.id.slice(-12)}`;
                    createdEntity = await db.findRow('atlas_tasks', userId, taskId);
                    if (!createdEntity) {
                        createdEntity = await db.insertRow('atlas_tasks', {
                            user_id: userId,
                            id: taskId,
                            title: action.payload?.title || action.title,
                            notes: action.summary || '',
                            status: 'todo',
                            priority: action.payload?.priority || 'medium',
                            due_date: action.payload?.due_date || '待排期',
                            project: action.payload?.project || '个人工作台',
                            source: 'agent_action',
                            version: 1,
                            created_at: now,
                            updated_at: now
                        });
                    }
                }
            }
            return { action: updatedAction, created_entity: createdEntity };
        }
    };

    const handler = createAuthoritativeHandler(db);

    async function invoke({ userId = '00000000-0000-4000-8000-000000000001', method, path, payload = {}, idempotencyKey = null }) {
        const parsed = new URL(path, 'https://atlas-api.invalid');
        const headers = new Headers({ 'Content-Type': 'application/json' });
        if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey);
        const request = new Request('https://atlas-api.invalid/functions/v1/atlas-os-api', {
            method: 'POST',
            headers
        });
        try {
            return await handler.dispatch(
                request,
                { method, path: parsed.pathname, query: parsed.searchParams, payload },
                async () => userId
            );
        } catch (err) {
            return {
                status: err.status || 500,
                body: { error: err.message, ...(err.details || {}) }
            };
        }
    }

    return { db, invoke };
}

test('Phase 6: Incremental sync, version tracking, deletion tombstones & multi-device propagation (Web + iPhone + iPad)', async () => {
    const sim = createAuthoritativePostgresSimulator();
    const userId = '11111111-1111-4111-8111-111111111111';

    // iPhone creates a Project and two Tasks
    const projRes = await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/projects',
        idempotencyKey: 'iphone-create-proj-1',
        payload: { id: 'proj-sync-1', name: 'ATLAS Launch', description: 'Phase 6 rollout', device_id: 'iphone-18-pro' }
    });
    assert.equal(projRes.status, 201);
    assert.equal(projRes.body.project.version, 1);

    const taskRes = await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/tasks',
        idempotencyKey: 'iphone-create-task-1',
        payload: { id: 'task-sync-1', title: 'Finalize sync protocol', project: 'ATLAS Launch', project_id: 'proj-sync-1', priority: 'high', device_id: 'iphone-18-pro' }
    });
    assert.equal(taskRes.status, 201);
    assert.equal(taskRes.body.task.version, 1);

    // Web bootstraps and records sync_seq cursor
    const webBootstrap = await sim.invoke({ userId, method: 'GET', path: '/api/state' });
    assert.equal(webBootstrap.status, 200);
    assert.equal(webBootstrap.body.projects.length, 1);
    assert.equal(webBootstrap.body.tasks.length, 1);
    const webCursorAfterBoot = webBootstrap.body.sync_seq;
    assert.ok(webCursorAfterBoot >= 2);

    // iPad soft-deletes a temporary task created after bootstrap -> Web receives tombstone incrementally
    const tempRes = await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/tasks',
        idempotencyKey: 'ipad-create-temp-1',
        payload: { id: 'task-temp-ipad', title: 'Ephemeral Scratch', device_id: 'ipad-m5' }
    });
    assert.equal(tempRes.status, 201);

    const delRes = await sim.invoke({
        userId,
        method: 'DELETE',
        path: '/api/tasks/task-temp-ipad',
        idempotencyKey: 'ipad-del-temp-1',
        payload: { base_version: 1, device_id: 'ipad-m5' }
    });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.deleted, true);
    assert.ok(delRes.body.tombstone.deleted_at);

    // Web queries incremental /api/sync/changes?since_seq=<webCursorAfterBoot>
    const deltaRes = await sim.invoke({ userId, method: 'GET', path: `/api/sync/changes?since_seq=${webCursorAfterBoot}&limit=50` });
    assert.equal(deltaRes.status, 200);
    assert.ok(deltaRes.body.cursor_seq > webCursorAfterBoot);
    const deltaTemp = deltaRes.body.changes.tasks.find((t) => t.id === 'task-temp-ipad');
    assert.ok(deltaTemp?.deleted_at, 'Incremental delta must deliver deletion tombstone for task-temp-ipad');

    // Apply delta into Web local cache using AtlasSyncCore.applyIncrementalDelta
    const webState = {
        tasks: webBootstrap.body.tasks,
        projects: webBootstrap.body.projects,
        memories: [],
        inbox: [],
        agent_actions: [],
        preferences: webBootstrap.body.preferences
    };
    AtlasSyncCore.applyIncrementalDelta(webState, deltaRes.body.changes);
    assert.equal(webState.tasks.some((t) => t.id === 'task-temp-ipad'), false, 'Deleted tombstone must remove task from active Web list');
});

test('Phase 6: Idempotent retry protects against duplicate task creation (POST /api/tasks & decideAgentAction)', async () => {
    const sim = createAuthoritativePostgresSimulator();
    const userId = '22222222-2222-4222-8222-222222222222';

    const createPayload = {
        id: 'task-retry-safe',
        title: 'Must appear only once',
        priority: 'high',
        device_id: 'iphone-1'
    };

    // First request succeeds on server, retry simulates dropped response where client resends same key
    const r1 = await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/tasks',
        idempotencyKey: 'idem-create-task-retry-1',
        payload: createPayload
    });
    const r2 = await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/tasks',
        idempotencyKey: 'idem-create-task-retry-1',
        payload: createPayload
    });
    assert.equal(r1.status, 201);
    assert.equal(r2.status, 201);
    assert.equal(sim.db._tables.atlas_tasks.filter((t) => t.id === 'task-retry-safe').length, 1);

    // Same idempotency key with DIFFERENT payload must be rejected (422)
    const r3 = await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/tasks',
        idempotencyKey: 'idem-create-task-retry-1',
        payload: { ...createPayload, title: 'Tampered payload' }
    });
    assert.equal(r3.status, 422);

    // Agent action approval retry must create at most 1 deterministic task even if retried without cached HTTP response
    await sim.db.insertRow('atlas_agent_actions', {
        user_id: userId,
        id: 'act-retry-1',
        title: 'Approve build release',
        summary: 'Agent suggested creating release task',
        action_type: 'create_task',
        status: 'pending',
        payload: { title: 'Release build v2.0', priority: 'high', project: 'Core' },
        version: 1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    });
    const d1 = await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/agents/actions/act-retry-1/decision',
        idempotencyKey: 'idem-decide-act-1',
        payload: { decision: 'approve' }
    });
    const d2 = await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/agents/actions/act-retry-1/decision',
        idempotencyKey: 'idem-decide-act-1-second-attempt',
        payload: { decision: 'approve' }
    });
    assert.equal(d1.status, 200);
    assert.equal(d2.status, 200);
    assert.equal(
        sim.db._tables.atlas_tasks.filter((t) => t.source === 'agent_action').length,
        1,
        'Repeated agent action decisions must not create duplicate tasks'
    );
});

test('Phase 6: Simultaneous iPhone + Web edits enforce explicit conflict policies across Tasks, Projects, Memories & Preferences', async () => {
    const sim = createAuthoritativePostgresSimulator();
    const userId = '33333333-3333-4333-8333-333333333333';

    // Seed baseline Task, Project, Memory, Preferences
    await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/projects',
        idempotencyKey: 'seed-proj-1',
        payload: { id: 'proj-1', name: 'Roadmap', description: 'Q4 roadmap', status: 'active' }
    });
    await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/tasks',
        idempotencyKey: 'seed-task-1',
        payload: { id: 'task-1', title: 'Write spec', notes: 'Draft v1', priority: 'medium', status: 'todo', project: 'Roadmap', project_id: 'proj-1' }
    });
    await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/memories',
        idempotencyKey: 'seed-mem-1',
        payload: { id: 'mem-1', category: 'work', title: 'Sync Rule', content: 'Postgres is authoritative', tags: ['sync'] }
    });
    await sim.invoke({
        userId,
        method: 'PATCH',
        path: '/api/preferences',
        idempotencyKey: 'seed-prefs-1',
        payload: { theme_mode: 'system', language: 'zh', accent_color: 'blue', base_version: 0 }
    });

    const baseTaskSnapshot = { title: 'Write spec', notes: 'Draft v1', priority: 'medium', status: 'todo', project: 'Roadmap', project_id: 'proj-1', archived_at: null };
    const baseProjSnapshot = { name: 'Roadmap', description: 'Q4 roadmap', color_hex: '#0A84FF', status: 'active' };
    const baseMemSnapshot = { category: 'work', title: 'Sync Rule', content: 'Postgres is authoritative', tags: ['sync'], confidence: 0.9 };

    // A) TASKS: Non-overlapping fields (Web changes priority -> high; iPhone simultaneously changes title) => Auto 3-way merge!
    const webTaskEdit = await sim.invoke({
        userId,
        method: 'PATCH',
        path: '/api/tasks/task-1',
        idempotencyKey: 'web-task-prio-1',
        payload: { priority: 'high', base_version: 1, base_snapshot: baseTaskSnapshot, device_id: 'web' }
    });
    assert.equal(webTaskEdit.status, 200);
    assert.equal(webTaskEdit.body.task.version, 2);

    const iphoneDisjointTaskEdit = await sim.invoke({
        userId,
        method: 'PATCH',
        path: '/api/tasks/task-1',
        idempotencyKey: 'iphone-task-title-1',
        payload: { title: 'Write Phase 6 spec', base_version: 1, base_snapshot: baseTaskSnapshot, device_id: 'iphone' }
    });
    assert.equal(iphoneDisjointTaskEdit.status, 200);
    assert.equal(iphoneDisjointTaskEdit.body.merged, true);
    assert.equal(iphoneDisjointTaskEdit.body.task.title, 'Write Phase 6 spec');
    assert.equal(iphoneDisjointTaskEdit.body.task.priority, 'high');
    assert.equal(iphoneDisjointTaskEdit.body.task.version, 3);

    // TASKS: Same field edited concurrently (Web edits title vs iPad stale v2 edits title) => 409 CONFLICT (NEVER silently overwritten!)
    const webTitleEdit = await sim.invoke({
        userId,
        method: 'PATCH',
        path: '/api/tasks/task-1',
        idempotencyKey: 'web-task-title-2',
        payload: { title: 'Write final Web title', base_version: 3, device_id: 'web' }
    });
    assert.equal(webTitleEdit.status, 200);

    const ipadSameFieldPush = await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/sync/push',
        payload: {
            device_id: 'ipad',
            operations: [
                {
                    idempotency_key: 'ipad-overlap-task-1',
                    entity_type: 'task',
                    entity_id: 'task-1',
                    operation: 'update',
                    base_version: 3,
                    base_snapshot: { ...baseTaskSnapshot, title: 'Write Phase 6 spec', priority: 'high' },
                    payload: { title: 'Write iPad offline title' }
                }
            ]
        }
    });
    assert.equal(ipadSameFieldPush.status, 200);
    assert.equal(ipadSameFieldPush.body.results[0].status, 'conflict');
    assert.equal(ipadSameFieldPush.body.results[0].conflict.policy, 'field_merge_or_prompt');
    assert.deepEqual(ipadSameFieldPush.body.results[0].conflict.conflicting_fields, ['title']);

    // B) PROJECTS: Concurrent rename => 409 preserve_and_prompt_rename (plus cascade on resolve)
    const webRenameProj = await sim.invoke({
        userId,
        method: 'PATCH',
        path: '/api/projects/proj-1',
        idempotencyKey: 'web-proj-rename-1',
        payload: { name: 'Roadmap Web', base_version: 1, base_snapshot: baseProjSnapshot, device_id: 'web' }
    });
    assert.equal(webRenameProj.status, 200);

    const iphoneRenameProj = await sim.invoke({
        userId,
        method: 'PATCH',
        path: '/api/projects/proj-1',
        idempotencyKey: 'iphone-proj-rename-1',
        payload: { name: 'Roadmap Mobile', base_version: 1, base_snapshot: baseProjSnapshot, device_id: 'iphone' }
    });
    assert.equal(iphoneRenameProj.status, 409);
    assert.equal(iphoneRenameProj.body.conflict.policy, 'preserve_and_prompt_rename');

    // User resolves project conflict with keep_both -> zero loss (both "Roadmap Web" & "Roadmap Mobile (副本)" exist!)
    const projResolve = await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/conflicts/resolve',
        idempotencyKey: 'resolve-proj-keep-both-1',
        payload: {
            entity_type: 'project',
            entity_id: 'proj-1',
            resolution: 'keep_both',
            base_version: 2,
            duplicate_id: 'proj-1-copy',
            local_payload: { name: 'Roadmap Mobile', description: 'Q4 roadmap' }
        }
    });
    assert.equal(projResolve.status, 200);
    assert.equal(projResolve.body.created_record.name, 'Roadmap Mobile (副本)');

    // C) MEMORIES: Even disjoint title vs content concurrent edit MUST NOT auto-merge silently -> 409 preserve_both_or_prompt!
    await sim.invoke({
        userId,
        method: 'PATCH',
        path: '/api/memories/mem-1',
        idempotencyKey: 'web-mem-edit-1',
        payload: { content: 'Postgres + version CAS is authoritative', base_version: 1, base_snapshot: baseMemSnapshot, device_id: 'web' }
    });
    const iphoneMemEdit = await sim.invoke({
        userId,
        method: 'PATCH',
        path: '/api/memories/mem-1',
        idempotencyKey: 'iphone-mem-edit-1',
        payload: { title: 'Sync Core Rule (iPhone)', base_version: 1, base_snapshot: baseMemSnapshot, device_id: 'iphone' }
    });
    assert.equal(iphoneMemEdit.status, 409);
    assert.equal(iphoneMemEdit.body.conflict.policy, 'preserve_both_or_prompt');

    const memResolve = await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/conflicts/resolve',
        idempotencyKey: 'resolve-mem-keep-both-1',
        payload: {
            entity_type: 'memory',
            entity_id: 'mem-1',
            resolution: 'keep_both',
            base_version: 2,
            duplicate_id: 'mem-1-copy',
            local_payload: { title: 'Sync Core Rule (iPhone)', content: 'Postgres is authoritative', category: 'work' }
        }
    });
    assert.equal(memResolve.status, 200);
    assert.equal(sim.db._tables.atlas_memories.length, 2);

    // D) USER PREFERENCES: Web edits theme_mode, iPhone simultaneously (on stale version) edits language -> per_field_merge_and_prompt merges BOTH!
    const webPrefPatch = await sim.invoke({
        userId,
        method: 'PATCH',
        path: '/api/preferences',
        idempotencyKey: 'web-pref-theme-1',
        payload: {
            theme_mode: 'dark',
            base_version: 1,
            base_snapshot: { theme_mode: 'system', language: 'zh', accent_color: 'blue' },
            device_id: 'web'
        }
    });
    assert.equal(webPrefPatch.status, 200);
    assert.equal(webPrefPatch.body.preferences.version, 2);

    const iphonePrefDisjoint = await sim.invoke({
        userId,
        method: 'PATCH',
        path: '/api/preferences',
        idempotencyKey: 'iphone-pref-lang-1',
        payload: {
            language: 'en',
            base_version: 1,
            base_snapshot: { theme_mode: 'system', language: 'zh', accent_color: 'blue' },
            device_id: 'iphone'
        }
    });
    assert.equal(iphonePrefDisjoint.status, 200);
    assert.equal(iphonePrefDisjoint.body.merged, true);
    assert.equal(iphonePrefDisjoint.body.preferences.theme_mode, 'dark');
    assert.equal(iphonePrefDisjoint.body.preferences.language, 'en');
    assert.equal(iphonePrefDisjoint.body.preferences.version, 3);

    // USER PREFERENCES: Same key conflict (iPad edits theme_mode=light vs Web theme_mode=dark) -> 409 conflict!
    const ipadPrefSameKey = await sim.invoke({
        userId,
        method: 'PATCH',
        path: '/api/preferences',
        idempotencyKey: 'ipad-pref-theme-conflict',
        payload: {
            theme_mode: 'light',
            base_version: 1,
            base_snapshot: { theme_mode: 'system', language: 'zh', accent_color: 'blue' },
            device_id: 'ipad'
        }
    });
    assert.equal(ipadPrefSameKey.status, 409);
    assert.equal(ipadPrefSameKey.body.conflict.policy, 'per_field_merge_and_prompt');
    assert.ok(ipadPrefSameKey.body.conflict.conflicting_fields.includes('theme_mode'));
});

test('Phase 6: Delete-vs-Edit conflict detection and resurrection without data loss', async () => {
    const sim = createAuthoritativePostgresSimulator();
    const userId = '44444444-4444-4444-8444-444444444444';

    await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/tasks',
        idempotencyKey: 'seed-dve-task',
        payload: { id: 'task-dve', title: 'Critical Milestone', priority: 'medium' }
    });

    // Web deletes task -> tombstone v2 created
    const webDelete = await sim.invoke({
        userId,
        method: 'DELETE',
        path: '/api/tasks/task-dve',
        idempotencyKey: 'web-del-dve',
        payload: { base_version: 1, device_id: 'web' }
    });
    assert.equal(webDelete.status, 200);

    // Offline iPhone had edited title on base_version 1 -> server MUST reject silent deletion/overwrite and raise 409 edit_vs_delete!
    const iphoneEdit = await sim.invoke({
        userId,
        method: 'PATCH',
        path: '/api/tasks/task-dve',
        idempotencyKey: 'iphone-edit-after-web-del',
        payload: { title: 'Critical Milestone (Updated Offline)', base_version: 1, device_id: 'iphone' }
    });
    assert.equal(iphoneEdit.status, 409);
    assert.equal(iphoneEdit.body.conflict.reason, 'edit_vs_delete');

    // User resolves in favor of keeping local edit -> cleanly resurrects deleted tombstone!
    const resolveRestore = await sim.invoke({
        userId,
        method: 'POST',
        path: '/api/conflicts/resolve',
        idempotencyKey: 'resolve-restore-dve',
        payload: {
            entity_type: 'task',
            entity_id: 'task-dve',
            resolution: 'keep_local',
            base_version: 2,
            local_payload: { title: 'Critical Milestone (Updated Offline)' }
        }
    });
    assert.equal(resolveRestore.status, 200);
    assert.equal(resolveRestore.body.record.deleted_at, null);
    assert.equal(resolveRestore.body.record.title, 'Critical Milestone (Updated Offline)');
});

test('Phase 6: Web AtlasSyncCore retry backoff, outbox coalescing, single-flight 401 renewal & honest offline boundaries', async () => {
    // 1. Exponential backoff bounds (retry 1 => 2s, 2 => 4s, 3 => 8s, capped at 60s)
    assert.equal(AtlasSyncCore.computeRetryDelayMs(1), 2000);
    assert.equal(AtlasSyncCore.computeRetryDelayMs(2), 4000);
    assert.equal(AtlasSyncCore.computeRetryDelayMs(3), 8000);
    assert.equal(AtlasSyncCore.computeRetryDelayMs(10), 60000);

    // 2. Pending operation queue coalescing & tombstone cancellation
    let queue = [];
    queue = AtlasSyncCore.enqueueOperation(queue, {
        entity_type: 'task',
        entity_id: 'task-q-1',
        operation: 'create',
        payload: { title: 'Initial offline task', priority: 'medium' }
    }, 'web-1');
    queue = AtlasSyncCore.enqueueOperation(queue, {
        entity_type: 'task',
        entity_id: 'task-q-1',
        operation: 'update',
        payload: { priority: 'high' }
    }, 'web-1');
    assert.equal(queue.length, 1);
    assert.equal(queue[0].operation, 'create');
    assert.equal(queue[0].payload.priority, 'high');

    // Deleting an unsynced pending create removes it cleanly
    queue = AtlasSyncCore.enqueueOperation(queue, {
        entity_type: 'task',
        entity_id: 'task-q-1',
        operation: 'delete'
    }, 'web-1');
    assert.equal(queue.length, 0);

    // 3. Single-flight auth renewer deduplicates concurrent 401 retries
    let refreshHits = 0;
    let activeSession = { access_token: 'stale-jwt', expires_at: Date.now() / 1000 + 3600 };
    const renewer = AtlasSyncCore.createAuthRenewer({
        getSession: async () => activeSession,
        refreshSession: async () => {
            refreshHits += 1;
            await new Promise((r) => setTimeout(r, 20));
            activeSession = { access_token: `new-jwt-${refreshHits}`, expires_at: Date.now() / 1000 + 3600 };
            return activeSession;
        }
    });

    const apiCall = (token) => {
        if (token === 'stale-jwt') {
            const e = new Error('JWT expired');
            e.status = 401;
            throw e;
        }
        return `ok-with-${token}`;
    };

    const [a, b, c] = await Promise.all([
        renewer.runAuthenticated(apiCall),
        renewer.runAuthenticated(apiCall),
        renewer.runAuthenticated(apiCall)
    ]);
    assert.equal(refreshHits, 1, 'Concurrent 401 responses must coalesce into 1 upstream auth refresh call');
    assert.equal(a, 'ok-with-new-jwt-1');
    assert.equal(b, 'ok-with-new-jwt-1');
    assert.equal(c, 'ok-with-new-jwt-1');

    // 4. Offline capability boundaries explicitly refuse claiming offline support for Server AI & Agent execution
    assert.equal(AtlasSyncCore.OFFLINE_CAPABILITIES.tasks.offlineSupported, true);
    assert.equal(AtlasSyncCore.OFFLINE_CAPABILITIES.ai_chat.offlineSupported, false);
    assert.equal(AtlasSyncCore.OFFLINE_CAPABILITIES.agent_execution.offlineSupported, false);

    const err = AtlasSyncCore.buildOfflineBoundaryError('agent_execution');
    assert.equal(err.code, 'OFFLINE_SERVER_REQUIRED');
    assert.equal(err.status, 503);
});

test('Phase 6: Initial user preferences insert strips non-schema _user_id column', async () => {
    let insertedRow = null;
    const mockDb = {
        async listRows() { return []; },
        async listChangesSince() { return []; },
        async findRow() { return null; },
        async insertRow(_t, row) { return row; },
        async updateRowWithVersion() { return null; },
        async findPreferences() { return null; },
        async upsertPreferences(_uid, row) {
            assert.equal(Object.hasOwn(row, '_user_id'), false, 'Postgres upsert must never contain nonexistent _user_id column');
            insertedRow = { ...row, sync_seq: 1 };
            return insertedRow;
        },
        async updatePreferencesWithVersion() { return null; },
        async findSyncOperation() { return null; },
        async recordSyncOperation() {},
        async isStateInitialized() { return true; },
        async getCursorSeq() { return 0; },
        async importLocalState() { return true; },
        async promoteInboxItem() { return null; },
        async decideAgentAction() { return null; }
    };
    const { dispatch } = createAuthoritativeHandler(mockDb);
    const res = await dispatch(
        {},
        {
            method: 'POST',
            path: '/api/sync/push',
            query: new URLSearchParams(),
            payload: {
                device_id: 'apple-test',
                operations: [{
                    idempotency_key: 'idem-prefs-no-underscore-user-id',
                    entity_type: 'preferences',
                    entity_id: 'preferences',
                    operation: 'update',
                    base_version: 0,
                    payload: { theme_mode: 'dark', language: 'zh', accent_color: 'blue' }
                }]
            }
        },
        async () => '00000000-0000-4000-8000-000000000001'
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.results[0].status, 'applied');
    assert.equal(insertedRow.theme_mode, 'dark');
    assert.equal(insertedRow.version, 1);
});

test('Phase 7: Full entity sync, habit day-key set-union merge, export & import roundtrip', async () => {
    const { db, invoke } = createAuthoritativePostgresSimulator();
    const userId = '00000000-0000-4000-8000-000000000077';

    // 1. Push extended task, habit, focus_session, document, trip, thread, message
    const pushRes = await invoke({
        userId,
        method: 'POST',
        path: '/api/sync/push',
        payload: {
            device_id: 'mac-phase7',
            operations: [
                {
                    idempotency_key: 'p7-task-1',
                    entity_type: 'task',
                    entity_id: 'task-p7-1',
                    operation: 'create',
                    base_version: 0,
                    payload: {
                        id: 'task-p7-1',
                        title: 'Phase 7 Full Entity Sync',
                        project: 'ATLAS',
                        priority: 'high',
                        recurrence_rule: 'weekly',
                        subtasks: [{ id: 's1', title: 'Migrate schema', is_done: true }]
                    }
                },
                {
                    idempotency_key: 'p7-habit-1',
                    entity_type: 'habit',
                    entity_id: 'hab-p7-1',
                    operation: 'create',
                    base_version: 0,
                    payload: {
                        id: 'hab-p7-1',
                        title: 'Deep Work Block',
                        icon: 'flame.fill',
                        target_days_per_week: 5,
                        completed_day_keys: ['2026-12-01']
                    }
                },
                {
                    idempotency_key: 'p7-focus-1',
                    entity_type: 'focus_session',
                    entity_id: 'foc-p7-1',
                    operation: 'create',
                    base_version: 0,
                    payload: {
                        id: 'foc-p7-1',
                        task_id: 'task-p7-1',
                        task_title: 'Phase 7 Full Entity Sync',
                        project_name: 'ATLAS',
                        duration_minutes: 25,
                        ambient_sound: 'rain'
                    }
                },
                {
                    idempotency_key: 'p7-doc-1',
                    entity_type: 'document',
                    entity_id: 'doc-p7-1',
                    operation: 'create',
                    base_version: 0,
                    payload: {
                        id: 'doc-p7-1',
                        title: 'Architecture Spec',
                        category: '研发文档',
                        content_markdown: '# ATLAS 2.0\n- [ ] Ship Phase 7',
                        source_kind: 'manual',
                        is_starred: true
                    }
                },
                {
                    idempotency_key: 'p7-trip-1',
                    entity_type: 'trip',
                    entity_id: 'trp-p7-1',
                    operation: 'create',
                    base_version: 0,
                    payload: {
                        id: 'trp-p7-1',
                        destination: 'Tokyo',
                        date_range: '2026-12-20 ~ 2026-12-25',
                        purpose: 'Design Review',
                        is_upcoming: true
                    }
                },
                {
                    idempotency_key: 'p7-thread-1',
                    entity_type: 'thread',
                    entity_id: 'thr-p7-1',
                    operation: 'create',
                    base_version: 0,
                    payload: { id: 'thr-p7-1', title: 'Sync Verification' }
                },
                {
                    idempotency_key: 'p7-msg-1',
                    entity_type: 'message',
                    entity_id: 'msg-p7-1',
                    operation: 'create',
                    base_version: 0,
                    payload: { id: 'msg-p7-1', thread_id: 'thr-p7-1', role: 'user', content: 'Verify multi-device sync.' }
                }
            ]
        }
    });
    assert.equal(pushRes.status, 200);
    assert.equal(pushRes.body.results.length, 7);
    assert.ok(pushRes.body.results.every((r) => r.status === 'applied'));

    // 2. Concurrent stale habit update from another device triggers automatic set-union merge (not conflict)
    const serverHabit = await db.findRow('atlas_habits', userId, 'hab-p7-1');
    await db.updateRowWithVersion('atlas_habits', userId, 'hab-p7-1', serverHabit.version, {
        completed_day_keys: ['2026-12-01', '2026-12-02'],
        version: serverHabit.version + 1
    });

    const staleHabitPush = await invoke({
        userId,
        method: 'POST',
        path: '/api/sync/push',
        payload: {
            device_id: 'iphone-phase7',
            operations: [
                {
                    idempotency_key: 'p7-habit-stale-merge',
                    entity_type: 'habit',
                    entity_id: 'hab-p7-1',
                    operation: 'update',
                    base_version: 1,
                    base_snapshot: {
                        id: 'hab-p7-1',
                        title: 'Deep Work Block',
                        icon: 'flame.fill',
                        target_days_per_week: 5,
                        completed_day_keys: ['2026-12-01']
                    },
                    payload: {
                        title: 'Deep Work Block',
                        completed_day_keys: ['2026-11-30', '2026-12-01']
                    }
                }
            ]
        }
    });
    assert.equal(staleHabitPush.status, 200);
    assert.equal(staleHabitPush.body.results[0].status, 'merged');
    const mergedHabit = await db.findRow('atlas_habits', userId, 'hab-p7-1');
    assert.deepEqual(mergedHabit.completed_day_keys, ['2026-11-30', '2026-12-01', '2026-12-02']);

    // 3. Export JSON, Markdown, and ICS
    const jsonExp = await invoke({ userId, method: 'GET', path: '/api/export?format=json' });
    assert.equal(jsonExp.status, 200);
    assert.equal(jsonExp.body.bundle.schema_version, 'atlas-export-v2');
    assert.equal(jsonExp.body.bundle.habits.length, 1);
    assert.equal(jsonExp.body.bundle.documents.length, 1);
    assert.equal(jsonExp.body.bundle.trips.length, 1);
    assert.equal(jsonExp.body.bundle.threads.length, 1);

    const mdExp = await invoke({ userId, method: 'GET', path: '/api/export?format=markdown' });
    assert.equal(mdExp.status, 200);
    assert.ok(String(mdExp.body.content).includes('Architecture Spec'));

    const icsExp = await invoke({ userId, method: 'GET', path: '/api/export?format=ics' });
    assert.equal(icsExp.status, 200);
    assert.ok(String(icsExp.body.content).includes('BEGIN:VCALENDAR'));

    // 4. Import into another user and verify counts
    const targetUser = '00000000-0000-4000-8000-000000000088';
    const impRes = await invoke({
        userId: targetUser,
        method: 'POST',
        path: '/api/import',
        payload: jsonExp.body.bundle
    });
    assert.equal(impRes.status, 200);
    assert.equal(impRes.body.imported.tasks, 1);
    assert.equal(impRes.body.imported.habits, 1);
    assert.equal(impRes.body.imported.documents, 1);
    assert.equal(impRes.body.imported.trips, 1);
});

test('Phase 10: Automation rules, server daily briefings & approval-gated inbox triage', async () => {
    const { db, invoke } = createAuthoritativePostgresSimulator();
    const userId = '00000000-0000-4000-8000-000000000101';

    // Seed inbox items, tasks, habits
    await invoke({
        userId,
        method: 'POST',
        path: '/api/tasks',
        payload: { id: 'task-p10-1', title: 'Finalize Q4 Architecture', priority: 'high', project: 'ATLAS' }
    });
    await invoke({
        userId,
        method: 'POST',
        path: '/api/inbox',
        payload: { id: 'inb-p10-1', text: '紧急：修复生产环境导出超时 Bug' }
    });
    await invoke({
        userId,
        method: 'POST',
        path: '/api/inbox',
        payload: { id: 'inb-p10-2', text: '记住我喜欢极简深色主题偏好设置' }
    });

    // 1. Create and toggle automation rule
    const createAuto = await invoke({
        userId,
        method: 'POST',
        path: '/api/automations',
        payload: { id: 'aut-morning', title: '每日晨间简报', rule_kind: 'morning_briefing', schedule_hour: 8, schedule_minute: 15 }
    });
    assert.equal(createAuto.status, 201);
    assert.equal(createAuto.body.automation.schedule_hour, 8);

    const patchAuto = await invoke({
        userId,
        method: 'PATCH',
        path: '/api/automations/aut-morning',
        payload: { is_enabled: false, schedule_hour: 9 }
    });
    assert.equal(patchAuto.status, 200);
    assert.equal(patchAuto.body.automation.is_enabled, false);
    assert.equal(patchAuto.body.automation.schedule_hour, 9);

    // 2. Generate morning briefing from authoritative records
    const genBrief = await invoke({
        userId,
        method: 'POST',
        path: '/api/briefings/generate',
        payload: { briefing_type: 'morning', day_key: '2026-12-02' }
    });
    assert.equal(genBrief.status, 201);
    assert.equal(genBrief.body.briefing.briefing_type, 'morning');
    assert.ok(genBrief.body.briefing.summary_markdown.includes('Finalize Q4 Architecture'));

    // 3. Triage pending inbox items into pending approval actions (never bypassing approval)
    const tasksBefore = await db.listRows('atlas_tasks', userId, { activeOnly: true });
    const triage = await invoke({
        userId,
        method: 'POST',
        path: '/api/agents/triage-inbox',
        payload: {}
    });
    assert.equal(triage.status, 201);
    assert.equal(triage.body.proposals.length, 2);
    assert.ok(triage.body.proposals.every((p) => p.status === 'pending'));
    assert.equal(triage.body.proposals.some((p) => p.action_type === 'create_memory'), true);
    assert.equal(triage.body.proposals.some((p) => p.action_type === 'create_task'), true);
    // Verify tasks count remained unchanged before user confirmation
    const tasksAfter = await db.listRows('atlas_tasks', userId, { activeOnly: true });
    assert.equal(tasksAfter.length, tasksBefore.length);
});

test('Phase 11: External connectors enforce zero secret persistence, https webhook gate, and approval-gated webhook_out proposals', async () => {
    const { invoke } = createAuthoritativePostgresSimulator();
    const userId = '00000000-0000-4000-8000-000000000111';

    // 1. Register GitHub read-only connector; accidental token/secret fields must be stripped
    const ghConn = await invoke({
        userId,
        method: 'POST',
        path: '/api/connectors',
        payload: {
            kind: 'github_readonly',
            title: 'ATLAS Core Repo',
            config: { repo: 'octocat/Hello-World', token: 'ghp_must_be_stripped', apiKey: 'strip_me' }
        }
    });
    assert.equal(ghConn.status, 201);
    assert.equal(ghConn.body.connector.kind, 'github_readonly');
    assert.equal(ghConn.body.connector.config.repo, 'octocat/Hello-World');
    assert.equal(ghConn.body.connector.config.token, undefined);
    assert.equal(ghConn.body.connector.config.apiKey, undefined);

    // 2. Non-https webhook endpoint_url must be rejected
    const badHook = await invoke({
        userId,
        method: 'POST',
        path: '/api/connectors',
        payload: {
            kind: 'webhook_out',
            title: 'Insecure Hook',
            config: { endpoint_url: 'http://hooks.example.com/atlas' }
        }
    });
    assert.equal(badHook.status, 400);

    // 3. Valid webhook_out connector cannot run direct /query and must queue pending proposal
    const goodHook = await invoke({
        userId,
        method: 'POST',
        path: '/api/connectors',
        payload: {
            kind: 'webhook_out',
            title: 'Release Notifier',
            config: { endpoint_url: 'https://hooks.example.com/atlas', secret: 'never_persist' }
        }
    });
    assert.equal(goodHook.status, 201);
    assert.equal(goodHook.body.connector.config.secret, undefined);

    const directQueryOnWebhook = await invoke({
        userId,
        method: 'POST',
        path: `/api/connectors/${goodHook.body.connector.id}/query`,
        payload: { query: 'test' }
    });
    assert.equal(directQueryOnWebhook.status, 403);

    const queued = await invoke({
        userId,
        method: 'POST',
        path: `/api/connectors/${goodHook.body.connector.id}/webhook-proposal`,
        payload: { title: 'Notify Release Hook', body: { version: '2.0' } }
    });
    assert.equal(queued.status, 201);
    assert.equal(queued.body.requires_approval, true);
    assert.equal(queued.body.proposal.status, 'pending');

    // 4. List & Delete connector
    const listedBefore = await invoke({ userId, method: 'GET', path: '/api/connectors' });
    assert.equal(listedBefore.status, 200);
    assert.equal(listedBefore.body.connectors.length, 2);

    const removed = await invoke({ userId, method: 'DELETE', path: `/api/connectors/${ghConn.body.connector.id}` });
    assert.equal(removed.status, 200);

    const listedAfter = await invoke({ userId, method: 'GET', path: '/api/connectors' });
    assert.equal(listedAfter.body.connectors.length, 1);
});
