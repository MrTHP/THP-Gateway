# Changelog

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
