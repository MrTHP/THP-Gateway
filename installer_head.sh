#!/bin/sh
# THP Gateway installer for Linux x86_64 (glibc 2.35+, AVX2, Vulkan).
#
# The payload is embedded at the end of this file and is verified with
# Sigstore (Cosign, keyless GitHub Actions OIDC) before anything is unpacked.
# There is no way to skip signature verification and no --no-sandbox fallback.
set -eu

VERSION=__VERSION__
REPO="${THPG_REPO:-MrTHP/THP-Gateway}"
VERSION_BASE="${THPG_RELEASES_URL:-https://github.com/$REPO/releases/download/v$VERSION}"
GLSLANG_VERSION=16.6.0
NODE_VERSION=26.15.0
COSIGN_VERSION=2.4.3
COSIGN_SHA256=caaad125acef1cb81d58dcdc454a1e429d09a750d1e9e2b3ed1aed8964454708
SIG_BUNDLE=THP-Gateway-linux-x64.run.sigstore.json
PAYLOAD_BYTES=0
PAYLOAD_SHA256=

say() { printf '  %s\n' "$*"; }
note() { printf '  \033[2m%s\033[0m\n' "$*"; }
warn() { printf '  \033[33m%s\033[0m\n' "$*"; }
die() { printf '\n  \033[31m%s\033[0m\n\n' "$*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }
fetch() {
  if have curl; then curl -fsSL --retry 3 -o "$2" "$1"
  elif have wget; then wget -q -O "$2" "$1"
  else die "Please install curl first."; fi
}
sha256_of() {
  if have sha256sum; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi
}
ask() {
  ( exec </dev/tty ) 2>/dev/null || return 1
  printf '  %s [Y/n] ' "$1" >/dev/tty
  read -r a </dev/tty || return 1
  case "$a" in n*|N*) return 1 ;; *) return 0 ;; esac
}

cosign_bin() {
  if [ -n "${THPG_COSIGN:-}" ]; then
    [ -x "$THPG_COSIGN" ] || die "THPG_COSIGN=$THPG_COSIGN is not executable."
    printf '%s\n' "$THPG_COSIGN"
    return 0
  fi
  if have cosign; then command -v cosign; return 0; fi
  if [ ! -x "$tmp/cosign" ]; then
    say "Downloading cosign $COSIGN_VERSION (signature verifier, about 120 MB)..."
    fetch "https://github.com/sigstore/cosign/releases/download/v$COSIGN_VERSION/cosign-linux-amd64" "$tmp/cosign" \
      || die "Could not download cosign. Install it with your package manager (apt/dnf/pacman cosign) or set THPG_COSIGN, then run this installer again."
    [ "$(sha256_of "$tmp/cosign")" = "$COSIGN_SHA256" ] || die "The cosign download failed its checksum. Nothing was installed."
    chmod 755 "$tmp/cosign"
  fi
  printf '%s\n' "$tmp/cosign"
}

sig_bundle() {
  # $1: optional explicit bundle path (required for local tarballs)
  if [ -n "${1:-}" ]; then
    [ -f "$1" ] || die "Signature bundle $1 does not exist. Nothing was installed."
    printf '%s\n' "$1"
    return 0
  fi
  if [ -n "${THPG_SIGSTORE_BUNDLE:-}" ]; then
    [ -f "$THPG_SIGSTORE_BUNDLE" ] || die "THPG_SIGSTORE_BUNDLE=$THPG_SIGSTORE_BUNDLE does not exist. Nothing was installed."
    printf '%s\n' "$THPG_SIGSTORE_BUNDLE"
    return 0
  fi
  b="$tmp/sigstore.json"
  if [ ! -f "$b" ]; then
    fetch "$VERSION_BASE/$SIG_BUNDLE" "$b" 2>/dev/null \
      || die "No Sigstore signature found for THP Gateway $VERSION ($VERSION_BASE/$SIG_BUNDLE).
  Nothing was installed. Download the release files again from https://github.com/$REPO/releases/tag/v$VERSION"
  fi
  printf '%s\n' "$b"
}

