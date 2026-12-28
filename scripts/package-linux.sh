#!/usr/bin/env bash
# Build the THP Gateway Linux x86_64 release artifacts from a clean clone:
#   release/THP-Gateway-linux-x64.tar.gz        (app + engine + bundled sd.cpp)
#   release/THP-Gateway-linux-x64.tar.gz.sha256
#   release/THP-Gateway-linux-x64.run           (installer, payload embedded)
#   release/SBOM.cdx.json                       (CycloneDX software bill of materials)
#
# Nothing outside this repository is trusted: Electron, glslang and the
# stable-diffusion.cpp bundle are fetched from their upstream releases at
# pinned versions and verified by SHA-256.
set -euo pipefail

ROOT="$(cd "${THPG_ROOT:-$(dirname "$0")/..}" && pwd)"
OUT="${THPG_OUT:-$ROOT/release}"

ELECTRON_VERSION=45.4.1
ELECTRON_ZIP="electron-v$ELECTRON_VERSION-linux-x64.zip"
ELECTRON_SHA256=e1d077c7a087d7e344350ea0c5cd2b7dc5af3d9bf7979474f38e0fc1a560b875
SD_TAG=master-1352-400a530
SD_ZIP="sd-master-400a530-bin-Linux-Ubuntu-24.04-x86_64-vulkan.zip"
SD_SHA256=62a5d3f3913ec80cda499c2d2bd52e6d2e49eff6aa021dfbb2a5aa2bb8193d61
NAME=THP-Gateway-linux-x64.tar.gz
RUN=THP-Gateway-linux-x64.run

die() { echo "$*" >&2; exit 1; }
sha_of() { sha256sum "$1" | cut -d' ' -f1; }

[ "$(uname -s)" = Linux ] && [ "$(uname -m)" = x86_64 ] || die "Build on x86_64 Linux."

version=$(sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' "$ROOT/app/package.json" | head -1)
[ -n "$version" ] || die "Could not read the version from app/package.json"
echo "Packaging THP Gateway $version for Linux x64 from $ROOT"

# --- 1. Engine (LocalMaxxer's unmodified Rust/Vulkan engine) ----------------
if [ -n "${THPG_ENGINE:-}" ]; then
  engine="$THPG_ENGINE"
else
  if [ -z "${THPG_GLSLANG:-}" ]; then
    THPG_GLSLANG="$(command -v glslang || command -v glslangValidator || true)"
    export THPG_GLSLANG
  fi
  [ -n "${THPG_GLSLANG:-}" ] || die "glslang not found: install it (Khronos glslang 16.6.0) or set THPG_GLSLANG."
  # engine/build.rs reads LMX_GLSLANG (upstream name).
  export LMX_GLSLANG="$THPG_GLSLANG"
  (cd "$ROOT/engine" && RUSTFLAGS="${RUSTFLAGS:-} --remap-path-prefix=$HOME=~ --remap-path-prefix=$ROOT=." cargo build --release --locked)
  engine="$ROOT/engine/target/release/lmx-engine"
fi
[ -x "$engine" ] || die "Engine binary not found at $engine"

# --- 2. Tests (unless the caller runs them separately) ----------------------
if [ -z "${THPG_SKIP_TESTS:-}" ]; then
  node "$ROOT/tests/run.mjs"
fi

# --- 3. Stage the app from the repository tree ------------------------------
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

stage="$work/THP Gateway"
mkdir -p "$stage/resources/app" "$stage/resources/engine" "$stage/resources/sd"

# Explicit allowlist: scripts/app-files.txt lists every file that ships from
# app/. The build fails when app/ and the list disagree, so nothing is ever
# packaged by copying a directory, and a new file cannot slip in unnoticed.
manifest="$ROOT/scripts/app-files.txt"
(cd "$ROOT/app" && find . -type f | sed 's|^\./||' | LC_ALL=C sort) >"$work/app-tree.txt"
LC_ALL=C sort "$manifest" >"$work/app-list.txt"
if ! diff -u "$work/app-list.txt" "$work/app-tree.txt"; then
  die "app/ and scripts/app-files.txt disagree (diff above). Update the explicit file list."
fi
while IFS= read -r rel; do
  [ -n "$rel" ] || continue
  case "$rel" in /*|../*|*/../*|*/..) die "Refusing unsafe path in scripts/app-files.txt: $rel" ;; esac
  install -D -m 644 "$ROOT/app/$rel" "$stage/resources/app/$rel"
done <"$manifest"
install -m 644 "$ROOT/LICENSE" "$stage/resources/app/LICENSE"
install -m 644 "$ROOT/NOTICE.md" "$stage/resources/app/NOTICE.md"
cp "$engine" "$stage/resources/engine/lmx-engine"
chmod 755 "$stage/resources/engine/lmx-engine"
strip "$stage/resources/engine/lmx-engine" 2>/dev/null || true
install -m 755 "$ROOT/uninstall.sh" "$stage/uninstall.sh"

# --- 4. stable-diffusion.cpp bundle (pinned upstream release) ---------------
sd_zip="${THPG_SD_ZIP:-$work/$SD_ZIP}"
if [ -z "${THPG_SD_ZIP:-}" ]; then
  curl -fsSL "https://github.com/leejet/stable-diffusion.cpp/releases/download/$SD_TAG/$SD_ZIP" -o "$sd_zip"
