# Changelog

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
