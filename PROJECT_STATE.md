# Estado del proyecto Hebreo Alef

## Punto de continuidad — 26/12/2026

Este resumen distingue evidencia de GitHub, comprobaciones comunicadas desde el dispositivo y trabajo pendiente. Consultar siempre main, Issues y PR actuales.

- Base inspeccionada: `b7ea6a90bbc65a908b3ce9f2a476c02ddcb3c18a` (main, PR #3).
- Android 0.3: piloto Firebase separado (`app.alef.study.pilot`); la aplicación anterior debe conservarse hasta verificar copia, restauración y migración. No cambiar el identificador ni el certificado del piloto sin plan de migración.
- Firebase: el propietario verificó en el dispositivo una recepción diagnóstica «en reposo · verificado», de acuerdo con FIREBASE.md (job 44). Esto no acredita una publicación de contenido real ni el job 43, la importación o conservación del progreso durante una actualización.
- Catálogo local: ocho días base, 160 entradas y 320 tarjetas de dos direcciones; 156 lemas únicos y cuatro duplicados heredados, según las comprobaciones comunicadas. Bloquear duplicados adicionales.
- Lecciones solicitadas: `requests/2026-12-23.json` (transporte público) y `requests/2026-12-24.json` (lavandería). Todavía no se ha acreditado su revisión y producción multimedia completa, ni su publicación firmada o entrega.
- Presupuesto: límite de 4 USD/mes UTC; el flujo `ledger.yml` confirmó conciliación del registro cifrado, según los logs consultados. Saldo utilizable y reservas pendientes de comprobar de manera privada. No imprimir valores privados en Actions. No iniciar solicitudes de pago.
- Pruebas: el propietario informó siete pruebas locales aprobadas para el registro mensual/remoto, orquestador y catálogo histórico. No son prueba de ejecución real de modelos ni de entrega de lecciones.
- Trabajo de código en curso: [PR #4](https://github.com/Dan-net01/Hebreo-app/pull/4), rama `dev/api-cost-bound`, borrador. Estimador inicial solo para texto; revisar tarifas/cotas y compatibilidad con los proveedores actuales, añadir casos multimedia, ejecutar pruebas e integrar sin desactivar barreras. No crear una implementación paralela que duplique ese PR.
- Producción: `autopublish.yml` publica paquetes preparados y firmados; `daily-generator.yml` ejecuta regresión, no constituye por sí mismo una producción real. Falta completar el puente de producción, revisión y publicación, con costes verificables y autorización explícita.
- Coordinación: [AGENTS.md](AGENTS.md) y [docs/AI-TEAM.md](docs/AI-TEAM.md) son la propuesta común; Claude, Gemini y Grok deberán demostrar acceso y lectura del mismo repo. La conexión de esas herramientas aún no ha sido comprobada.

### Siguiente objetivo
Incorporar y verificar los agentes, revisar el protocolo compartido y continuar el PR #4. Pasar las pruebas de presupuesto y producción reales en etapas separadas; después validar la primera lección completa recibida con pantalla apagada. No habilitar producción hasta superar las barreras y obtener las autorizaciones requeridas.

## Historial anterior (conservar como evidencia cronológica)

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