verify_signature() {
  file="$1"; label="$2"; explicit_bundle="${3:-}"
  c="$(cosign_bin)"
  b="$(sig_bundle "$explicit_bundle")"
  say "Verifying the $label's Sigstore signature..."
  if ! "$c" verify-blob --bundle "$b" \
      --certificate-identity-regexp "^https://github\.com/$REPO/\.github/workflows/release\.yml@refs/(heads/main|tags/v[0-9]+\.[0-9]+\.[0-9]+)$" \
      --certificate-oidc-issuer "https://token.actions.githubusercontent.com" \
      "$file" >/dev/null 2>"$tmp/sig.err"; then
    sed 's/^/    /' "$tmp/sig.err" >&2
    die "The $label's signature is missing or invalid. Nothing was installed."
  fi
  say "Signature verified ($label, built by GitHub Actions for $REPO)."
}

build_from_source() {
  have unzip || die "Building from source needs unzip. Install it (for example: sudo apt install unzip) and run this again."
  if ! have cc && ! have gcc; then
    die "Building from source needs a C toolchain. Install it and run this again:
    Ubuntu/Debian: sudo apt install build-essential
    Fedora:        sudo dnf install gcc
    Arch:          sudo pacman -S base-devel"
  fi
  tools="$tmp/tools"
  mkdir -p "$tools"

  if ! have cargo; then
    if [ -x "$HOME/.cargo/bin/cargo" ]; then
      PATH="$HOME/.cargo/bin:$PATH"
    else
      say "Installing Rust (rustup)..."
      fetch https://sh.rustup.rs "$tmp/rustup.sh"
      sh "$tmp/rustup.sh" -y --profile minimal --no-modify-path >/dev/null 2>&1
      PATH="$HOME/.cargo/bin:$PATH"
    fi
  fi

  if ! have node || [ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -lt 18 ]; then
    say "Downloading Node.js $NODE_VERSION for the build..."
    n="node-v$NODE_VERSION-linux-x64"
    fetch "https://nodejs.org/dist/v$NODE_VERSION/$n.tar.gz" "$tmp/node.tgz"
    fetch "https://nodejs.org/dist/v$NODE_VERSION/SHASUMS256.txt" "$tmp/node.sums"
    [ "$(sha256_of "$tmp/node.tgz")" = "$(grep " $n.tar.gz\$" "$tmp/node.sums" | cut -d' ' -f1)" ] || die "The Node.js download failed its checksum."
    mkdir -p "$tools/node"
    tar -xzf "$tmp/node.tgz" -C "$tools/node" --strip-components=1
    PATH="$tools/node/bin:$PATH"
  fi

  g="${THPG_GLSLANG:-}"
  if [ -z "$g" ]; then
    say "Downloading glslang $GLSLANG_VERSION for the build..."
    gf="glslang-$GLSLANG_VERSION-linux-x86_64-release.tar.gz"; gs=2c34071f56ecf39d16233294d3739cf43f981fd39080f2fd9dccb782101191ce
    fetch "https://github.com/KhronosGroup/glslang/releases/download/$GLSLANG_VERSION/$gf" "$tmp/glslang.tgz"
    [ "$(sha256_of "$tmp/glslang.tgz")" = "$gs" ] || die "The glslang download failed its checksum."
    mkdir -p "$tools/glslang"
    tar -xzf "$tmp/glslang.tgz" -C "$tools/glslang"
    g="$tools/glslang/bin/glslang"
  fi
  THPG_GLSLANG="$g"
  export PATH THPG_GLSLANG

  if [ -n "${THPG_SRC:-}" ]; then
    src="$THPG_SRC"
  else
    say "Downloading the source..."
    fetch "https://github.com/$REPO/archive/refs/heads/${THPG_BRANCH:-main}.tar.gz" "$tmp/src.tgz" || die "Could not download the source from https://github.com/$REPO"
    mkdir -p "$tmp/src"
    tar -xzf "$tmp/src.tgz" -C "$tmp/src" --strip-components=1
    src="$tmp/src"
  fi
  say "Building THP Gateway from source. This takes a few minutes..."
  if ! THPG_ROOT="$src" THPG_OUT="$tmp/out" THPG_SKIP_TESTS=1 bash "$src/scripts/package-linux.sh" >"$tmp/build.log" 2>&1; then
    tail -40 "$tmp/build.log" >&2
    die "The build failed (the end of its log is above)."
  fi
  cp "$tmp/out/$asset" "$pkg"
}

