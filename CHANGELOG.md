# Changelog

## 1.7.0

- **Rebasé sur LocalMaxxer 0.4.0** (application et moteur) : les nouvelles
  fonctions amont arrivent dans THP Gateway.
  - **THP Bot (MaxxBot amont)** : petits bots qui vivent sur le PC et font de
    vrais travaux ; un nom, un cerveau, un travail, une planification
    (ponctuelle, boucle, cron), ou plusieurs bots enchaînés en cycle. Ils
    peuvent utiliser n'importe quel modèle et n'importe quelle compétence.
  - **N'importe quel modèle Hugging Face** : recherche intégrée, estimation de
    vitesse avant téléchargement, import de son propre GGUF ; les modèles plus
    gros que la mémoire sont lus depuis le SSD.
  - **Nouveaux modèles Turbo** : Qwen4 Uncensored, Nemotron 3.5 Bolt,
    NemoChonk Nano.
  - **Vision et plans de tâches** : capture/photo dans la conversation
    (encodeur de vision `eyes`), plans affichés puis cochés étape par étape.
  - **Vidéos et modèles d'image** : vidéos de code Qwen4 améliorées et
    auto-vérifiées ; Qwen-Image, Z-Image, FLUX.2, MiniMax H3 et Wan 2.2
    tournent tous dans `lmx-engine` — le lot stable-diffusion.cpp séparé
    (`resources/sd`) est supprimé.
- **Personnalisations THP Gateway conservées** : marque et thème bleu,
  « THP Pilot », interface française (bascule EN/FR) et poursuite de la
  traduction des nouvelles chaînes, paliers de RAM par défaut sur les
  variantes abliterées (`unc-*` : Qwen4 35B-A3B, LFM2.5, DeepSeek V4.1 Flash),
  Turbo désactivé pour les variantes abliterées, autorisations « demander
  d'abord » avec confirmations obligatoires (commandes shell, envois,
  actions navigateur sensibles, approbation PC à jeton unique liée à
  l'empreinte de l'action), installeur Linux uniquement signé et updater en
  liste blanche.
