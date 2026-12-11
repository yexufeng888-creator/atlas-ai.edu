BEGIN;

-- ============================================================================
-- ATLAS Web Portal, Personal API Tokens & Public Read-Only Shared Snapshots
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.atlas_api_tokens (
    id text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{4,80}$'),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
    token_prefix text NOT NULL CHECK (char_length(trim(token_prefix)) BETWEEN 6 AND 32),
    token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    scopes jsonb NOT NULL DEFAULT '["read","write"]'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    last_used_at timestamptz NULL,
    revoked_at timestamptz NULL
);

CREATE INDEX IF NOT EXISTS atlas_api_tokens_user_idx
    ON public.atlas_api_tokens (user_id, created_at DESC);

ALTER TABLE public.atlas_api_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_api_tokens FROM anon, authenticated;
GRANT SELECT ON TABLE public.atlas_api_tokens TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_api_tokens TO service_role;

DROP POLICY IF EXISTS "Users read own API tokens" ON public.atlas_api_tokens;
CREATE POLICY "Users read own API tokens"
    ON public.atlas_api_tokens
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.atlas_shared_snapshots (
    slug text PRIMARY KEY CHECK (slug ~ '^[A-Za-z0-9_-]{8,48}$'),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('chat', 'briefing', 'arena')),
    title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
    model text NOT NULL DEFAULT 'ATLAS' CHECK (char_length(model) <= 80),
    summary text NOT NULL DEFAULT '' CHECK (char_length(summary) <= 20000),
    payload jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NULL
);

CREATE INDEX IF NOT EXISTS atlas_shared_snapshots_user_idx
    ON public.atlas_shared_snapshots (user_id, created_at DESC);

ALTER TABLE public.atlas_shared_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_shared_snapshots FROM anon, authenticated;
GRANT SELECT ON TABLE public.atlas_shared_snapshots TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_shared_snapshots TO service_role;

DROP POLICY IF EXISTS "Users read own shared snapshots" ON public.atlas_shared_snapshots;
CREATE POLICY "Users read own shared snapshots"
    ON public.atlas_shared_snapshots
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

COMMIT;
