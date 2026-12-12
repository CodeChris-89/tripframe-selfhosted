---
title: Como juntar os clipes da dashcam num único vídeo
description: As dashcams dividem uma viagem em arquivos de 1 a 3 minutos. Como juntar os clipes sem recodificar e quando é melhor exportar só um trecho.
date: 2026-12-12
---

Uma viagem de uma hora não é um único arquivo. A maioria das dashcams grava em pedaços curtos de um, dois ou três minutos, então uma só viagem pode ter trinta clipes ou mais, e o dobro com câmera traseira. Isso é prático para a gravação em loop, mas incômodo quando você quer enviar uma viagem inteira, guardar a lembrança de uma road trip ou entregar tudo o que antecede um incidente.

Este guia mostra como juntar esses clipes de novo e quando é melhor não fazer isso.

## Por que os clipes são divididos

A gravação em loop escreve arquivos curtos e apaga os mais antigos quando o cartão enche. Arquivos curtos também significam que uma queda de energia ou um cartão danificado custa um minuto, não a viagem toda. A contrapartida é que cada viagem chega como uma longa lista de arquivos, que você pode decifrar com [nomes de arquivo de dashcam explicados](/blog/dashcam-file-names-explained/).

## Juntar sem recodificar

Há duas maneiras de unir clipes.

| Método | Qualidade | Velocidade |
| --- | --- | --- |
| Juntar sem recodificar | Idêntica aos originais | Rápida, limitada pelo disco |
| Recodificar em um novo arquivo | Um pouco menor a cada vez | Lenta, pesada para o processador |

Recodificar decodifica e comprime de novo cada quadro, o que custa um pouco de qualidade e muito tempo. Juntar sem recodificar apenas coloca os dados de vídeo existentes um depois do outro em um arquivo novo. Isso é possível porque todos os clipes de uma mesma câmera em um mesmo percurso têm o mesmo codec, resolução e taxa de quadros.

## Juntar um percurso no Tripframe

O Tripframe agrupa clipes consecutivos em um percurso, com horário de início e fim e duração. Você pode juntar os clipes de um percurso em um único vídeo sem recodificar e salvar a rota como GPX ao lado.

1. Abra [o app](/app/) e escolha a pasta ou o cartão SD.
2. Encontre o percurso na biblioteca. Os filtros de câmera e tipo de gravação permitem deixar de fora clipes de evento ou de estacionamento se você quer só a condução.
3. Escolha a opção de juntar o percurso em um vídeo e indique onde salvar.

Tudo acontece no seu navegador, no seu próprio computador. Nada é enviado. Chrome e Edge em notebook ou desktop oferecem a experiência completa.

## Exportar só uma parte

Muitas vezes você não quer a hora inteira, e sim os trinta segundos de uma quase colisão. No Tripframe você pode exportar uma parte de um clipe, mais rápida, mais lenta ou de trás para frente, com ou sem som. Também pode salvar um clipe como vídeo no layout que vê na tela: uma câmera, imagem em imagem ou lado a lado. Se o momento atravessa a divisa entre dois clipes, junte primeiro o percurso e trabalhe a partir daí, ou exporte cada parte separadamente.

Se as imagens são para a seguradora ou a polícia, guarde os originais intactos e compartilhe uma cópia cortada. Os motivos estão em [como salvar as imagens da dashcam para o seguro](/blog/save-dashcam-footage-for-insurance/).

## O que verificar

- **Frontal e traseira são câmeras separadas.** Confira o resultado de cada câmera de que precisa e pense no layout se quiser as duas vistas em uma só imagem.
- **Problemas de reprodução.** Se um clipe mostra um erro em vez de imagem, provavelmente é H.265. Veja [como reproduzir vídeo H.265 de dashcam](/blog/play-h265-hevc-dashcam-video/).
- **As lacunas são reais.** O Tripframe agrupa clipes que se seguem. Se a câmera ficou desligada por um tempo, por exemplo numa parada com o motor desligado, espere um novo percurso em vez de um vídeo contínuo.
- **Espaço em disco.** Um vídeo unido tem aproximadamente o tamanho da soma dos clipes. Um percurso longo em 4K pode chegar a muitos gigabytes.
- **O GPS depende da marca.** A rota aparece para Viofo e outras câmeras baseadas em Novatek, BlackVue e GoPro. O Tripframe ainda não lê o GPS de Thinkware, Nextbase, Garmin ou 70mai, mas o vídeo toca e é unido normalmente.

## O que o Tripframe não faz

Ele não altera as configurações da câmera nem repara arquivos danificados. Se um clipe não toca de jeito nenhum, o problema é o cartão ou o arquivo, não o visualizador. Se suspeita de desgaste, leia [com que frequência formatar o cartão SD](/blog/how-often-format-dashcam-sd-card/).

Existem outras formas de juntar clipes, como um editor de vídeo comum ou uma ferramenta de linha de comando, e elas são melhores se você quer acrescentar títulos, música ou transições. Para uma cópia simples e sem perdas de um percurso inteiro, um visualizador que já sabe quais clipes andam juntos poupa o trabalho de organizar.

Veja todas as ferramentas na [página de recursos](/features/), ou abra o [app](/app/) e teste com as suas próprias imagens.
