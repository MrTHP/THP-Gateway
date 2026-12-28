# THP Gateway

[English](README.md) | Français

Portail IA local non censuré pour Linux. Discussions, images et outils d'agent
tournent entièrement hors ligne sur votre PC avec les modèles abliterés Qwen4
35B-A3B, DeepSeek V4.1 Flash et LFM2.5 8B — sans filtres, sans comptes, sans
nuage. Installeur autonome, interface en anglais et en français.

## Installation (Linux x64, glibc 2.35+, AVX2, Vulkan)

```sh
sh THP-Gateway-linux-x64.run
```

L'installeur est autonome (charge utile intégrée, vérifiée par SHA-256), installe
dans `~/.local/share/THP Gateway/app`, crée le lanceur `thp-gateway` et l'entrée
de bureau / l'icône. Désinstallation :
`sh "$HOME/.local/share/THP Gateway/app/uninstall.sh"`.

## Mises à jour

L'application vérifie la dernière release GitHub de ce dépôt pour un fichier
nommé `THP-Gateway-linux-x64.run` (`updateRepo` dans `package.json`). Pour
publier une mise à jour : incrémenter `version` dans
`resources/app/package.json` de l'application installée, reconstruire
l'installeur avec `build-installer.sh`, puis publier une release dont le tag est
la nouvelle version (ex. `v1.0.1`) avec le fichier `.run` attaché.

## Reconstruire l'installeur

`build-installer.sh` empaquette l'application actuellement installée
(`~/.local/share/THP Gateway/app`) en utilisant `installer_head.sh` comme modèle
de script d'installation :

```sh
bash build-installer.sh [app_dir] [output.run]
```

## Langues

L'interface est disponible en anglais et en français. Basculez à tout moment
avec le bouton `EN`/`FR` de la barre de titre ou dans **Paramètres → Apparence →
Langue**. Le choix est enregistré sur la machine. Le premier lancement suit la
langue du système : les systèmes français démarrent en français, tous les autres
en anglais.

## Modèles d'image

Deux modèles d'image sont proposés dans **Paramètres → Modèles** (et choisis
dans l'onglet **Image**) :

- **Qwen-Image-2.1 Turbo** — 4,2 Go (4 bits) ou 7,6 Go (8 bits), tourne sur le
  moteur intégré `lmx-engine` et tient sur une carte graphique de 8 Go ; prend
  en charge les retouches « Modifier / Petite retouche » (img2img).
- **Z-Image-Turbo** — modèle de diffusion de 3,9 Go (4 bits) ou 7,2 Go (8 bits),
  plus un lecteur de prompt Qwen3-4B de 2,5 Go et un décodeur VAE de 335 Mo
  (environ 6,7 Go pour la configuration 4 bits). Tourne via le
  `stable-diffusion.cpp` intégré (MIT, build Vulkan) dans `resources/sd`. Les
  retouches régénèrent à partir du prompt fusionné au lieu de l'img2img. Conçu
  pour Linux x64 (Vulkan ou CPU) ; la configuration 4 bits tient sur une carte
  graphique de 8 Go.

Les poids de Z-Image-Turbo sont publiés par Tongyi-MAI / Unsloth / Comfy-Org sous
Apache-2.0 ; le VAE provient de la release FLUX.1-schnell (Apache-2.0).

## Modèles non censurés (seuls modèles de discussion proposés)

Chaque modèle de discussion proposé par l'application est sa version non
censurée (abliterée) ; les variantes filtrées d'origine ne figurent plus dans le
catalogue de téléchargement :

- **Qwen4 35B-A3B abliteré** (SC117/Qwen4-35B-A3B-abliterated-UD-GGUF) —
  UD-Q8_K_XL (62,3 Go, 64 Go de RAM), UD-Q5_K_XL (43,2 Go, 32 Go de RAM),
  UD-Q4_K_M (35,2 Go, 24 Go de RAM) ou UD-IQ2_XS (24,5 Go, 16 Go de RAM).
- **LFM2.5 8B-A1B abliteré** (mradermacher/Huihui-LFM2.5-8B-A1B-abliterated-GGUF) —
  Q4_K_M (5,2 Go).
- **DeepSeek V4.1 Flash abliteré** (huihui-ai) — UD-IQ1_S (233 Go) ; les fichiers
  d'accélération du modèle de base (standins/starts/drafter) ne sont pas inclus,
  les premières réponses sont donc plus lentes.

Ils se téléchargent, se mettent en pause, reprennent et se suppriment comme
n'importe quel modèle (SHA-256 vérifiés, révisions Hugging Face épinglées). Ils
réutilisent les architectures intégrées au moteur (`qwen4exp`, `lfm2moe`,
`deepseek41`) ; le moteur les charge depuis `models/<modèle>/<id-variante>/`
parce que l'id de variante est le nom du dossier. Le drafter Turbo est désactivé
pour eux. Au premier lancement après l'installation d'une variante abliterée,
l'application bascule la variante de ce modèle dans le chat vers la version non
censurée (une seule fois ; vous pouvez choisir une autre variante ensuite dans
le menu des modèles). L'écran d'accueil, les paliers de RAM dans **Paramètres →
Modèles** et le sélecteur de modèle présentent directement les versions
abliterées. Les autres quantifications ne sont pas listées ; ajoutez-les dans
`dist/main/downloads.js` (`VARIANTS`) et `ui/js/tiers.js`.

## Contenu de cette version

- Identité visuelle : THP Gateway, logo/icône « THPG » bleu, thème à accent bleu,
  mode assistant « THP Pilot », textes d'accueil de portail non censuré.
- Catalogue uniquement non censuré : variantes de discussion filtrées retirées de
  `dist/main/downloads.js` (`VARIANTS`) ; les paliers de RAM et l'accueil
  proposent les versions abliterées.
- Interface française (couche de traduction à l'exécution, `ui/locales/fr.json`)
  avec un bouton `EN`/`FR` dans la barre de titre et dans Paramètres → Apparence.
- Modèle d'image Z-Image-Turbo (via stable-diffusion.cpp intégré) téléchargeable
  dans Paramètres → Modèles, à côté de Qwen-Image-2.1 Turbo.
- Chemins d'installation, binaire (`thp-gateway`), lanceur, entrée de bureau et
  profil AppArmor renommés.
- Mise à jour automatique redirigée vers les fichiers de release THP Gateway de
  ce dépôt.
- Les autres modèles proviennent de Hugging Face (éditeurs des modèles) et le
  lexique Kokoro de `hexgrad/misaki` sur GitHub.
