# Security

## Release integrity

- Releases are built in GitHub Actions from a clean checkout by
  `.github/workflows/release.yml`.
- `THP-Gateway-linux-x64.run` is signed with **Sigstore / Cosign (keyless)**
  using the workflow's GitHub OIDC identity. The signature bundle is published
  as `THP-Gateway-linux-x64.run.sigstore.json`.
- The installer verifies that signature **before** unpacking anything and
  aborts (installing nothing) when the bundle is missing, the signature is
  invalid, or the signing identity is not
  `https://github.com/MrTHP/THP-Gateway/.github/workflows/release.yml@refs/(heads/main|tags/vX.Y.Z)`.
- The SHA-256 of the embedded payload is checked as an integrity control only;
  it is not the trust anchor.
- A release also publishes `SBOM.cdx.json` (CycloneDX) and the tarball with its
  checksum.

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
