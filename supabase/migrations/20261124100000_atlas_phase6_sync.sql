BEGIN;

-- ============================================================================
-- ATLAS 2.0 Phase 6: Cross-Platform Authoritative Synchronization Schema
-- Supports incremental delta sync (sync_seq), optimistic version tracking,
-- idempotent operation ledger, deletion tombstones, projects, and preferences.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.atlas_user_sync_cursors (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    last_seq bigint NOT NULL DEFAULT 0,
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.atlas_user_sync_cursors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_user_sync_cursors FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_user_sync_cursors TO service_role;

CREATE OR REPLACE FUNCTION public.next_atlas_sync_seq(p_user_id uuid)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    next_val bigint;
BEGIN
    INSERT INTO public.atlas_user_sync_cursors (user_id, last_seq, updated_at)
    VALUES (p_user_id, 1, now())
    ON CONFLICT (user_id) DO UPDATE
        SET last_seq = public.atlas_user_sync_cursors.last_seq + 1,
            updated_at = now()
    RETURNING last_seq INTO next_val;

    RETURN next_val;
END;
$$;

REVOKE ALL ON FUNCTION public.next_atlas_sync_seq(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.next_atlas_sync_seq(uuid) TO service_role;

-- Extend existing tables with version, sync_seq, tombstones, device tracking, idempotency
ALTER TABLE public.atlas_memories
    ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS sync_seq bigint NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS deleted_at timestamptz NULL,
    ADD COLUMN IF NOT EXISTS updated_by_device text NOT NULL DEFAULT 'server',
    ADD COLUMN IF NOT EXISTS last_idempotency_key text NULL;

ALTER TABLE public.atlas_tasks
    ADD COLUMN IF NOT EXISTS project_id text NULL,
    ADD COLUMN IF NOT EXISTS archived_at timestamptz NULL,
    ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS sync_seq bigint NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS deleted_at timestamptz NULL,
    ADD COLUMN IF NOT EXISTS updated_by_device text NOT NULL DEFAULT 'server',
    ADD COLUMN IF NOT EXISTS last_idempotency_key text NULL;

ALTER TABLE public.atlas_inbox_items
    ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS sync_seq bigint NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
    ADD COLUMN IF NOT EXISTS deleted_at timestamptz NULL,
    ADD COLUMN IF NOT EXISTS updated_by_device text NOT NULL DEFAULT 'server',
    ADD COLUMN IF NOT EXISTS last_idempotency_key text NULL;

ALTER TABLE public.atlas_agent_actions
    ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS sync_seq bigint NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS deleted_at timestamptz NULL,
    ADD COLUMN IF NOT EXISTS updated_by_device text NOT NULL DEFAULT 'server',
    ADD COLUMN IF NOT EXISTS last_idempotency_key text NULL;

-- Authoritative Projects table
CREATE TABLE IF NOT EXISTS public.atlas_projects (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 64),
    description text NOT NULL DEFAULT '',
    color_hex text NOT NULL DEFAULT '#0A84FF',
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    deleted_at timestamptz NULL,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS atlas_projects_user_active_name_idx
    ON public.atlas_projects (user_id, lower(name))
    WHERE deleted_at IS NULL;

-- Authoritative User Preferences table (non-secret cross-platform preferences only; tokens/API keys never synced here)
CREATE TABLE IF NOT EXISTS public.atlas_user_preferences (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    theme_mode text NOT NULL DEFAULT 'system' CHECK (theme_mode IN ('system', 'light', 'dark')),
    language text NOT NULL DEFAULT 'zh' CHECK (language IN ('zh', 'en')),
    accent_color text NOT NULL DEFAULT 'blue' CHECK (accent_color IN ('blue', 'violet', 'green', 'amber')),
    layout_density text NOT NULL DEFAULT 'standard' CHECK (layout_density IN ('compact', 'standard', 'spacious')),
    ai_reasoning_depth text NOT NULL DEFAULT 'balanced' CHECK (ai_reasoning_depth IN ('fast', 'balanced', 'deep', 'max')),
    execution_policy text NOT NULL DEFAULT 'medium' CHECK (execution_policy IN ('manual', 'medium', 'full')),
    overview_widgets jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(overview_widgets) = 'array'),
    field_timestamps jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(field_timestamps) = 'object'),
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Idempotent operation ledger (protects against duplicate task creation / mutation replay on retries)
CREATE TABLE IF NOT EXISTS public.atlas_sync_operations (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    idempotency_key text NOT NULL CHECK (char_length(idempotency_key) BETWEEN 8 AND 128),
    entity_type text NOT NULL CHECK (entity_type IN ('task', 'project', 'memory', 'inbox', 'preferences', 'agent_action')),
    entity_id text NOT NULL,
    operation text NOT NULL CHECK (operation IN ('create', 'update', 'delete', 'promote', 'rename', 'resolve')),
    request_hash text NOT NULL,
    response_status integer NOT NULL,
    response_body jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, idempotency_key)
);

