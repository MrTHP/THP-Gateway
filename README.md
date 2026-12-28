# THP Gateway

Fast local Mixture-of-Experts AI for everyday GPUs. Linux installer, self-contained.

THP Gateway is a rebranded redistribution of
[LocalMaxxer](https://github.com/LocalMaxxer/LocalMaxxer) (MIT License,
Copyright (c) 2026 LocalMaxxer). See `LICENSE`.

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

## Changes from LocalMaxxer 0.3.0

- Rebranded: THP Gateway, blue "THPG" logo/icon, blue accent theme, "THP Pilot" assistant mode.
- French interface (runtime translation layer, `ui/locales/fr.json`) with an
  `EN`/`FR` switch in the title bar and in Settings → Appearance.
- Renamed install paths, binary (`thp-gateway`), launcher, desktop entry, AppArmor profile.
- Upstream auto-update disabled; updater patched to look for THP Gateway release
  assets on this repository instead of the original one.
- DeepSeek V4.1 Flash helper files (`starts.bin`, `standins.bin`, `drafter.bin`)
  are mirrored in this repository's `v1.0.0` release; the app downloads them from
  `https://github.com/MrTHP/THP-Gateway/releases/download/v1.0.0/`.
  Other models come from Hugging Face (upstream model publishers) and the Kokoro
  lexicon from `hexgrad/misaki` on GitHub.
