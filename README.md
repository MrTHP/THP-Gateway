# THP Gateway (The High Performance Gateway)

English | [Français](README.fr.md)

Local AI portal for **Linux x86_64 only** (for now): chat, images, videos,
small scheduled bots (THP Bot), vision, task plans and agent tools run fully
offline on your own PC with uncensored (abliterated) Qwen4 35B-A3B, DeepSeek
V4.1 Flash and LFM2.5 8B models — no filters, no accounts, no cloud.
Self-contained installer, English and French interface.

> **Linux only for the moment.** This version ships an installer, launcher,
> AppArmor rule and updater for Linux x86_64 (glibc 2.35+, AVX2, Vulkan). The
> installer refuses to run on macOS and Windows: there are no builds, no
> installers and no support for them in this project yet.

## Origin and licence

THP Gateway is a **modified redistribution of
[LocalMaxxer](https://github.com/LocalMaxxer/LocalMaxxer)** (MIT License,
Copyright (c) 2026 LocalMaxxer). [`LICENSE`](LICENSE) is the plain MIT text
(so GitHub detects MIT) carrying both the LocalMaxxer and the MrTHP
copyrights; the origin statement, the list of THP Gateway's modifications and
every third-party component and model licence are in [`NOTICE.md`](NOTICE.md).
The licence texts ship in every install (`resources/app/LICENSE`,
`resources/app/NOTICE.md`, `LICENSES.chromium.html`).

## Hardware you need

| | Minimum | Notes |
| --- | --- | --- |
| OS | Linux x86_64, glibc 2.35+ | Ubuntu 22.04+, Debian 12+, Fedora 36+. No ARM, no macOS, no Windows. |
| CPU | x86-64 with AVX2 | Intel Haswell (4th gen) or newer, any AMD Ryzen. |
| GPU | Vulkan driver, 8 GB VRAM | Tested on an RTX 4060 8 GB. NVIDIA Vulkan comes with the driver; AMD/Intel need `mesa-vulkan-drivers` / `vulkan-intel`. |
| RAM | 8 GB (model dependent) | See the model table below. |
| Disk | 5 GB to **235 GB** | Depends on the models you download. |

**Validated configuration:** Bazzite 45 (Fedora 45, SELinux enforcing, RTX
4060 8 GB) for local development, plus Ubuntu 22.04 and Ubuntu 24.04
(AppArmor user-namespace restriction) in CI.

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

## Permissions (agent tools)

- **Ask first is the default.** On a fresh install (and for existing profiles
  once they update, since the preference key moved), the agent asks before
  editing files, running commands or typing/clicking in web pages.
- **Bypass is an explicit opt-in** in the permissions menu. Even then, **shell
  commands and browser file uploads always ask** and cannot be "allowed for
  this chat".
- **PC control mode** keeps its engine-enforced confirmations for risky
  actions (delete, install, send, submit, buy/pay, check out, change
  settings, open installers/scripts, type in a terminal) and no longer forces
  bypass.
- The list of always-sensitive actions lives in `engine/src/tools.rs`
  (`always_sensitive`) and `engine/src/desktop.rs` (`RISKY`); Rust unit tests
  cover it (`cargo test`).

## Install

```sh
sh THP-Gateway-linux-x64.run
```

Before anything is unpacked, the installer verifies the **Sigstore signature
of the `.run` file itself** (keyless, GitHub Actions OIDC, identity
`https://github.com/MrTHP/THP-Gateway/.github/workflows/release.yml@refs/…`,
issuer `https://token.actions.githubusercontent.com`). If the signature is
missing or invalid, installation stops and nothing is installed. The
installer has **no unsigned or from-source path**: `THPG_FROM_SOURCE` /
`THPG_SRC` do not exist, and a local tarball (`THPG_TARBALL`) is accepted only
with its Sigstore bundle (`THP-Gateway-linux-x64.tar.gz.sigstore.json`, published
with every release). The SHA-256 of the embedded payload is an additional
integrity check, not the trust anchor.

On systems that restrict unprivileged user namespaces (Ubuntu 24.04+, Debian
13+, Fedora), Electron's Chromium sandbox needs an AppArmor rule. The
installer offers to add it (one `sudo` prompt, the same kind of rule Chrome and
VS Code use). **If the rule cannot be installed, installation stops** — THP
Gateway never falls back to `--no-sandbox`. The rule only allows user
namespaces (`userns,`); it does not disable the sandbox. SELinux systems
(Fedora, Bazzite) do not set that restriction and need no rule.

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
`THP-Gateway-linux-x64.tar.gz` (+ `.sha256`) and `SBOM.cdx.json` (CycloneDX:
every packaged file with its SHA-256, every crate from `engine/Cargo.lock`,
Electron, Chromium, the Rust crates and the shipped licence notices).

## Updates

The app checks this repository's latest GitHub release for
`THP-Gateway-linux-x64.run` (`updateRepo` in `app/package.json`). Updates run
the same installer, so they are subject to the same mandatory signature
verification and sandbox requirement. The updater hands the installer an
**allowlisted environment** (PATH, HOME, display, XDG… plus
`THPG_INSTALL_DIR` and `THPG_NO_SUDO=1`); it never forwards inherited
`THPG_*` / `LMX_*` variables, so a tampered parent environment cannot redirect
the install or inject a signature bundle.

## Source, tests and building from a clean clone

