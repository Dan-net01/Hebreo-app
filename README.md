# Hebreo Alef — versión modular para Acode

## Versión integrada para Acode

Abrí **integrada.html** desde la vista previa en localhost, en el mismo navegador y puerto que usás para estudiar. Conservá las carpetas locales con tus audios e imágenes. El archivo **index.html** sigue abriendo la versión anterior.

- Antes del primer uso exportá una copia y cerrá la versión anterior. Si todavía no hay una base de estudio integrada y hay progreso local, la app ofrece copiarlo. Si ya existe la base experimental, continúa con ella. Las versiones guardan el progreso por separado.
- El editor personal y las valoraciones en ambas direcciones comparten IndexedDB. La opción Restaurar recupera solo valoraciones e historial de tarjetas conocidas. El JSON de progreso no reemplaza una copia de los archivos multimedia ni de las personalizaciones.
- Con la clave pública configurada, la app verifica el catálogo al abrir la pantalla inicial y vuelve a comprobarlo cada 30 minutos mientras está visible y en línea. También podés tocar **Buscar**. Al iniciar un repaso se interrumpe la descarga pendiente. Volvé a Barajas y tocá Buscar para reintentar.
- Cada fecha nueva tiene 20 palabras, dos mazos y 81 archivos. La instalación se confirma por fecha. Si una descarga falla, las fechas anteriores siguen disponibles. La app puede reparar archivos dañados al volver a comprobar el catálogo.

### Activación de las publicaciones

El responsable de publicación debe verificar la clave pública Ed25519 del firmante por un canal independiente y fijar su valor SPKI en Base64 en js/publication-config.js. La clave privada permanece fuera del repositorio y del teléfono. Si falta la clave pública, Buscar queda desactivado. Nunca se usa el catálogo antiguo sin firma como alternativa automática.

El flujo de tools/backend-orchestrator.js requiere un borrador persistente, controles independientes, un firmante autorizado y verificación del commit remoto. La programación de la lección en el chat por sí sola no proporciona ese entorno. El cliente consulta releases/AAAA-MM-DD.json y los archivos de content/AAAA-MM-DD/ en el mismo commit de main. La prueba tools/daily-sync-browser.mjs usa una clave efímera y respuestas simuladas sin publicar contenido.

## Abrir la aplicación anterior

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
