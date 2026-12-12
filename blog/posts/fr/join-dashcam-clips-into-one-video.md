---
title: Assembler les clips de dashcam en une seule vidéo
description: Une dashcam coupe un trajet en fichiers de 1 à 3 minutes. Comment assembler les clips sans réencodage, et quand exporter plutôt un extrait.
date: 2026-12-12
---

Un trajet d'une heure n'est pas un seul fichier. La plupart des dashcams enregistrent par morceaux d'une, deux ou trois minutes : un seul trajet peut donc compter trente clips ou plus, et le double avec une caméra arrière. C'est pratique pour l'enregistrement en boucle, mais gênant quand on veut envoyer un voyage entier, garder un souvenir de road trip ou remettre tout ce qui précède un incident.

Ce guide explique comment recoller ces clips, et quand il vaut mieux s'en abstenir.

## Pourquoi les clips sont découpés

L'enregistrement en boucle écrit de courts fichiers et supprime les plus anciens quand la carte est pleine. De courts fichiers signifient aussi qu'une coupure de courant ou une carte abîmée vous coûte une minute, pas tout le trajet. Le revers : chaque trajet arrive sous forme d'une longue liste de fichiers, que vous pouvez décoder avec [les noms de fichiers des dashcams expliqués](/blog/dashcam-file-names-explained/).

## Assembler sans réencoder

Il y a deux façons de fusionner des clips.

| Méthode | Qualité | Vitesse |
| --- | --- | --- |
| Assemblage sans réencodage | Identique aux originaux | Rapide, limitée par le disque |
| Réencodage dans un nouveau fichier | Un peu moindre à chaque fois | Lent, lourd pour le processeur |

Réencoder décode et recompresse chaque image, ce qui coûte un peu de qualité et beaucoup de temps. L'assemblage sans réencodage place simplement les données vidéo existantes les unes après les autres dans un nouveau fichier. C'est possible parce que tous les clips d'une même caméra sur un même trajet partagent le même codec, la même résolution et la même cadence d'images.

## Assembler un trajet dans Tripframe

Tripframe regroupe les clips qui se suivent en un trajet, avec heure de début, heure de fin et durée. Vous pouvez assembler les clips d'un trajet en une seule vidéo sans réencodage, et enregistrer l'itinéraire en GPX à côté.

1. Ouvrez [l'application](/app/) et choisissez le dossier ou la carte SD.
2. Repérez le trajet dans la bibliothèque. Les filtres par caméra et type d'enregistrement permettent d'écarter les clips d'événement ou de stationnement si vous ne voulez que la conduite.
3. Choisissez l'option d'assemblage du trajet en une vidéo et indiquez où l'enregistrer.

Tout se passe dans votre navigateur, sur votre propre ordinateur. Rien n'est envoyé en ligne. Chrome et Edge sur portable ou ordinateur de bureau offrent l'expérience complète.

## Exporter seulement un extrait

Souvent, vous ne voulez pas l'heure entière, mais les trente secondes autour d'une quasi-collision. Dans Tripframe, vous pouvez exporter une partie d'un clip, plus vite, plus lentement ou à l'envers, avec ou sans son. Vous pouvez aussi enregistrer un clip en vidéo dans la disposition affichée à l'écran : une caméra, image dans l'image ou côte à côte. Si le moment chevauche deux clips, assemblez d'abord le trajet puis travaillez à partir de là, ou exportez chaque partie séparément.

Si les images sont destinées à un assureur ou à la police, conservez les originaux intacts et partagez une copie découpée. Les raisons sont dans [comment sauvegarder les images de dashcam pour l'assurance](/blog/save-dashcam-footage-for-insurance/).

## Points à vérifier

- **Avant et arrière sont des caméras distinctes.** Vérifiez le résultat pour chaque caméra dont vous avez besoin, et pensez à la disposition si vous voulez les deux vues dans une seule image.
- **Problèmes de lecture.** Si un clip affiche une erreur au lieu d'une image, c'est probablement du H.265. Voir [lire une vidéo de dashcam en H.265](/blog/play-h265-hevc-dashcam-video/).
- **Les trous sont réels.** Tripframe regroupe les clips qui se suivent. Si la caméra est restée éteinte un moment, par exemple pendant un arrêt moteur coupé, attendez-vous à un nouveau trajet plutôt qu'à une vidéo continue.
- **Espace disque.** Une vidéo assemblée pèse à peu près la somme des clips. Un long trajet en 4K peut atteindre plusieurs gigaoctets.
- **Le GPS dépend de la marque.** L'itinéraire apparaît pour Viofo et les autres caméras à base Novatek, BlackVue et GoPro. Tripframe ne sait pas encore lire le GPS de Thinkware, Nextbase, Garmin ou 70mai, mais la vidéo se lit et s'assemble normalement.

## Ce que Tripframe ne fait pas

Il ne modifie pas les réglages de la caméra et ne répare pas les fichiers endommagés. Si un clip ne se lit pas du tout, le problème vient de la carte ou du fichier, pas du lecteur. En cas de doute sur l'usure, lisez [à quelle fréquence formater la carte SD](/blog/how-often-format-dashcam-sd-card/).

D'autres moyens d'assembler des clips existent, comme un logiciel de montage ou un outil en ligne de commande, et ils conviennent mieux si vous voulez ajouter des titres, de la musique ou des transitions. Pour une copie simple et sans perte d'un trajet entier, un lecteur qui sait déjà quels clips vont ensemble évite le tri.

Découvrez tous les outils sur la [page des fonctions](/features/), ou ouvrez l'[application](/app/) et essayez avec vos propres images.