-- Incremental sync indexes
CREATE INDEX IF NOT EXISTS atlas_memories_user_seq_idx
    ON public.atlas_memories (user_id, sync_seq ASC);
CREATE INDEX IF NOT EXISTS atlas_tasks_user_seq_idx
    ON public.atlas_tasks (user_id, sync_seq ASC);
CREATE INDEX IF NOT EXISTS atlas_projects_user_seq_idx
    ON public.atlas_projects (user_id, sync_seq ASC);
CREATE INDEX IF NOT EXISTS atlas_inbox_user_seq_idx
    ON public.atlas_inbox_items (user_id, sync_seq ASC);
CREATE INDEX IF NOT EXISTS atlas_agent_actions_user_seq_idx
    ON public.atlas_agent_actions (user_id, sync_seq ASC);
CREATE INDEX IF NOT EXISTS atlas_sync_ops_created_idx
    ON public.atlas_sync_operations (created_at DESC);

ALTER TABLE public.atlas_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atlas_user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atlas_sync_operations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.atlas_projects FROM anon, authenticated;
REVOKE ALL ON TABLE public.atlas_user_preferences FROM anon, authenticated;
REVOKE ALL ON TABLE public.atlas_sync_operations FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_projects TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_user_preferences TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_sync_operations TO service_role;

-- Trigger function to automatically assign per-user monotonic sync_seq on every write
CREATE OR REPLACE FUNCTION public.atlas_assign_sync_seq_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    NEW.sync_seq := public.next_atlas_sync_seq(NEW.user_id);
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_atlas_memories_sync_seq ON public.atlas_memories;
CREATE TRIGGER trg_atlas_memories_sync_seq
    BEFORE INSERT OR UPDATE ON public.atlas_memories
    FOR EACH ROW EXECUTE FUNCTION public.atlas_assign_sync_seq_trigger();

DROP TRIGGER IF EXISTS trg_atlas_tasks_sync_seq ON public.atlas_tasks;
CREATE TRIGGER trg_atlas_tasks_sync_seq
    BEFORE INSERT OR UPDATE ON public.atlas_tasks
    FOR EACH ROW EXECUTE FUNCTION public.atlas_assign_sync_seq_trigger();

DROP TRIGGER IF EXISTS trg_atlas_projects_sync_seq ON public.atlas_projects;
CREATE TRIGGER trg_atlas_projects_sync_seq
    BEFORE INSERT OR UPDATE ON public.atlas_projects
    FOR EACH ROW EXECUTE FUNCTION public.atlas_assign_sync_seq_trigger();

DROP TRIGGER IF EXISTS trg_atlas_inbox_sync_seq ON public.atlas_inbox_items;
CREATE TRIGGER trg_atlas_inbox_sync_seq
    BEFORE INSERT OR UPDATE ON public.atlas_inbox_items
    FOR EACH ROW EXECUTE FUNCTION public.atlas_assign_sync_seq_trigger();

DROP TRIGGER IF EXISTS trg_atlas_agent_actions_sync_seq ON public.atlas_agent_actions;
CREATE TRIGGER trg_atlas_agent_actions_sync_seq
    BEFORE INSERT OR UPDATE ON public.atlas_agent_actions
    FOR EACH ROW EXECUTE FUNCTION public.atlas_assign_sync_seq_trigger();

DROP TRIGGER IF EXISTS trg_atlas_user_preferences_sync_seq ON public.atlas_user_preferences;
CREATE TRIGGER trg_atlas_user_preferences_sync_seq
    BEFORE INSERT OR UPDATE ON public.atlas_user_preferences
    FOR EACH ROW EXECUTE FUNCTION public.atlas_assign_sync_seq_trigger();

-- Backfill sync_seq for any existing rows whose sync_seq is 0
DO $$
DECLARE
    rec RECORD;
