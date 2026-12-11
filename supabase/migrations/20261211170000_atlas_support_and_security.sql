BEGIN;

-- ============================================================================
-- ATLAS Real Customer Support System, Turnstile Anti-Replay & Edge Rate Limits
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.atlas_support_tickets (
    id text PRIMARY KEY CHECK (id ~ '^TKT-[A-Z0-9]{6,16}$'),
    user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    requester_name text NOT NULL CHECK (char_length(trim(requester_name)) BETWEEN 1 AND 80),
    requester_email text NOT NULL CHECK (char_length(trim(requester_email)) BETWEEN 3 AND 160),
    category text NOT NULL DEFAULT 'general'
        CHECK (category IN ('general', 'billing', 'technical', 'account', 'enterprise', 'privacy', 'feedback', 'security')),
    priority text NOT NULL DEFAULT 'normal'
        CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    subject text NOT NULL CHECK (char_length(trim(subject)) BETWEEN 1 AND 180),
    status text NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'ai_replied', 'waiting_human', 'waiting_user', 'resolved', 'closed')),
    source_page text NOT NULL DEFAULT 'contact.html' CHECK (char_length(source_page) <= 64),
    locale text NOT NULL DEFAULT 'zh-cn' CHECK (char_length(locale) <= 16),
    ticket_secret_hash text NOT NULL CHECK (ticket_secret_hash ~ '^[a-f0-9]{64}$'),
    ai_reply_count integer NOT NULL DEFAULT 0 CHECK (ai_reply_count >= 0),
    email_notified boolean NOT NULL DEFAULT false,
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS atlas_support_tickets_user_updated_idx
    ON public.atlas_support_tickets (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS atlas_support_tickets_status_updated_idx
    ON public.atlas_support_tickets (status, updated_at DESC);
CREATE INDEX IF NOT EXISTS atlas_support_tickets_email_updated_idx
    ON public.atlas_support_tickets (lower(requester_email), updated_at DESC);

ALTER TABLE public.atlas_support_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_support_tickets FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_support_tickets TO service_role;

CREATE TABLE IF NOT EXISTS public.atlas_support_messages (
    id text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{4,80}$'),
    ticket_id text NOT NULL REFERENCES public.atlas_support_tickets(id) ON DELETE CASCADE,
    sender_role text NOT NULL CHECK (sender_role IN ('user', 'ai_support', 'human_staff', 'system')),
    sender_label text NOT NULL CHECK (char_length(trim(sender_label)) BETWEEN 1 AND 80),
    body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 6000),
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS atlas_support_messages_ticket_created_idx
    ON public.atlas_support_messages (ticket_id, created_at ASC);

ALTER TABLE public.atlas_support_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_support_messages FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_support_messages TO service_role;

CREATE TABLE IF NOT EXISTS public.atlas_security_rate_limits (
    bucket_key text PRIMARY KEY CHECK (char_length(bucket_key) BETWEEN 4 AND 180),
    hits integer NOT NULL DEFAULT 1 CHECK (hits >= 0),
    window_started_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS atlas_security_rate_limits_window_idx
    ON public.atlas_security_rate_limits (window_started_at);

ALTER TABLE public.atlas_security_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_security_rate_limits FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_security_rate_limits TO service_role;

CREATE TABLE IF NOT EXISTS public.atlas_turnstile_used_tokens (
    token_hash text PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{64}$'),
    action text NOT NULL DEFAULT 'unknown' CHECK (char_length(action) <= 64),
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS atlas_turnstile_used_tokens_exp_idx
    ON public.atlas_turnstile_used_tokens (expires_at);

ALTER TABLE public.atlas_turnstile_used_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_turnstile_used_tokens FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_turnstile_used_tokens TO service_role;

CREATE OR REPLACE FUNCTION public.atlas_consume_rate_limit(
    p_bucket text,
    p_window_seconds integer,
    p_max_hits integer
)
RETURNS TABLE (
    allowed boolean,
    current_hits integer,
    retry_after_seconds integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_now timestamptz := now();
    v_window interval := make_interval(secs => GREATEST(1, p_window_seconds));
    v_row public.atlas_security_rate_limits%ROWTYPE;
    v_elapsed integer;
BEGIN
    INSERT INTO public.atlas_security_rate_limits (bucket_key, hits, window_started_at, updated_at)
    VALUES (p_bucket, 1, v_now, v_now)
    ON CONFLICT (bucket_key) DO UPDATE
    SET hits = CASE
            WHEN public.atlas_security_rate_limits.window_started_at + v_window <= v_now THEN 1
            ELSE public.atlas_security_rate_limits.hits + 1
        END,
        window_started_at = CASE
            WHEN public.atlas_security_rate_limits.window_started_at + v_window <= v_now THEN v_now
            ELSE public.atlas_security_rate_limits.window_started_at
        END,
        updated_at = v_now
    RETURNING * INTO v_row;

    v_elapsed := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (v_row.window_started_at + v_window - v_now)))::integer);
    RETURN QUERY SELECT
        (v_row.hits <= GREATEST(1, p_max_hits)),
        v_row.hits,
        GREATEST(1, v_elapsed);
END;
$$;

REVOKE ALL ON FUNCTION public.atlas_consume_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atlas_consume_rate_limit(text, integer, integer) TO service_role;

COMMIT;
