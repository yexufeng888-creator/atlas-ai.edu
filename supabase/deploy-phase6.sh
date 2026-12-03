#!/usr/bin/env bash
set -euo pipefail

# Deploys ATLAS Phase 6 database migration + updated atlas-os-api Edge Function.
# Uses installed `supabase` CLI if present, otherwise runs via `npx --yes supabase@latest`.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
PROJECT_REF="${SUPABASE_PROJECT_REF:-qyxsknignotmouyrhqqw}"

if command -v supabase >/dev/null 2>&1; then
  SUPA_CMD=(supabase)
elif command -v npx >/dev/null 2>&1; then
  SUPA_CMD=(npx --yes supabase@latest)
else
  echo "Error: Neither supabase CLI nor npx is installed."
  exit 1
fi

cd "$PROJECT_DIR"
echo "Linking project $PROJECT_REF..."
"${SUPA_CMD[@]}" link --project-ref "$PROJECT_REF"

echo "Applying Phase 6 Postgres migration (20261124100000_atlas_phase6_sync.sql)..."
"${SUPA_CMD[@]}" db push --remote="$PROJECT_REF" --yes

echo "Deploying atlas-os-api Edge Function..."
"${SUPA_CMD[@]}" functions deploy atlas-os-api \
  --remote="$PROJECT_REF" \
  --no-verify-jwt \
  --use-api \
  --yes

echo "Verifying live Edge Function health..."
curl -fsS "https://${PROJECT_REF}.supabase.co/functions/v1/atlas-os-api/health"
echo ""
echo "Phase 6 Supabase backend deployment complete."
