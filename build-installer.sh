#!/usr/bin/env bash
# Build THP-Gateway-linux-x64.run from the installed app + saved installer template.
set -euo pipefail

PROJ="$HOME/Projects/thp-gateway-rebrand"
APP="${1:-$HOME/.local/share/THP Gateway/app}"
OUT="${2:-$HOME/THP-Gateway-linux-x64.run}"
TPL="$PROJ/installer_head.sh"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

echo "Staging app payload ($(du -sh "$APP" | cut -f1))..."
mkdir -p "$work/stage/THP Gateway"
cp -a "$APP/." "$work/stage/THP Gateway/"
# sanity: don't ship runtime junk or secrets
rm -f "$work/stage/THP Gateway/resources/app/"*.log 2>/dev/null || true

tar -czf "$work/payload.tar.gz" -C "$work/stage" "THP Gateway"
bytes=$(stat -c%s "$work/payload.tar.gz")
sha=$(sha256sum "$work/payload.tar.gz" | cut -d' ' -f1)
echo "Payload: $bytes bytes, sha256 $sha"

sed -e "s|^PAYLOAD_BYTES=.*|PAYLOAD_BYTES=$bytes|" \
    -e "s|^PAYLOAD_SHA256=.*|PAYLOAD_SHA256=$sha|" \
    "$TPL" > "$work/head.sh"

cat "$work/head.sh" "$work/payload.tar.gz" > "$OUT"
chmod +x "$OUT"
echo "Built: $OUT ($(du -sh "$OUT" | cut -f1))"
