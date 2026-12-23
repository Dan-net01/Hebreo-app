# Hebreo Alef — versión modular para Acode

## Abrir la aplicación

1. Copiá la carpeta completa `HebreoAlef` al teléfono.
2. En Acode, elegí **Open folder** y seleccioná esta carpeta.
3. Abrí `index.html`.
4. Tocá **Preview** para ejecutar la aplicación.

No muevas archivos individuales fuera de la carpeta: `index.html` necesita las carpetas `css` y `js`.

## Archivos principales

- `index.html`: estructura de la pantalla.
- `css/app.css`: diseño visual.
- `js/lessons.js`: vocabulario incluido de los días 1–8.
- `js/app.js`: SRS, progreso, importación, exportación y validaciones.
- `js/media.js`: imágenes, audios diarios y pronunciaciones incluidas.
- `js/music-data.js`: música clásica de fondo.
- `js/music.js`: controles de la música.

## Sincronización con GitHub

GitHub mantiene el código, el diseño y el vocabulario. Los archivos `js/media.js` y `js/music-data.js` permanecen instalados localmente porque contienen unos 25 MB de audio e imágenes y no deben descargarse en cada actualización diaria. Las versiones nuevas de esos recursos se entregan como paquetes separados cuando sea necesario.

## Seguridad del progreso

Antes de reemplazar una versión de la aplicación, usá **Datos y progreso → Exportar copia**. Después de actualizar, podés restaurar ese JSON desde **＋ Lección → Restaurar copia de seguridad**.

Las tarjetas ahora usan una identificación basada en fecha, palabra hebrea y dirección. Reordenar palabras dentro de una lección ya no cambia la tarjeta asociada al progreso.

## Vocabulario repetido heredado

La versión original contiene cuatro repeticiones entre lecciones:

- `מְלֻכְלָךְ` — Sucio: 15 y 20 de diciembre.
- `בָּרִיא` — Sano/saludable: 15 y 21 de diciembre.
- `לִשְׁטֹף` — Lavar/enjuagar: 15 y 21 de diciembre.
- `טָרִי` — Fresco: 21 y 22 de diciembre.

La importación de nuevas lecciones bloquea automáticamente cualquier repetición adicional, incluso si cambia el niqqud.