BEGIN
    FOR rec IN SELECT DISTINCT user_id FROM public.atlas_memories WHERE sync_seq = 0
    LOOP
        UPDATE public.atlas_memories SET sync_seq = public.next_atlas_sync_seq(user_id) WHERE user_id = rec.user_id AND sync_seq = 0;
    END LOOP;
    FOR rec IN SELECT DISTINCT user_id FROM public.atlas_tasks WHERE sync_seq = 0
    LOOP
        UPDATE public.atlas_tasks SET sync_seq = public.next_atlas_sync_seq(user_id) WHERE user_id = rec.user_id AND sync_seq = 0;
    END LOOP;
    FOR rec IN SELECT DISTINCT user_id FROM public.atlas_inbox_items WHERE sync_seq = 0
    LOOP
        UPDATE public.atlas_inbox_items SET sync_seq = public.next_atlas_sync_seq(user_id) WHERE user_id = rec.user_id AND sync_seq = 0;
    END LOOP;
    FOR rec IN SELECT DISTINCT user_id FROM public.atlas_agent_actions WHERE sync_seq = 0
    LOOP
        UPDATE public.atlas_agent_actions SET sync_seq = public.next_atlas_sync_seq(user_id) WHERE user_id = rec.user_id AND sync_seq = 0;
    END LOOP;
END;
$$;

