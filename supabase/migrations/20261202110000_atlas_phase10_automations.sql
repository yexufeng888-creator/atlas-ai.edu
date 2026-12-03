BEGIN;

-- ATLAS 2.0 Phase 10: Proactive Agents, Scheduled Automation Rules & Daily Briefings

CREATE TABLE IF NOT EXISTS public.atlas_automation_rules (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
    rule_kind text NOT NULL DEFAULT 'morning_briefing'
        CHECK (rule_kind IN ('morning_briefing', 'evening_review', 'inbox_triage')),
    schedule_hour integer NOT NULL DEFAULT 8 CHECK (schedule_hour BETWEEN 0 AND 23),
    schedule_minute integer NOT NULL DEFAULT 30 CHECK (schedule_minute BETWEEN 0 AND 59),
    is_enabled boolean NOT NULL DEFAULT true,
    last_run_at timestamptz NULL,
    version integer NOT NULL DEFAULT 1,
    sync_seq bigint NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz NULL,
    PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS atlas_automation_rules_user_idx
    ON public.atlas_automation_rules (user_id, deleted_at, updated_at DESC);

ALTER TABLE public.atlas_automation_rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_automation_rules FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_automation_rules TO service_role;

DROP TRIGGER IF EXISTS trg_atlas_automation_rules_sync_seq ON public.atlas_automation_rules;
CREATE TRIGGER trg_atlas_automation_rules_sync_seq
    BEFORE INSERT OR UPDATE ON public.atlas_automation_rules
    FOR EACH ROW EXECUTE FUNCTION public.atlas_assign_sync_seq_trigger();

DROP POLICY IF EXISTS "Users manage own automation rules" ON public.atlas_automation_rules;
CREATE POLICY "Users manage own automation rules"
    ON public.atlas_automation_rules
    FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.atlas_briefings (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    briefing_type text NOT NULL DEFAULT 'morning'
        CHECK (briefing_type IN ('morning', 'evening', 'triage')),
    day_key text NOT NULL CHECK (day_key ~ '^\d{4}-\d{2}-\d{2}$'),
    title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
    summary_markdown text NOT NULL DEFAULT '',
    recommended_actions jsonb NOT NULL DEFAULT '[]'::jsonb,
    generated_by text NOT NULL DEFAULT 'server',
    version integer NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz NULL,
    PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS atlas_briefings_user_day_idx
    ON public.atlas_briefings (user_id, day_key DESC, created_at DESC);

ALTER TABLE public.atlas_briefings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_briefings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_briefings TO service_role;

DROP POLICY IF EXISTS "Users manage own briefings" ON public.atlas_briefings;
CREATE POLICY "Users manage own briefings"
    ON public.atlas_briefings
    FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

COMMIT;
