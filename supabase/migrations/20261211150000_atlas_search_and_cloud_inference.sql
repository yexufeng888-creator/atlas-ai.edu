BEGIN;

-- ============================================================================
-- ATLAS Cloud Inference Usage Ledger, Cross-Entity Search & Security Audit Log
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.atlas_inference_usage (
    id text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{4,80}$'),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    model text NOT NULL DEFAULT 'atlas-astryv' CHECK (char_length(model) <= 80),
    reasoning_depth text NOT NULL DEFAULT 'medium' CHECK (char_length(reasoning_depth) <= 24),
    input_chars integer NOT NULL DEFAULT 0 CHECK (input_chars >= 0),
    output_chars integer NOT NULL DEFAULT 0 CHECK (output_chars >= 0),
    estimated_tokens integer NOT NULL DEFAULT 0 CHECK (estimated_tokens >= 0),
    latency_ms integer NOT NULL DEFAULT 0 CHECK (latency_ms >= 0),
    source text NOT NULL DEFAULT 'cloud_relay' CHECK (char_length(source) <= 32),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS atlas_inference_usage_user_created_idx
    ON public.atlas_inference_usage (user_id, created_at DESC);

ALTER TABLE public.atlas_inference_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_inference_usage FROM anon, authenticated;
GRANT SELECT ON TABLE public.atlas_inference_usage TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.atlas_inference_usage TO service_role;

DROP POLICY IF EXISTS "Users read own inference usage" ON public.atlas_inference_usage;
CREATE POLICY "Users read own inference usage"
    ON public.atlas_inference_usage
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.atlas_audit_events (
    id text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{4,80}$'),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    event_type text NOT NULL CHECK (char_length(trim(event_type)) BETWEEN 1 AND 64),
    actor_type text NOT NULL DEFAULT 'session' CHECK (actor_type IN ('session', 'pat', 'system', 'webhook')),
    resource text NOT NULL DEFAULT '' CHECK (char_length(resource) <= 160),
    summary text NOT NULL DEFAULT '' CHECK (char_length(summary) <= 280),
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS atlas_audit_events_user_created_idx
    ON public.atlas_audit_events (user_id, created_at DESC);

ALTER TABLE public.atlas_audit_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_audit_events FROM anon, authenticated;
GRANT SELECT ON TABLE public.atlas_audit_events TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.atlas_audit_events TO service_role;

DROP POLICY IF EXISTS "Users read own audit events" ON public.atlas_audit_events;
CREATE POLICY "Users read own audit events"
    ON public.atlas_audit_events
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

COMMIT;
