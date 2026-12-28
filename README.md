# THP Gateway

English | [Français](README.fr.md)

Uncensored local AI portal for Linux. Chat, images and agent tools run fully
offline on your own PC with abliterated Qwen4 35B-A3B, DeepSeek V4.1 Flash and
LFM2.5 8B models — no filters, no accounts, no cloud. Self-contained installer,
English and French interface.

## Install (Linux x64, glibc 2.35+, AVX2, Vulkan)

```sh
sh THP-Gateway-linux-x64.run
```

The installer is self-contained (payload embedded, SHA-256 verified), installs to
`~/.local/share/THP Gateway/app`, creates the `thp-gateway` launcher and the
desktop entry / icon. Uninstall with
`sh "$HOME/.local/share/THP Gateway/app/uninstall.sh"`.

## Updates

The app checks this repository's latest GitHub release for an asset named
`THP-Gateway-linux-x64.run` (`updateRepo` in `package.json`). To ship an update:
bump `version` in the installed app's `resources/app/package.json`, rebuild the
installer with `build-installer.sh`, then publish a release whose tag is the new
version (e.g. `v1.0.1`) with the `.run` file attached.

## Rebuild the installer

`build-installer.sh` packages the currently installed app
(`~/.local/share/THP Gateway/app`) using `installer_head.sh` as the installer
script template:

```sh
bash build-installer.sh [app_dir] [output.run]
```

## Languages

The interface is available in English and French. Switch any time with the
`EN`/`FR` button in the title bar or in **Settings → Appearance → Language**.
The choice is saved on the machine. The first launch follows the system
language: French systems start in French, everything else in English.


## Image models

Two image models are offered in **Settings → Models** (and chosen under the
**Image** tab):

- **Qwen-Image-2.1 Turbo** — 4.2 GB (4-bit) or 7.6 GB (8-bit), runs on the
  built-in `lmx-engine` and fits 8 GB graphics cards; supports "Change it /
  Small tweak" follow-ups (img2img).
- **Z-Image-Turbo** — 3.9 GB (4-bit) or 7.2 GB (8-bit) diffusion model plus a
  2.5 GB Qwen3-4B prompt reader and a 335 MB VAE decoder (about 6.7 GB for the
  4-bit setup). Runs through the bundled `stable-diffusion.cpp` (MIT, Vulkan
  build) in `resources/sd`. Follow-ups regenerate from the merged prompt
  instead of img2img. Built for Linux x64 (Vulkan or CPU); the 4-bit setup fits
  an 8 GB graphics card.

Z-Image-Turbo weights are published by Tongyi-MAI / Unsloth / Comfy-Org under
Apache-2.0; the VAE comes from the FLUX.1-schnell release (Apache-2.0).


## Uncensored models (only chat models offered)

Every chat model the app offers is its uncensored (abliterated) build; the
original filtered variants are no longer in the download catalog:

- **Qwen4 35B-A3B abliterated** (SC117/Qwen4-35B-A3B-abliterated-UD-GGUF) —
  UD-Q8_K_XL (62.3 GB, 64 GB RAM), UD-Q5_K_XL (43.2 GB, 32 GB RAM),
  UD-Q4_K_M (35.2 GB, 24 GB RAM) or UD-IQ2_XS (24.5 GB, 16 GB RAM).
- **LFM2.5 8B-A1B abliterated** (mradermacher/Huihui-LFM2.5-8B-A1B-abliterated-GGUF) —
  Q4_K_M (5.2 GB).
- **DeepSeek V4.1 Flash abliterated** (huihui-ai) — UD-IQ1_S (233 GB); the base
  model's speed-up files (standins/starts/drafter) are not included, so first
  replies are slower.

They download, pause, resume and delete like any model (SHA-256 checked, HF
revisions pinned). They reuse the engine's built-in architectures (`qwen4exp`,
`lfm2moe`, `deepseek41`); the engine loads them from `models/<model>/<variant-id>/`
because the variant id equals the folder name. The Turbo drafter is disabled for
them. On first launch after installing an abliterated variant, the app switches
the chat's variant for that model to the uncensored one (one time; you can pick
another variant in the model menu afterwards). The onboarding screen, the RAM
tiers in **Settings → Models** and the model picker present the abliterated
builds directly. Other quantizations are not listed; add them in
`dist/main/downloads.js` (`VARIANTS`) and `ui/js/tiers.js`.

## What's in this build

- Branding: THP Gateway, blue "THPG" logo/icon, blue accent theme, "THP Pilot" assistant mode,
  uncensored-portal onboarding copy.
- Uncensored-only model catalog: censored base chat variants removed from
  `dist/main/downloads.js` (`VARIANTS`); RAM tiers and onboarding offer the
  abliterated builds.
- French interface (runtime translation layer, `ui/locales/fr.json`) with an
  `EN`/`FR` switch in the title bar and in Settings → Appearance.
- Z-Image-Turbo image model (via bundled stable-diffusion.cpp) downloadable in
  Settings → Models, next to Qwen-Image-2.1 Turbo.
- Renamed install paths, binary (`thp-gateway`), launcher, desktop entry, AppArmor profile.
- Updater patched to look for THP Gateway release assets on this repository.
- Other models come from Hugging Face (model publishers) and the Kokoro lexicon
  from `hexgrad/misaki` on GitHub.
