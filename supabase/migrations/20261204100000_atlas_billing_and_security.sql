BEGIN;

-- ATLAS 2.0 Billing & Verification Ledger:
-- Stores checkout orders (with Turnstile + Step-Up OTP verification timestamps),
-- authoritative user subscription entitlements, and idempotent payment webhooks.

CREATE TABLE IF NOT EXISTS public.atlas_billing_orders (
    id text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{8,80}$'),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    provider text NOT NULL CHECK (provider IN ('creem', 'lemonsqueezy')),
    tier_id text NOT NULL CHECK (tier_id IN ('plus', 'pro', 'pro_plus', 'max', 'ultra')),
    billing_cycle text NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
    currency text NOT NULL CHECK (currency IN ('cny', 'usd')),
    expected_amount_minor integer NOT NULL CHECK (expected_amount_minor > 0),
    provider_checkout_id text NULL,
    provider_order_id text NULL,
    checkout_url text NULL,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'refunded', 'canceled')),
    turnstile_verified_at timestamptz NOT NULL,
    step_up_verified_at timestamptz NOT NULL,
    paid_at timestamptz NULL,
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS atlas_billing_orders_user_idx
    ON public.atlas_billing_orders (user_id, created_at DESC);

ALTER TABLE public.atlas_billing_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_billing_orders FROM anon, authenticated;
GRANT SELECT ON TABLE public.atlas_billing_orders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_billing_orders TO service_role;

DROP POLICY IF EXISTS "Users read own billing orders" ON public.atlas_billing_orders;
CREATE POLICY "Users read own billing orders"
    ON public.atlas_billing_orders
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.atlas_user_entitlements (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    tier_id text NOT NULL DEFAULT 'free' CHECK (tier_id IN ('free', 'plus', 'pro', 'pro_plus', 'max', 'ultra', 'enterprise')),
    billing_cycle text NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'annual')),
    status text NOT NULL DEFAULT 'inactive' CHECK (status IN ('inactive', 'active', 'past_due', 'canceled', 'refunded')),
    provider text NULL CHECK (provider IS NULL OR provider IN ('creem', 'lemonsqueezy', 'app_store')),
    provider_subscription_id text NULL,
    provider_customer_id text NULL,
    current_period_end timestamptz NULL,
    last_order_id text NULL REFERENCES public.atlas_billing_orders(id),
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.atlas_user_entitlements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_user_entitlements FROM anon, authenticated;
GRANT SELECT ON TABLE public.atlas_user_entitlements TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_user_entitlements TO service_role;

DROP POLICY IF EXISTS "Users read own billing entitlement" ON public.atlas_user_entitlements;
CREATE POLICY "Users read own billing entitlement"
    ON public.atlas_user_entitlements
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.atlas_payment_webhook_events (
    provider text NOT NULL CHECK (provider IN ('creem', 'lemonsqueezy')),
    event_id text NOT NULL CHECK (char_length(trim(event_id)) BETWEEN 1 AND 160),
    event_type text NOT NULL,
    order_id text NULL,
    processed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (provider, event_id)
);

ALTER TABLE public.atlas_payment_webhook_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.atlas_payment_webhook_events FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.atlas_payment_webhook_events TO service_role;

COMMIT;