apparmor_profile() {
  printf 'abi <abi/4.0>,\ninclude <tunables/global>\n\n# Lets THP Gateway (Electron/Chromium) create the user namespaces its\n# sandbox needs. It does not disable the sandbox: Chromium still confines\n# its renderer and utility processes.\nprofile thp-gateway "%s/thp-gateway" flags=(unconfined) {\n  userns,\n\n  include if exists <local/thp-gateway>\n}\n' "$1"
}

# On Linux systems that restrict unprivileged user namespaces (Ubuntu 24.04+,
# Debian 13+, Fedora), Chromium's sandbox needs an AppArmor rule for the binary.
# The installer refuses to continue without it: running with --no-sandbox would
# disable the sandbox for every Electron process and is never an acceptable
# production fallback.
ensure_sandbox() {
  [ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null || echo 0)" = 1 ] || return 0
  prof=/etc/apparmor.d/thp-gateway
  if [ -f "$prof" ] && grep -qF "\"$dir/thp-gateway\"" "$prof"; then return 0; fi
  profile="$(apparmor_profile "$dir")"
  {
    say "This Linux blocks app sandboxes unless AppArmor has a rule for the app."
    say "Chrome, VS Code and other Electron apps ship the same user-namespace rule."
  }
  if [ -z "${THPG_NO_SUDO:-}" ] && have sudo && { [ -x /usr/sbin/apparmor_parser ] || [ -x /sbin/apparmor_parser ]; } \
    && ask "Add that AppArmor rule for THP Gateway now? It asks for your password once."; then
    printf '%s' "$profile" >"$tmp/aa"
    if sudo install -m 644 "$tmp/aa" "$prof" && sudo apparmor_parser -r "$prof"; then
      say "Added the AppArmor rule."
      return 0
    fi
    warn "Could not install the AppArmor rule."
  fi
  saved="${XDG_CACHE_HOME:-$HOME/.cache}/thp-gateway-apparmor"
  mkdir -p "$(dirname "$saved")"
  printf '%s' "$profile" >"$saved"
  die "THP Gateway cannot start its Chromium sandbox on this system, and it will not run with --no-sandbox.
  Nothing was installed. The AppArmor rule it needs was written to:
      $saved
  Install it with these two commands, then run this installer again:
      sudo install -m 644 \"$saved\" $prof
      sudo apparmor_parser -r $prof"
}

