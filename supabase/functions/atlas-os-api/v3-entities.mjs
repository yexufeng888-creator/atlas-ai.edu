// ============================================================================
// ATLAS V3 Entity Specs: Horizon · Context Fabric · Studio
// Enforces hard server-side privacy invariant on `fabric_record` (`localOnly`).
// ============================================================================

const VALID_GOAL_STATUSES = new Set(['simulating', 'committed', 'paused', 'completed']);
const VALID_BRANCH_KINDS = new Set(['branchA', 'branchB', 'branchC', 'custom']);
const VALID_BRANCH_STATUSES = new Set(['draft', 'selected', 'committed', 'archived']);
const VALID_RUN_LOCALITIES = new Set(['localOnDevice', 'remoteCloud', 'offlineQueued', 'awaitingDevice', 'awaitingPermission']);
const VALID_RUN_STATUSES = new Set([
    'pending', 'running', 'paused', 'awaitingApproval', 'awaitingPermission',
    'awaitingDevice', 'offlineQueued', 'completed', 'failed', 'cancelled'
]);
const VALID_FABRIC_SOURCES = new Set(['memory', 'document', 'task', 'conversation', 'manualEvidence']);
const VALID_FABRIC_TRUST = new Set(['confirmed', 'aiInference', 'stale', 'contradicted']);
const VALID_FABRIC_ACCESS = new Set(['localOnly', 'projectScoped', 'cloudAuthorized']);
const VALID_STUDIO_KINDS = new Set(['document', 'markdown', 'codeDiff', 'table', 'image', 'fileAttachment']);

function clampInt(raw, min, max, fallback = min) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.trunc(n)));
}

function nullableText(raw, text, label, maxLen) {
    if (raw == null || raw === '') return null;
    return text(raw, label, maxLen);
}