fi
[ "$(sha_of "$sd_zip")" = "$SD_SHA256" ] || die "stable-diffusion.cpp bundle failed its checksum"
mkdir -p "$work/sd"
unzip -q "$sd_zip" -d "$work/sd"
# Explicit list of the files taken from the pinned sd.cpp bundle.
SD_FILES="sd-cli libstable-diffusion.so libggml.so libggml.so.1 libggml.so.1.3.0 libggml-base.so libggml-base.so.1 libggml-base.so.1.3.0 libggml-vulkan.so libggml-cpu-alderlake.so libggml-cpu-cannonlake.so libggml-cpu-cascadelake.so libggml-cpu-cooperlake.so libggml-cpu-haswell.so libggml-cpu-icelake.so libggml-cpu-ivybridge.so libggml-cpu-piledriver.so libggml-cpu-sandybridge.so libggml-cpu-sapphirerapids.so libggml-cpu-skylakex.so libggml-cpu-sse42.so libggml-cpu-x64.so libggml-cpu-zen4.so"
for f in $SD_FILES; do
  [ -e "$work/sd/$f" ] || die "Missing $f in the stable-diffusion.cpp bundle"
  cp "$work/sd/$f" "$stage/resources/sd/"
done
# Licence notices that belong with those binaries.
for f in ggml.txt stable-diffusion.cpp.txt libwebm.txt libwebp.txt openssl.txt opus.txt; do
  cp "$work/sd/$f" "$stage/resources/sd/"
done
cp "$work/sd/stable-diffusion.cpp.txt" "$stage/resources/sd/LICENSE"
chmod 755 "$stage/resources/sd/sd-cli" "$stage/resources/sd/lib"*.so*

# --- 5. Secret / junk scan --------------------------------------------------
if grep -rIlE 'BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|hu_[A-Za-z0-9]{30,}|sk-[A-Za-z0-9]{32,}|AKIA[0-9A-Z]{16}' "$stage/resources/app" "$stage/uninstall.sh" 2>/dev/null | grep .; then
  die "A secret-looking string was found in the packaged files (listed above). Refusing to build."
fi
if find "$stage/resources/app" \( -name '*.log' -o -name 'chats.json' -o -name 'settings.json' -o -name 'Local Storage' -o -name 'models' \) | grep .; then
  die "User data or logs were staged. Refusing to build."
fi

# --- 6. Electron runtime (pinned version + checksum) ------------------------
elec_zip="${THPG_ELECTRON_ZIP:-$work/$ELECTRON_ZIP}"
if [ -z "${THPG_ELECTRON_ZIP:-}" ]; then
  curl -fsSL "https://github.com/electron/electron/releases/download/v$ELECTRON_VERSION/$ELECTRON_ZIP" -o "$elec_zip"
fi
[ "$(sha_of "$elec_zip")" = "$ELECTRON_SHA256" ] || die "Electron download failed its checksum"
mkdir -p "$work/elec"
unzip -q "$elec_zip" -d "$work/elec"
mv "$work/elec/electron" "$work/elec/thp-gateway"
rm -f "$work/elec/resources/default_app.asar"
cp -a "$work/elec/." "$stage/"
chmod 755 "$stage/thp-gateway"

# --- 7. SBOM (generated from the staged files and the Cargo lockfile) --------
mkdir -p "$OUT"
chromium="$(strings "$stage/thp-gateway" 2>/dev/null | grep -m1 -oE 'Chrome/[0-9.]+' | cut -d/ -f2 || true)"
[ -n "$chromium" ] || chromium=unknown
node "$ROOT/scripts/make-sbom.mjs" "$version" "$OUT/SBOM.cdx.json" "$stage" "$ROOT/engine/Cargo.lock" "$ELECTRON_VERSION" "$chromium"

# --- 8. Tarball + checksum --------------------------------------------------
tar -C "$work" -czf "$OUT/$NAME" "THP Gateway"
(cd "$OUT" && sha256sum "$NAME" > "$NAME.sha256")

# --- 9. Self-contained .run installer --------------------------------------
bytes=$(wc -c <"$OUT/$NAME")
sum=$(sha_of "$OUT/$NAME")
sed -e "s/^VERSION=.*/VERSION=$version/" \
    -e "s/^PAYLOAD_BYTES=.*/PAYLOAD_BYTES=$bytes/" \
    -e "s/^PAYLOAD_SHA256=.*/PAYLOAD_SHA256=$sum/" \
    "$ROOT/installer_head.sh" >"$OUT/$RUN"
grep -q "^VERSION=$version\$" "$OUT/$RUN" && grep -q "^PAYLOAD_BYTES=$bytes\$" "$OUT/$RUN" && grep -q "^PAYLOAD_SHA256=$sum\$" "$OUT/$RUN" \
  || die "Could not build $RUN from installer_head.sh"
grep -q '__VERSION__' "$OUT/$RUN" && die "Unsubstituted __VERSION__ in $RUN"
sh -n "$OUT/$RUN" || die "$RUN has a shell syntax error"
cat "$OUT/$NAME" >>"$OUT/$RUN"
chmod 755 "$OUT/$RUN"

echo "Done: $OUT/$RUN ($(du -m "$OUT/$RUN" | cut -f1) MB)"
echo "      $OUT/$NAME"
echo "      $OUT/$NAME.sha256"
echo "      $OUT/SBOM.cdx.json"
echo "SHA-256 ($RUN after signing: sign it with cosign, see .github/workflows/release.yml)"
echo "SHA-256 ($NAME): $sum"