- **Moteur** : source LocalMaxxer 0.4.0 (`engine/`) avec les correctifs THP
  réappliqués (invites et messages rembrandés, dossier de travail
  `Documents/THP Gateway`, dossier temp `LocalMaxxer` inchangé, politique de
  permissions et liste d'actions risquées), tests Rust 16/16.
- **Empaquetage** : Electron 45.4.1 épinglé, plus de bundle sd.cpp, SBOM
  régénéré depuis l'arborescence livrée, tests Node 103/103, liste
  `scripts/app-files.txt` à jour (104 fichiers), version 1.7.0.


## 1.6.2

- **Confirmation du mode PC réparée (bloqueur de revue 1.6.1)** : une action
  PC risquée ne procède plus sur la base d'un `confirmed=true` fourni par le
  modèle ni d'une réponse libre. Le moteur exige une approbation explicite
  liée à l'identifiant et au contenu de l'appel : l'interface émet un jeton
  `THPG_APPROVED:<empreinte>` (bouton « Approuver cette action »), le moteur
  l'arme pour cette seule action (`desktop::arm_approval`) et la consomme au
  premier usage ; un « non », un « oui » libre ou une correspondance
  différente refusent. `tools::answer_out` n'est plus `ok` que pour un jeton
  explicite. Tests : « non », jeton absent, deuxième action risquée, clic par
  coordonnées.
- **Autorisations navigateur restreintes par action (bloqueur 1.6.1)** :
  `always_sensitive` inclut désormais les clics, saisies, touches, sélections,
  clics droits et téléchargements navigateur (`is_sensitive_web`) — ils
  demandent une confirmation à chaque fois, même en mode « passer outre », et
  « Autoriser pour cette discussion » est masqué. Les autorisations de session
  sont indexées par outil **et** action (`browser:download` ≠ `browser:click`) ;
  un nom d'outil nu ne couvre jamais une action navigateur.
- **CI de release corrigée (bloqueur 1.6.1)** : le test négatif qui exigeait
  « No Sigstore signature » pour un run signé avec `THPG_FROM_SOURCE` ignoré
  comparait le bundle d'une release précédente à une charge reconstruite non
  reproductible (échec du run #7, log vérifié). Le test vérifie maintenant les
  deux cas locaux : signé + variables source ignorées → installation réussie ;
  non signé → refus fermé. Le tarball publié est désormais signé avec son
  bundle Sigstore (`THP-Gateway-linux-x64.tar.gz.sigstore.json`), comme
  l'exige l'installeur pour une archive locale.
- **Rebranding terminé** : plus aucune occurrence « PC Maxxer » /
  « LocalMaxxer » dans les chaînes visibles du moteur (`THP Pilot`).

## 1.6.1

- **Autorisations : demander par défaut.** Le mode de permission par défaut est
  « Demander d'abord » (nouvelle clé `permMode2`, l'ancien défaut silencieux
  « passer outre » ne se propage pas aux profils existants) ; « passer outre »
  reste un choix explicite du menu des autorisations.
- **Commandes shell et envois de fichiers toujours confirmés** : même en mode
  passer outre, le moteur (`tools.rs` : `always_sensitive`, `shell_exec`) exige
  une confirmation pour chaque commande shell et chaque envoi de fichier
  navigateur, et l'interface masque « Autoriser pour cette conversation » pour
  ces actions ; le mode contrôle du PC ne force plus `bypass` (`main.rs`,
  `chat.js`, `pcOverlay.js`) et sa liste d'actions risquées inclut `install`.
- **Signature réellement obligatoire partout** : suppression du chemin
  `THPG_FROM_SOURCE=1` (téléchargement + compilation non signés) de
  l'installeur ; le build développeur non signé vit séparément dans
  `scripts/dev-install.sh`, jamais appelé par le updater. Le updater construit
  un environnement en liste blanche (`installerEnv`) au lieu de relayer
  `process.env`.
- **SBOM utile** : `scripts/make-sbom.mjs` est généré depuis l'arborescence
  réellement empaquetée (chaque fichier + SHA-256), `engine/Cargo.lock` (crates),
  Electron, Chromium (version lue dans le binaire), stable-diffusion.cpp, ggml
  et les notices ; le packaging copie exactement `scripts/app-files.txt` (le
  build échoue si `app/` et la liste divergent) et la liste des fichiers du lot
  sd.cpp est explicite.
- **Tests réels** : tests unitaires Rust (`cargo test`) sur la politique
  d'autorisations et les actions risquées ; test fonctionnel Node de
  l'environnement du updater ; test UI réel (`tests/ui-smoke.mjs`) qui lance
  l'application sous xvfb et vérifie titre + accueil français via CDP ; CI sur
  Ubuntu 22.04 et 24.04 (échec fermé sans sudo puis installation avec la règle
  AppArmor) ; actions épinglées par SHA et `rust-toolchain.toml` (1.100.1).
  Bazzite 45 (SELinux) est la configuration de développement validée.
- **Finitions** : `LICENSE` redevient le texte MIT pur (GitHub ne classe plus
  « Other ») avec les deux copyrights, l'origine et les modifications sont dans
  `NOTICE.md` ; le prompt système du moteur et les messages visibles disent
  « THP Gateway » (plus de « LocalMaxxer » ni de « PC Maxxer »), et le dossier
  de travail par défaut devient `Documents/THP Gateway`.

## 1.6.0

- **Licence et attribution rétablies** : `LICENSE` porte de nouveau le copyright
  LocalMaxxer (MIT) à côté de celui des modifications THP Gateway ; nouveau
  `NOTICE.md` (LocalMaxxer, Electron/Chromium, engine, stable-diffusion.cpp,
  ggml, bibliothèques tierces, licences de chaque modèle téléchargé) embarqué
  dans l'installation (`resources/app/LICENSE`, `resources/app/NOTICE.md`,
  `resources/sd/*.txt`).
