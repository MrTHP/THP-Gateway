# Security

## Release integrity

- Releases are built in GitHub Actions from a clean checkout by
  `.github/workflows/release.yml`.
- `THP-Gateway-linux-x64.run` and the published tarball
  `THP-Gateway-linux-x64.tar.gz` are signed with **Sigstore / Cosign (keyless)**
  using the workflow's GitHub OIDC identity. The signature bundles are published
  as `THP-Gateway-linux-x64.run.sigstore.json` and
  `THP-Gateway-linux-x64.tar.gz.sigstore.json`.
- The installer verifies that signature **before** unpacking anything and
  aborts (installing nothing) when the bundle is missing, the signature is
  invalid, or the signing identity is not
  `https://github.com/MrTHP/THP-Gateway/.github/workflows/release.yml@refs/(heads/main|tags/vX.Y.Z)`.
- The SHA-256 of the embedded payload is checked as an integrity control only;
  it is not the trust anchor.
- There is no unsigned or from-source install path in the installer:
  `THPG_FROM_SOURCE` / `THPG_SRC` do not exist, a local tarball is accepted
  only with its Sigstore bundle, and the in-app updater never invokes the
  separately documented developer script `scripts/dev-install.sh` (unsigned
  build from a checkout).
- The updater spawns the installer with an allowlisted environment
  (`installerEnv` in `app/dist/main/update.js`); inherited `THPG_*` / `LMX_*`
  variables are dropped so a parent process cannot redirect the install or
  inject a signature bundle.
- A release also publishes `SBOM.cdx.json` (CycloneDX), generated from the
  staged files (SHA-256 + size each), `engine/Cargo.lock`, Electron, Chromium,
  stable-diffusion.cpp, ggml and the shipped licence notices, plus the tarball
  with its checksum.
- CI pins every GitHub Action by commit SHA and the Rust toolchain via
  `rust-toolchain.toml` (1.100.1).

Verify it yourself: see "Verify a download yourself" in the READMEs.

## Sandbox

The app is Electron/Chromium and runs with Chromium's sandbox enabled. The
installer never passes `--no-sandbox` and never falls back to it.

On Linux distributions that restrict unprivileged user namespaces, Electron
needs an AppArmor rule (`/etc/apparmor.d/thp-gateway`) carrying `userns,` — the
same rule Chrome, VS Code and other Electron apps ship. If that rule cannot be
installed, the installer stops with the exact commands to install it manually.

## Reporting

Open a private security advisory on GitHub:
https://github.com/MrTHP/THP-Gateway/security/advisories/new

Please do not open public issues for vulnerabilities.
