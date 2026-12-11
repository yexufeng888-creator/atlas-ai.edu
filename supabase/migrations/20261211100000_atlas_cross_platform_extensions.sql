BEGIN;

-- ============================================================================
-- ATLAS 2.0 Cross-Platform Extensions:
-- 1. App Store StoreKit 2 transaction ownership & replay protection ledger
-- 2. Idempotent email delivery audit ledger (/api/notifications/email)
-- 3. Device push token registry for Live Activity Phase C remote updates
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.atlas_app_store_transactions (
    original_transaction_id text PRIMARY KEY CHECK (char_length(trim(original_transaction_id)) BETWEEN 1 AND 120),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    transaction_id text NOT NULL CHECK (char_length(trim(transaction_id)) BETWEEN 1 AND 120),
    product_id text NOT NULL CHECK (char_length(trim(product_id)) BETWEEN 1 AND 160),
    tier_id text NOT NULL CHECK (tier_id IN ('plus', 'pro', 'pro_plus', 'max', 'ultra', 'enterprise')),
    billing_cycle text NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
    environment text NOT NULL DEFAULT 'Production' CHECK (environment IN ('Production', 'Sandbox', 'Xcode')),
    expires_at timestamptz NULL,
    revoked_at timestamptz NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS atlas_app_store_tx_user_idx
    ON public.atlas_app_store_transactions (user_id, updated_at DESC);

ALTER TABLE public.atlas_app_store_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_app_store_transactions FROM anon, authenticated;
GRANT SELECT ON TABLE public.atlas_app_store_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_app_store_transactions TO service_role;

DROP POLICY IF EXISTS "Users read own app store transactions" ON public.atlas_app_store_transactions;
CREATE POLICY "Users read own app store transactions"
    ON public.atlas_app_store_transactions
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.atlas_email_deliveries (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    deduplication_key text NOT NULL CHECK (char_length(trim(deduplication_key)) BETWEEN 1 AND 160),
    scenario text NOT NULL CHECK (char_length(trim(scenario)) BETWEEN 1 AND 80),
    recipient_email text NOT NULL CHECK (char_length(trim(recipient_email)) BETWEEN 3 AND 254),
    provider_message_id text NULL,
    status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'failed')),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, deduplication_key)
);

ALTER TABLE public.atlas_email_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_email_deliveries FROM anon, authenticated;
GRANT SELECT ON TABLE public.atlas_email_deliveries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_email_deliveries TO service_role;

DROP POLICY IF EXISTS "Users read own email deliveries" ON public.atlas_email_deliveries;
CREATE POLICY "Users read own email deliveries"
    ON public.atlas_email_deliveries
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.atlas_device_push_tokens (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    device_id text NOT NULL CHECK (device_id ~ '^[A-Za-z0-9_.:-]{4,64}$'),
    platform text NOT NULL CHECK (platform IN ('ios', 'ipados', 'macos', 'web')),
    token_kind text NOT NULL CHECK (token_kind IN ('live_activity', 'apns_alert')),
    push_token text NOT NULL CHECK (char_length(trim(push_token)) BETWEEN 16 AND 512),
    activity_id text NULL,
    thread_id text NULL,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, device_id, token_kind)
);

ALTER TABLE public.atlas_device_push_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_device_push_tokens FROM anon, authenticated;
GRANT SELECT ON TABLE public.atlas_device_push_tokens TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_device_push_tokens TO service_role;

DROP POLICY IF EXISTS "Users read own device push tokens" ON public.atlas_device_push_tokens;
CREATE POLICY "Users read own device push tokens"
    ON public.atlas_device_push_tokens
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

COMMIT;
