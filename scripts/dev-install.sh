#!/usr/bin/env bash
# DEVELOPER ONLY: build an UNSIGNED THP Gateway from this checkout and install
# it into ~/.local/share/THP Gateway/app (or THPG_INSTALL_DIR).
#
# This is the only unsigned install path and it is deliberately separate from
# installer_head.sh: the release installer and the in-app updater verify a
# Sigstore signature and never call this script. Do not use it for anything
# except local development and testing.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
echo "WARNING: developer install — unsigned build of the working tree ($ROOT)."
echo "         Release installs must use THP-Gateway-linux-x64.run (signature verified)."

bash "$ROOT/scripts/package-linux.sh"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
tar -xzf "$ROOT/release/THP-Gateway-linux-x64.tar.gz" -C "$work"

share="${XDG_DATA_HOME:-$HOME/.local/share}"
dir="${THPG_INSTALL_DIR:-$share/THP Gateway/app}"
bin="$HOME/.local/bin"
if pgrep -f "$dir/" >/dev/null 2>&1; then
  echo "Closing the running THP Gateway..."
  pkill -f "$dir/" 2>/dev/null || true
  sleep 2
  pkill -9 -f "$dir/" 2>/dev/null || true
fi
mkdir -p "$(dirname "$dir")"
rm -rf "$dir.old"
if [ -e "$dir" ]; then mv "$dir" "$dir.old"; fi
mv "$work/THP Gateway" "$dir"
rm -rf "$dir.old"

mkdir -p "$bin" "$share/applications" "$share/icons/hicolor/256x256/apps"
printf '#!/bin/sh\nexec "%s/thp-gateway" "$@"\n' "$dir" >"$bin/thp-gateway"
chmod 755 "$bin/thp-gateway"
cp "$dir/resources/app/assets/icon.png" "$share/icons/hicolor/256x256/apps/thp-gateway.png"
cat >"$share/applications/thp-gateway.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=THP Gateway (dev)
GenericName=Local AI
Comment=Unsigned development build of THP Gateway
Exec="$bin/thp-gateway" %U
Icon=$share/icons/hicolor/256x256/apps/thp-gateway.png
Terminal=false
Categories=Development;Utility;
StartupWMClass=thp-gateway.thp-gateway
EOF
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$share/applications" >/dev/null 2>&1 || true

version="$(node -e 'console.log(require(process.argv[1]).version)' "$dir/resources/app/package.json")"
echo "Installed UNSIGNED dev build $version (working tree) to $dir"
echo "The in-app updater will replace it with the next signed release."
