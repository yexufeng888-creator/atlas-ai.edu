BEGIN;

-- ============================================================================
-- ATLAS Developer Support & Refund Center
-- 1. Billing order actual-charge & partial-refund tracking columns
-- 2. Entitlement 24h out-of-band partial-refund grace hold columns
-- 3. Support ticket order/provider/device linking & internal staff note flag
-- 4. First-party security telemetry table (180-day retention, deleted on account deletion)
-- 5. Self-contained refund decision audit ledger (non-blocking on account deletion)
-- 6. Database-side usage aggregation & telemetry pruning RPCs
-- ============================================================================

-- 1. atlas_billing_orders
ALTER TABLE public.atlas_billing_orders
    ADD COLUMN IF NOT EXISTS provider_transaction_id text NULL,
    ADD COLUMN IF NOT EXISTS paid_amount_minor integer NULL,
    ADD COLUMN IF NOT EXISTS tax_amount_minor integer NULL,
    ADD COLUMN IF NOT EXISTS refunded_amount_minor integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS refund_status text NOT NULL DEFAULT 'none';

ALTER TABLE public.atlas_billing_orders
    DROP CONSTRAINT IF EXISTS atlas_billing_orders_paid_amount_minor_check;
ALTER TABLE public.atlas_billing_orders
    ADD CONSTRAINT atlas_billing_orders_paid_amount_minor_check
    CHECK (paid_amount_minor IS NULL OR paid_amount_minor >= 0);

ALTER TABLE public.atlas_billing_orders
    DROP CONSTRAINT IF EXISTS atlas_billing_orders_tax_amount_minor_check;
ALTER TABLE public.atlas_billing_orders
    ADD CONSTRAINT atlas_billing_orders_tax_amount_minor_check
    CHECK (tax_amount_minor IS NULL OR tax_amount_minor >= 0);

ALTER TABLE public.atlas_billing_orders
    DROP CONSTRAINT IF EXISTS atlas_billing_orders_refunded_amount_minor_check;
ALTER TABLE public.atlas_billing_orders
    ADD CONSTRAINT atlas_billing_orders_refunded_amount_minor_check
    CHECK (refunded_amount_minor >= 0);

ALTER TABLE public.atlas_billing_orders
    DROP CONSTRAINT IF EXISTS atlas_billing_orders_refund_status_check;
ALTER TABLE public.atlas_billing_orders
    ADD CONSTRAINT atlas_billing_orders_refund_status_check
    CHECK (refund_status IN ('none', 'partial_pending_manual', 'partial_grace_pending', 'partial', 'full', 'rejected'));

CREATE INDEX IF NOT EXISTS atlas_billing_orders_provider_tx_idx
    ON public.atlas_billing_orders (provider, provider_transaction_id)
    WHERE provider_transaction_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS atlas_billing_orders_refund_status_idx
    ON public.atlas_billing_orders (refund_status, updated_at DESC)
    WHERE refund_status <> 'none';

-- 2. atlas_user_entitlements
ALTER TABLE public.atlas_user_entitlements
    ADD COLUMN IF NOT EXISTS refund_grace_until timestamptz NULL,
    ADD COLUMN IF NOT EXISTS refund_grace_order_id text NULL,
    ADD COLUMN IF NOT EXISTS refund_grace_notified_at timestamptz NULL;

CREATE INDEX IF NOT EXISTS atlas_user_entitlements_refund_grace_idx
    ON public.atlas_user_entitlements (refund_grace_until)
    WHERE refund_grace_until IS NOT NULL;

-- 3. atlas_support_tickets & atlas_support_messages
ALTER TABLE public.atlas_support_tickets
    ADD COLUMN IF NOT EXISTS order_id text NULL,
    ADD COLUMN IF NOT EXISTS order_provider text NULL,
    ADD COLUMN IF NOT EXISTS refund_channel text NOT NULL DEFAULT 'none',
    ADD COLUMN IF NOT EXISTS device_hash text NULL;

ALTER TABLE public.atlas_support_tickets
    DROP CONSTRAINT IF EXISTS atlas_support_tickets_order_provider_check;
