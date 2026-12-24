# Hebreo Alef para Acode

## Probar en el teléfono con un solo archivo

1. Conservá la carpeta de la app anterior y exportá su JSON antes de probar la actualización.
2. Descargá [Hebreo-Alef.html](https://github.com/Dan-net01/Hebreo-app/raw/refs/heads/main/movil/Hebreo-Alef.html) y abrilo en Acode desde una carpeta local. En Preview Settings elegí Browser y activá Use Current File.
3. Pulsá ▶ y usá Chrome. Para acceder a tu progreso anterior tienen que coincidir el navegador, el perfil, el host y el puerto. Si antes usabas 127.0.0.1, cambiar a localhost puede mostrar otra base de datos.
4. Comprobá las valoraciones y un mazo en cada dirección antes de dejar de usar la versión anterior. Si aparece un perfil vacío inesperado, volvé a la dirección original sin borrar datos.
5. En Barajas, **Buscar** comprueba las publicaciones y vuelve a revisar los recursos locales. La comprobación automática omite el trabajo repetido si sigue vigente el mismo commit dentro de la sesión. Las descargas requieren la app abierta.

La edición móvil incluye el código, el diseño y ocho lecciones base de texto (320 tarjetas). Funciona con las imágenes y grabaciones del editor y las lecciones firmadas que descargues. No incluye los paquetes multimedia originales de la versión modular. Conservá esos archivos si querés seguir usándolos en integrada.html.

### Recuperación

- En **Copias** tocá **Preparar copia personal** y después **Descargar copia personal**. El archivo .alef contiene las lecciones de referencia, las valoraciones, los cambios personales, las fotos, los audios del editor y el historial conservado de cada tarjeta. Es privado y no está cifrado.
- Conservá por separado los MP3 diarios asociados manualmente y los recursos originales. Los archivos oficiales firmados se vuelven a descargar con Buscar.
- Para recuperar la copia, sincronizá primero las mismas lecciones en un perfil sin valoraciones ni ediciones. Elegí la copia en **Copias** y confirmá las cantidades. Si cambió una lección, se bloquea la recuperación para evitar asociar el progreso a otra palabra. Una copia dañada se rechaza antes de escribir.
- **Exportar JSON** sigue disponible para el progreso. Restaurar ese JSON sustituye el historial y las valoraciones. No recupera grabaciones ni ediciones.

### Construcción y límites operativos

Ejecutá `python3 tools/build-mobile.py` cada vez que cambie el cliente integrado. El comando `python3 tools/build-mobile.py --check` comprueba que el HTML móvil coincida con su código fuente. Se requiere un navegador con mapas de importación, IndexedDB y soporte de Ed25519 para sincronizar.

El publicador tiene un límite combinado de USD 4 por mes UTC. Requiere un registro persistente compartido, conciliación del gasto previo y una cota de precio por solicitud. No inicialices el registro en un runner efímero. La prueba de credenciales solo comprueba acceso al listado de modelos e identidades de firma. Una prueba verde no demuestra que se haya publicado una lección.

## Versión integrada para Acode

Abrí **integrada.html** desde la vista previa en localhost, en el mismo navegador y puerto que usás para estudiar. Conservá las carpetas locales con tus audios e imágenes. El archivo **index.html** sigue abriendo la versión anterior.

- Antes del primer uso exportá una copia y cerrá la versión anterior. Si todavía no hay una base de estudio integrada y hay progreso local, la app ofrece copiarlo. Si ya existe la base experimental, continúa con ella. Las versiones guardan el progreso por separado.
- El editor personal y las valoraciones en ambas direcciones comparten IndexedDB. La opción Restaurar progreso desde JSON recupera solo valoraciones e historial de tarjetas conocidas. El JSON de progreso no reemplaza una copia de los archivos multimedia ni de las personalizaciones.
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
