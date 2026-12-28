# THP Gateway

English | [Français](README.fr.md)

Local AI portal for **Linux x86_64 only** (for now): chat, images and agent
tools run fully offline on your own PC with uncensored (abliterated) Qwen4
35B-A3B, DeepSeek V4.1 Flash and LFM2.5 8B models — no filters, no accounts,
no cloud. Self-contained installer, English and French interface.

> **Linux only for the moment.** This version ships an installer, launcher,
> AppArmor rule and updater for Linux x86_64 (glibc 2.35+, AVX2, Vulkan). The
> installer refuses to run on macOS and Windows: there are no builds, no
> installers and no support for them in this project yet.

## Origin and licence

THP Gateway is a **modified redistribution of
[LocalMaxxer](https://github.com/LocalMaxxer/LocalMaxxer)** (MIT License,
Copyright (c) 2026 LocalMaxxer). The original copyright, the MIT permission
notice and the list of THP Gateway's modifications are kept in
[`LICENSE`](LICENSE); third-party components and model licences are listed in
[`NOTICE.md`](NOTICE.md), and the licence texts are embedded in every install
(`resources/app/LICENSE`, `resources/app/NOTICE.md`, `resources/sd/*.txt`,
`LICENSES.chromium.html`).

## Hardware you need

| | Minimum | Notes |
| --- | --- | --- |
| OS | Linux x86_64, glibc 2.35+ | Ubuntu 22.04+, Debian 12+, Fedora 36+. No ARM, no macOS, no Windows. |
| CPU | x86-64 with AVX2 | Intel Haswell (4th gen) or newer, any AMD Ryzen. |
| GPU | Vulkan driver, 8 GB VRAM | Tested on an RTX 4060 8 GB. NVIDIA Vulkan comes with the driver; AMD/Intel need `mesa-vulkan-drivers` / `vulkan-intel`. |
| RAM | 8 GB (model dependent) | See the model table below. |
| Disk | 5 GB to **235 GB** | Depends on the models you download. |

### Chat models: disk, RAM and speed

Download sizes are fixed by the catalog; RAM requirements are the app's
`Settings → Models` tiers. Models stream from disk, so an SSD is strongly
recommended.

| Model (all uncensored / abliterated) | Quantisation | Download | RAM needed | Fits a 8 GB GPU? |
| --- | --- | --- | --- | --- |
| LFM2.5 8B-A1B | Q4_K_M | 5.2 GB | 8 GB | Yes |
| Qwen4 35B-A3B | UD-IQ2_XS | 24.5 GB | 16 GB | Yes (8 GB VRAM) |
| Qwen4 35B-A3B | UD-Q4_K_M | 35.2 GB | 24 GB | Yes (8 GB VRAM) |
| Qwen4 35B-A3B | UD-Q5_K_XL | 43.2 GB | 32 GB | Yes (8 GB VRAM) |
| Qwen4 35B-A3B | UD-Q8_K_XL | 62.3 GB | 64 GB | Yes (8 GB VRAM) |
| DeepSeek V4.1 Flash | UD-IQ1_S | **233 GB** | 16 GB+ RAM, 8 GB+ VRAM | Yes, but see below |

> **DeepSeek V4.1 Flash is a 233 GB download.** It needs roughly 235 GB of free
> disk, at least 16 GB of RAM and an 8 GB graphics card, and because the
> model is streamed from disk its replies are noticeably slower than Qwen4's
> — the base model's speed-up files (standins/starts/drafter) are not part of
> the abliterated build, so the first reply can take a long time to start.
> It is listed because it exists, not because it is the recommended choice on
> an 8 GB machine.

## Install

```sh
sh THP-Gateway-linux-x64.run
```

Before anything is unpacked, the installer verifies the **Sigstore signature
of the `.run` file itself** (keyless, GitHub Actions OIDC, identity
`https://github.com/MrTHP/THP-Gateway/.github/workflows/release.yml@refs/…`,
issuer `https://token.actions.githubusercontent.com`). If the signature is
missing or invalid, installation stops and nothing is installed. The SHA-256
of the embedded payload is an additional integrity check, not the trust
anchor.

On systems that restrict unprivileged user namespaces (Ubuntu 24.04+, Debian
13+, Fedora), Electron's Chromium sandbox needs an AppArmor rule. The
installer offers to add it (one `sudo` prompt, the same kind of rule Chrome and
VS Code use). **If the rule cannot be installed, installation stops** — THP
Gateway never falls back to `--no-sandbox`. The rule only allows user
namespaces (`userns,`); it does not disable the sandbox.

The installer unpacks to `~/.local/share/THP Gateway/app`, creates the
`thp-gateway` launcher and the desktop entry / icon. Uninstall with
`sh "$HOME/.local/share/THP Gateway/app/uninstall.sh"`.

### Verify a download yourself

