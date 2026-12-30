# THP Gateway

[English](README.md) | Français

Portail IA local pour **Linux x86_64 uniquement** (pour l'instant) :
discussions, images, vidéos, petits bots planifiés (THP Bot), vision, plans de
tâches et outils d'agent tournent entièrement hors ligne sur votre PC avec les
modèles non censurés (abliterés) Qwen4 35B-A3B, DeepSeek V4.1 Flash et LFM2.5
8B — sans filtres, sans comptes, sans nuage. Installeur autonome, interface en
anglais et en français.

> **Linux uniquement pour le moment.** Cette version fournit un installeur, un
> lanceur, une règle AppArmor et un système de mise à jour pour Linux x86_64
> (glibc 2.35+, AVX2, Vulkan). L'installeur refuse de s'exécuter sur macOS et
> Windows : il n'existe ni build, ni installeur, ni prise en charge pour ces
> systèmes dans ce projet à ce jour.

## Origine et licence

THP Gateway est une **redistribution modifiée de
[LocalMaxxer](https://github.com/LocalMaxxer/LocalMaxxer)** (licence MIT,
Copyright (c) 2026 LocalMaxxer). [`LICENSE`](LICENSE) est le texte MIT pur
(pour que GitHub détecte bien MIT) portant les deux copyrights LocalMaxxer et
MrTHP ; l'origine, la liste des modifications de THP Gateway et chaque
composant tiers / licence de modèle figurent dans [`NOTICE.md`](NOTICE.md). Les
textes de licence sont embarqués dans chaque installation
(`resources/app/LICENSE`, `resources/app/NOTICE.md`,
`LICENSES.chromium.html`).

## Matériel requis

| | Minimum | Remarques |
| --- | --- | --- |
| Système | Linux x86_64, glibc 2.35+ | Ubuntu 22.04+, Debian 12+, Fedora 36+. Pas d'ARM, pas de macOS, pas de Windows. |
| Processeur | x86-64 avec AVX2 | Intel Haswell (4e gén.) ou plus récent, tout AMD Ryzen. |
| Carte graphique | Pilote Vulkan, 8 Go de VRAM | Testé sur une RTX 4060 8 Go. Vulkan NVIDIA vient du pilote ; AMD/Intel nécessitent `mesa-vulkan-drivers` / `vulkan-intel`. |
| Mémoire RAM | 8 Go (selon le modèle) | Voir le tableau ci-dessous. |
| Disque | 5 Go à **235 Go** | Selon les modèles téléchargés. |

**Configuration validée :** Bazzite 45 (Fedora 45, SELinux en mode enforcing,
RTX 4060 8 Go) en développement local, plus Ubuntu 22.04 et Ubuntu 24.04
(restriction AppArmor des espaces de noms utilisateur) en CI.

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

## Autorisations (outils de l'agent)

- **Demander d'abord est le défaut.** Sur une installation neuve (et pour les
  profils existants après mise à jour, la clé de préférence ayant changé),
  l'agent demande avant de modifier des fichiers, d'exécuter des commandes ou
  de saisir/cliquer dans les pages web.
- **Passer outre est un choix explicite** dans le menu des autorisations.
  Même alors, **les commandes shell et les envois de fichiers depuis le
  navigateur demandent toujours** et ne peuvent pas être « autorisés pour
  cette conversation ».
- **Le mode contrôle du PC** conserve ses confirmations imposées par le moteur
  pour les actions risquées (supprimer, installer, envoyer, soumettre,
  acheter/payer, changer les réglages, ouvrir un installeur/un script, taper
  dans un terminal) et ne force plus le mode passer outre.
- La liste des actions toujours sensibles vit dans `engine/src/tools.rs`
  (`always_sensitive`) et `engine/src/desktop.rs` (`RISKY`) ; des tests
  unitaires Rust la couvrent (`cargo test`).

## Installation

```sh
sh THP-Gateway-linux-x64.run
```

