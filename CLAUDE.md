# motion-studio

Videos de producto (tutoriales y lanzamientos) para varias plataformas o temas, con Remotion.
El flujo completo está en el skill `video` (`.claude/skills/video/SKILL.md`); la guía de calidad en `references/calidad-diseno.md`.

## Video de una tarea (lo más común)

Si piden el video de una tarea o issue ("genera el video de WD-4541"): corre `pnpm video WD-4541` y sigue el
encargo que imprime; al final `pnpm publish-video WD-4541`. Detalle, aprendizajes y requisitos en
`.claude/skills/video/references/tarea-versio.md`. Antes de la primera vez en una máquina: `pnpm doctor`.

## Voz por módulo (automática)

Cada módulo de Reactive narra con su propia voz de ElevenLabs, según `voces-kb.json`: cada módulo apunta al **ID** de la voz (no al nombre); `voces` solo traduce el ID a Liam, Mario, Johanna o Luisa.
No hay que decir qué voz usar: el encargo de cada tarea (MCP `generate_video`, `pnpm video`, worker de Versio) anota el
módulo de la nota en `out/<plataforma>/audio/<slug>-tutorial/modulo.txt` y `narrate.mjs` elige la voz sola
(`scripts/lib/voces.mjs`; gana la ruta del menú más específica). `narrate.mjs check` muestra la voz antes de cobrar.
- El modelo también va por voz (`voces-kb.json` → `modelos`): Johanna y Luisa usan `eleven_v4` (con Multilingual v2 suenan distinto a la web); Liam y Mario, el de `audio.config.json`.
- Videos fuera de una tarea (KB, etc.): `--modulo="Logística › Órdenes"` o un `modulo.txt` en la carpeta del video.
- No pases `--voice` ni cambies `audio.config.json` para esto (`--voice` solo para un caso puntual que pida el usuario).
- Módulo sin voz, ambiguo ("Monitor", "Combustible") o sin módulo en la nota: `synthesize` se detiene; no elijas tú,
  repórtalo. Una sección nueva del menú se agrega a `voces-kb.json` (lo decide el usuario) antes de sintetizar.

## Reglas

- **Nunca escribir en el repo de una plataforma** (por ejemplo la copia de Reactive en `.cache/platforms/webtrack`, que descarga `pnpm doctor`). Solo se lee: código, i18n, CSS, assets.
- Nunca ingresar credenciales en un sitio; el usuario inicia sesión.
- Datos ficticios en todos los videos.
- **Fidelidad visual**: con una aplicación real, los videos usan siempre sus mismos íconos, estructura y aspecto; nada de íconos genéricos ni rediseños. Ver `.claude/skills/video/references/fidelidad-visual.md`.
- Respuestas en español, breves y concretas. Código en inglés, comentarios y documentación en español.

## Estructura