```sh
cosign verify-blob \
  --bundle THP-Gateway-linux-x64.run.sigstore.json \
  --certificate-identity-regexp '^https://github\.com/MrTHP/THP-Gateway/\.github/workflows/release\.yml@refs/(heads/main|tags/v[0-9]+\.[0-9]+\.[0-9]+)$' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  THP-Gateway-linux-x64.run
```

Every release also ships `THP-Gateway-linux-x64.run.sha256`,
`THP-Gateway-linux-x64.tar.gz` (+ `.sha256`) and `SBOM.cdx.json`.

## Updates

The app checks this repository's latest GitHub release for
`THP-Gateway-linux-x64.run` (`updateRepo` in `app/package.json`). Updates run
the same installer, so they are subject to the same mandatory signature
verification and sandbox requirement.

## Source, tests and building from a clean clone

Everything needed to audit and rebuild the release is in this repository:

- `app/` — the application source that ships: `dist/main/*.js` (Electron main
  process, plain CommonJS, unminified), `ui/**` (renderer ES modules, HTML,
  CSS, EN/FR locales), `assets/`, `package.json`. Upstream LocalMaxxer keeps
  the same files as TypeScript under `LocalMaxxer/LocalMaxxer/app/src`;
  THP Gateway maintains its changes directly in the shipped JavaScript.
- `engine/` — LocalMaxxer v0.3.0's Rust + Vulkan inference engine, unmodified
  (source of the shipped `lmx-engine` binary).
- `installer_head.sh`, `uninstall.sh` — installer template and uninstaller.
- `scripts/package-linux.sh` — rebuilds the release from a clean clone. It
  compiles `engine/` with Cargo, fetches Electron 45.4.1 and the
  stable-diffusion.cpp Vulkan bundle from their upstream releases **with
  pinned SHA-256**, stages an explicit allowlist of files, scans for secrets
  and user data, and writes the tarball, the `.run` installer and the SBOM.
- `tests/run.mjs` — dependency-free checks (syntax of every shipped file,
  catalogue integrity, licensing notices, installer/updater guard rails).
- `.github/workflows/release.yml` — CI: runs the tests, builds from a clean
  checkout, signs the installer with Cosign (keyless), tests the signed
  installer end to end, checks that an unsigned installer is refused, and
  attaches the assets to the release.

```sh
node tests/run.mjs            # tests
bash scripts/package-linux.sh # build (needs Rust, Cargo, Node 18+, unzip; glslang 16.6.0 via THPG_GLSLANG)
```

## Models

All chat models offered are uncensored (abliterated) builds. This is a
deliberate product choice for this app: the download catalog (`VARIANTS` in
`app/dist/main/downloads.js`) does not list the filtered originals.

- **Qwen4 35B-A3B abliterated** (`SC117/Qwen4-35B-A3B-abliterated-UD-GGUF`) —
  Apache-2.0 per its model card.
- **LFM2.5 8B-A1B abliterated** (`mradermacher/Huihui-LFM2.5-8B-A1B-abliterated-GGUF`)
  — LFM Open License 1.0.
- **DeepSeek V4.1 Flash abliterated**
  (`huihui-ai/Huihui-DeepSeek-V4.1-Flash-1214-abliterated-GGUF`) — MIT.

They download, pause, resume and delete like any model (SHA-256 checked, HF
revisions pinned) and reuse the engine's built-in architectures (`qwen4exp`,
`lfm2moe`, `deepseek41`). The Turbo drafter is disabled for them. See
[`NOTICE.md`](NOTICE.md) for every model used by the app and its licence.

### Image models

- **Qwen-Image-2.1 Turbo** — 4.2 GB (4-bit) or 7.6 GB (8-bit), runs on
  `lmx-engine`, supports img2img follow-ups. Weights under the Qwen research
  licence.
- **Z-Image-Turbo** — 3.9 GB (4-bit) or 7.2 GB (8-bit) diffusion model plus a
  2.5 GB Qwen3-4B prompt reader and a 335 MB VAE (about 6.7 GB for the 4-bit
  setup), through the bundled `stable-diffusion.cpp` (MIT, Vulkan) in
  `resources/sd`. Apache-2.0 weights.

## Languages

English and French. Switch with the `EN`/`FR` button in the title bar or in
**Settings → Appearance → Language**. The first launch follows the system
language.

## What's in this version

- Rebranding (name, icon, blue theme, "THP Pilot" assistant mode), French UI
  with an EN/FR switch.
- Uncensored-only model catalog and RAM tiers.
- Z-Image-Turbo image model (bundled stable-diffusion.cpp).
- Linux-only installer: mandatory Sigstore verification, AppArmor sandbox
  rule required (no `--no-sandbox`), no leftover macOS/Windows branches or
  `LMX_*` installer variables.
- Complete source, a build script that rebuilds from a clean clone, CI, tests,
  SBOM and third-party notices in the repository.