Avant de décompresser quoi que ce soit, l'installeur vérifie la **signature
Sigstore du fichier `.run` lui-même** (sans clé, OIDC GitHub Actions, identité
`https://github.com/MrTHP/THP-Gateway/.github/workflows/release.yml@refs/…`,
émetteur `https://token.actions.githubusercontent.com`). Si la signature est
absente ou invalide, l'installation s'arrête et rien n'est installé.
L'installeur n'a **aucun chemin non signé ni depuis les sources** :
`THPG_FROM_SOURCE` / `THPG_SRC` n'existent pas, et une archive locale
(`THPG_TARBALL`) n'est acceptée qu'avec son bundle Sigstore
(`THP-Gateway-linux-x64.tar.gz.sigstore.json`, publié à chaque release). Le
SHA-256 de la charge utile intégrée est une vérification d'intégrité
supplémentaire, pas l'ancre de confiance.

Sur les systèmes qui restreignent les espaces de noms utilisateur non
privilégiés (Ubuntu 24.04+, Debian 13+, Fedora), le bac à sable Chromium
d'Electron a besoin d'une règle AppArmor. L'installeur propose de l'ajouter
(une seule demande `sudo`, la même règle que Chrome et VS Code utilisent).
**Si la règle ne peut pas être installée, l'installation s'arrête** — THP
Gateway ne se rabat jamais sur `--no-sandbox`. La règle autorise uniquement
les espaces de noms utilisateur (`userns,`) ; elle ne désactive pas le bac à
sable. Les systèmes SELinux (Fedora, Bazzite) n'activent pas cette restriction
et n'ont besoin d'aucune règle.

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
`THP-Gateway-linux-x64.tar.gz` (+ `.sha256`) et `SBOM.cdx.json` (CycloneDX :
chaque fichier livré avec son SHA-256, chaque crate de `engine/Cargo.lock`,
Electron, Chromium, les crates Rust et les notices embarquées).

## Mises à jour

L'application vérifie la dernière release GitHub de ce dépôt pour
`THP-Gateway-linux-x64.run` (`updateRepo` dans `app/package.json`). Les mises
à jour exécutent le même installeur : elles sont donc soumises à la même
vérification obligatoire de signature et à la même exigence de bac à sable.
Le updater transmet à l'installeur un **environnement en liste blanche**
(PATH, HOME, affichage, XDG… plus `THPG_INSTALL_DIR` et `THPG_NO_SUDO=1`) ; il
ne relaie jamais les variables `THPG_*` / `LMX_*` héritées, donc un
environnement parent altéré ne peut ni rediriger l'installation ni injecter un
bundle de signature.

## Source, tests et construction depuis un clone propre

Tout ce qu'il faut pour auditer et reconstruire la release est dans ce dépôt :

- `app/` — la source de l'application telle qu'elle est livrée :
  `dist/main/*.js` (processus principal Electron, CommonJS lisible, non
  minifié), `ui/**` (modules ES du rendu, HTML, CSS, traductions EN/FR),
  `assets/`, `package.json`. En amont, LocalMaxxer conserve les mêmes fichiers
  en TypeScript sous `LocalMaxxer/LocalMaxxer/app/src` ; THP Gateway maintient
  ses modifications directement dans le JavaScript livré (divergence connue :
  pour un fork public durable, le portage vers TypeScript et la fusion amont
  sont la prochaine étape de maintenabilité).
- `engine/` — le moteur d'inférence Rust + Vulkan de LocalMaxxer v0.4.0 avec
  les modifications THP Gateway (invites/messages rembrandés, confirmation
  obligatoire pour les commandes shell, les envois et les actions navigateur
  sensibles, mode passer outre retiré en contrôle PC et `install` ajouté aux
  actions risquées). Tous les modèles image et vidéo tournent désormais dans
  ce moteur. `rust-toolchain.toml` épingle Rust 1.100.1.
- `installer_head.sh`, `uninstall.sh` — modèle d'installeur et désinstalleur.
- `scripts/package-linux.sh` — construit la release depuis un clone propre :
  compile `engine/` avec Cargo (glslang 16.6.0) et télécharge Electron 45.4.1
  depuis sa release amont **avec un SHA-256 épinglé**, copie exactement les
  fichiers listés dans
  `scripts/app-files.txt` (le build échoue si `app/` et la liste divergent),
  scanne les secrets et données utilisateur, puis écrit l'archive,
  l'installeur `.run` et le SBOM depuis l'arborescence préparée et
  `engine/Cargo.lock`.
- `scripts/dev-install.sh` — build et installation **développeur uniquement,
  non signés**, depuis un checkout. Séparé de l'installeur, jamais appelé par
  le updater.
