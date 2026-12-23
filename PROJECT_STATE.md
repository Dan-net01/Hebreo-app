# Estado del proyecto Hebreo Alef

## Punto de continuidad — 23/12/2026
Tercera barrera: revisión semántica independiente. El servicio tools/review-service.js existe; entrega bytes originales y comprueba SHA-256. Los evaluadores reales aún no están conectados ni validados.

## Requisitos obligatorios
- 10 sustantivos, 5 adjetivos y 5 verbos nuevos; consultar catálogo histórico antes de generar multimedia.
- Validar traducción, niqqud, gramática, ejemplo, nivel Alef, imagen y tres audios por palabra.
- 180 controles individuales y revisión del audio diario.
- Bloquear publicación ante rechazo, incertidumbre o falta de evidencia.
- Preservar progreso, valoraciones FSRS y copias de seguridad.
- No confundir pruebas simuladas con evaluación real.

## Auditoría del código
Archivos inspeccionados: tools/review-service.js, tools/validate-review.js, tools/validate-lesson.js.
Pendientes: independencia verificable del evaluador (no solo nombres distintos), evidencia por criterio, comprobación final de evidencia del audio diario.

## Próximo paso
Crear y ejecutar pruebas de regresión del servicio, reforzar los controles, conectar evaluadores reales y probar con archivos auténticos. No habilitar publicación automática hasta superar los controles. Sincronización Acode pendiente.
No se han ejecutado nuevas pruebas en esta sesión.

## Actualización del punto de control
- GitHub Actions run 51433814027: success, suite de 49 pruebas de regresión.
- Evidencia individual y evidencia diaria obligatorias en servicio y validador.
- tools/review-attestation.js: verificación Ed25519; pruebas aprobadas.
- Pendiente localizar e inspeccionar controlador central para integrar certificación obligatoria.
- Pendiente configurar claves separadas, evaluadores reales, pruebas con multimedia auténtica y publicación segura.
- No se autoriza producción ni sincronización de nuevas lecciones por este punto de control.
