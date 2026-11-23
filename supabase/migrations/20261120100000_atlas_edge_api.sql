BEGIN;

CREATE TABLE IF NOT EXISTS public.atlas_state_imports (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    imported_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.atlas_memories (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    category text NOT NULL CHECK (category IN ('personal', 'preferences', 'work', 'relationships')),
    title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
    content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 1000),
    tags jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(tags) = 'array'),
    confidence double precision NOT NULL DEFAULT 0.95 CHECK (confidence BETWEEN 0 AND 1),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS public.atlas_tasks (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
    notes text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
    priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
    due_date text NOT NULL DEFAULT '',
    project text NOT NULL DEFAULT '个人工作台',
    source text NOT NULL DEFAULT 'manual',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS public.atlas_inbox_items (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    text text NOT NULL CHECK (char_length(text) BETWEEN 1 AND 240),
    parsed_type text NOT NULL DEFAULT 'note',
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'promoted')),
    promoted_task_id text,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS public.atlas_agent_actions (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    agent_name text NOT NULL,
    title text NOT NULL,
    summary text NOT NULL,
    action_type text NOT NULL CHECK (action_type IN ('create_task', 'create_memory')),
    payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'executed', 'deferred')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS atlas_memories_user_updated_idx
    ON public.atlas_memories (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS atlas_tasks_user_updated_idx
    ON public.atlas_tasks (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS atlas_inbox_user_created_idx
    ON public.atlas_inbox_items (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS atlas_agent_actions_user_updated_idx
    ON public.atlas_agent_actions (user_id, updated_at DESC);

ALTER TABLE public.atlas_state_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atlas_memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atlas_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atlas_inbox_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atlas_agent_actions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.atlas_state_imports FROM anon, authenticated;
REVOKE ALL ON TABLE public.atlas_memories FROM anon, authenticated;
REVOKE ALL ON TABLE public.atlas_tasks FROM anon, authenticated;
REVOKE ALL ON TABLE public.atlas_inbox_items FROM anon, authenticated;
REVOKE ALL ON TABLE public.atlas_agent_actions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_state_imports TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_memories TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_tasks TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_inbox_items TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_agent_actions TO service_role;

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
        user_id, id, category, title, content, tags, confidence, created_at, updated_at
    )
    SELECT
        p_user_id, item.id, item.category, item.title, item.content,
        COALESCE(item.tags, '[]'::jsonb), COALESCE(item.confidence, 0.95),
        COALESCE(item.created_at, now()), COALESCE(item.updated_at, now())
    FROM jsonb_to_recordset(COALESCE(p_state -> 'memories', '[]'::jsonb)) AS item(
        id text, category text, title text, content text, tags jsonb,
        confidence double precision, created_at timestamptz, updated_at timestamptz
    )
    ON CONFLICT (user_id, id) DO NOTHING;

    INSERT INTO public.atlas_tasks (
        user_id, id, title, notes, status, priority, due_date, project, source, created_at, updated_at
    )
    SELECT
        p_user_id, item.id, item.title, COALESCE(item.notes, ''),
        COALESCE(item.status, 'todo'), COALESCE(item.priority, 'medium'),
        COALESCE(item.due_date, ''), COALESCE(item.project, '个人工作台'),
        COALESCE(item.source, 'manual'), COALESCE(item.created_at, now()),
        COALESCE(item.updated_at, now())
    FROM jsonb_to_recordset(COALESCE(p_state -> 'tasks', '[]'::jsonb)) AS item(
        id text, title text, notes text, status text, priority text, due_date text,
        project text, source text, created_at timestamptz, updated_at timestamptz
    )
    ON CONFLICT (user_id, id) DO NOTHING;

    INSERT INTO public.atlas_inbox_items (
        user_id, id, text, parsed_type, status, created_at
    )
    SELECT
        p_user_id, item.id, item.text, COALESCE(item.parsed_type, 'note'),
        COALESCE(item.status, 'pending'), COALESCE(item.created_at, now())
    FROM jsonb_to_recordset(COALESCE(p_state -> 'inbox', '[]'::jsonb)) AS item(
        id text, text text, parsed_type text, status text, created_at timestamptz
    )
    ON CONFLICT (user_id, id) DO NOTHING;

    INSERT INTO public.atlas_agent_actions (
        user_id, id, agent_name, title, summary, action_type, payload, status, created_at, updated_at
    )
    SELECT
        p_user_id, item.id, item.agent_name, item.title, item.summary,
        item.action_type, COALESCE(item.payload, '{}'::jsonb),
        COALESCE(item.status, 'pending'), COALESCE(item.created_at, now()),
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
    WHERE user_id = p_user_id AND id = p_item_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF inbox_row.status = 'promoted' THEN
        IF inbox_row.promoted_task_id IS NULL THEN
            RETURN jsonb_build_object('inbox_id', p_item_id, 'status', 'promoted', 'task', NULL);
        END IF;
        SELECT * INTO task_row
        FROM public.atlas_tasks
        WHERE user_id = p_user_id AND id = inbox_row.promoted_task_id;
        IF NOT FOUND THEN
            RETURN jsonb_build_object('inbox_id', p_item_id, 'status', 'promoted', 'task', NULL);
        END IF;
        RETURN jsonb_build_object(
            'inbox_id', p_item_id,
            'status', 'promoted',
            'task', to_jsonb(task_row)
        );
    END IF;

    task_id := COALESCE(
        p_task ->> 'id',
        'task-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)
    );

    INSERT INTO public.atlas_tasks (
        user_id, id, title, notes, status, priority, due_date, project, source, created_at, updated_at
    )
    VALUES (
        p_user_id, task_id, p_task ->> 'title', COALESCE(p_task ->> 'notes', ''),
        COALESCE(p_task ->> 'status', 'todo'), COALESCE(p_task ->> 'priority', 'medium'),
        COALESCE(p_task ->> 'due_date', ''), COALESCE(p_task ->> 'project', '个人工作台'),
        COALESCE(p_task ->> 'source', 'inbox_promoted'), now(), now()
    )
    ON CONFLICT (user_id, id) DO NOTHING;

    SELECT * INTO task_row
    FROM public.atlas_tasks
    WHERE user_id = p_user_id AND id = task_id;

    UPDATE public.atlas_inbox_items
    SET status = 'promoted', promoted_task_id = task_id
    WHERE user_id = p_user_id AND id = p_item_id;

    RETURN jsonb_build_object(
        'inbox_id', p_item_id,
        'status', 'promoted',
        'task', to_jsonb(task_row)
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
BEGIN
    IF p_decision NOT IN ('approve', 'defer') THEN
        RAISE EXCEPTION 'decision must be approve or defer';
    END IF;

    SELECT * INTO action_row
    FROM public.atlas_agent_actions
    WHERE user_id = p_user_id AND id = p_action_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF action_row.status <> 'pending' THEN
        RETURN jsonb_build_object('action', to_jsonb(action_row), 'created_entity', NULL);
    END IF;

    new_status := CASE WHEN p_decision = 'approve' THEN 'executed' ELSE 'deferred' END;

    IF p_decision = 'approve' AND action_row.action_type = 'create_task' THEN
        INSERT INTO public.atlas_tasks (
            user_id, id, title, notes, status, priority, due_date, project, source, created_at, updated_at
        )
        VALUES (
            p_user_id,
            'task-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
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
            now(),
            now()
        )
        RETURNING * INTO task_row;
        created_entity := to_jsonb(task_row);
    ELSIF p_decision = 'approve' AND action_row.action_type = 'create_memory' THEN
        INSERT INTO public.atlas_memories (
            user_id, id, category, title, content, tags, confidence, created_at, updated_at
        )
        VALUES (
            p_user_id,
            'mem-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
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
            now(),
            now()
        )
        RETURNING * INTO memory_row;
        created_entity := to_jsonb(memory_row);
    END IF;

    UPDATE public.atlas_agent_actions
    SET status = new_status, updated_at = now()
    WHERE user_id = p_user_id AND id = p_action_id
    RETURNING * INTO action_row;

    RETURN jsonb_build_object('action', to_jsonb(action_row), 'created_entity', created_entity);
END;
$$;

REVOKE ALL ON FUNCTION public.import_atlas_local_state(uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.promote_atlas_inbox_item(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.decide_atlas_agent_action(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.import_atlas_local_state(uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.promote_atlas_inbox_item(uuid, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.decide_atlas_agent_action(uuid, text, text) TO service_role;

COMMIT;
