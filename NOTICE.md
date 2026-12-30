# Third-party notices

THP Gateway is a **modified redistribution of
[LocalMaxxer](https://github.com/LocalMaxxer/LocalMaxxer)** (MIT License,
Copyright (c) 2026 LocalMaxxer). `LICENSE` is the plain MIT licence with both
copyrights; this file records the origin, the modifications and the other
third-party components, and lists where the full licence texts live in an
installed copy (`~/.local/share/THP Gateway/app`).

## What THP Gateway changes compared with LocalMaxxer (2026)

- Rebranding: name, icon, colours, window title and product copy (including
  the engine's system prompts and user-visible messages).
- French interface (runtime translation layer in `app/ui/locales/fr.json`),
  EN/FR switch.
- Uncensored (abliterated) model catalog and RAM tiers: abliterated Qwen4,
  LFM2.5 and DeepSeek variants are the default picks.
- Agent permissions: `ask` is the default; bypass is an explicit opt-in; shell
  commands, browser uploads and sensitive browser actions (click, type, key,
  select, right-click, download) always require confirmation and cannot be
  "allowed for this chat"; PC control mode no longer forces bypass and its
  risky-action confirmation list includes install, buy/pay, send and delete.
- Linux-only installer, renamed install paths, binary (`thp-gateway`),
  launcher, desktop entry and AppArmor profile.
- Updater pointed at the THP Gateway releases, mandatory Sigstore
  verification of releases (no unsigned/source-build path), no
  sandbox-disabling fallback.
- The inference engine (`engine/`) is LocalMaxxer v0.4.0's Rust + Vulkan
  source with the modifications listed above; the shipped `lmx-engine` binary
  is built from it. All image and video models now run inside that engine
  (the separate stable-diffusion.cpp bundle of 1.x is gone).

## Bundled at install time

| Component | Version | Licence | Text shipped at |
| --- | --- | --- | --- |
| LocalMaxxer (application, engine, installer origin) | v0.4.0 | MIT, Copyright (c) 2026 LocalMaxxer | `resources/app/LICENSE`, `resources/app/NOTICE.md` |
| THP Gateway modifications | 1.7.0 | MIT, Copyright (c) 2026 MrTHP | `resources/app/LICENSE` |
| Electron | 45.4.1 | MIT | `LICENSE` |
| Chromium and its dependencies | as bundled by Electron | BSD-3-Clause, MIT and others | `LICENSES.chromium.html` |
| lmx-engine (LocalMaxxer source in `engine/`, modified as listed above) | 0.4.0 | MIT, Copyright (c) 2026 LocalMaxxer | `resources/app/LICENSE` |

## Downloaded by the user at runtime (not redistributed)

All model weights are downloaded directly from Hugging Face by the app, with
pinned revisions and SHA-256 checks. Their licences are set by their
publishers and may impose obligations (notably the Qwen and LFM licences) that
apply to your use of the weights, independent of THP Gateway's MIT licence.

| Model / data | Source | Licence (declared on Hugging Face) |
| --- | --- | --- |
| Qwen4 35B-A3B base, vision encoder, Turbo drafter | `unsloth/Qwen4-35B-A3B-GGUF`, `ggml-org/Qwen4-35B-A3B-GGUF`, `RadixArk/Qwen4-35B-A3B-Dflash2` | Apache-2.0 / as declared on the model cards |
| Qwen4 35B-A3B abliterated (UD-GGUF) | `SC117/Qwen4-35B-A3B-abliterated-UD-GGUF` | Apache-2.0 (uploader's card) |
| Qwen4 35B-A3B Uncensored (AtomicChat) | `AtomicChat/Qwen4-35B-A3B-Uncensored-GGUF` | as declared on the model card |
| LFM2.5 8B-A1B base and abliterated (GGUF) | `LiquidAI/LFM2.5-8B-A1B-GGUF`, `mradermacher/Huihui-LFM2.5-8B-A1B-abliterated-GGUF` | LFM Open License 1.0 (`lfm1.0`) |
| DeepSeek V4.1 Flash (GGUF) and helper files | `unsloth/DeepSeek-V4.1-Flash-1214-GGUF`, `LocalMaxxer/LocalMaxxer` v0.3.0 release assets | MIT |
| DeepSeek V4.1 Flash abliterated (GGUF) | `huihui-ai/Huihui-DeepSeek-V4.1-Flash-1214-abliterated-GGUF` | MIT |
| Nemotron 3.5 Bolt E4B, NemoChonk Nano 95B, Muse Glimmer 1.5 30B (+ drafters, vision) | `turintech/Nemotron-3.5-Bolt-E4B-Artemis-GGUF`, `unsloth/NemoChonk-Nano-95B-A7B-Preview-GGUF`, `unsloth/Muse-Glimmer-1.5-30B-GGUF`, `tlwu/NemoChonk-Nano-95B-A7B-DFlash2` | NVIDIA Open Model Licence / Apache-2.0 as declared |
| Qwen-Image-2.1 Turbo (GGUF), prompt reader and VAE | `unsloth/Qwen-Image-2.1-Turbo-GGUF`, `unsloth/Qwen3-VL-8B-Instruct-GGUF`, `unsloth/Qwen-Image-2.1-FP8` | Qwen research licence (`qwen-research`) |
| Image models (pictures: Qwen3 4B prompt reader, VAEs) | `Qwen/Qwen3-4B-GGUF`, `Comfy-Org/z_image_turbo`, `Comfy-Org/flux2-klein-4B` | Apache-2.0 / as declared |
| Video models: MiniMax H3, Wan 2.2 Turbo | `molbal/MiniMax-H3-Turbo-GGUF`, `unsloth/MiniMax-H3-GGUF`, `MiniMaxAI/MiniMax-H3`, `hum-ma/Wan2.2-TI2V-5B-Turbo-GGUF`, `city96/umt5-xxl-encoder-gguf`, `Comfy-Org/Wan_2.2_ComfyUI_Repackaged` | as declared on the model cards |
| Whisper (GGML) | `ggerganov/whisper.cpp` | MIT |
| Kokoro-82M voices | `hexgrad/Kokoro-82M` | Apache-2.0 |
| Kokoro grapheme lexicon | `hexgrad/misaki` (GitHub) | Apache-2.0 |

Licence names were read from the Hugging Face model cards on 30 December 2026.
Always check the model card before using a model commercially.
