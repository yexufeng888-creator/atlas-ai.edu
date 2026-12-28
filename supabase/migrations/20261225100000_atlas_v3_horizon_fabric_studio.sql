BEGIN;

-- ============================================================================
-- ATLAS V3: Horizon · Context Fabric · Studio Cross-Platform Sync Schema
-- Adds 6 user-isolated tables with version, monotonic sync_seq, tombstones,
-- RLS, service_role grants, and DB-level privacy guard on localOnly context.
-- ============================================================================

-- 1. Expand atlas_sync_operations entity_type constraint for V3 entities
ALTER TABLE public.atlas_sync_operations
    DROP CONSTRAINT IF EXISTS atlas_sync_operations_entity_type_check;
ALTER TABLE public.atlas_sync_operations
    ADD CONSTRAINT atlas_sync_operations_entity_type_check
    CHECK (entity_type IN (
        'task', 'project', 'memory', 'inbox', 'preferences', 'agent_action',
        'habit', 'focus_session', 'document', 'trip', 'thread', 'message',
        'automation_rule', 'briefing', 'connector',
        'horizon_goal', 'horizon_branch', 'horizon_run',
        'fabric_record', 'fabric_snapshot', 'studio_artifact'
    ));

-- 2. Horizon Goals
CREATE TABLE IF NOT EXISTS public.atlas_horizon_goals (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
    raw_intent text NOT NULL DEFAULT '',
    target_deadline timestamptz NULL,
    allow_private_cloud boolean NOT NULL DEFAULT false,
    status text NOT NULL DEFAULT 'simulating' CHECK (status IN ('simulating', 'committed', 'paused', 'completed')),
    selected_branch_id text NULL,
    committed_branch_id text NULL,
    revision integer NOT NULL DEFAULT 1 CHECK (revision >= 1),
    context_summary text NOT NULL DEFAULT '',
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    deleted_at timestamptz NULL,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

-- 3. Horizon Branches
CREATE TABLE IF NOT EXISTS public.atlas_horizon_branches (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    goal_id text NOT NULL,
    kind text NOT NULL DEFAULT 'custom' CHECK (kind IN ('branchA', 'branchB', 'branchC', 'custom')),
    label text NOT NULL DEFAULT 'A',
    title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
    thesis text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'selected', 'committed', 'archived')),
    milestones_json text NOT NULL DEFAULT '[]',
    risks_json text NOT NULL DEFAULT '[]',
    estimated_completion timestamptz NULL,
    conflict_count integer NOT NULL DEFAULT 0,
    revision integer NOT NULL DEFAULT 1 CHECK (revision >= 1),
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    deleted_at timestamptz NULL,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

-- 4. Horizon Execution Runs (Idempotent Approval-Gated Ledger)
CREATE TABLE IF NOT EXISTS public.atlas_horizon_runs (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    run_key text NOT NULL,
    goal_id text NOT NULL,
    branch_id text NOT NULL,
    milestone_id text NOT NULL,
    step_index integer NOT NULL DEFAULT 0,
    action_title text NOT NULL CHECK (char_length(action_title) BETWEEN 1 AND 160),
    action_kind text NOT NULL DEFAULT 'create_task',
    owner_role text NOT NULL DEFAULT 'user',
    model_used text NOT NULL DEFAULT '',
    locality text NOT NULL DEFAULT 'localOnDevice' CHECK (locality IN ('localOnDevice', 'remoteCloud', 'offlineQueued', 'awaitingDevice', 'awaitingPermission')),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'paused', 'awaitingApproval', 'awaitingPermission', 'awaitingDevice', 'offlineQueued', 'completed', 'failed', 'cancelled')),
    attempt_count integer NOT NULL DEFAULT 0,
    requires_approval boolean NOT NULL DEFAULT false,
    is_reversible boolean NOT NULL DEFAULT true,
    rollback_note text NOT NULL DEFAULT '',
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    deleted_at timestamptz NULL,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id),
    UNIQUE (user_id, run_key)
);

-- 5. Context Fabric Records (DB-Level Privacy Invariant #1!)
CREATE TABLE IF NOT EXISTS public.atlas_fabric_records (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    source_key text NOT NULL,
    project_scope text NOT NULL,
    source_kind text NOT NULL DEFAULT 'manualEvidence' CHECK (source_kind IN ('memory', 'document', 'task', 'conversation', 'manualEvidence')),
    source_label text NOT NULL DEFAULT '',
    title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
    content text NOT NULL DEFAULT '',
    trust_state text NOT NULL DEFAULT 'aiInference' CHECK (trust_state IN ('confirmed', 'aiInference', 'stale', 'contradicted')),
    access_scope text NOT NULL DEFAULT 'projectScoped' CHECK (access_scope IN ('localOnly', 'projectScoped', 'cloudAuthorized')),
    user_consented_cloud boolean NOT NULL DEFAULT false,
    version integer NOT NULL DEFAULT 1,
    contradiction_note text NOT NULL DEFAULT '',
    excluded_by_user boolean NOT NULL DEFAULT false,
    sync_seq bigint NOT NULL DEFAULT 0,
    deleted_at timestamptz NULL,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id),
    UNIQUE (user_id, source_key),
    -- Hard DB safety net: unconsented localOnly records can NEVER persist in cloud!
    CONSTRAINT atlas_fabric_local_only_requires_consent
        CHECK (access_scope <> 'localOnly' OR user_consented_cloud = true)
);

