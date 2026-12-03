BEGIN;

-- ============================================================================
-- ATLAS 2.0 Phase 7: Full Cross-Platform Entity Sync & Relationship Schema
-- Extends tasks/memories and adds habits, focus_sessions, documents, trips,
-- conversation threads/messages with version, sync_seq, and soft deletes.
-- ============================================================================

-- 1. Extend atlas_tasks with recurrence, subtasks, blockers & EventKit time-blocking fields
ALTER TABLE public.atlas_tasks
    ADD COLUMN IF NOT EXISTS subtasks jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(subtasks) = 'array'),
    ADD COLUMN IF NOT EXISTS recurrence_rule text NOT NULL DEFAULT 'none' CHECK (recurrence_rule IN ('none', 'daily', 'weekdays', 'weekly', 'monthly')),
    ADD COLUMN IF NOT EXISTS blocked_by_task_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(blocked_by_task_ids) = 'array'),
    ADD COLUMN IF NOT EXISTS scheduled_start_at timestamptz NULL,
    ADD COLUMN IF NOT EXISTS scheduled_duration_minutes integer NULL CHECK (scheduled_duration_minutes IS NULL OR (scheduled_duration_minutes BETWEEN 5 AND 1440)),
    ADD COLUMN IF NOT EXISTS calendar_event_id text NULL,
    ADD COLUMN IF NOT EXISTS reminder_id text NULL;

-- 2. Extend atlas_memories with cross-entity graph linkage arrays
ALTER TABLE public.atlas_memories
    ADD COLUMN IF NOT EXISTS related_task_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(related_task_ids) = 'array'),
    ADD COLUMN IF NOT EXISTS related_memory_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(related_memory_ids) = 'array'),
    ADD COLUMN IF NOT EXISTS related_document_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(related_document_ids) = 'array'),
    ADD COLUMN IF NOT EXISTS related_thread_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(related_thread_ids) = 'array');

-- 3. Expand atlas_sync_operations entity_type constraint for Phase 7–11 entities
ALTER TABLE public.atlas_sync_operations
    DROP CONSTRAINT IF EXISTS atlas_sync_operations_entity_type_check;
ALTER TABLE public.atlas_sync_operations
    ADD CONSTRAINT atlas_sync_operations_entity_type_check
    CHECK (entity_type IN (
        'task', 'project', 'memory', 'inbox', 'preferences', 'agent_action',
        'habit', 'focus_session', 'document', 'trip', 'thread', 'message',
        'automation_rule', 'briefing', 'connector'
    ));

-- 4. Habits table
CREATE TABLE IF NOT EXISTS public.atlas_habits (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
    icon text NOT NULL DEFAULT 'flame.fill',
    target_days_per_week integer NOT NULL DEFAULT 7 CHECK (target_days_per_week BETWEEN 1 AND 7),
    completed_day_keys jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(completed_day_keys) = 'array'),
    archived_at timestamptz NULL,
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    deleted_at timestamptz NULL,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

-- 5. Focus sessions table
CREATE TABLE IF NOT EXISTS public.atlas_focus_sessions (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    task_id text NULL,
    task_title text NOT NULL DEFAULT '',
    project_name text NOT NULL DEFAULT '',
    duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 1 AND 480),
    ambient_sound text NOT NULL DEFAULT 'off',
    started_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz NOT NULL DEFAULT now(),
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    deleted_at timestamptz NULL,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

-- 6. Documents table (Markdown, OCR scans, PDF text extractions, Meeting notes)
CREATE TABLE IF NOT EXISTS public.atlas_documents (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
    category text NOT NULL DEFAULT '工作文档',
    content_markdown text NOT NULL DEFAULT '',
    extracted_text text NOT NULL DEFAULT '',
    source_kind text NOT NULL DEFAULT 'manual' CHECK (source_kind IN ('manual', 'ocr_image', 'pdf_import', 'markdown_import', 'meeting_audio')),
    file_meta jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(file_meta) = 'object'),
    is_starred boolean NOT NULL DEFAULT false,
    related_task_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(related_task_ids) = 'array'),
    related_memory_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(related_memory_ids) = 'array'),
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    deleted_at timestamptz NULL,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

-- 7. Trips table
CREATE TABLE IF NOT EXISTS public.atlas_trips (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    destination text NOT NULL CHECK (char_length(destination) BETWEEN 1 AND 120),
    date_range text NOT NULL DEFAULT '',
    purpose text NOT NULL DEFAULT '',
    transport_hint text NOT NULL DEFAULT '',
    is_upcoming boolean NOT NULL DEFAULT true,
    calendar_event_id text NULL,
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    deleted_at timestamptz NULL,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

-- 8. Conversation Threads & Messages tables
CREATE TABLE IF NOT EXISTS public.atlas_conversation_threads (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    title text NOT NULL DEFAULT '新对话',
    mode text NOT NULL DEFAULT '对话模式',
    reasoning_depth text NOT NULL DEFAULT 'medium',
    persona text NOT NULL DEFAULT 'general',
    archived_at timestamptz NULL,
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    deleted_at timestamptz NULL,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS public.atlas_conversation_messages (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    thread_id text NOT NULL,
    role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content text NOT NULL DEFAULT '',
    reasoning_used text NULL,
    is_work_mode boolean NOT NULL DEFAULT false,
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    deleted_at timestamptz NULL,
    updated_by_device text NOT NULL DEFAULT 'server',
    last_idempotency_key text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

-- Indexes & RLS & Sync Sequence Triggers
DO $$
DECLARE
    tbl text;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'atlas_habits',
        'atlas_focus_sessions',
        'atlas_documents',
        'atlas_trips',
        'atlas_conversation_threads',
        'atlas_conversation_messages'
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

CREATE INDEX IF NOT EXISTS atlas_conv_messages_thread_idx
    ON public.atlas_conversation_messages (user_id, thread_id, created_at ASC);

COMMIT;