Everything needed to audit and rebuild the release is in this repository:

- `app/` — the application source that ships: `dist/main/*.js` (Electron main
  process, plain CommonJS, unminified), `ui/**` (renderer ES modules, HTML,
  CSS, EN/FR locales), `assets/`, `package.json`. Upstream LocalMaxxer keeps
  the same files as TypeScript under `LocalMaxxer/LocalMaxxer/app/src`;
  THP Gateway maintains its changes directly in the shipped JavaScript (a
  known divergence: for a durable public fork, porting back to TypeScript and
  merging upstream would be the next maintainability step).
- `engine/` — LocalMaxxer v0.4.0's Rust + Vulkan inference engine with THP
  Gateway modifications (rebranded prompts/messages, mandatory confirmation
  for shell commands, uploads and sensitive browser actions, PC-mode bypass
  removed and `install` added to the risky-action list). All image and video
  models now run inside this engine. `rust-toolchain.toml` pins Rust 1.100.1.
- `installer_head.sh`, `uninstall.sh` — installer template and uninstaller.
- `scripts/package-linux.sh` — rebuilds the release from a clean clone. It
  compiles `engine/` with Cargo (glslang 16.6.0) and fetches Electron 45.4.1
  from its upstream release **with a pinned SHA-256**, copies exactly the
  files listed in
  `scripts/app-files.txt` (the build fails if `app/` and that list disagree),
  scans for secrets and user data, and writes the tarball, the `.run`
  installer and the SBOM from the staged tree and `engine/Cargo.lock`.
- `scripts/dev-install.sh` — **developer-only, unsigned** build and install
  from a checkout. It is separate from the installer and never called by the
  updater.
- `tests/run.mjs` — dependency-free checks (syntax, catalogue integrity,
  licence attribution, installer/updater/packaging guard rails, and a
  functional test of the updater's environment allowlist).
- `tests/ui-smoke.mjs` — launches the real app on a virtual display (xvfb) and
  checks over CDP that the window title and French onboarding render without
  JS errors.
- `.github/workflows/release.yml` — CI on Ubuntu 22.04 and 24.04: `cargo test`,
  `tests/run.mjs`, build from a clean checkout, SBOM check, Cosign keyless
  signing, signed install + UI smoke test, negative tests (unsigned, tampered
  and source-build switches refused), AppArmor fail-closed then install with
  `sudo` on 24.04, and asset upload. Actions are pinned by commit SHA.

```sh
node tests/run.mjs                        # repository checks
cargo test --locked --manifest-path engine/Cargo.toml
bash scripts/package-linux.sh             # build (Rust, Cargo, Node 18+, unzip; glslang 16.6.0 via THPG_GLSLANG)
bash scripts/dev-install.sh               # unsigned developer install into ~/.local/share/THP Gateway/app
xvfb-run -a node tests/ui-smoke.mjs       # real UI smoke test of an installed build
```

## Models

The default RAM tiers pick uncensored (abliterated) builds, which is the
product choice of THP Gateway. The 0.4.0 base also brings upstream's larger
catalog (search any Hugging Face model in the app, or import your own GGUF):
base Qwen4, Qwen4 Uncensored (AtomicChat), Nemotron 3.5 Bolt, NemoChonk Nano
and Muse Glimmer, with their vision encoders and Turbo drafters.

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

### Image and video models

- **Qwen-Image-2.1 Turbo** — 4.2 GB (4-bit) or 7.6 GB (8-bit), runs on
  `lmx-engine`, supports img2img follow-ups. Weights under the Qwen research
  licence.
- **Z-Image / FLUX.2 klein / more** — configured through the image model
  catalog (diffusion weights plus prompt reader and VAE), all executed by
  `lmx-engine`; the separate stable-diffusion.cpp bundle of 1.6 is gone.
- **Video**: MiniMax H3 and Wan 2.2 Turbo run in the Video tab, with sound;
  Qwen4 can also self-check its generated videos.

## Languages

English and French. Switch with the `EN`/`FR` button in the title bar or in
**Settings → Appearance → Language**. The first launch follows the system
language.

## What's in this version (1.7.0)

- Rebased on LocalMaxxer **0.4.0**: THP Bot (small scheduled bots with a
  brain, a job and one or more models), search any Hugging Face model inside
  the app with a speed estimate before download, import your own GGUF, vision
  (screenshots/photos with the model's eyes encoder), task plans, better
  videos that self-check, and new turbo models (Qwen4 Uncensored, Nemotron 3.5
  Bolt, NemoChonk Nano).
- Image and video models all run in `lmx-engine`: Qwen-Image-2.1 Turbo,
  Z-Image, FLUX.2 klein, MiniMax H3 and Wan 2.2 Turbo.
- THP Gateway keeps: rebranding (name, icon, blue theme, "THP Pilot"
  assistant mode), French UI with an EN/FR switch, abliterated default tiers,
  ask-by-default permissions (bypass opt-in; shell commands, uploads and
  sensitive browser clicks always confirmed; PC-mode confirmations without
  bypass), Linux-only installer with mandatory Sigstore verification and the
  allowlisted updater.
- Complete source, a build script that rebuilds from a clean clone, CI on two
  Ubuntu releases, unit tests (Rust + Node) and a real UI smoke test, a
  dynamic SBOM generated from the packaged files, and third-party notices.
