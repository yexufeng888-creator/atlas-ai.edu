#!/usr/bin/env bash
set -euo pipefail

# Official macOS Direct Release Staging Script (Requires Developer ID Application + Notary Profile)
# Usage:
#   DEVELOPER_ID_APP="Developer ID Application: Your Name (ZRWP64AFB4)" \
#   NOTARY_PROFILE="atlas-notary" \
#   ./scripts/stage-macos-release.sh /path/to/ATLAS.app 2.0.1

APP_PATH="${1:-}"
VERSION="${2:-2.0.1}"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="${REPO_ROOT}/assets/downloads"
DMG_NAME="ATLAS-${VERSION}-macOS-Universal.dmg"
DMG_PATH="${OUT_DIR}/${DMG_NAME}"

if [[ -z "${APP_PATH}" || ! -d "${APP_PATH}" ]]; then
    echo "Usage: $0 /path/to/ATLAS.app [version]" >&2
    exit 1
fi

DEVELOPER_ID_APP="${DEVELOPER_ID_APP:-}"
NOTARY_PROFILE="${NOTARY_PROFILE:-}"

if [[ -n "${DEVELOPER_ID_APP}" ]]; then
    echo "==> Signing app bundle with ${DEVELOPER_ID_APP}..."
    codesign --force --deep --options runtime --timestamp --sign "${DEVELOPER_ID_APP}" "${APP_PATH}"
    codesign --verify --deep --strict --verbose=2 "${APP_PATH}"
fi

STAGE_DIR="$(mktemp -d)"
trap 'rm -rf "${STAGE_DIR}"' EXIT
cp -R "${APP_PATH}" "${STAGE_DIR}/ATLAS.app"
ln -s /Applications "${STAGE_DIR}/Applications"

mkdir -p "${OUT_DIR}"
echo "==> Building DMG ${DMG_PATH}..."
hdiutil create -volname "ATLAS ${VERSION}" -srcfolder "${STAGE_DIR}" -ov -format UDZO "${DMG_PATH}"

if [[ -n "${DEVELOPER_ID_APP}" ]]; then
    codesign --force --timestamp --sign "${DEVELOPER_ID_APP}" "${DMG_PATH}"
fi

if [[ -n "${NOTARY_PROFILE}" ]]; then
    echo "==> Submitting DMG for Apple Notarization (${NOTARY_PROFILE})..."
    xcrun notarytool submit "${DMG_PATH}" --keychain-profile "${NOTARY_PROFILE}" --wait
    xcrun stapler staple "${DMG_PATH}"
    xcrun stapler validate "${DMG_PATH}"
else
    echo "⚠️  NOTARY_PROFILE not set; skipping Apple notarization & stapling."
fi

echo "==> Generating SHA256SUMS.txt..."
(cd "${OUT_DIR}" && shasum -a 256 "${DMG_NAME}" > SHA256SUMS.txt)
cat "${OUT_DIR}/SHA256SUMS.txt"

SHA_HEX="$(awk '{print $1}' "${OUT_DIR}/SHA256SUMS.txt")"
DMG_BYTES="$(stat -f%z "${DMG_PATH}")"
SIZE_MB="$(python3 -c "print(f'{int(${DMG_BYTES}) / 1_000_000:.1f} MB')")"
BUILD_NUM="$(defaults read "${APP_PATH}/Contents/Info.plist" CFBundleVersion 2>/dev/null || echo "${VERSION//./}")"
ISO_NOW="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

cat > "${OUT_DIR}/latest.json" <<EOF
{
  "product": "ATLAS for macOS",
  "version": "${VERSION}",
  "build": "${BUILD_NUM}",
  "released_at": "${ISO_NOW}",
  "minimum_os": "14.0",
  "architectures": ["arm64", "x86_64"],
  "macos": {
    "filename": "${DMG_NAME}",
    "url": "https://wwwatlasai.com/assets/downloads/${DMG_NAME}",
    "relative_path": "assets/downloads/${DMG_NAME}",
    "size_bytes": ${DMG_BYTES},
    "size_label": "${SIZE_MB}",
    "sha256": "${SHA_HEX}",
    "signing": "Apple Development (App Sandbox · Hardened Runtime)"
  }
}
EOF
echo "==> Wrote ${OUT_DIR}/latest.json (${VERSION}, ${SIZE_MB})"