ALTER TABLE public.atlas_support_tickets
    ADD CONSTRAINT atlas_support_tickets_order_provider_check
    CHECK (order_provider IS NULL OR order_provider IN ('app_store', 'creem', 'lemonsqueezy', 'wechat_pay'));

ALTER TABLE public.atlas_support_tickets
    DROP CONSTRAINT IF EXISTS atlas_support_tickets_refund_channel_check;
ALTER TABLE public.atlas_support_tickets
    ADD CONSTRAINT atlas_support_tickets_refund_channel_check
    CHECK (refund_channel IN ('none', 'apple_managed', 'merchant_review', 'out_of_band_grace'));

CREATE INDEX IF NOT EXISTS atlas_support_tickets_order_idx
    ON public.atlas_support_tickets (order_id)
    WHERE order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS atlas_support_tickets_refund_channel_idx
    ON public.atlas_support_tickets (refund_channel, updated_at DESC);

ALTER TABLE public.atlas_support_messages
    ADD COLUMN IF NOT EXISTS is_internal boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS atlas_support_messages_ticket_internal_idx
    ON public.atlas_support_messages (ticket_id, is_internal, created_at ASC);

-- 4. atlas_security_telemetry (service_role only; deleted on DELETE /api/account)
CREATE TABLE IF NOT EXISTS public.atlas_security_telemetry (
    id text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{4,80}$'),
    user_id uuid NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    event_kind text NOT NULL CHECK (event_kind IN ('login', 'checkout', 'ticket_create', 'refund_request', 'api_token_create')),
    ip_address text NULL CHECK (ip_address IS NULL OR char_length(ip_address) <= 64),
    ip_prefix text NULL CHECK (ip_prefix IS NULL OR char_length(ip_prefix) <= 64),
    country text NULL CHECK (country IS NULL OR char_length(country) <= 16),
    region text NULL CHECK (region IS NULL OR char_length(region) <= 64),
    asn text NULL CHECK (asn IS NULL OR char_length(asn) <= 32),
    as_org text NULL CHECK (as_org IS NULL OR char_length(as_org) <= 128),
    is_datacenter_hint boolean NOT NULL DEFAULT false,
    device_hash text NULL CHECK (device_hash IS NULL OR char_length(device_hash) <= 128),
    order_id text NULL CHECK (order_id IS NULL OR char_length(order_id) <= 80),
    ticket_id text NULL CHECK (ticket_id IS NULL OR char_length(ticket_id) <= 32),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS atlas_security_telemetry_user_created_idx
    ON public.atlas_security_telemetry (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS atlas_security_telemetry_device_created_idx
    ON public.atlas_security_telemetry (device_hash, created_at DESC)
    WHERE device_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS atlas_security_telemetry_ip_created_idx
    ON public.atlas_security_telemetry (ip_address, created_at DESC)
    WHERE ip_address IS NOT NULL;
CREATE INDEX IF NOT EXISTS atlas_security_telemetry_created_idx
    ON public.atlas_security_telemetry (created_at);

ALTER TABLE public.atlas_security_telemetry ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_security_telemetry FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_security_telemetry TO service_role;

-- 5. atlas_refund_decisions (service_role only; self-contained accounting ledger)
--    ticket_id & user_id use ON DELETE SET NULL and order_id intentionally omits a hard FK
--    so DELETE /api/account never hits a FK violation (App Store Guideline 5.1.1(v)).
CREATE TABLE IF NOT EXISTS public.atlas_refund_decisions (
    id text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{4,80}$'),
    ticket_id text NULL REFERENCES public.atlas_support_tickets(id) ON DELETE SET NULL,
    order_id text NOT NULL CHECK (char_length(trim(order_id)) BETWEEN 1 AND 120),
    user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    provider text NOT NULL CHECK (provider IN ('app_store', 'creem', 'lemonsqueezy', 'wechat_pay')),
    decision_type text NOT NULL CHECK (decision_type IN ('full', 'partial', 'reject', 'apple_redirect', 'grace_expired_downgrade')),
    execution_mode text NOT NULL CHECK (execution_mode IN ('api_executed', 'manual_dashboard_pending', 'manual_dashboard_confirmed', 'rejected', 'apple_managed', 'auto_downgraded', 'failed')),
    entitlement_action text NOT NULL DEFAULT 'keep' CHECK (entitlement_action IN ('keep', 'revoke_to_free', 'grace_24h')),
    currency text NOT NULL CHECK (char_length(trim(currency)) BETWEEN 1 AND 12),
    order_amount_minor integer NOT NULL CHECK (order_amount_minor >= 0),
    paid_amount_minor integer NULL CHECK (paid_amount_minor IS NULL OR paid_amount_minor >= 0),
    suggested_by_usage_minor integer NULL CHECK (suggested_by_usage_minor IS NULL OR suggested_by_usage_minor >= 0),
    suggested_by_time_minor integer NULL CHECK (suggested_by_time_minor IS NULL OR suggested_by_time_minor >= 0),
    approved_amount_minor integer NOT NULL DEFAULT 0 CHECK (approved_amount_minor >= 0),
    reason_code text NOT NULL CHECK (char_length(trim(reason_code)) BETWEEN 1 AND 64),
    reason_note text NOT NULL DEFAULT '' CHECK (char_length(reason_note) <= 2000),
    risk_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
    provider_refund_id text NULL CHECK (provider_refund_id IS NULL OR char_length(provider_refund_id) <= 160),
    actor_user_id uuid NULL,
    actor_email text NOT NULL CHECK (char_length(trim(actor_email)) BETWEEN 1 AND 160),
    step_up_method text NULL CHECK (step_up_method IS NULL OR step_up_method IN ('otp', 'totp')),
    step_up_verified_at timestamptz NULL,
    idempotency_key text NOT NULL UNIQUE CHECK (char_length(trim(idempotency_key)) BETWEEN 8 AND 160),
    error_detail text NULL CHECK (error_detail IS NULL OR char_length(error_detail) <= 1000),
    created_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz NULL
);

CREATE INDEX IF NOT EXISTS atlas_refund_decisions_order_created_idx
    ON public.atlas_refund_decisions (order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS atlas_refund_decisions_ticket_created_idx
    ON public.atlas_refund_decisions (ticket_id, created_at DESC)
    WHERE ticket_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS atlas_refund_decisions_user_created_idx
    ON public.atlas_refund_decisions (user_id, created_at DESC)
    WHERE user_id IS NOT NULL;

ALTER TABLE public.atlas_refund_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_refund_decisions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_refund_decisions TO service_role;

-- 6. Usage aggregation RPC (avoids JS row-limit truncation for heavy users)
CREATE OR REPLACE FUNCTION public.atlas_summarize_usage_since(
    p_user_id uuid,
    p_since timestamptz
)
RETURNS TABLE (
    request_count bigint,
    total_tokens bigint,
    total_input_chars bigint,
    total_output_chars bigint,
    last_used_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        COUNT(*)::bigint AS request_count,
        COALESCE(SUM(estimated_tokens), 0)::bigint AS total_tokens,
        COALESCE(SUM(input_chars), 0)::bigint AS total_input_chars,
        COALESCE(SUM(output_chars), 0)::bigint AS total_output_chars,
        MAX(created_at) AS last_used_at
    FROM public.atlas_inference_usage
    WHERE user_id = p_user_id
      AND created_at >= COALESCE(p_since, to_timestamp(0));
$$;

REVOKE ALL ON FUNCTION public.atlas_summarize_usage_since(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atlas_summarize_usage_since(uuid, timestamptz) TO service_role;

-- 7. Security telemetry retention cleanup RPC (default 180 days)
CREATE OR REPLACE FUNCTION public.atlas_prune_expired_security_telemetry(
    p_retention_days integer DEFAULT 180
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_deleted integer := 0;
    v_days integer := GREATEST(30, LEAST(730, COALESCE(p_retention_days, 180)));
BEGIN
    DELETE FROM public.atlas_security_telemetry
    WHERE created_at < now() - make_interval(days => v_days);
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.atlas_prune_expired_security_telemetry(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atlas_prune_expired_security_telemetry(integer) TO service_role;

COMMIT;
