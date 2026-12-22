#!/usr/bin/env bash
set -euo pipefail

# One-command secret configurator for APNs Live Activity Phase C & optional Resend email.
# Reads strictly from environment variables (never prints secret values).
# Required for APNs: APNS_KEY_ID, APNS_TEAM_ID, APNS_BUNDLE_ID, and APNS_PRIVATE_KEY_PATH (or APNS_PRIVATE_KEY).
# Optional: APNS_USE_SANDBOX (default: true), RESEND_API_KEY.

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
  SUPA_CMD=(npx --yes supabase@3.6.0)
}

PAIRS=()

if [[ -n "${APNS_KEY_ID:-}" || -n "${APNS_TEAM_ID:-}" || -n "${APNS_PRIVATE_KEY_PATH:-}" || -n "${APNS_PRIVATE_KEY:-}" ]]; then
  : "${APNS_KEY_ID:?Set APNS_KEY_ID}"
  : "${APNS_TEAM_ID:?Set APNS_TEAM_ID}"
  : "${APNS_BUNDLE_ID:?Set APNS_BUNDLE_ID}"
  if [[ -n "${APNS_PRIVATE_KEY_PATH:-}" ]]; then
    [[ -f "$APNS_PRIVATE_KEY_PATH" ]] || { echo "Missing .p8 file: $APNS_PRIVATE_KEY_PATH"; exit 1; }
    APNS_KEY_CONTENT="$(cat "$APNS_PRIVATE_KEY_PATH")"
  else
    : "${APNS_PRIVATE_KEY:?Set APNS_PRIVATE_KEY_PATH or APNS_PRIVATE_KEY}"
    APNS_KEY_CONTENT="$APNS_PRIVATE_KEY"
  fi
  PAIRS+=(
    "APNS_KEY_ID=$APNS_KEY_ID"
    "APNS_TEAM_ID=$APNS_TEAM_ID"
    "APNS_BUNDLE_ID=$APNS_BUNDLE_ID"
    "APNS_USE_SANDBOX=${APNS_USE_SANDBOX:-true}"
    "APNS_PRIVATE_KEY=$APNS_KEY_CONTENT"
  )
fi

if [[ -n "${RESEND_API_KEY:-}" ]]; then
  PAIRS+=("RESEND_API_KEY=$RESEND_API_KEY")
fi

if [[ ${#PAIRS[@]} -eq 0 ]]; then
  cat <<'EOF'
Usage:
  APNS_KEY_ID=XXXX \
  APNS_TEAM_ID=YYYY \
  APNS_BUNDLE_ID=com.yexufeng.atlasai \
  APNS_USE_SANDBOX=true \
  APNS_PRIVATE_KEY_PATH=/path/to/AuthKey_XXXX.p8 \
  RESEND_API_KEY=re_optional \
  bash supabase/configure-apns-and-email.sh
EOF
  exit 1
fi

resolve_supabase_cmd
"${SUPA_CMD[@]}" secrets set --remote="$PROJECT_REF" "${PAIRS[@]}"
echo "Configured ${#PAIRS[@]} secret(s) on project $PROJECT_REF (values not logged)."