- **Source complète dans le dépôt** : `app/` (source livrée, JS non minifié),
  `engine/` (moteur Rust+Vulkan de LocalMaxxer v0.3.0, non modifié),
  `uninstall.sh`, `scripts/package-linux.sh` (construction depuis un clone
  propre : Electron 45.4.1 et lot stable-diffusion.cpp épinglés par SHA-256,
  liste explicite de fichiers, scan de secrets, SBOM), `tests/run.mjs` et CI
  GitHub Actions. `build-installer.sh` (qui copiait l'app installée) et
  `installer_orig.sh` sont supprimés.
- **Sécurité** : plus aucun repli `--no-sandbox` — l'installeur s'arrête si la
  règle AppArmor `userns` ne peut pas être installée en donnant les commandes
  exactes ; vérification Sigstore/Cosign obligatoire (sans clé, OIDC GitHub
  Actions) de l'installeur avant toute installation ou mise à jour, échec fermé
  si la signature manque ou est invalide.
- **Nettoyage Linux uniquement** : suppression de la branche macOS
  (`LocalMaxxer-macos-arm64.dmg`, `org.localmaxxer.app`), des restes Windows,
  des variables `LMX_*` de l'installeur (renommées `THPG_*`) et du forçage
  `--ozone-platform=x11` ; `update.js` limité à Linux.
- **Documentation** : Linux uniquement pour l'instant, prérequis matériel
  détaillés par modèle, avertissement sur les 233 Go de DeepSeek V4.1 Flash,
  catalogue uniquement non censuré assumé, SBOM et procédure de vérification.

## 1.5.0

- Positionnement « portail IA non censuré » : le catalogue de téléchargement ne contient plus que les modèles de discussion abliterés (variantes filtrées Qwen4, LFM, DeepSeek retirées, ainsi que le drafter Turbo et les fichiers d'accélération DeepSeek de base). L'assistant de démarrage, les paliers de RAM et le sélecteur de modèle ne proposent et n'affichent que les versions non censurées.
- Accueil et textes de l'assistant mis à jour (EN/FR) : portail IA privé et non censuré, hors ligne, sans filtres ni comptes.
- Titre de fenêtre et description : « THP Gateway — Uncensored AI portal ».
- README et métadonnées du dépôt mis à jour.


## 1.4.0

- Les modèles non censurés (abliterés) deviennent les variantes proposées par défaut pour chacun des trois modèles de discussion, selon la RAM :
  - **Qwen4 35B-A3B abliteré** : UD-Q8_K_XL (62,3 Go, 64 Go de RAM), UD-Q5_K_XL (43,2 Go, 32 Go), UD-Q4_K_M (35,2 Go, 24 Go), UD-IQ2_XS (24,5 Go, 16 Go).
  - **LFM2.5 8B-A1B abliteré** : Q4_K_M (5,2 Go).
  - **DeepSeek V4.1 Flash abliteré** : UD-IQ1_S (233 Go).
- Suppression du groupe séparé « Non censurés » : les variantes non censurées apparaissent désormais directement dans les paliers de RAM comme les autres modèles.
- Au premier lancement après l'installation d'une variante non censurée, le modèle sélectionné dans le chat bascule une seule fois sur cette variante (choix modifiable ensuite via le sélecteur de modèle).


## 1.3.0

- Nouveau groupe « Non censurés » dans Paramètres → Modèles :
  - **Qwen4 35B-A3B abliteré** (SC117) : UD-IQ2_XS (24,5 Go, 16 Go de RAM) ou UD-Q4_K_M (35,2 Go, 24 Go de RAM).
  - **LFM2.5 8B-A1B abliteré** (mradermacher / Huihui) : Q4_K_M (5,2 Go).
  - **DeepSeek V4.1 Flash abliteré** (huihui-ai) : UD-IQ1_S (233 Go) — les fichiers d'accélération du modèle de base ne sont pas inclus, les premières réponses peuvent être plus lentes.
- Les variantes abliterées sont téléchargeables, mises en pause, reprises et supprimées comme les autres (SHA-256 vérifiés, révisions Hugging Face épinglées) ; le Turbo est désactivé pour elles.
- Compatibilité moteur : IDs de variante = nom du dossier sous `models/<modèle>/` (le moteur charge le dossier demandé même hors catalogue) ; architectures vérifiées (`qwen4exp`, `lfm2moe`, `deepseek41`).

## 1.2.0

- Nouveau modèle d'images : **Z-Image-Turbo** (Apache-2.0), téléchargeable dans Paramètres → Modèles à côté de Qwen-Image-2.1 Turbo : modèle de diffusion 4 bits (3,9 Go) ou 8 bits (7,2 Go), lecteur de prompt Qwen3-4B (2,5 Go) et décodeur VAE (335 Mo).
- Z-Image-Turbo tourne via `stable-diffusion.cpp` (MIT, build Vulkan) embarqué dans `resources/sd` ; configuration 4 bits adaptée aux cartes graphiques de 8 Go (testé sur RTX 4060 : ~13 s en 512×512, ~26 s en 1024×1024).
- Sélecteur de modèle d'image dans le menu du titre, la barre latérale Image et Paramètres → Modèles ; les retouches Z-Image repartent du prompt fusionné (pas d'img2img).
- Interface française complétée pour les nouveaux libellés, y compris les placeholders des zones de texte.

## 1.1.1

- Fix: en français, la bande d'onglets de la barre latérale (Discussion / Vidéo / Image / Tâche) débordait et empiétait sur le mot « Tâche ». Les libellés français tiennent maintenant dans la barre (sans icônes dans cette rangée).

## 1.1.0

- Interface française complète, avec bascule anglais/français instantanée (bouton `EN`/`FR` dans la barre de titre ou Paramètres → Apparence → Langue).
- La langue choisie est mémorisée ; au premier lancement, l'app suit la langue du système.
