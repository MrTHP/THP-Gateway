# Third-party notices

THP Gateway redistributes and builds on third-party software and downloads
third-party model weights. This file lists the licences and where the full
licence texts live in an installed copy
(`~/.local/share/THP Gateway/app`).

## Bundled at install time

| Component | Version | Licence | Text shipped at |
| --- | --- | --- | --- |
| LocalMaxxer (application, engine, installer origin) | v0.3.0 | MIT, Copyright (c) 2026 LocalMaxxer | `resources/app/LICENSE`, `resources/app/NOTICE.md` |
| THP Gateway modifications | 1.6.0 | MIT, Copyright (c) 2026 MrTHP | `resources/app/LICENSE` |
| Electron | 45.4.1 | MIT | `LICENSE` |
| Chromium and its dependencies | as bundled by Electron | BSD-3-Clause, MIT and others | `LICENSES.chromium.html` |
| lmx-engine (unmodified LocalMaxxer source in `engine/`) | 0.3.0 | MIT, Copyright (c) 2026 LocalMaxxer | `resources/app/LICENSE` |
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
