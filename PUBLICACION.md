# Publicación de Hebreo Alef

La tarea diaria prepara el borrador a las 08 y recupera la última selección a las 10 en Asia/Jerusalem. Si falta historial, una respuesta pendiente o información para verificar cambios, conservar el material en privado. El silencio al cierre solo aprueba la selección. Nunca publicar borradores, información de estudio personal, secretos, gastos o evidencias con datos privados.

## Entrada del publicador

1. Conservar por separado el digest SHA-256 hexadecimal de JSON.stringify(lesson) de la selección cerrada. Validar contra el historial completo antes de generar recursos.
2. Preparar los recursos y la revisión independiente con el flujo existente de tools/reviewer-pipeline.js. El resultado pkg debe contener lesson, assets, review, semanticReview y attestation. Solo un revisor independiente autorizado firma el resultado de los controles reales. No producir aprobaciones sintéticas, firmar por cuenta del revisor o enviar claves al chat. Si una identidad de revisión está comprometida, suspender el envío hasta recuperar la confianza.
3. Solo con autorización para publicar el material íntegro, agregar en un único commit a main el archivo ready/AAAA-MM-DD/package.json con el objeto JSON { "selection": "digest de la selección", "pkg": {} } sustituyendo ambos campos por sus valores reales y, al lado, los 81 binarios con los nombres finales sin subdirectorios. No subir nada si falta un control. Esta carpeta es pública.
4. El workflow Publish reviewed lessons procesa las fechas pendientes con paquetes completos desde las 10 en Israel. Comprueba revisión, identidad, historial y bytes antes de firmar la entrega. Crea 82 archivos juntos y verifica el commit remoto. Si se interrumpe después de escribir, comprobar el recibo con tools/prepublication-receipt.js y el commit exacto antes de anunciar éxito. Nunca sobrescribir una fecha.
5. Signed Android catalog actualiza mobile-catalog.json en sus horarios posteriores a publicación. El APK descarga este índice y valida la firma antes de consultar los contenidos en la revisión indicada. Cero entradas significa que todavía no hay lecciones nuevas. Una consulta completada no prueba instalación de una lección.

## Presupuesto

El registro compartido en alef-ledger se abre cada día y conserva reservas incluso si falla la petición. La apertura de cada mes UTC queda bloqueada hasta conciliar ambas credenciales. Solo el titular configura el secreto de Actions HEBREO_BUDGET_OPENING con AAAA-MM=importe en dólares y punto decimal, hasta seis decimales. No publicar el valor. No sumar dos veces un mismo proyecto. Ejecutar Persistent monthly budget y verificar ambos trabajos. No hay reinicio automático del gasto. Conservar la clave de publicación para migrar el registro antes de una rotación. Faltas de lectura, conflictos o importes no verificados deben bloquear el gasto. Solo usar el runtime autorizado con cotas máximas comprobadas para cada solicitud. El registro no mide otras aplicaciones.

## Prueba Android

Instalar únicamente como prueba. La firma de compilación es temporal y cambia con cada build. El almacenamiento de Acode y el del APK son independientes. Mantener la copia original. El servicio descarga y valida en segundo plano con red disponible. Al abrir, el visor importa al almacenamiento de estudio. No forzar detención de Android. La hora de Fondo corresponde a la última comprobación completa del servicio.

## Pedidos desde el chat

Para agregar una o varias lecciones solicitadas, verificar la fecha en Israel y buscar en releases, requests, el catálogo instalado y el historial del curso. Reutilizar los pedidos existentes. Registrar únicamente vocabulario autorizado para el repositorio público, sin nombres de estudiantes, progreso, mensajes ni secretos. Cada archivo requests/AAAA-MM-DD.json fija date, title y words con 20 ternas en orden (hebreo con niqqud, traducción, categoría). Usar diez sustantivos, cinco adjetivos y cinco verbos. Para una lista parcial, completar con el usuario la selección del día antes de registrarla. No duplicar fechas ni sustituir palabras aprobadas sin consultarlo.

La tarea diaria debe revisar también los pedidos pendientes y reservar esas palabras antes de armar otro día. Para cada fecha pendiente recuperar su selección, conservar sus tres primeros campos, completar los tres de gramática y ejemplos, pasar por la generación y la revisión independiente ya descritas. Un pedido pendiente no es un paquete, no activa facturación y no se instala en Android. El publicador valida el lote, procesa las fechas listas en orden y comprueba los recibos antes de actualizar el catálogo firmado. Una fecha ya publicada es inmutable. Conservar el registro para reintentos.
