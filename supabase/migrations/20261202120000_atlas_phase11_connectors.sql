BEGIN;

-- ATLAS 2.0 Phase 11: External Connectors & Approval-Gated Webhooks

CREATE TABLE IF NOT EXISTS public.atlas_external_connectors (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    id text NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{1,80}$'),
    kind text NOT NULL CHECK (kind IN ('web_search', 'github_readonly', 'webhook_out')),
    title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
    config jsonb NOT NULL DEFAULT '{}'::jsonb,
    is_enabled boolean NOT NULL DEFAULT true,
    version integer NOT NULL DEFAULT 1,
    last_used_at timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz NULL,
    PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS atlas_external_connectors_user_idx
    ON public.atlas_external_connectors (user_id, deleted_at, updated_at DESC);

ALTER TABLE public.atlas_external_connectors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_external_connectors FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_external_connectors TO service_role;

DROP POLICY IF EXISTS "Users manage own external connectors" ON public.atlas_external_connectors;
CREATE POLICY "Users manage own external connectors"
    ON public.atlas_external_connectors
    FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

COMMIT;
