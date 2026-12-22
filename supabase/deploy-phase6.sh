#!/usr/bin/env bash
set -euo pipefail

# Deploys ATLAS Supabase Postgres migrations + atlas-os-api Edge Function.
# Prefers local supabase CLI, then a working cached darwin-arm64 npx binary,
# and falls back to pinned supabase@3.6.0 (workaround while 3.7.0 lacks arm64 pkg).

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
PROJECT_REF="${SUPABASE_PROJECT_REF:-qyxsknignotmouyrhqqw}"

resolve_supabase_cmd() {
  if command -v supabase >/dev/null 2>&1; then
    SUPA_CMD=(supabase)
    return 0
  fi
  for candidate in "$HOME"/.npm/_npx/*/node_modules/.bin/supabase; do
    if [[ -x "$candidate" ]] && "$candidate" --version >/dev/null 2>&1; then
      SUPA_CMD=("$candidate")
      return 0
    fi
  done
  if command -v npx >/dev/null 2>&1; then
    SUPA_CMD=(npx --yes supabase@3.6.0)
    return 0
  fi
  echo "Error: Neither supabase CLI nor npx is installed."
  exit 1
}

resolve_supabase_cmd
cd "$PROJECT_DIR"

echo "Using Supabase CLI: ${SUPA_CMD[*]} ($("${SUPA_CMD[@]}" --version))"
echo "Checking pending migrations (dry-run)..."
"${SUPA_CMD[@]}" db push --remote="$PROJECT_REF" --dry-run

echo "Applying migrations to $PROJECT_REF..."
"${SUPA_CMD[@]}" db push --remote="$PROJECT_REF" --yes

echo "Deploying atlas-os-api Edge Function..."
"${SUPA_CMD[@]}" functions deploy atlas-os-api \
  --remote="$PROJECT_REF" \
  --no-verify-jwt \
  --use-api \
  --yes

echo "Verifying live Edge Function health & auth-gated routes..."
curl -fsS "https://${PROJECT_REF}.supabase.co/functions/v1/atlas-os-api/health"
echo ""
echo -n "DELETE /api/account unauth status: "
curl -sS -o /dev/null -w "%{http_code}\n" -X POST "https://${PROJECT_REF}.supabase.co/functions/v1/atlas-os-api" \
  -H "Content-Type: application/json" -d '{"method":"DELETE","path":"/api/account","payload":{}}'
echo -n "GET /api/bots/inbound unauth status: "
curl -sS -o /dev/null -w "%{http_code}\n" -X POST "https://${PROJECT_REF}.supabase.co/functions/v1/atlas-os-api" \
  -H "Content-Type: application/json" -d '{"method":"GET","path":"/api/bots/inbound","payload":{}}'
echo "Supabase backend deployment complete."
