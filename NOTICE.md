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
- Uncensored (abliterated) model catalog and RAM tiers.
- Z-Image-Turbo image model through a bundled stable-diffusion.cpp build
  (`resources/sd`).
- Agent permissions: `ask` is the default; bypass is an explicit opt-in; shell
  commands and browser uploads always require confirmation and cannot be
  "allowed for this chat"; PC control mode no longer forces bypass and its
  risky-action confirmation list includes install, buy/pay, send and delete.
- Linux-only installer, renamed install paths, binary (`thp-gateway`),
  launcher, desktop entry and AppArmor profile.
- Updater pointed at the THP Gateway releases, mandatory Sigstore
  verification of releases (no unsigned/source-build path), no
  sandbox-disabling fallback.
- The inference engine (`engine/`) is LocalMaxxer v0.3.0's Rust + Vulkan
  source with the modifications listed above; the shipped `lmx-engine` binary
  is built from it.

## Bundled at install time

| Component | Version | Licence | Text shipped at |
| --- | --- | --- | --- |
| LocalMaxxer (application, engine, installer origin) | v0.3.0 | MIT, Copyright (c) 2026 LocalMaxxer | `resources/app/LICENSE`, `resources/app/NOTICE.md` |
| THP Gateway modifications | 1.6.1 | MIT, Copyright (c) 2026 MrTHP | `resources/app/LICENSE` |
| Electron | 45.4.1 | MIT | `LICENSE` |
| Chromium and its dependencies | as bundled by Electron | BSD-3-Clause, MIT and others | `LICENSES.chromium.html` |
| lmx-engine (LocalMaxxer source in `engine/`, modified as listed above) | 0.3.0 | MIT, Copyright (c) 2026 LocalMaxxer | `resources/app/LICENSE` |
| stable-diffusion.cpp | commit 400a530 | MIT, Copyright (c) 2023 leejet | `resources/sd/stable-diffusion.cpp.txt` |
| ggml (libggml, libggml-vulkan, CPU backends) | bundle 400a530 | MIT, Copyright (c) 2023-2026 The ggml authors | `resources/sd/ggml.txt` |
| libwebm, libwebp, OpenSSL, Opus (inside LibreSSL/ffmpeg stack of the sd bundle) | see files | BSD-style / Apache-2.0 / MIT as stated in each file | `resources/sd/libwebm.txt`, `libwebp.txt`, `openssl.txt`, `opus.txt` |

## Downloaded by the user at runtime (not redistributed)

All model weights are downloaded directly from Hugging Face by the app, with
pinned revisions and SHA-256 checks. Their licences are set by their
publishers and may impose obligations (notably the Qwen research licence for
Qwen-Image models) that apply to your use of the weights, independent of
THP Gateway's MIT licence.

| Model / data | Source | Licence (declared on Hugging Face) |
| --- | --- | --- |
| Qwen4 35B-A3B abliterated (UD-GGUF) | `SC117/Qwen4-35B-A3B-abliterated-UD-GGUF` | Apache-2.0 (uploader's card) |
| LFM2.5 8B-A1B abliterated (GGUF) | `mradermacher/Huihui-LFM2.5-8B-A1B-abliterated-GGUF` | LFM Open License 1.0 (`lfm1.0`) |
| DeepSeek V4.1 Flash abliterated (GGUF) | `huihui-ai/Huihui-DeepSeek-V4.1-Flash-1214-abliterated-GGUF` | MIT |
| Qwen-Image-2.1 Turbo (GGUF) and VAE | `unsloth/Qwen-Image-2.1-Turbo-GGUF`, `unsloth/Qwen-Image-2.1-FP8` | Qwen research licence (`qwen-research`) |
| Qwen3-VL-8B-Instruct (prompt reader) | `unsloth/Qwen3-VL-8B-Instruct-GGUF` | Apache-2.0 |
| Z-Image-Turbo + Qwen3-4B prompt reader | `unsloth/Z-Image-Turbo-GGUF`, `Comfy-Org/Z-Image-Turbo`, `unsloth/Qwen3-4B-Instruct-2507-GGUF` | Apache-2.0 |
| FLUX.1-schnell VAE | FLUX.1-schnell release | Apache-2.0 |
| Whisper (GGML) | `ggerganov/whisper.cpp` | MIT |
| Kokoro-82M voices | `hexgrad/Kokoro-82M` | Apache-2.0 |
| Kokoro grapheme lexicon | `hexgrad/misaki` (GitHub) | Apache-2.0 |

Licence names were read from the Hugging Face model cards on 28 December 2026.
Always check the model card before using a model commercially.