install_linux() {
  share="${XDG_DATA_HOME:-$HOME/.local/share}"
  dir="${THPG_INSTALL_DIR:-$share/THP Gateway/app}"
  bin="$HOME/.local/bin"
  ensure_sandbox
  say "Unpacking..."
  mkdir -p "$tmp/x"
  tar -xzf "$pkg" -C "$tmp/x"
  [ -x "$tmp/x/THP Gateway/thp-gateway" ] || die "The download does not look like a THP Gateway build."
  if ! "$tmp/x/THP Gateway/resources/engine/lmx-engine" simulate 6.8 16 272 45 13 >/dev/null 2>"$tmp/eng.err"; then
    die "The THP Gateway engine cannot run on this Linux: $(head -1 "$tmp/eng.err")
  Update your distribution, or build from source with: curl -fsSL https://raw.githubusercontent.com/$REPO/main/installer_head.sh | THPG_FROM_SOURCE=1 sh"
  fi
  if [ -e "$dir" ] && [ ! -x "$dir/thp-gateway" ] && [ -n "$(ls -A "$dir" 2>/dev/null)" ]; then
    die "$dir already exists and is not a THP Gateway install. Pick another folder with THPG_INSTALL_DIR."
  fi
  if pgrep -f "$dir/" >/dev/null 2>&1; then
    say "Closing the running THP Gateway..."
    pkill -f "$dir/" 2>/dev/null || true
    sleep 2
    pkill -9 -f "$dir/" 2>/dev/null || true
  fi
  mkdir -p "$(dirname "$dir")"
  if [ -e "$dir.old" ]; then
    [ -x "$dir.old/thp-gateway" ] || [ -z "${THPG_INSTALL_DIR:-}" ] || die "$dir.old is not a THP Gateway folder. Move it away, then try again."
    rm -rf "$dir.old"
  fi
  if [ -e "$dir" ]; then mv "$dir" "$dir.old"; fi
  mv "$tmp/x/THP Gateway" "$dir"
  rm -rf "$dir.old"

  mkdir -p "$bin"
  printf '#!/bin/sh\nexec "%s/thp-gateway" "$@"\n' "$dir" >"$bin/thp-gateway"
  chmod 755 "$bin/thp-gateway"
  icons="$share/icons/hicolor/256x256/apps"
  apps="$share/applications"
  mkdir -p "$icons" "$apps"
  cp "$dir/resources/app/assets/icon.png" "$icons/thp-gateway.png"
  cat >"$apps/thp-gateway.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=THP Gateway
GenericName=Local AI
Comment=Local AI for Linux: offline chat, images and agent tools
Exec="$bin/thp-gateway" %U
Icon=$icons/thp-gateway.png
Terminal=false
Categories=Development;Utility;
StartupWMClass=thp-gateway.thp-gateway
EOF
  have update-desktop-database && update-desktop-database "$apps" >/dev/null 2>&1 || true
  desk="$(xdg-user-dir DESKTOP 2>/dev/null || true)"
  [ -n "$desk" ] || desk="$HOME/Desktop"
  if [ -d "$desk" ] && [ "$desk" != "$HOME" ]; then
    cp "$apps/thp-gateway.desktop" "$desk/thp-gateway.desktop"
    chmod 755 "$desk/thp-gateway.desktop"
    have gio && gio set "$desk/thp-gateway.desktop" metadata::trusted true >/dev/null 2>&1 || true
  fi
  say "Added THP Gateway to the app menu and the desktop."

  missing="$(ldd "$dir/thp-gateway" 2>/dev/null | awk '/not found/{print $1}' | tr '\n' ' ')"
  if [ -n "$missing" ]; then
    warn "Some system libraries the app needs are missing: $missing"
    warn "Install them with your package manager (they come with any desktop Linux)."
  fi

  echo
  printf '  \033[32mInstalled THP Gateway %s to %s\033[0m\n' "$VERSION" "$dir"
  say "Open it from the app menu, the desktop icon, or the thp-gateway command."
  case ":$PATH:" in *":$bin:"*) ;; *) note "(~/.local/bin is not on your PATH yet; it will be after you log in again.)" ;; esac
  say "Uninstall any time with: sh \"$dir/uninstall.sh\""
  echo
  if [ -z "${THPG_NO_LAUNCH:-}" ] && { [ -n "${DISPLAY:-}" ] || [ -n "${WAYLAND_DISPLAY:-}" ]; }; then
    say "Opening THP Gateway..."
    (cd "$HOME" && nohup "$bin/thp-gateway" >/dev/null 2>&1 &)
  fi
}

printf '\n  \033[33mTHP Gateway\033[0m  local, uncensored AI for Linux  %s\n\n' "$VERSION"

[ "$(uname -s)" = Linux ] || die "THP Gateway is available for Linux only for now (macOS and Windows are not supported yet). Nothing was installed."

arch="$(uname -m)"
case "$arch" in
  x86_64|amd64) arch=x64 ;;
  aarch64|arm64) arch=arm64 ;;
  *) die "Unsupported processor architecture: $arch. THP Gateway currently needs Linux x86_64 with AVX2." ;;