-- 6. Context Fabric Immutable Snapshots
CREATE TABLE IF NOT EXISTS public.atlas_fabric_snapshots (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    goal_id text NOT NULL,
    project_scope text NOT NULL,
    included_record_ids_json text NOT NULL DEFAULT '[]',
    excluded_record_ids_json text NOT NULL DEFAULT '[]',
    blocked_private_count integer NOT NULL DEFAULT 0,
    contradicted_count integer NOT NULL DEFAULT 0,
    estimated_tokens integer NOT NULL DEFAULT 0,
    token_budget integer NOT NULL DEFAULT 2400,
    allow_cloud_private boolean NOT NULL DEFAULT false,
    provenance_summary text NOT NULL DEFAULT '',
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    deleted_at timestamptz NULL,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

-- 7. Studio Artifacts (Deliverables, Pending Diffs & Annotations)
CREATE TABLE IF NOT EXISTS public.atlas_studio_artifacts (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
    kind text NOT NULL DEFAULT 'markdown' CHECK (kind IN ('document', 'markdown', 'codeDiff', 'table', 'image', 'fileAttachment')),
    project_scope text NOT NULL,
    current_content text NOT NULL DEFAULT '',
    current_revision integer NOT NULL DEFAULT 1 CHECK (current_revision >= 1),
    cited_context_ids_json text NOT NULL DEFAULT '[]',
    pending_proposal_json text NOT NULL DEFAULT '',
    comments_json text NOT NULL DEFAULT '[]',
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    deleted_at timestamptz NULL,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

-- 8. Indexes, RLS, Grants & Monotonic sync_seq Triggers
DO $$
DECLARE
    tbl text;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'atlas_horizon_goals',
        'atlas_horizon_branches',
        'atlas_horizon_runs',
        'atlas_fabric_records',
        'atlas_fabric_snapshots',
        'atlas_studio_artifacts'
    ]
    LOOP
        EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (user_id, sync_seq ASC)', tbl || '_user_seq_idx', tbl);
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', tbl);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO service_role', tbl);
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', 'trg_' || tbl || '_sync_seq', tbl);
        EXECUTE format(
            'CREATE TRIGGER %I BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.atlas_assign_sync_seq_trigger()',
            'trg_' || tbl || '_sync_seq',
            tbl
        );
    END LOOP;
END;
$$;

CREATE INDEX IF NOT EXISTS atlas_horizon_branches_goal_idx
    ON public.atlas_horizon_branches (user_id, goal_id);
CREATE INDEX IF NOT EXISTS atlas_horizon_runs_goal_status_idx
    ON public.atlas_horizon_runs (user_id, goal_id, status);
CREATE INDEX IF NOT EXISTS atlas_fabric_records_scope_idx
    ON public.atlas_fabric_records (user_id, project_scope);
CREATE INDEX IF NOT EXISTS atlas_fabric_snapshots_goal_idx
    ON public.atlas_fabric_snapshots (user_id, goal_id);
CREATE INDEX IF NOT EXISTS atlas_studio_artifacts_scope_idx
    ON public.atlas_studio_artifacts (user_id, project_scope);

-- 9. RPC Helper for Cross-Device Pending Approvals (service_role only)
CREATE OR REPLACE FUNCTION public.atlas_v3_pending_approvals(p_user_id uuid)
RETURNS TABLE (
    id text,
    goal_id text,
    branch_id text,
    action_title text,
    action_kind text,
    owner_role text,
    model_used text,
    status text,
    updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
    SELECT r.id, r.goal_id, r.branch_id, r.action_title, r.action_kind,
           r.owner_role, r.model_used, r.status, r.updated_at
    FROM public.atlas_horizon_runs r
    WHERE r.user_id = p_user_id
      AND r.deleted_at IS NULL
      AND r.status IN ('awaitingApproval', 'awaitingPermission')
    ORDER BY r.updated_at ASC;
$$;

REVOKE ALL ON FUNCTION public.atlas_v3_pending_approvals(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atlas_v3_pending_approvals(uuid) TO service_role;

COMMIT;
