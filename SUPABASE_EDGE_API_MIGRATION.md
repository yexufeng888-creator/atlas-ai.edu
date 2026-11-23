# Supabase Edge API Migration

The Agent workflow and Personal OS data no longer depend on the released ECS
instance. The `atlas-os-api` Edge Function authenticates requests with Supabase
Auth and stores user-scoped state in Postgres. Planner and Curator proposals use
the existing rule-based analyzer; they do not call an AI provider.

Chat remains browser-to-provider: the selected provider receives the messages
and its API key from the current browser. Provider charges, if any, are billed
by that provider. The ATLAS/Ollama chat model is disabled.

## Deploy the backend

1. Install the [Supabase CLI](https://supabase.com/docs/guides/cli) if needed,
   then link this repository to the existing project:

   ```sh
   supabase login
   supabase link --project-ref qyxsknignotmouyrhqqw
   ```

2. Apply the Postgres schema and deploy the Edge Function:

   ```sh
   supabase db push
   supabase functions deploy atlas-os-api \
     --project-ref qyxsknignotmouyrhqqw \
     --no-verify-jwt
   ```

   The function validates the user's Supabase access token itself and uses the
   project-provided `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEYS`, and
   `SUPABASE_SECRET_KEYS` inside the Edge Function runtime (with support for
   legacy `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` variables). Secret
   keys must never be copied into website code or sent to the browser. No model
   API key or additional secret is needed for Agent workflows.

3. Publish the site changes to the static host. Do not configure or expose an
   Ollama port. After the new site is confirmed working, the old `api` DNS
   record is no longer used by the app; only remove it if no other service
   depends on that record.

## Data behavior

- On the first authenticated state sync, local `atlas-os-state-v2` data is
  imported once per Supabase user. If cloud state is already initialized, the
  local copy is not allowed to overwrite it.
- New Agent proposals are created in Supabase before they appear as successful.
- Approving a proposal updates its status and creates the task or memory in the
  same database transaction. A failed request leaves the action available for
  retry and surfaces the error.
- User data is stored in tables with RLS enabled. Direct `anon` and
  `authenticated` table access is revoked; the Edge Function uses the server
  role only after verifying the caller's session.
- The database migration is additive. It does not import data from the released
  ECS SQLite database; that host data is not available in this repository.

Supabase Free usage is subject to plan quotas and inactivity pausing. Check the
current [Supabase pricing](https://supabase.com/pricing) and
[Edge Function limits](https://supabase.com/docs/guides/functions/limits)
before relying on the service for production workloads.
