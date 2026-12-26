# Protocolo de desarrollo multi-IA

Objetivo: que cualquier agente continúe el último estado verificable del mismo proyecto, sin repetir trabajo, perder contexto ni competir por archivos. GitHub es la fuente de verdad; las conversaciones son auxiliares.

## Herramientas y roles propuestos
- ChatGPT/Codex: arquitectura, implementación y coordinación.
- Gemini/Antigravity: implementación, integración y pruebas.
- Claude Code: implementación y auditoría independiente.
- Grok Build: implementación alternativa y depuración/revisión.
Los roles pueden rotar; la aprobación independiente de un cambio nunca corresponde a su propio autor. La persona propietaria decide prioridades y autoriza operaciones sensibles.

## Incorporación
1. Conectar la cuenta de GitHub en cada producto mediante la integración oficial o abrir una copia local del mismo repositorio. En macOS/Linux/Windows con Git, clonar https://github.com/Dan-net01/Hebreo-app.git si todavía no existe copia. Si ya existe, actualizarla sin destruir cambios locales.
2. Limitar permisos al repositorio y a los recursos necesarios. Preferir agentes de desarrollo autenticados mediante su suscripción sin facturación adicional; no introducir claves API si el objetivo es no pagar tokens.
3. Dar a cada herramienta el mensaje de arranque que figura abajo y confirmar que puede leer el commit de main y el estado de Issues/PR; realizar una acción de baja exposición (p. ej. comentario de entrega) para comprobar escritura si está autorizada.
4. Las integraciones de chat pueden requerir sincronización manual o ser solo de lectura; no dar por conectado ningún agente hasta comprobarlo. GitHub no sincroniza conversaciones privadas automáticamente. No automatizar interfaces de chat para eludir cuotas.

## Ciclo operativo
1. Consultar main y tareas abiertas. Para una tarea nueva, crear Issue con objetivo, criterios de aceptación, alcance y dependencias; si ya existe, reutilizarlo.
2. Reclamar tarea mediante comentario: agente/modelo, commit base, alcance de archivos, rama, estado `en curso` y dependencia. Antes de editar, volver a consultar comentarios y PR abiertos; si hay solapamiento, coordinar con el propietario o dividir el alcance.
3. Crear rama `ai/<agente>/<issue>-<tema>` o usar rama existente mediante entrega acordada. Si otro agente trabaja sobre una tarea distinta, usar otra rama. No forzar pushes. Se permite trabajo paralelo solo en ámbitos compatibles.
4. Implementar, ejecutar pruebas sin gasto real y abrir PR con Issue enlazado. Incluir evidencia verificable y etiquetas claras de lo que se probó o no.
5. Otro agente revisa la diferencia exacta (SHA), riesgos y pruebas; registrar el resultado en el PR. Si no hay revisor disponible, mantener pendiente. No usar aprobación nominal de un segundo modelo como sustituto de una verificación semántica real durante producción.
6. El propietario decide integración de cambios sensibles. Antes de integrar, verificar la base y el estado de los controles y no saltarse reglas de ramas. Después actualizar Issue, PR y, si cambia un hito importante, PROJECT_STATE.md.
7. Al cambiar de modelo o terminar una sesión, publicar la entrega en Issue o PR. El nuevo agente lee la entrega y verifica el SHA remoto antes de continuar.

## Estados de tareas
`pendiente` → `en curso` → `en revisión` → `integrada`; usar `bloqueada` si falta evidencia, acceso o presupuesto. Una tarea integrada no equivale a producción verificada.

## Entrega obligatoria (comentario de Issue/PR)
- Agente/modelo y fecha UTC:
- Issue y PR:
- Rama, commit base y último commit:
- Objetivo y archivos afectados:
- Cambios concretos:
- Pruebas ejecutadas (comando, resultado, run si existe):
- Pruebas pendientes / limitaciones / riesgos:
- Decisiones y justificación:
- Próxima acción exacta y dependencias:
- Gasto realizado: sin cargos nuevos / reservado mediante barrera / desconocido (no publicar importes privados ni credenciales).
- Estado y siguiente responsable (propuesto):

## Mensaje común para iniciar cualquier sesión
> Trabajá en Dan-net01/Hebreo-app. Antes de tocar código, leé AGENTS.md, PROJECT_STATE.md, docs/AI-TEAM.md, README.md y FIREBASE.md desde el commit vigente. Revisá los Issues y PR abiertos y sus entregas. Decime el SHA que estás usando, qué tarea vas a continuar y si se solapa con otra. Trabajá en una rama, ejecutá pruebas y registrá tu entrega en el Issue/PR. No habilites pagos, secretos ni producción real. No desinstales la app ni cambies sus identificadores o claves. Seguí las barreras existentes.

## Alcance de la automatización
Este protocolo permite continuidad manual/semiautomática sin pagar APIs adicionales de desarrollo. Los agentes no se notifican ni se invocan entre sí automáticamente por este documento. Para automatizar la asignación o ejecución entre proveedores se necesita una integración autorizada, con cuotas, permisos y presupuesto propios. GitHub Actions puede ejecutar pruebas deterministas sin llamar a modelos; no debe disparar producción de pago por cada commit.
