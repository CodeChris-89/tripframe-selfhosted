---
title: Cómo unir los clips de la dashcam en un solo vídeo
description: Las dashcams cortan un viaje en archivos de 1 a 3 minutos. Cómo unir los clips de un trayecto sin recodificar y cuándo exportar solo un fragmento.
date: 2026-12-12
---

Un trayecto de una hora no es un solo archivo. La mayoría de las dashcams graban en trozos cortos de uno, dos o tres minutos, así que un viaje puede tener treinta clips o más, y el doble si hay cámara trasera. Es práctico para la grabación en bucle, pero incómodo si quieres enviar un viaje entero, guardar el recuerdo de una escapada o entregar todo lo previo a un incidente.

Esta guía explica cómo volver a juntar esos clips y cuándo es mejor no hacerlo.

## Por qué los clips están divididos

La grabación en bucle escribe archivos cortos y borra los más antiguos cuando la tarjeta se llena. Los archivos cortos también significan que un corte de corriente o una tarjeta dañada te cuesta un minuto, no todo el trayecto. El inconveniente es que cada viaje llega como una larga lista de archivos, que puedes descifrar con [los nombres de archivo de las dashcams explicados](/blog/dashcam-file-names-explained/).

## Unir sin recodificar

Hay dos formas de fusionar clips.

| Método | Calidad | Velocidad |
| --- | --- | --- |
| Unir sin recodificar | Idéntica a los originales | Rápida, limitada por el disco |
| Recodificar en un archivo nuevo | Algo menor cada vez | Lenta, exige mucho al procesador |

Recodificar decodifica y comprime de nuevo cada fotograma, lo que cuesta algo de calidad y mucho tiempo. Unir sin recodificar simplemente coloca los datos de vídeo existentes uno tras otro en un archivo nuevo. Es posible porque todos los clips de una misma cámara en un mismo trayecto comparten códec, resolución y tasa de fotogramas.

## Unir un trayecto en Tripframe

Tripframe agrupa los clips consecutivos en un trayecto, con hora de inicio, hora de fin y duración. Puedes unir los clips de un trayecto en un solo vídeo sin recodificar y guardar además la ruta como GPX.

1. Abre [la app](/app/) y elige la carpeta o la tarjeta SD.
2. Localiza el trayecto en la biblioteca. Los filtros de cámara y tipo de grabación te permiten dejar fuera los clips de evento o de aparcamiento si solo quieres la conducción.
3. Elige la opción de unir el trayecto en un vídeo e indica dónde guardarlo.

Todo ocurre en tu navegador, en tu propio ordenador. No se sube nada. Chrome y Edge en portátil o sobremesa ofrecen la experiencia completa.

## Exportar solo una parte

A menudo no quieres la hora entera, sino los treinta segundos de un casi accidente. En Tripframe puedes exportar una parte de un clip, más rápido, más lento o hacia atrás, con o sin sonido. También puedes guardar un clip como vídeo con la disposición que ves en pantalla: una cámara, imagen en imagen o lado a lado. Si el momento cruza el límite entre dos clips, une primero el trayecto y trabaja desde ahí, o exporta cada parte por separado.

Si las imágenes son para una aseguradora o la policía, conserva los originales sin tocar y comparte una copia recortada. Los motivos están en [cómo guardar las grabaciones de la dashcam para el seguro](/blog/save-dashcam-footage-for-insurance/).

## Cosas que conviene revisar

- **Delantera y trasera son cámaras distintas.** Revisa el resultado de cada cámara que necesites y ten en cuenta la disposición si quieres ambas vistas en una sola imagen.
- **Problemas de reproducción.** Si un clip muestra un error en lugar de imagen, probablemente es H.265. Consulta [cómo reproducir vídeo H.265 de dashcam](/blog/play-h265-hevc-dashcam-video/).
- **Los huecos son reales.** Tripframe agrupa los clips que se suceden. Si la cámara estuvo apagada un rato, por ejemplo en una parada con el motor parado, espera un trayecto nuevo en lugar de un vídeo continuo.
- **Espacio en disco.** Un vídeo unido pesa más o menos lo mismo que la suma de los clips. Un trayecto largo en 4K puede ocupar muchos gigabytes.
- **El GPS depende de la marca.** La ruta aparece con Viofo y otras cámaras basadas en Novatek, BlackVue y GoPro. Tripframe aún no puede leer el GPS de Thinkware, Nextbase, Garmin ni 70mai, aunque el vídeo se reproduce y se une con normalidad.

## Lo que Tripframe no hace

No cambia los ajustes de la cámara ni repara archivos dañados. Si un clip no se reproduce en absoluto, el problema es la tarjeta o el archivo, no el visor. Si sospechas desgaste, lee [cada cuánto formatear la tarjeta SD](/blog/how-often-format-dashcam-sd-card/).

Existen otras formas de unir clips, como un editor de vídeo general o una herramienta de línea de comandos, y son mejores si quieres añadir títulos, música o transiciones. Para una copia simple y sin pérdidas de un trayecto completo, un visor que ya sabe qué clips van juntos te ahorra el trabajo de ordenar.

Mira todas las herramientas en la [página de funciones](/features/), o abre la [app](/app/) y pruébala con tus propias grabaciones.