esac
asset="THP-Gateway-linux-$arch.tar.gz"
if [ "$arch" != x64 ]; then
  die "ARM Linux is not supported yet: THP Gateway's engine currently needs an Intel or AMD x86-64 CPU with AVX2. Nothing was installed."
fi
say "Detected Linux ($arch)."

grep -qw avx2 /proc/cpuinfo || die "Your CPU has no AVX2. THP Gateway needs an Intel Core 4th gen (Haswell) or newer, or any AMD Ryzen. Nothing was installed."
glibc="$(ldd --version 2>&1 | head -1 | grep -oE '[0-9]+\.[0-9]+$' || true)"
[ -n "$glibc" ] || die "THP Gateway needs a glibc-based Linux (Ubuntu, Debian, Fedora, Arch, openSUSE and most others). Alpine is not supported. Nothing was installed."
if [ "$(printf '%s\n2.35\n' "$glibc" | sort -V | head -1)" != 2.35 ]; then
  die "Your Linux is too old (glibc $glibc). THP Gateway needs glibc 2.35 or newer: Ubuntu 22.04+, Debian 12+, Fedora 36+. Nothing was installed."
fi
vk=no
for d in /usr/lib/x86_64-linux-gnu /usr/lib64 /usr/lib /lib/x86_64-linux-gnu; do
  if [ -e "$d/libvulkan.so.1" ]; then vk=yes; fi
done
icd=no
for d in /usr/share/vulkan/icd.d /etc/vulkan/icd.d /usr/local/share/vulkan/icd.d; do
  if ls "$d"/*.json >/dev/null 2>&1; then icd=yes; fi
done
if [ "$vk" = no ] || [ "$icd" = no ]; then
  warn "No Vulkan driver found. THP Gateway needs one to use your GPU. Install it with:"
  if have apt-get; then warn "  sudo apt install libvulkan1 mesa-vulkan-drivers"
  elif have dnf; then warn "  sudo dnf install vulkan-loader mesa-vulkan-drivers"
  elif have pacman; then warn "  sudo pacman -S vulkan-icd-loader vulkan-radeon   (Intel: vulkan-intel)"
  elif have zypper; then warn "  sudo zypper install libvulkan1 vulkan-radeon"
  fi
  note "NVIDIA cards get Vulkan from NVIDIA's own driver."
fi

tmp="$(mktemp -d 2>/dev/null || mktemp -d -t thpg)"
trap 'rm -rf "$tmp"' EXIT
trap 'exit 130' INT TERM
pkg="$tmp/$asset"

if [ -n "${THPG_TARBALL:-}" ]; then
  [ -f "$THPG_TARBALL" ] || die "THPG_TARBALL does not exist."
  cp "$THPG_TARBALL" "$pkg"
  say "Installing from $THPG_TARBALL"
  tb=""
  if [ -f "$THPG_TARBALL.sigstore.json" ]; then tb="$THPG_TARBALL.sigstore.json"; fi
  verify_signature "$pkg" "tarball" "$tb"
elif [ "${PAYLOAD_BYTES:-0}" -gt 0 ] && [ -z "${THPG_FROM_SOURCE:-}" ]; then
  self="$0"
  [ -f "$self" ] || die "Run this installer with: sh THP-Gateway-linux-x64.run"
  self="$(cd "$(dirname "$self")" && pwd)/$(basename "$self")"
  [ "$(wc -c <"$self")" -gt "$PAYLOAD_BYTES" ] || die "This installer file is incomplete. Download it again."
  verify_signature "$self" "installer"
  tail -c "$PAYLOAD_BYTES" "$self" >"$pkg"
  [ "$(sha256_of "$pkg")" = "$PAYLOAD_SHA256" ] || die "The installer's payload does not match its checksum. Download it again."
  note "Payload integrity verified (SHA-256)."
else
  say "There is no ready-made build for this computer yet, so it will be built from source."
  build_from_source
fi

install_linux
exit 0
