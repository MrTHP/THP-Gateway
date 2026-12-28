# THP Gateway

[English](README.md) | Français

Portail IA local pour **Linux x86_64 uniquement** (pour l'instant) :
discussions, images et outils d'agent tournent entièrement hors ligne sur votre
PC avec les modèles non censurés (abliterés) Qwen4 35B-A3B, DeepSeek V4.1
Flash et LFM2.5 8B — sans filtres, sans comptes, sans nuage. Installeur
autonome, interface en anglais et en français.

> **Linux uniquement pour le moment.** Cette version fournit un installeur, un
> lanceur, une règle AppArmor et un système de mise à jour pour Linux x86_64 (glibc
> 2.35+, AVX2, Vulkan). L'installeur refuse de s'exécuter sur macOS et
> Windows : il n'existe ni build, ni installeur, ni prise en charge pour ces
> systèmes dans ce projet à ce jour.

## Origine et licence

THP Gateway est une **redistribution modifiée de
[LocalMaxxer](https://github.com/LocalMaxxer/LocalMaxxer)** (licence MIT,
Copyright (c) 2026 LocalMaxxer). Le copyright d'origine, la notice de
permission MIT et la liste des modifications de THP Gateway figurent dans
[`LICENSE`](LICENSE) ; les composants tiers et les licences des modèles sont
listés dans [`NOTICE.md`](NOTICE.md), et les textes de licence sont embarqués
dans chaque installation (`resources/app/LICENSE`, `resources/app/NOTICE.md`,
`resources/sd/*.txt`, `LICENSES.chromium.html`).

## Matériel requis

| | Minimum | Remarques |
| --- | --- | --- |
| Système | Linux x86_64, glibc 2.35+ | Ubuntu 22.04+, Debian 12+, Fedora 36+. Pas d'ARM, pas de macOS, pas de Windows. |
| Processeur | x86-64 avec AVX2 | Intel Haswell (4e gén.) ou plus récent, tout AMD Ryzen. |
| Carte graphique | Pilote Vulkan, 8 Go de VRAM | Testé sur une RTX 4060 8 Go. Vulkan NVIDIA vient du pilote ; AMD/Intel nécessitent `mesa-vulkan-drivers` / `vulkan-intel`. |
| Mémoire RAM | 8 Go (selon le modèle) | Voir le tableau ci-dessous. |
| Disque | 5 Go à **235 Go** | Selon les modèles téléchargés. |

### Modèles de discussion : disque, RAM et vitesse

Les tailles de téléchargement sont celles du catalogue ; les besoins de RAM
sont les paliers de **Paramètres → Modèles**. Les modèles sont lus depuis le
disque : un SSD est fortement recommandé.

| Modèle (tous non censurés / abliterés) | Quantification | Téléchargement | RAM nécessaire | Tient sur une carte de 8 Go ? |
| --- | --- | --- | --- | --- |
| LFM2.5 8B-A1B | Q4_K_M | 5,2 Go | 8 Go | Oui |
| Qwen4 35B-A3B | UD-IQ2_XS | 24,5 Go | 16 Go | Oui (8 Go de VRAM) |
| Qwen4 35B-A3B | UD-Q4_K_M | 35,2 Go | 24 Go | Oui (8 Go de VRAM) |
| Qwen4 35B-A3B | UD-Q5_K_XL | 43,2 Go | 32 Go | Oui (8 Go de VRAM) |
| Qwen4 35B-A3B | UD-Q8_K_XL | 62,3 Go | 64 Go | Oui (8 Go de VRAM) |
| DeepSeek V4.1 Flash | UD-IQ1_S | **233 Go** | 16 Go+ de RAM, 8 Go+ de VRAM | Oui, mais voir ci-dessous |

> **DeepSeek V4.1 Flash est un téléchargement de 233 Go.** Il faut environ
> 235 Go de disque libre, au moins 16 Go de RAM et une carte graphique de
> 8 Go ; et comme le modèle est lu depuis le disque, les réponses sont
> nettement plus lentes que celles de Qwen4 — les fichiers d'accélération du
> modèle de base (standins/starts/drafter) ne font pas partie de la version
> abliterée, donc la première réponse peut mettre longtemps à démarrer. Il est
> listé parce qu'il existe, pas parce qu'il est le choix recommandé sur une
> machine de 8 Go.

## Installation

```sh
sh THP-Gateway-linux-x64.run
```

Avant de décompresser quoi que ce soit, l'installeur vérifie la **signature
Sigstore du fichier `.run` lui-même** (sans clé, OIDC GitHub Actions, identité
`https://github.com/MrTHP/THP-Gateway/.github/workflows/release.yml@refs/…`,
émetteur `https://token.actions.githubusercontent.com`). Si la signature est
absente ou invalide, l'installation s'arrête et rien n'est installé. Le SHA-256
de la charge utile intégrée est une vérification d'intégrité supplémentaire,
pas l'ancre de confiance.

Sur les systèmes qui restreignent les espaces de noms utilisateur non
privilégiés (Ubuntu 24.04+, Debian 13+, Fedora), le bac à sable Chromium
d'Electron a besoin d'une règle AppArmor. L'installeur propose de l'ajouter
(une seule demande `sudo`, la même règle que Chrome et VS Code utilisent).
**Si la règle ne peut pas être installée, l'installation s'arrête** — THP
Gateway ne se rabat jamais sur `--no-sandbox`. La règle autorise uniquement
les espaces de noms utilisateur (`userns,`) ; elle ne désactive pas le bac à
sable.

L'installeur décompresse dans `~/.local/share/THP Gateway/app`, crée le
lanceur `thp-gateway` et l'entrée de bureau / l'icône. Désinstallation :
`sh "$HOME/.local/share/THP Gateway/app/uninstall.sh"`.

### Vérifier un téléchargement soi-même

```sh
cosign verify-blob \
  --bundle THP-Gateway-linux-x64.run.sigstore.json \
  --certificate-identity-regexp '^https://github\.com/MrTHP/THP-Gateway/\.github/workflows/release\.yml@refs/(heads/main|tags/v[0-9]+\.[0-9]+\.[0-9]+)$' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  THP-Gateway-linux-x64.run
```

Chaque release fournit aussi `THP-Gateway-linux-x64.run.sha256`,
`THP-Gateway-linux-x64.tar.gz` (+ `.sha256`) et `SBOM.cdx.json`.

## Mises à jour

L'application vérifie la dernière release GitHub de ce dépôt pour
`THP-Gateway-linux-x64.run` (`updateRepo` dans `app/package.json`). Les mises
à jour exécutent le même installeur : elles sont donc soumises à la même
vérification obligatoire de signature et à la même exigence de bac à sable.

## Source, tests et construction depuis un clone propre

Tout ce qu'il faut pour auditer et reconstruire la release est dans ce dépôt :

- `app/` — la source de l'application telle qu'elle est livrée :
  `dist/main/*.js` (processus principal Electron, CommonJS lisible, non
  minifié), `ui/**` (modules ES du rendu, HTML, CSS, traductions EN/FR),
  `assets/`, `package.json`. En amont, LocalMaxxer conserve les mêmes fichiers
  en TypeScript sous `LocalMaxxer/LocalMaxxer/app/src` ; THP Gateway maintient
  ses modifications directement dans le JavaScript livré.
- `engine/` — le moteur d'inférence Rust + Vulkan de LocalMaxxer v0.3.0, non
  modifié (source du binaire `lmx-engine` livré).
- `installer_head.sh`, `uninstall.sh` — modèle d'installeur et désinstalleur.
- `scripts/package-linux.sh` — construit la release depuis un clone propre :
  compile `engine/` avec Cargo, télécharge Electron 45.4.1 et le lot
  stable-diffusion.cpp Vulkan depuis leurs releases amont **avec SHA-256
  épinglés**, copie une liste explicite de fichiers, scanne les secrets et
  données utilisateur, puis écrit l'archive, l'installeur `.run` et le SBOM.
- `tests/run.mjs` — vérifications sans dépendance (syntaxe de chaque fichier
  livré, intégrité du catalogue, notices de licence, garde-fous de
  l'installeur et du système de mise à jour).
- `.github/workflows/release.yml` — CI : tests, build depuis un checkout
  propre, signature Cosign (sans clé), test de bout en bout de l'installeur
  signé, vérification qu'un installeur non signé est refusé, puis dépôt des
  fichiers sur la release.

```sh
node tests/run.mjs            # tests
bash scripts/package-linux.sh # construction (Rust, Cargo, Node 18+, unzip ; glslang 16.6.0 via THPG_GLSLANG)
```

## Modèles

Tous les modèles de discussion proposés sont des versions non censurées
(abliterées). C'est un choix de produit assumé pour cette application : le
catalogue de téléchargement (`VARIANTS` dans `app/dist/main/downloads.js`) ne
liste pas les originaux filtrés.

- **Qwen4 35B-A3B abliteré** (`SC117/Qwen4-35B-A3B-abliterated-UD-GGUF`) —
  Apache-2.0 selon sa fiche modèle.
- **LFM2.5 8B-A1B abliteré** (`mradermacher/Huihui-LFM2.5-8B-A1B-abliterated-GGUF`)
  — LFM Open License 1.0.
- **DeepSeek V4.1 Flash abliteré**
  (`huihui-ai/Huihui-DeepSeek-V4.1-Flash-1214-abliterated-GGUF`) — MIT.

Ils se téléchargent, se mettent en pause, reprennent et se suppriment comme
n'importe quel modèle (SHA-256 vérifiés, révisions HF épinglées) et réutilisent
les architectures intégrées au moteur (`qwen4exp`, `lfm2moe`, `deepseek41`). Le
drafter Turbo est désactivé pour eux. Voir [`NOTICE.md`](NOTICE.md) pour chaque
modèle utilisé par l'application et sa licence.

### Modèles d'image

- **Qwen-Image-2.1 Turbo** — 4,2 Go (4 bits) ou 7,6 Go (8 bits), tourne sur
  `lmx-engine`, prend en charge l'img2img. Poids sous licence de recherche
  Qwen.
- **Z-Image-Turbo** — modèle de diffusion de 3,9 Go (4 bits) ou 7,2 Go
  (8 bits) plus un lecteur de prompt Qwen3-4B de 2,5 Go et un décodeur VAE de
  335 Mo (environ 6,7 Go pour la configuration 4 bits), via le
  `stable-diffusion.cpp` intégré (MIT, Vulkan) dans `resources/sd`. Poids
  Apache-2.0.

## Langues

Anglais et français. Basculez avec le bouton `EN`/`FR` de la barre de titre ou
dans **Paramètres → Apparence → Langue**. Le premier lancement suit la langue
du système.

## Contenu de cette version

- Identité visuelle (nom, icône, thème bleu, assistant « THP Pilot »),
  interface française avec bascule EN/FR.
- Catalogue uniquement non censuré et paliers de RAM.
- Modèle d'image Z-Image-Turbo (stable-diffusion.cpp intégré).
- Installeur Linux uniquement : vérification Sigstore obligatoire, règle
  AppArmor exigée (pas de `--no-sandbox`), plus de restes macOS/Windows ni de
  variables `LMX_*` dans l'installeur.
- Source complète, script de construction depuis un clone propre, CI, tests,
  SBOM et notices des composants tiers dans le dépôt.
