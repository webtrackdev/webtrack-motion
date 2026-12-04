# Brief para un subagente que construye un video (plantilla)

Copia esto en el prompt del agente, rellena `<...>` y no lo recortes: el agente solo sabe lo
que le pongas aquí. Úsalo con la guía de lotes ([lotes-de-prs.md](lotes-de-prs.md)): pocos
agentes a la vez, un video completo cada vez.

---

Construye UN video de funcionalidad (para convertirlo en GIF) del PR <repo>#<N>
(<ticket y título>). Proyecto: /Users/nerydelacruz/Documents/Webtrack/webtrack-motion
(Remotion). Respuestas y comentarios en español, identificadores de código en inglés.

**Lee primero**, en este orden: `CLAUDE.md`, `.claude/skills/video/SKILL.md` y de ahí
`references/calidad-diseno.md`, `references/fidelidad-visual.md` y
`references/catalogo-piezas.md` (qué piezas y videos modelo existen). Copia la estructura de
`<video modelo más parecido>`.

**Qué cambia el PR** (lo que ya leí): <3-6 líneas con archivos, textos nuevos y el efecto
que ve el usuario>. **Historia sugerida**: <acción > cambio > resultado>. **Antes/Ahora**:
Antes "<...>", Ahora "<...>" (textos verdaderos; si los dedujiste, dilo).

**Cómo empezar**: `node scripts/new-video.mjs <plataforma> <slug> --name <Pascal> --title
"<2-3 palabras>" --badge <NUEVO|MEJORA|CORRECCIÓN> --icon ico:<NombreIcoMoon> --ref
"<repo>#<N>" --end "<frase.>" --highlight <palabra> --subtitle "<Módulo · Pantalla>"
--antes "<...>" --ahora "<...>"`. Eso crea la carpeta con composición, `Screen.tsx` de
ejemplo y guion, y registra el video en `Root.tsx`. Reemplaza `Screen.tsx` por la pantalla
real y ajusta los TODO.

**Para leer el PR** usa `scripts/pr.sh info|diff|i18n|file <N> [repo]` (archivos del PR por
SHA). La copia de Reactive (`.cache/platforms/webtrack`, rama develop) puede no tener lo nuevo.

**Reglas inamovibles**
- Fuentes de solo lectura: nunca escribas, hagas `git fetch`, `checkout` ni `commit` en
  la copia de Reactive (.cache/platforms/webtrack) ni en otro repo. Sin credenciales; datos ficticios.
- Fidelidad: mismos íconos (IcoIcon con el nombre real; lucide solo si el componente real lo
  usa), estructura, clases Tailwind y textos del i18n que la aplicación real.
- No toques `src/core`, `FormKit.tsx`, `IcoIcon.tsx`, otros videos ni el skill. Piezas
  nuevas compartibles: `src/platforms/<id>/components/` con nombre propio.
- NO renderices MP4 ni GIF (lo hace quien te lanzó). Solo stills de revisión:
  `./still.sh <plataforma> <slug> <frame>` (frame = frame del cuerpo + 51). Júntalos con
  ffmpeg (hstack/vstack, entradas explícitas, 960 de ancho) y mira la imagen. Pasa la lista
  de verificación de `calidad-diseno.md`.

**No decidas por tu cuenta**
- Todo lo que se ve o se dice sale de una fuente (novedad, PR o i18n de Reactive). Nada de pantallas, avisos,
  pasos ni textos que la aplicación no tenga.
- Estilo, badge y estructura: los del modelo indicado. No los cambies.
- Si algo no cuadra o hay dos formas válidas de mostrarlo, NO elijas: deja la duda en el reporte con las
  opciones y su fuente, y no sintetices voz.

**Reporte final** (breve): slug, componente y archivo, DURATION, título y badge, qué
muestra (3 líneas), **fuentes** de lo que no es literal de la novedad, **dudas abiertas** ("ninguna" o la
lista), ruta de la hoja de contactos. Sin código.