-- Upgrade RPCs to preserve sync_seq, version, projects, and idempotency
CREATE OR REPLACE FUNCTION public.import_atlas_local_state(p_user_id uuid, p_state jsonb)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF p_user_id IS NULL OR jsonb_typeof(p_state) <> 'object' THEN
        RAISE EXCEPTION 'Invalid local state import';
    END IF;

    INSERT INTO public.atlas_state_imports (user_id)
    VALUES (p_user_id)
    ON CONFLICT (user_id) DO NOTHING;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    INSERT INTO public.atlas_memories (
        user_id, id, category, title, content, tags, confidence, version, updated_by_device, created_at, updated_at
    )
    SELECT
        p_user_id, item.id, item.category, item.title, item.content,
        COALESCE(item.tags, '[]'::jsonb), COALESCE(item.confidence, 0.95),
        1, 'import', COALESCE(item.created_at, now()), COALESCE(item.updated_at, now())
    FROM jsonb_to_recordset(COALESCE(p_state -> 'memories', '[]'::jsonb)) AS item(
        id text, category text, title text, content text, tags jsonb,
        confidence double precision, created_at timestamptz, updated_at timestamptz
    )
    ON CONFLICT (user_id, id) DO NOTHING;

    INSERT INTO public.atlas_projects (
        user_id, id, name, description, color_hex, status, version, updated_by_device, created_at, updated_at
    )
    SELECT
        p_user_id,
        item.id,
        item.name,
        COALESCE(item.description, ''),
        COALESCE(item.color_hex, '#0A84FF'),
        COALESCE(item.status, 'active'),
        1,
        'import',
        COALESCE(item.created_at, now()),
        COALESCE(item.updated_at, now())
    FROM jsonb_to_recordset(COALESCE(p_state -> 'projects', '[]'::jsonb)) AS item(
        id text, name text, description text, color_hex text, status text,
        created_at timestamptz, updated_at timestamptz
    )
    ON CONFLICT DO NOTHING;

    INSERT INTO public.atlas_tasks (
        user_id, id, title, notes, status, priority, due_date, project, project_id, source, version, updated_by_device, created_at, updated_at
    )
    SELECT
        p_user_id, item.id, item.title, COALESCE(item.notes, ''),
        COALESCE(item.status, 'todo'), COALESCE(item.priority, 'medium'),
        COALESCE(item.due_date, ''), COALESCE(item.project, '个人工作台'),
        item.project_id,
        COALESCE(item.source, 'manual'), 1, 'import', COALESCE(item.created_at, now()),
        COALESCE(item.updated_at, now())
    FROM jsonb_to_recordset(COALESCE(p_state -> 'tasks', '[]'::jsonb)) AS item(
        id text, title text, notes text, status text, priority text, due_date text,
        project text, project_id text, source text, created_at timestamptz, updated_at timestamptz
    )
    ON CONFLICT (user_id, id) DO NOTHING;

    INSERT INTO public.atlas_inbox_items (
        user_id, id, text, parsed_type, status, version, updated_by_device, created_at, updated_at
    )
    SELECT
        p_user_id, item.id, item.text, COALESCE(item.parsed_type, 'note'),
        COALESCE(item.status, 'pending'), 1, 'import', COALESCE(item.created_at, now()), COALESCE(item.created_at, now())
    FROM jsonb_to_recordset(COALESCE(p_state -> 'inbox', '[]'::jsonb)) AS item(
        id text, text text, parsed_type text, status text, created_at timestamptz
    )
    ON CONFLICT (user_id, id) DO NOTHING;

    INSERT INTO public.atlas_agent_actions (
        user_id, id, agent_name, title, summary, action_type, payload, status, version, updated_by_device, created_at, updated_at
    )
    SELECT
        p_user_id, item.id, item.agent_name, item.title, item.summary,
        item.action_type, COALESCE(item.payload, '{}'::jsonb),
        COALESCE(item.status, 'pending'), 1, 'import', COALESCE(item.created_at, now()),
        COALESCE(item.updated_at, now())
    FROM jsonb_to_recordset(COALESCE(p_state -> 'agent_actions', '[]'::jsonb)) AS item(
        id text, agent_name text, title text, summary text, action_type text,
        payload jsonb, status text, created_at timestamptz, updated_at timestamptz
    )
    ON CONFLICT (user_id, id) DO NOTHING;

    RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.promote_atlas_inbox_item(
    p_user_id uuid,
    p_item_id text,
    p_task jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    inbox_row public.atlas_inbox_items%ROWTYPE;
    task_row public.atlas_tasks%ROWTYPE;
    task_id text;
BEGIN
    SELECT * INTO inbox_row
    FROM public.atlas_inbox_items
    WHERE user_id = p_user_id AND id = p_item_id AND deleted_at IS NULL
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF inbox_row.status = 'promoted' THEN
        IF inbox_row.promoted_task_id IS NULL THEN
            RETURN jsonb_build_object('inbox_id', p_item_id, 'status', 'promoted', 'task', NULL, 'inbox', to_jsonb(inbox_row));
        END IF;
        SELECT * INTO task_row
        FROM public.atlas_tasks
        WHERE user_id = p_user_id AND id = inbox_row.promoted_task_id;
        IF NOT FOUND THEN
            RETURN jsonb_build_object('inbox_id', p_item_id, 'status', 'promoted', 'task', NULL, 'inbox', to_jsonb(inbox_row));
        END IF;
        RETURN jsonb_build_object(
            'inbox_id', p_item_id,
            'status', 'promoted',
            'task', to_jsonb(task_row),
            'inbox', to_jsonb(inbox_row)
        );
    END IF;

    task_id := COALESCE(
        NULLIF(p_task ->> 'id', ''),
        'task-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)
    );

    INSERT INTO public.atlas_tasks (
        user_id, id, title, notes, status, priority, due_date, project, project_id, source,
        version, updated_by_device, last_idempotency_key, created_at, updated_at
    )
    VALUES (
        p_user_id, task_id, p_task ->> 'title', COALESCE(p_task ->> 'notes', ''),
        COALESCE(p_task ->> 'status', 'todo'), COALESCE(p_task ->> 'priority', 'medium'),
        COALESCE(p_task ->> 'due_date', ''), COALESCE(p_task ->> 'project', '个人工作台'),
        p_task ->> 'project_id',
        COALESCE(p_task ->> 'source', 'inbox_promoted'),
        1,
        COALESCE(p_task ->> 'updated_by_device', 'server'),
        p_task ->> 'last_idempotency_key',
        now(),
        now()
    )
    ON CONFLICT (user_id, id) DO NOTHING;

    SELECT * INTO task_row
    FROM public.atlas_tasks
    WHERE user_id = p_user_id AND id = task_id;

    UPDATE public.atlas_inbox_items
    SET status = 'promoted',
        promoted_task_id = task_id,
        version = inbox_row.version + 1,
        updated_at = now()
    WHERE user_id = p_user_id AND id = p_item_id
    RETURNING * INTO inbox_row;

    RETURN jsonb_build_object(
        'inbox_id', p_item_id,
        'status', 'promoted',
        'task', to_jsonb(task_row),
        'inbox', to_jsonb(inbox_row)
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.decide_atlas_agent_action(
    p_user_id uuid,
    p_action_id text,
    p_decision text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    action_row public.atlas_agent_actions%ROWTYPE;
    task_row public.atlas_tasks%ROWTYPE;
    memory_row public.atlas_memories%ROWTYPE;
    created_entity jsonb;
    new_status text;
    deterministic_task_id text;
    deterministic_mem_id text;
BEGIN
    IF p_decision NOT IN ('approve', 'defer') THEN
        RAISE EXCEPTION 'decision must be approve or defer';
    END IF;

    SELECT * INTO action_row
    FROM public.atlas_agent_actions
    WHERE user_id = p_user_id AND id = p_action_id AND deleted_at IS NULL
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    deterministic_task_id := 'task-act-' || substr(regexp_replace(p_action_id, '[^A-Za-z0-9_-]', '', 'g'), 1, 40);
    deterministic_mem_id := 'mem-act-' || substr(regexp_replace(p_action_id, '[^A-Za-z0-9_-]', '', 'g'), 1, 40);

    IF action_row.status <> 'pending' THEN
        IF action_row.status = 'executed' AND action_row.action_type = 'create_task' THEN
            SELECT * INTO task_row FROM public.atlas_tasks WHERE user_id = p_user_id AND id = deterministic_task_id;
            IF FOUND THEN created_entity := to_jsonb(task_row); END IF;
        ELSIF action_row.status = 'executed' AND action_row.action_type = 'create_memory' THEN
            SELECT * INTO memory_row FROM public.atlas_memories WHERE user_id = p_user_id AND id = deterministic_mem_id;
            IF FOUND THEN created_entity := to_jsonb(memory_row); END IF;
        END IF;
        RETURN jsonb_build_object('action', to_jsonb(action_row), 'created_entity', created_entity);
    END IF;

    new_status := CASE WHEN p_decision = 'approve' THEN 'executed' ELSE 'deferred' END;

    IF p_decision = 'approve' AND action_row.action_type = 'create_task' THEN
        INSERT INTO public.atlas_tasks (
            user_id, id, title, notes, status, priority, due_date, project, source, version, updated_by_device, created_at, updated_at
        )
        VALUES (
            p_user_id,
            deterministic_task_id,
            COALESCE(NULLIF(action_row.payload ->> 'title', ''), action_row.title),
            '由 ' || action_row.agent_name || ' 建议并经用户确认执行',
            'todo',
            CASE
                WHEN action_row.payload ->> 'priority' IN ('high', 'medium', 'low')
                    THEN action_row.payload ->> 'priority'
                ELSE 'high'
            END,
            COALESCE(action_row.payload ->> 'due_date', '待排期'),
            COALESCE(action_row.payload ->> 'project', '智能体协同'),
            'agent_approved',
            1,
            'server_agent',
            now(),
            now()
        )
        ON CONFLICT (user_id, id) DO NOTHING;

        SELECT * INTO task_row FROM public.atlas_tasks WHERE user_id = p_user_id AND id = deterministic_task_id;
        created_entity := to_jsonb(task_row);
    ELSIF p_decision = 'approve' AND action_row.action_type = 'create_memory' THEN
        INSERT INTO public.atlas_memories (
            user_id, id, category, title, content, tags, confidence, version, updated_by_device, created_at, updated_at
        )
        VALUES (
            p_user_id,
            deterministic_mem_id,
            CASE
                WHEN action_row.payload ->> 'category' IN ('personal', 'preferences', 'work', 'relationships')
                    THEN action_row.payload ->> 'category'
                ELSE 'work'
            END,
            COALESCE(NULLIF(action_row.payload ->> 'title', ''), action_row.title),
            COALESCE(NULLIF(action_row.payload ->> 'content', ''), action_row.summary),
            CASE
                WHEN jsonb_typeof(action_row.payload -> 'tags') = 'array'
                    THEN action_row.payload -> 'tags'
                ELSE '["智能体归档"]'::jsonb
            END,
            0.96,
            1,
            'server_agent',
            now(),
            now()
        )
        ON CONFLICT (user_id, id) DO NOTHING;

        SELECT * INTO memory_row FROM public.atlas_memories WHERE user_id = p_user_id AND id = deterministic_mem_id;
        created_entity := to_jsonb(memory_row);
    END IF;

    UPDATE public.atlas_agent_actions
    SET status = new_status,
        version = action_row.version + 1,
        updated_by_device = 'server_agent',
        updated_at = now()
    WHERE user_id = p_user_id AND id = p_action_id
    RETURNING * INTO action_row;

    RETURN jsonb_build_object('action', to_jsonb(action_row), 'created_entity', created_entity);
END;
$$;

COMMIT;
