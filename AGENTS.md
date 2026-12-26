# Instrucciones compartidas — Hebreo Alef

Aplican a cualquier asistente de desarrollo, incluido ChatGPT/Codex, Gemini/Antigravity, Claude y Grok. La persona propietaria define los objetivos y conserva el control de producción.

## Antes de trabajar
1. Leer este archivo, [PROJECT_STATE.md](PROJECT_STATE.md), [README.md](README.md), [FIREBASE.md](FIREBASE.md) y [docs/AI-TEAM.md](docs/AI-TEAM.md).
2. Consultar el estado actual de main, los Issues abiertos y los PR abiertos, especialmente los que afectan al área solicitada. No confiar en una copia de conversación antigua.
3. Registrar en un Issue el agente/modelo (si se conoce), objetivo, alcance de archivos, commit base y estado. No iniciar cambios si otra tarea activa pisa ese alcance; coordinar primero.
4. Usar una rama de tarea desde la base confirmada (o continuar la rama existente si corresponde y su trabajo fue transferido). Nunca sobrescribir trabajo ajeno, forzar pushes, ni trabajar directamente en main.

## Condiciones de producto que no se degradan
- Lección diaria Alef: exactamente 10 sustantivos, 5 adjetivos y 5 verbos nuevos, con niqqud, género/número cuando corresponda, traducción, ejemplo y revisión contra todo el catálogo histórico. Comparar sin niqqud y comprobar equivalencias semánticas en español. Reemplazar duplicados antes de generar multimedia.
- Cada palabra debe tener imagen fiel al significado y audio de los elementos exigidos por el esquema de publicación; audio diario completo. No publicar contenido parcial, falso, sin licencia cuando corresponda o sin evaluación semántica independiente, evidencia y firma válidas. Conservar aprobación humana previa según la política vigente; si el propietario no responde, seguir únicamente el flujo explícitamente autorizado por él y no omitir barreras.
- Dos barajas sincronizadas (he→es / es→he), frente solo palabra, imagen en reverso, audio y SRS de cuatro opciones. Preservar progreso, valoraciones, historial y editor personal.
- No desinstalar apps ni borrar datos; verificar copia/restauración, identificador y certificado antes de actualizar o migrar Android.
- Mantener las claves de publicación y revisión separadas y las verificaciones criptográficas. No sustituir evaluación independiente por autoaprobación ni fabricar pruebas.

## Presupuesto y seguridad
- Desarrollo con cuotas de suscripción/gratuitas o herramientas locales autorizadas. No habilitar facturación extra, rotar cuentas para eludir cuotas ni iniciar llamadas API pagas como parte de pruebas ordinarias.
- Producción diaria: límite combinado de USD 4 por mes UTC, registro persistente cifrado y reservas antes de solicitudes. Coste desconocido, saldo no reconciliado o límite insuficiente => bloquear. No alterar la barrera, reiniciar el registro ni autorizar pagos sin consentimiento explícito.
- Este repositorio es público. No incluir secretos, tokens, claves privadas, keystores, google-services.json, datos personales, valores de presupuesto privados ni copias del usuario en código, Issues, PR, prompts, artefactos o logs. No solicitar que se compartan credenciales en los chats. Utilizar autenticación oficial, mínimo privilegio y secretos existentes.
- No modificar permisos, claves, reglas de firma, flujos de producción o protección de ramas sin autorización específica. No publicar lecciones reales ni enviar avisos reales como efecto secundario de tareas de desarrollo.

## Entrega
- Cambios pequeños, con pruebas específicas y de regresión cuando correspondan. Distinguir propuesto, implementado, probado y verificado en dispositivo. Registrar pruebas no ejecutadas y bloqueos.
- Abrir PR enlazado al Issue; documentar resultado, archivos, riesgos, pruebas y siguiente acción. Otro revisor independiente evalúa el código y las barreras; el propietario autoriza integrar cambios sensibles.
- Si se agota una cuota, guardar el trabajo seguro en la rama y entregar el estado en Issue/PR. No inventar resultados ni afirmar que otra IA fue conectada o trabajó sin evidencia.
- Actualizar PROJECT_STATE.md cuando cambie un hito verificable; no usarlo como bloqueo concurrente. Issues y PR son el registro operativo vivo.
