import assert from 'node:assert/strict';
import test from 'node:test';

import { createAuthoritativeHandler } from './server-handler.mjs';
import { USER_OWNED_TABLES_DELETE_ORDER } from './account-and-relay.mjs';

function createV3Simulator() {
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
        atlas_horizon_goals: [],
        atlas_horizon_branches: [],
        atlas_horizon_runs: [],
        atlas_fabric_records: [],
        atlas_fabric_snapshots: [],
        atlas_studio_artifacts: []
    };
    const syncOps = new Map();
    const cursors = new Map();
    const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
    const nextSeq = (uid) => {
        const n = (cursors.get(uid) || 0) + 1;
        cursors.set(uid, n);
        return n;
    };

    return {
        async listRows(table, uid, { activeOnly = true } = {}) {
            let rows = (tables[table] || []).filter((r) => r.user_id === uid);
            if (activeOnly) rows = rows.filter((r) => !r.deleted_at);
            return rows.map(clone);
        },
        async listChangesSince(table, uid, sinceSeq, limit) {
            return (tables[table] || [])
                .filter((r) => r.user_id === uid && Number(r.sync_seq || 0) > Number(sinceSeq || 0))
                .sort((a, b) => Number(a.sync_seq || 0) - Number(b.sync_seq || 0))
                .slice(0, limit)
                .map(clone);
        },
        async findRow(table, uid, id) {
            return clone((tables[table] || []).find((r) => r.user_id === uid && r.id === id) || null);
        },
        async insertRow(table, row) {
            const arr = tables[table];
            if (!arr) throw new Error(`Unknown table ${table}`);
            const saved = { ...clone(row), sync_seq: nextSeq(row.user_id) };
            arr.push(saved);
            return clone(saved);
        },
        async updateRowWithVersion(table, uid, id, expectedVersion, patch) {
            const arr = tables[table];
            const idx = arr.findIndex((r) => r.user_id === uid && r.id === id && Number(r.version) === Number(expectedVersion));
            if (idx < 0) return null;
            arr[idx] = { ...arr[idx], ...clone(patch), sync_seq: nextSeq(uid) };
            return clone(arr[idx]);
        },
        async findPreferences() { return null; },
        async upsertPreferences() { return null; },
        async updatePreferencesWithVersion() { return null; },
        async isStateInitialized() { return true; },
        async importLocalState() { return false; },
        async getCursorSeq(uid) { return cursors.get(uid) || 0; },
        async findSyncOperation(uid, key) { return clone(syncOps.get(`${uid}:${key}`) || null); },
        async recordSyncOperation(op) {
            syncOps.set(`${op.user_id}:${op.idempotency_key}`, clone(op));
            return clone(op);
        },
        async deleteRowsForUser(table, uid) {
            if (tables[table]) tables[table] = tables[table].filter((r) => r.user_id !== uid);
        }
    };
}