- `tests/run.mjs` — vérifications sans dépendance (syntaxe, intégrité du
  catalogue, attribution de licence, garde-fous installeur/updater/packaging,
  et test fonctionnel de la liste blanche d'environnement du updater).
- `tests/ui-smoke.mjs` — lance la vraie application sur un affichage virtuel
  (xvfb) et vérifie via CDP que le titre de fenêtre et l'accueil français
  s'affichent sans erreur JS.
- `.github/workflows/release.yml` — CI sur Ubuntu 22.04 et 24.04 : `cargo test`,
  `tests/run.mjs`, build depuis un checkout propre, contrôle du SBOM, signature
  Cosign (sans clé), installation signée + test UI, tests négatifs (non signé,
  altéré et bascules « depuis les sources » refusés), échec fermé AppArmor puis
  installation avec `sudo` sur 24.04, dépôt des fichiers sur la release. Les
  actions sont épinglées par SHA de commit.

```sh
node tests/run.mjs                        # vérifications du dépôt
cargo test --locked --manifest-path engine/Cargo.toml
bash scripts/package-linux.sh             # construction (Rust, Cargo, Node 18+, unzip ; glslang 16.6.0 via THPG_GLSLANG)
bash scripts/dev-install.sh               # installation développeur non signée dans ~/.local/share/THP Gateway/app
xvfb-run -a node tests/ui-smoke.mjs       # test UI réel d'une installation
```

## Modèles

Les paliers de RAM par défaut choisissent des versions non censurées
(abliterées), un choix de produit assumé de THP Gateway. La base 0.4.0 apporte
aussi le catalogue élargi amont (rechercher n'importe quel modèle Hugging Face
dans l'application, ou importer son propre GGUF) : Qwen4 de base, Qwen4
Uncensored (AtomicChat), Nemotron 3.5 Bolt, NemoChonk Nano et Muse Glimmer,
avec leurs encodeurs de vision et leurs drafters Turbo.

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

### Modèles d'image et de vidéo

- **Qwen-Image-2.1 Turbo** — 4,2 Go (4 bits) ou 7,6 Go (8 bits), tourne sur
  `lmx-engine`, prend en charge l'img2img. Poids sous licence de recherche
  Qwen.
- **Z-Image / FLUX.2 klein / autres** — configurés par le catalogue de modèles
  d'image (poids de diffusion, lecteur de prompt, VAE), tous exécutés par
  `lmx-engine` ; le lot stable-diffusion.cpp séparé de la 1.6 a disparu.
- **Vidéo** : MiniMax H3 et Wan 2.2 Turbo tournent dans l'onglet Vidéo, avec
  le son ; Qwen4 peut aussi vérifier lui-même ses vidéos générées.

## Langues

Anglais et français. Basculez avec le bouton `EN`/`FR` de la barre de titre ou
dans **Paramètres → Apparence → Langue**. Le premier lancement suit la langue
du système.

## Contenu de cette version (1.7.0)

- Rebâtie sur LocalMaxxer **0.4.0** : THP Bot (petits bots planifiés avec un
  cerveau, un travail et un ou plusieurs modèles), recherche de n'importe quel
  modèle Hugging Face dans l'application avec estimation de vitesse avant
  téléchargement, import de son propre GGUF, vision (captures/écrans et photos
  avec l'encodeur de vision du modèle), plans de tâches, vidéos améliorées qui
  s'auto-vérifient, et nouveaux modèles turbo (Qwen4 Uncensored, Nemotron 3.5
  Bolt, NemoChonk Nano).
- Modèles image et vidéo tous exécutés dans `lmx-engine` : Qwen-Image-2.1
  Turbo, Z-Image, FLUX.2 klein, MiniMax H3 et Wan 2.2 Turbo.
- THP Gateway conserve : identité visuelle (nom, icône, thème bleu, assistant
  « THP Pilot »), interface française avec bascule EN/FR, paliers abliterés
  par défaut, autorisations « demander d'abord » (passer outre en opt-in ;
  commandes shell, envois et clics navigateur sensibles toujours confirmés ;
  confirmations du contrôle PC sans mode passer outre), installeur Linux
  uniquement avec vérification Sigstore obligatoire et updater en liste
  blanche.
- Source complète, script de construction depuis un clone propre, CI sur deux
  versions d'Ubuntu, tests unitaires (Rust + Node) et vrai test UI, SBOM
  dynamique généré depuis les fichiers livrés, notices des composants tiers.