- `src/core/`: piezas comunes (cámara, cursor, texto, tarjetas, subtítulos, ventana, plantillas).
- `src/platforms/<id>/`: marca (`platform.ts`), fuente, estilos, `Root.tsx`, componentes propios y `videos/`.
- `platforms.json`: registro de plataformas y su fuente (repo, URL o tema). Las que tienen `git` se descargan solas en `.cache/platforms/<id>` (solo `src/`, rama `branch`).
- `scripts/video.mjs` (`pnpm video WD-####`) y `scripts/publish-video.mjs` (`pnpm publish-video WD-####`): el video de una tarea en la máquina de cada dev, sin worker. El primero lee la tarea de Avanza y muestra el encargo; el segundo renderiza y deja el GIF en la nota y el MP4 en los adjuntos de la tarea, en Avanza. Comparten con el worker `scripts/lib/pipeline.mjs` (encargo, render, GIF, voz, compresión); el flujo de la tarea está en `scripts/lib/flow.mjs` (`prepareTask`, `saveVideo`), sobre `scripts/lib/avanza.mjs`.
- `scripts/mcp.mjs` (MCP stdio, `.mcp.json`): `generate_video`, `video_status`, `cancel_video`, `list_videos`. Genera en la máquina del dev con `scripts/generate.mjs` en segundo plano (Claude headless + render, estado en `out/tasks/<slug>.status.json`, archivos en `out/videos/<tarea>/`) La tarea viene de Avanza (`AVANZA_MCP_KEY`, o la del MCP de Avanza de Claude Code): título, descripción y nota vinculada (`## Módulo`, `## Para el usuario`, `## Multimedia`, la plantilla que también lee Versio); si no tiene nota, Claude la redacta a partir de los PRs con el catálogo de `modules.json` y se crea. Al terminar deja el GIF incrustado en la sección Multimedia de la nota (si ya había una, se reemplaza) y el tutorial MP4 en los adjuntos de la tarea, donde se ve (Avanza no deja incrustar videos en el texto); la sección nombra el MP4 y deja YouTube como pendiente. Versio no toma el MP4: solo el enlace de YouTube que se escriba en la nota. webtrack-motion NO usa Versio ni YouTube: después, quien administra Versio sincroniza la tarea, publica en YouTube y cambia el MP4 por el enlace. Si la subida a Avanza falla, el estado queda en `failed` y los archivos siguen en `out/videos/<tarea>/`.
- `scripts/lib/setup.mjs`: preparación automática que el MCP corre antes de cada video (fase `setup`): instala dependencias, ffmpeg y gh (Homebrew), navegador de render, ubica el binario de Claude (PATH o extensión del editor, `CLAUDE_BIN`), descarga o actualiza la copia de Reactive y resuelve credenciales (`.env` o el MCP de Avanza ya configurado en `~/.claude.json`; GitHub por sesión de `gh` o `GITHUB_TOKEN`). Lo que falte lo pide el MCP (`needs_credentials` → `configure_credentials`). `scripts/doctor.mjs` (`pnpm doctor`, `--check`) hace lo mismo desde la terminal y prueba las credenciales en vivo.
- `scripts/new-platform.mjs`: da de alta una plataforma o un tema.
- `scripts/new-video.mjs`: arma el esqueleto de un video de funcionalidad (composición, Screen, guion) y lo registra en el Root. Con `--job` lo crea temporal en `src/platforms/<id>/jobs/<slug>/` (ignorado por git, con su propio `index.tsx`, sin tocar el Root); `still.sh` y `render.sh` lo detectan solos.
- `scripts/pr.sh info|diff|i18n|file <N> [repo]`: lee un PR de la organización en solo lectura (archivos por SHA).
- `scripts/versio.mjs versions|plan [version]`: lee de Versio (API con `VERSIO_API_KEY` en `.env`) las novedades de una versión y deja en `out/versio/<app>/<version>/plan.md` qué videos y GIF crear. Solo planifica: no crea ni renderiza nada. Reglas en `versio.config.json`.
- `./still.sh <plataforma> <id> <frame>...` y `./render.sh <plataforma> <id>` dejan todo en `out/<plataforma>/`. Con 3D se agrega `--gl=angle`.
- `scripts/worker.mjs` (`pnpm worker`, `--once`, `--dry-run`): atiende la cola de Versio ("Generar con Claude" en un issue; tabla `motion_jobs`, función `motion-jobs`). Por cada trabajo ejecuta `claude -p` aquí con el skill `video` y los datos del issue (tarea, PRs, título, texto, módulo), con slug fijo `versio-<tarea>` en una carpeta temporal de `jobs/` (`new-video.mjs --job`); Claude arma dos videos: el clip corto `versio-<tarea>` (de él sale el GIF) y el tutorial narrado `versio-<tarea>-tutorial` (voz y música; es el MP4 "Ver video explicativo", ver `references/tutorial-narrado.md`). Luego el worker renderiza, mezcla la voz, comprime el MP4 si pasa de 24 MB, sube todo y borra las carpetas, así que no queda React en el repo por cada video (si falla, el código queda en `jobs/` para revisarlo). Los videos suben: entran solos a la novedad si la versión es borrador. Registro de cada encargo en `out/jobs/<slug>.log`. Necesita `MOTION_WORKER_SECRET` en `.env` y `claude` con sesión iniciada.