async function callAPI(handler, method, path, payload = {}, userId = '00000000-0000-4000-8000-000000000001', headers = {}) {
    const parsed = new URL(path, 'https://atlas.invalid');
    const reqHeaders = new Headers({ 'Content-Type': 'application/json', Authorization: 'Bearer test', ...headers });
    const req = new Request('https://atlas.invalid/functions/v1/atlas-os-api', {
        method: 'POST',
        headers: reqHeaders
    });
    try {
        return await handler.dispatch(
            req,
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

test('V3 sync push, getState, and incremental sync_seq delta across all 6 entities', async () => {
    const db = createV3Simulator();
    const handler = createAuthoritativeHandler(db);

    const pushRes = await callAPI(handler, 'POST', '/api/sync/push', {
        device_id: 'mac-studio',
        operations: [
            {
                idempotency_key: 'op-hg-0001',
                entity_type: 'horizon_goal',
                entity_id: 'hg-001',
                operation: 'create',
                payload: { id: 'hg-001', title: 'Ship V3 Sync', raw_intent: 'Sync Horizon across devices', status: 'committed', revision: 2 }
            },
            {
                idempotency_key: 'op-hb-0001',
                entity_type: 'horizon_branch',
                entity_id: 'hb-001',
                operation: 'create',
                payload: { id: 'hb-001', goal_id: 'hg-001', kind: 'branchA', label: 'A', title: 'Fast Ship', thesis: 'Ship early', status: 'committed' }
            },
            {
                idempotency_key: 'op-hr-0001',
                entity_type: 'horizon_run',
                entity_id: 'hr-001',
                operation: 'create',
                payload: {
                    id: 'hr-001',
                    run_key: 'hg-001:hb-001:m1',
                    goal_id: 'hg-001',
                    branch_id: 'hb-001',
                    milestone_id: 'm1',
                    action_title: 'Deploy migration',
                    requires_approval: true,
                    status: 'awaitingApproval'
                }
            },
            {
                idempotency_key: 'op-fcr-0001',
                entity_type: 'fabric_record',
                entity_id: 'fcr-001',
                operation: 'create',
                payload: {
                    id: 'fcr-001',
                    source_key: 'Ship V3 Sync:doc:1',
                    project_scope: 'Ship V3 Sync',
                    source_kind: 'document',
                    title: 'Architecture Spec',
                    content: 'Authorized cloud context',
                    trust_state: 'confirmed',
                    access_scope: 'projectScoped'
                }
            },
            {
                idempotency_key: 'op-fcs-0001',
                entity_type: 'fabric_snapshot',
                entity_id: 'fcs-001',
                operation: 'create',
                payload: { id: 'fcs-001', goal_id: 'hg-001', project_scope: 'Ship V3 Sync', blocked_private_count: 1, provenance_summary: '1 private blocked' }
            },
            {
                idempotency_key: 'op-sa-0001',
                entity_type: 'studio_artifact',
                entity_id: 'sa-001',
                operation: 'create',
                payload: { id: 'sa-001', title: 'Launch Brief', kind: 'markdown', project_scope: 'Ship V3 Sync', current_content: '# Launch' }
            }
        ]
    });
    assert.equal(pushRes.status, 200);
    assert.equal(pushRes.body.results.length, 6);
    assert.ok(pushRes.body.results.every((r) => r.status === 'applied'), JSON.stringify(pushRes.body.results));

    // Idempotent replay does not duplicate
    const replayRes = await callAPI(handler, 'POST', '/api/sync/push', {
        device_id: 'mac-studio',
        operations: [{
            idempotency_key: 'op-hg-0001',
            entity_type: 'horizon_goal',
            entity_id: 'hg-001',
            operation: 'create',
            payload: { id: 'hg-001', title: 'Ship V3 Sync', raw_intent: 'Sync Horizon across devices', status: 'committed', revision: 2 }
        }]
    });
    assert.equal(replayRes.body.results[0].status, 'idempotent_replay');

    const stateRes = await callAPI(handler, 'GET', '/api/state');
    assert.equal(stateRes.status, 200);
    assert.equal(stateRes.body.horizon_goals.length, 1);
    assert.equal(stateRes.body.horizon_branches.length, 1);
    assert.equal(stateRes.body.horizon_runs.length, 1);
    assert.equal(stateRes.body.fabric_records.length, 1);
    assert.equal(stateRes.body.fabric_snapshots.length, 1);
    assert.equal(stateRes.body.studio_artifacts.length, 1);

    const deltaRes = await callAPI(handler, 'GET', '/api/sync/changes?since_seq=0');
    assert.equal(deltaRes.status, 200);
    assert.equal(deltaRes.body.changes.horizon_goals.length, 1);
    assert.equal(deltaRes.body.changes.studio_artifacts.length, 1);
});

test('Server blocks unconsented localOnly fabric_record with 403 and allows explicit consent', async () => {
    const db = createV3Simulator();
    const handler = createAuthoritativeHandler(db);

    const blocked = await callAPI(handler, 'POST', '/api/fabric-records', {
        id: 'fcr-secret',
        source_key: 'proj:mem:secret',
        project_scope: 'proj',
        source_kind: 'memory',
        title: 'Private Secret',
        content: 'Do not upload',
        access_scope: 'localOnly',
        user_consented_cloud: false
    });
    assert.equal(blocked.status, 403);

    const allowed = await callAPI(handler, 'POST', '/api/fabric-records', {
        id: 'fcr-secret-ok',
        source_key: 'proj:mem:secret-ok',
        project_scope: 'proj',
        source_kind: 'memory',
        title: 'Consented Private',
        content: 'Explicitly consented',
        access_scope: 'localOnly',
        user_consented_cloud: true
    });
    assert.equal(allowed.status, 201);
});

test('Cross-device Horizon approval endpoint & account deletion ordering', async () => {
    const db = createV3Simulator();
    const handler = createAuthoritativeHandler(db);

    await callAPI(handler, 'POST', '/api/horizon-runs', {
        id: 'hr-approve',
        run_key: 'g:b:m',
        goal_id: 'hg-1',
        branch_id: 'hb-1',
        action_title: 'Publish build',
        requires_approval: true,
        status: 'awaitingApproval'
    });

    const pendingRes = await callAPI(handler, 'GET', '/api/horizon-runs/pending-approvals');
    assert.equal(pendingRes.status, 200);
    assert.equal(pendingRes.body.pending_approvals.length, 1);

    const decisionRes = await callAPI(handler, 'POST', '/api/horizon-runs/hr-approve/decision', {
        decision: 'approve',
        base_version: 1,
        device_id: 'iphone-18-pro'
    });
    assert.equal(decisionRes.status, 200);
    assert.equal(decisionRes.body.horizon_run.status, 'pending');

    // Account deletion table list contains all 6 V3 tables before auth identity deletion
    for (const table of [
        'atlas_studio_artifacts',
        'atlas_fabric_snapshots',
        'atlas_fabric_records',
        'atlas_horizon_runs',
        'atlas_horizon_branches',
        'atlas_horizon_goals'
    ]) {
        assert.ok(USER_OWNED_TABLES_DELETE_ORDER.includes(table), `Missing ${table} in deletion order`);
    }
});

test('Concurrent studio_artifact edits detect conflict instead of silently overwriting', async () => {
    const db = createV3Simulator();
    const handler = createAuthoritativeHandler(db);

    await callAPI(handler, 'POST', '/api/studio-artifacts', {
        id: 'sa-conf',
        title: 'Spec',
        kind: 'markdown',
        project_scope: 'proj',
        current_content: 'v1 body',
        current_revision: 1
    });

    const macEdit = await callAPI(handler, 'PATCH', '/api/studio-artifacts/sa-conf', {
        current_content: 'v2 mac body',
        base_version: 1,
        device_id: 'mac'
    });
    assert.equal(macEdit.status, 200);

    const iphoneConflict = await callAPI(handler, 'PATCH', '/api/studio-artifacts/sa-conf', {
        current_content: 'v2 iphone body',
        base_version: 1,
        device_id: 'iphone'
    });
    assert.equal(iphoneConflict.status, 409);
});
