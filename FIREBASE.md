# Avisos de publicación para Hebreo Alef

El flujo de publicación conserva la revisión independiente. Tanto autopublish.yml como catalog.yml emiten un aviso solo cuando GitHub confirma la escritura de un catálogo firmado con entradas nuevas. Si FCM_PROJECT está vacío, se conserva la publicación sin avisos. Un fallo posterior del envío queda visible en Actions. El catálogo sigue disponible y el trabajo periódico 42 recupera actualizaciones. Repetir la publicación con un catálogo idéntico no reenvía el mensaje.

## Configuración de producción

1. En Firebase registrá la aplicación Android app.alef.study. Habilitá Firebase Cloud Messaging API v1. El proyecto debe coincidir con el de google-services.json. No guardes este archivo en Git.
2. En Google Cloud creá una cuenta de servicio dedicada con permiso cloudmessaging.messages.create en ese proyecto. Configurá Workload Identity Federation para GitHub con https://token.actions.githubusercontent.com. Restringí el proveedor al ID de repositorio 1508926744, al ID de propietario 156137644, a refs/heads/main y únicamente a las rutas de autopublish.yml y catalog.yml de este repositorio mediante assertion.workflow_ref. Permití roles/iam.workloadIdentityUser sobre esa cuenta solo al principal de ese repositorio. No crees una clave JSON de servicio.
3. En Settings → Secrets and variables → Actions, configurá las variables FCM_PROVIDER (ruta completa del proveedor), FCM_ACCOUNT (correo de la cuenta) y por último FCM_PROJECT (ID de proyecto).
4. Para generar el APK con firma estable, creá el secreto de Actions ALEF_GOOGLE_SERVICES_JSON con todo el texto de google-services.json, desde la primera llave hasta la última. Si está vacío se admite el secreto anterior ALEF_GOOGLE_SERVICES_BASE64. Guardá el almacén de firma en ALEF_STORE_BASE64 en Base64. ALEF_ALIAS, ALEF_PASSWORD y ALEF_KEY_PASSWORD corresponden al alias y las contraseñas del almacén y la clave. Mantené una copia privada del almacén. No uses las claves de firma del catálogo para firmar la aplicación.
5. Una vez integrado en main, ejecutá Android Firebase manualmente. El artefacto Alef-Firebase-Release corresponde al paquete original cuando se desmarca pilot. Pixel APK sigue siendo la compilación anterior sin FCM. El APK de prueba de Firebase usa datos ficticios y no se distribuye.

## Prueba de aceptación

- Compará el certificado del APK instalado con el nuevo. Las pruebas anteriores usaban una clave efímera. Si difieren, detené la actualización. No desinstales ni borres datos. Primero comprobá la exportación y restauración completa de tarjetas, historial y ediciones en un dispositivo separado.
- Verificá la suscripción en el encabezado. El aviso contiene el evento y la cantidad esperada. Solo el catálogo firmado y los paquetes verificados aportan contenido. El trabajo 43 reintenta si GitHub todavía sirve una versión anterior.
- Probá una publicación aprobada en un entorno de prueba con pantalla apagada. Comprobá el envío HTTP, la ejecución del trabajo 43, la marca Fondo, la importación al regresar a Mis barajas y la persistencia del progreso. Repetí sin red y durante una sesión. Comprobá que reenviar el aviso no duplica las tarjetas.
- La compilación con datos ficticios y el emulador no demuestran entrega real por Firebase. Android puede diferir la ejecución.

## Instalación separada en el Pixel

El flujo manual Android Firebase selecciona pilot por defecto. Registrá app.alef.study.pilot como otra aplicación Android en el mismo proyecto. Guardá el JSON de esa aplicación en ALEF_PILOT_GOOGLE_SERVICES_JSON. Conservá intacto el secreto original. Alef-Firebase-Pilot requiere la misma firma permanente y se instala junto a la versión previa con almacenamiento propio. No importa automáticamente el progreso anterior. No desinstales la versión previa.

Para verificar el emisor sin entregar mensajes, ejecutá Signed Android catalog en main con validate_fcm activado. GitHub comprueba las variables y solicita a FCM solo la validación del mensaje. Esta prueba no verifica la recepción en Android.

El control android-config exige dos registros con identificadores Firebase distintos y el emisor esperado. pilot-build compila la variante de lanzamiento con el JSON real, comprueba el paquete y el servicio de mensajería y descarta el APK sin firmar. No instala el APK ni envía mensajes. La comprobación del emulador sigue usando datos ficticios.

## Diagnóstico individual desde el piloto 0.3

Instalá Alef-Firebase-Pilot sobre el piloto anterior, sin desinstalarlo. Esperá el código de ocho caracteres de «Prueba». Es un sufijo aleatorio de tema público, nunca una credencial. En Signed Android catalog sobre main, ingresá ese código en pilot_id sin activar validate_fcm. El flujo omite la publicación y envía solo el número de ejecución con prioridad normal y 15 minutos de vigencia. Si se activa validate_fcm, prevalece la validación sin entrega.

Dejá la aplicación en segundo plano y bloqueá el teléfono, sin forzar la detención. Al regresar, compará el número con el de GitHub. «Recibido» confirma el mensaje, «verificado» confirma además la consulta del catálogo firmado por el trabajo 44. «En reposo» indica que Android no estaba interactivo al recibirlo. La prueba no comprueba la importación de nuevas lecciones ni sustituye la prueba de publicación del trabajo 43.
