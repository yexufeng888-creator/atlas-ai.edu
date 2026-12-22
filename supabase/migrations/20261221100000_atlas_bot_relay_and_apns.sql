-- ATLAS App Store Compliance, BotHub Inbound Cloud Relay & Live Activity APNs Phase C
-- Safe, additive migration: RLS-enforced user isolation and idempotent bot inbound events.

CREATE TABLE IF NOT EXISTS public.atlas_bot_inbound_events (
    id text PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    channel text NOT NULL CHECK (channel IN ('telegram', 'discord', 'feishu', 'wechat_work', 'slack', 'custom_webhook')),
    external_event_id text NOT NULL CHECK (char_length(trim(external_event_id)) BETWEEN 1 AND 128),
    sender_name text NOT NULL DEFAULT 'Bot User',
    summary_text text NOT NULL CHECK (char_length(trim(summary_text)) BETWEEN 1 AND 1000),
    payload_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    processed_at timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, channel, external_event_id)
);

CREATE INDEX IF NOT EXISTS idx_atlas_bot_inbound_user_created
    ON public.atlas_bot_inbound_events (user_id, created_at DESC);

ALTER TABLE public.atlas_bot_inbound_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_bot_inbound_events FROM anon, authenticated;
GRANT SELECT ON TABLE public.atlas_bot_inbound_events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_bot_inbound_events TO service_role;

DROP POLICY IF EXISTS "Users read own bot inbound events" ON public.atlas_bot_inbound_events;
CREATE POLICY "Users read own bot inbound events"
    ON public.atlas_bot_inbound_events
    FOR SELECT
    TO authenticated
    USING ((SELECT auth.uid()) = user_id);