export const V3_ENTITY_SPECS = {
    horizon_goal: {
        entityType: 'horizon_goal',
        table: 'atlas_horizon_goals',
        prefix: 'hg',
        responseKey: 'horizon_goal',
        listKey: 'horizon_goals',
        order: 'updated_at.desc',
        resolutionFields: [
            'title', 'raw_intent', 'target_deadline', 'allow_private_cloud',
            'status', 'selected_branch_id', 'committed_branch_id', 'revision', 'context_summary'
        ],
        sanitizeCreate(payload, { APIError, text, isoDate }) {
            const title = text(payload.title, 'title', 160);
            if (!title) throw new APIError(400, 'title is required.');
            const status = text(payload.status || 'simulating', 'status', 32);
            if (!VALID_GOAL_STATUSES.has(status)) throw new APIError(400, 'status is invalid.');
            return {
                title,
                raw_intent: text(payload.raw_intent || '', 'raw_intent', 2000),
                target_deadline: payload.target_deadline ? isoDate(payload.target_deadline) : null,
                allow_private_cloud: Boolean(payload.allow_private_cloud),
                status,
                selected_branch_id: nullableText(payload.selected_branch_id, text, 'selected_branch_id', 80),
                committed_branch_id: nullableText(payload.committed_branch_id, text, 'committed_branch_id', 80),
                revision: clampInt(payload.revision, 1, 100000, 1),
                context_summary: text(payload.context_summary || '', 'context_summary', 800)
            };
        },
        sanitizePatch(payload, { APIError, text, isoDate }) {
            const patch = {};
            if (Object.hasOwn(payload, 'title')) {
                const title = text(payload.title, 'title', 160);
                if (!title) throw new APIError(400, 'title cannot be empty.');
                patch.title = title;
            }
            if (Object.hasOwn(payload, 'raw_intent')) patch.raw_intent = text(payload.raw_intent || '', 'raw_intent', 2000);
            if (Object.hasOwn(payload, 'target_deadline')) {
                patch.target_deadline = payload.target_deadline == null ? null : isoDate(payload.target_deadline);
            }
            if (Object.hasOwn(payload, 'allow_private_cloud')) patch.allow_private_cloud = Boolean(payload.allow_private_cloud);
            if (Object.hasOwn(payload, 'status')) {
                const status = text(payload.status, 'status', 32);
                if (!VALID_GOAL_STATUSES.has(status)) throw new APIError(400, 'status is invalid.');
                patch.status = status;
            }
            if (Object.hasOwn(payload, 'selected_branch_id')) {
                patch.selected_branch_id = nullableText(payload.selected_branch_id, text, 'selected_branch_id', 80);
            }
            if (Object.hasOwn(payload, 'committed_branch_id')) {
                patch.committed_branch_id = nullableText(payload.committed_branch_id, text, 'committed_branch_id', 80);
            }
            if (Object.hasOwn(payload, 'revision')) patch.revision = clampInt(payload.revision, 1, 100000, 1);
            if (Object.hasOwn(payload, 'context_summary')) patch.context_summary = text(payload.context_summary || '', 'context_summary', 800);
            return patch;
        }
    },

    horizon_branch: {
        entityType: 'horizon_branch',
        table: 'atlas_horizon_branches',
        prefix: 'hb',
        responseKey: 'horizon_branch',
        listKey: 'horizon_branches',
        order: 'updated_at.desc',
        resolutionFields: [
            'label', 'title', 'thesis', 'status', 'milestones_json',
            'risks_json', 'estimated_completion', 'conflict_count', 'revision'
        ],
        sanitizeCreate(payload, { APIError, text, isoDate }) {
            const goalId = text(payload.goal_id, 'goal_id', 80);
            const title = text(payload.title, 'title', 120);
            if (!goalId || !title) throw new APIError(400, 'goal_id and title are required.');
            const kind = text(payload.kind || 'custom', 'kind', 24);
            const status = text(payload.status || 'draft', 'status', 24);
            if (!VALID_BRANCH_KINDS.has(kind)) throw new APIError(400, 'kind is invalid.');
            if (!VALID_BRANCH_STATUSES.has(status)) throw new APIError(400, 'status is invalid.');
            return {
                goal_id: goalId,
                kind,
                label: text(payload.label || 'A', 'label', 16),
                title,
                thesis: text(payload.thesis || '', 'thesis', 1200),
                status,
                milestones_json: text(payload.milestones_json || '[]', 'milestones_json', 32000),
                risks_json: text(payload.risks_json || '[]', 'risks_json', 16000),
                estimated_completion: payload.estimated_completion ? isoDate(payload.estimated_completion) : null,
                conflict_count: clampInt(payload.conflict_count, 0, 1000, 0),
                revision: clampInt(payload.revision, 1, 100000, 1)
            };
        },
        sanitizePatch(payload, { APIError, text, isoDate }) {
            const patch = {};
            if (Object.hasOwn(payload, 'label')) patch.label = text(payload.label || 'A', 'label', 16);
            if (Object.hasOwn(payload, 'title')) {
                const title = text(payload.title, 'title', 120);
                if (!title) throw new APIError(400, 'title cannot be empty.');
                patch.title = title;
            }
            if (Object.hasOwn(payload, 'thesis')) patch.thesis = text(payload.thesis || '', 'thesis', 1200);
            if (Object.hasOwn(payload, 'status')) {
                const status = text(payload.status, 'status', 24);
                if (!VALID_BRANCH_STATUSES.has(status)) throw new APIError(400, 'status is invalid.');
                patch.status = status;
            }
            if (Object.hasOwn(payload, 'milestones_json')) patch.milestones_json = text(payload.milestones_json || '[]', 'milestones_json', 32000);
            if (Object.hasOwn(payload, 'risks_json')) patch.risks_json = text(payload.risks_json || '[]', 'risks_json', 16000);
            if (Object.hasOwn(payload, 'estimated_completion')) {
                patch.estimated_completion = payload.estimated_completion == null ? null : isoDate(payload.estimated_completion);
            }
            if (Object.hasOwn(payload, 'conflict_count')) patch.conflict_count = clampInt(payload.conflict_count, 0, 1000, 0);
            if (Object.hasOwn(payload, 'revision')) patch.revision = clampInt(payload.revision, 1, 100000, 1);
            return patch;
        }
    },

    horizon_run: {
        entityType: 'horizon_run',
        table: 'atlas_horizon_runs',
        prefix: 'hr',
        responseKey: 'horizon_run',
        listKey: 'horizon_runs',
        order: 'updated_at.desc',
        resolutionFields: ['status', 'attempt_count', 'locality', 'requires_approval', 'rollback_note'],
        sanitizeCreate(payload, { APIError, text }) {
            const runKey = text(payload.run_key || payload.idempotency_key, 'run_key', 200);
            const goalId = text(payload.goal_id, 'goal_id', 80);
            const branchId = text(payload.branch_id, 'branch_id', 80);
            const actionTitle = text(payload.action_title, 'action_title', 160);
            if (!runKey || !goalId || !branchId || !actionTitle) {
                throw new APIError(400, 'run_key, goal_id, branch_id, and action_title are required.');
            }
            const locality = text(payload.locality || 'localOnDevice', 'locality', 32);
            const status = text(payload.status || 'pending', 'status', 32);
            if (!VALID_RUN_LOCALITIES.has(locality)) throw new APIError(400, 'locality is invalid.');
            if (!VALID_RUN_STATUSES.has(status)) throw new APIError(400, 'status is invalid.');
            return {
                run_key: runKey,
                goal_id: goalId,
                branch_id: branchId,
                milestone_id: text(payload.milestone_id || runKey, 'milestone_id', 80),
                step_index: clampInt(payload.step_index, 0, 10000, 0),
                action_title: actionTitle,
                action_kind: text(payload.action_kind || 'create_task', 'action_kind', 48),
                owner_role: text(payload.owner_role || 'user', 'owner_role', 48),
                model_used: text(payload.model_used || '', 'model_used', 80),
                locality,
                status,
                attempt_count: clampInt(payload.attempt_count, 0, 1000, 0),
                requires_approval: Boolean(payload.requires_approval),
                is_reversible: payload.is_reversible !== false,
                rollback_note: text(payload.rollback_note || '', 'rollback_note', 400)
            };
        },
        sanitizePatch(payload, { APIError, text }) {
            const patch = {};
            if (Object.hasOwn(payload, 'status')) {
                const status = text(payload.status, 'status', 32);
                if (!VALID_RUN_STATUSES.has(status)) throw new APIError(400, 'status is invalid.');
                patch.status = status;
            }
            if (Object.hasOwn(payload, 'locality')) {
                const locality = text(payload.locality, 'locality', 32);
                if (!VALID_RUN_LOCALITIES.has(locality)) throw new APIError(400, 'locality is invalid.');
                patch.locality = locality;
            }
            if (Object.hasOwn(payload, 'attempt_count')) patch.attempt_count = clampInt(payload.attempt_count, 0, 1000, 0);
            if (Object.hasOwn(payload, 'requires_approval')) patch.requires_approval = Boolean(payload.requires_approval);
            if (Object.hasOwn(payload, 'rollback_note')) patch.rollback_note = text(payload.rollback_note || '', 'rollback_note', 400);
            return patch;
        }
    },

    fabric_record: {
        entityType: 'fabric_record',
        table: 'atlas_fabric_records',
        prefix: 'fcr',
        responseKey: 'fabric_record',
        listKey: 'fabric_records',
        order: 'updated_at.desc',
        resolutionFields: ['title', 'content', 'trust_state', 'access_scope', 'version', 'contradiction_note', 'excluded_by_user'],
        sanitizeCreate(payload, { APIError, text }) {
            const sourceKey = text(payload.source_key, 'source_key', 240);
            const projectScope = text(payload.project_scope, 'project_scope', 120);
            const title = text(payload.title, 'title', 160);
            if (!sourceKey || !projectScope || !title) {
                throw new APIError(400, 'source_key, project_scope, and title are required.');
            }
            const sourceKind = text(payload.source_kind || 'manualEvidence', 'source_kind', 32);
            const trustState = text(payload.trust_state || 'aiInference', 'trust_state', 32);
            const accessScope = text(payload.access_scope || 'projectScoped', 'access_scope', 32);
            if (!VALID_FABRIC_SOURCES.has(sourceKind)) throw new APIError(400, 'source_kind is invalid.');
            if (!VALID_FABRIC_TRUST.has(trustState)) throw new APIError(400, 'trust_state is invalid.');
            if (!VALID_FABRIC_ACCESS.has(accessScope)) throw new APIError(400, 'access_scope is invalid.');

            const userConsented = Boolean(payload.user_consented_cloud ?? payload.allow_private_consent);
            // Hard Server-Side Privacy Barrier (mirrors DB CHECK constraint)
            if (accessScope === 'localOnly' && !userConsented) {
                throw new APIError(403, 'localOnly fabric records cannot be synced to cloud without explicit user consent.');
            }

            return {
                source_key: sourceKey,
                project_scope: projectScope,
                source_kind: sourceKind,
                source_label: text(payload.source_label || '', 'source_label', 80),
                title,
                content: text(payload.content || '', 'content', 24000),
                trust_state: trustState,
                access_scope: accessScope,
                user_consented_cloud: userConsented,
                version: clampInt(payload.version, 1, 100000, 1),
                contradiction_note: text(payload.contradiction_note || '', 'contradiction_note', 400),
                excluded_by_user: Boolean(payload.excluded_by_user)
            };
        },
        sanitizePatch(payload, { APIError, text }) {
            const patch = {};
            if (Object.hasOwn(payload, 'title')) {
                const title = text(payload.title, 'title', 160);
                if (!title) throw new APIError(400, 'title cannot be empty.');
                patch.title = title;
            }
            if (Object.hasOwn(payload, 'content')) patch.content = text(payload.content || '', 'content', 24000);
            if (Object.hasOwn(payload, 'trust_state')) {
                const trust = text(payload.trust_state, 'trust_state', 32);
                if (!VALID_FABRIC_TRUST.has(trust)) throw new APIError(400, 'trust_state is invalid.');
                patch.trust_state = trust;
            }
            if (Object.hasOwn(payload, 'access_scope')) {
                const access = text(payload.access_scope, 'access_scope', 32);
                if (!VALID_FABRIC_ACCESS.has(access)) throw new APIError(400, 'access_scope is invalid.');
                const userConsented = Boolean(payload.user_consented_cloud ?? payload.allow_private_consent);
                if (access === 'localOnly' && !userConsented) {
                    throw new APIError(403, 'localOnly fabric records cannot be synced to cloud without explicit user consent.');
                }
                patch.access_scope = access;
                patch.user_consented_cloud = userConsented;
            }
            if (Object.hasOwn(payload, 'contradiction_note')) patch.contradiction_note = text(payload.contradiction_note || '', 'contradiction_note', 400);
            if (Object.hasOwn(payload, 'excluded_by_user')) patch.excluded_by_user = Boolean(payload.excluded_by_user);
            return patch;
        }
    },

    fabric_snapshot: {
        entityType: 'fabric_snapshot',
        table: 'atlas_fabric_snapshots',
        prefix: 'fcs',
        responseKey: 'fabric_snapshot',
        listKey: 'fabric_snapshots',
        order: 'updated_at.desc',
        resolutionFields: [
            'included_record_ids_json', 'excluded_record_ids_json',
            'blocked_private_count', 'contradicted_count', 'provenance_summary'
        ],
        sanitizeCreate(payload, { APIError, text }) {
            const goalId = text(payload.goal_id, 'goal_id', 80);
            const projectScope = text(payload.project_scope, 'project_scope', 120);
            if (!goalId || !projectScope) throw new APIError(400, 'goal_id and project_scope are required.');
            return {
                goal_id: goalId,
                project_scope: projectScope,
                included_record_ids_json: text(payload.included_record_ids_json || '[]', 'included_record_ids_json', 16000),
                excluded_record_ids_json: text(payload.excluded_record_ids_json || '[]', 'excluded_record_ids_json', 16000),
                blocked_private_count: clampInt(payload.blocked_private_count, 0, 100000, 0),
                contradicted_count: clampInt(payload.contradicted_count, 0, 100000, 0),
                estimated_tokens: clampInt(payload.estimated_tokens, 0, 1000000, 0),
                token_budget: clampInt(payload.token_budget, 100, 1000000, 2400),
                allow_cloud_private: Boolean(payload.allow_cloud_private),
                provenance_summary: text(payload.provenance_summary || '', 'provenance_summary', 800)
            };
        },
        sanitizePatch(payload, { text }) {
            const patch = {};
            if (Object.hasOwn(payload, 'provenance_summary')) patch.provenance_summary = text(payload.provenance_summary || '', 'provenance_summary', 800);
            return patch;
        }
    },

    studio_artifact: {
        entityType: 'studio_artifact',
        table: 'atlas_studio_artifacts',
        prefix: 'sa',
        responseKey: 'studio_artifact',
        listKey: 'studio_artifacts',
        order: 'updated_at.desc',
        resolutionFields: [
            'title', 'kind', 'current_content', 'current_revision',
            'cited_context_ids_json', 'pending_proposal_json', 'comments_json'
        ],
        sanitizeCreate(payload, { APIError, text }) {
            const title = text(payload.title, 'title', 200);
            const projectScope = text(payload.project_scope, 'project_scope', 120);
            if (!title || !projectScope) throw new APIError(400, 'title and project_scope are required.');
            const kind = text(payload.kind || 'markdown', 'kind', 32);
            if (!VALID_STUDIO_KINDS.has(kind)) throw new APIError(400, 'kind is invalid.');
            return {
                title,
                kind,
                project_scope: projectScope,
                current_content: text(payload.current_content || '', 'current_content', 60000),
                current_revision: clampInt(payload.current_revision, 1, 100000, 1),
                cited_context_ids_json: text(payload.cited_context_ids_json || '[]', 'cited_context_ids_json', 16000),
                pending_proposal_json: text(payload.pending_proposal_json || '', 'pending_proposal_json', 32000),
                comments_json: text(payload.comments_json || '[]', 'comments_json', 16000)
            };
        },
        sanitizePatch(payload, { APIError, text }) {
            const patch = {};
            if (Object.hasOwn(payload, 'title')) {
                const title = text(payload.title, 'title', 200);
                if (!title) throw new APIError(400, 'title cannot be empty.');
                patch.title = title;
            }
            if (Object.hasOwn(payload, 'kind')) {
                const kind = text(payload.kind, 'kind', 32);
                if (!VALID_STUDIO_KINDS.has(kind)) throw new APIError(400, 'kind is invalid.');
                patch.kind = kind;
            }
            if (Object.hasOwn(payload, 'current_content')) patch.current_content = text(payload.current_content || '', 'current_content', 60000);
            if (Object.hasOwn(payload, 'current_revision')) patch.current_revision = clampInt(payload.current_revision, 1, 100000, 1);
            if (Object.hasOwn(payload, 'cited_context_ids_json')) patch.cited_context_ids_json = text(payload.cited_context_ids_json || '[]', 'cited_context_ids_json', 16000);
            if (Object.hasOwn(payload, 'pending_proposal_json')) patch.pending_proposal_json = text(payload.pending_proposal_json || '', 'pending_proposal_json', 32000);
            if (Object.hasOwn(payload, 'comments_json')) patch.comments_json = text(payload.comments_json || '[]', 'comments_json', 16000);
            return patch;
        }
    }
};
