---
title: Come unire i clip della dashcam in un unico video
description: Le dashcam dividono un viaggio in file da 1 a 3 minuti. Come unire i clip di un tragitto senza ricodifica e quando esportare solo un estratto.
date: 2026-12-12
---

Un tragitto di un'ora non è un unico file. La maggior parte delle dashcam registra in brevi pezzi da uno, due o tre minuti, quindi un solo viaggio può contare trenta clip o più, il doppio con la telecamera posteriore. È comodo per la registrazione in loop, ma scomodo se vuoi inviare un viaggio intero, conservare il ricordo di una gita o consegnare tutto ciò che precede un incidente.

Questa guida spiega come rimettere insieme i clip e quando è meglio non farlo.

## Perché i clip sono divisi

La registrazione in loop scrive file brevi ed elimina i più vecchi quando la scheda è piena. File brevi significano anche che un'interruzione di corrente o una scheda danneggiata ti costa un minuto, non l'intero tragitto. Il rovescio è che ogni viaggio arriva come un lungo elenco di file, che puoi interpretare con [i nomi dei file delle dashcam spiegati](/blog/dashcam-file-names-explained/).

## Unire senza ricodificare

Ci sono due modi per unire i clip.

| Metodo | Qualità | Velocità |
| --- | --- | --- |
| Unione senza ricodifica | Identica agli originali | Veloce, limitata dal disco |
| Ricodifica in un nuovo file | Un po' inferiore ogni volta | Lenta, pesante per il processore |

Ricodificare decodifica e ricomprime ogni fotogramma, e costa un po' di qualità e molto tempo. L'unione senza ricodifica mette semplicemente i dati video esistenti uno dopo l'altro in un nuovo file. Funziona perché tutti i clip di una stessa telecamera in un tragitto condividono codec, risoluzione e frequenza dei fotogrammi.

## Unire un tragitto in Tripframe

Tripframe raggruppa i clip consecutivi in un tragitto, con orario di inizio e fine e durata. Puoi unire i clip di un tragitto in un unico video senza ricodifica e salvare accanto il percorso come GPX.

1. Apri [l'app](/app/) e scegli la cartella o la scheda SD.
2. Trova il tragitto nella libreria. I filtri per telecamera e tipo di registrazione ti permettono di escludere i clip di evento o parcheggio se vuoi solo la guida.
3. Scegli l'opzione per unire il tragitto in un video e indica dove salvarlo.

Tutto avviene nel tuo browser, sul tuo computer. Non viene caricato nulla. Chrome e Edge su portatile o desktop offrono l'esperienza completa.

## Esportare solo una parte

Spesso non vuoi l'ora intera, ma i trenta secondi attorno a una situazione di pericolo. In Tripframe puoi esportare una parte di un clip, più veloce, più lenta o al contrario, con o senza audio. Puoi anche salvare un clip come video con la disposizione che vedi sullo schermo: una telecamera, immagine nell'immagine o affiancate. Se il momento attraversa il confine tra due clip, unisci prima il tragitto e lavora da lì, oppure esporta ogni parte separatamente.

Se le immagini servono a un'assicurazione o alla polizia, conserva gli originali intatti e condividi una copia ritagliata. I motivi sono in [come salvare i filmati della dashcam per l'assicurazione](/blog/save-dashcam-footage-for-insurance/).

## Cose da controllare

- **Anteriore e posteriore sono telecamere separate.** Controlla il risultato per ogni telecamera che ti serve e pensa alla disposizione se vuoi entrambe le viste in un'unica immagine.
- **Problemi di riproduzione.** Se un clip mostra un errore invece dell'immagine, probabilmente è H.265. Vedi [come riprodurre video H.265 della dashcam](/blog/play-h265-hevc-dashcam-video/).
- **I vuoti sono reali.** Tripframe raggruppa i clip che si susseguono. Se la telecamera è rimasta spenta per un po', per esempio durante una sosta a motore spento, aspettati un nuovo tragitto invece di un video continuo.
- **Spazio su disco.** Un video unito pesa più o meno quanto la somma dei clip. Un lungo tragitto in 4K può occupare molti gigabyte.
- **Il GPS dipende dalla marca.** Il percorso compare per Viofo e altre telecamere basate su Novatek, BlackVue e GoPro. Tripframe non sa ancora leggere il GPS di Thinkware, Nextbase, Garmin o 70mai, ma il video si riproduce e si unisce normalmente.

## Cosa Tripframe non fa

Non modifica le impostazioni della telecamera e non ripara i file danneggiati. Se un clip non si riproduce affatto, il problema è la scheda o il file, non il visualizzatore. Se sospetti usura, leggi [ogni quanto formattare la scheda SD](/blog/how-often-format-dashcam-sd-card/).

Esistono altri modi per unire i clip, come un normale editor video o uno strumento a riga di comando, e sono migliori se vuoi aggiungere titoli, musica o transizioni. Per una copia semplice e senza perdite di un tragitto intero, un visualizzatore che sa già quali clip stanno insieme ti risparmia l'ordinamento.

Scopri tutti gli strumenti nella [pagina delle funzioni](/features/), oppure apri l'[app](/app/) e provala con i tuoi filmati.
