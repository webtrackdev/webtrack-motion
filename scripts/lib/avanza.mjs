// Avanza es la fuente de las tareas: título, descripción y la nota vinculada (módulo y texto para el usuario).
// También es donde quedan el GIF y el MP4 del video. Llama al MCP de Avanza con la clave de MCP
// de cada dev (AVANZA_MCP_KEY en .env, la misma que usa su Claude Code con el MCP de Avanza). Nunca imprime la clave.
//
// Plantilla de la nota (la misma que lee Versio al sincronizar releases):
//   ## Módulo            ruta del menú de Reactive ("Telemetría › Unidades")
//   ## Para el usuario   la novedad: qué hace y por qué le interesa al usuario
//   ## Multimedia        GIF de vista previa y tutorial MP4 adjunto (lo agrega webtrack-motion; Versio lo cambia
//                        por el enlace de YouTube al publicarlo)
import fs from 'node:fs';
import path from 'node:path';
import { askClaude, envValue } from './pipeline.mjs';
import { credential } from './setup.mjs';

export const AVANZA_MCP_URL = envValue('AVANZA_MCP_URL') || 'https://avanza-mcp.webtrack.online/mcp';
const TIMEOUT_MS = 60_000;

/** Una herramienta del MCP de Avanza (JSON-RPC tools/call; responde en JSON o en SSE "data: {...}"). */
export async function avanzaTool(name, args = {}) {
  const key = credential('AVANZA_MCP_KEY').value;
  if (!key) throw new Error('Falta AVANZA_MCP_KEY: la clave del MCP de Avanza (no está en el .env ni en el MCP de Avanza de Claude Code).');
  const res = await fetch(AVANZA_MCP_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = await res.text();
  if (res.status === 401 || res.status === 403) throw new Error('El MCP de Avanza rechazó AVANZA_MCP_KEY (vencida, revocada o mal copiada).');
  if (!res.ok) throw new Error(`Avanza ${name}: HTTP ${res.status} ${body.slice(0, 200)}`);
  const json = body.trimStart().startsWith('{') ? body : body.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).pop();
  let data;
  try { data = JSON.parse(json ?? ''); } catch { throw new Error(`Respuesta no válida del MCP de Avanza (${name}): ${body.slice(0, 200)}`); }
  if (data.error) throw new Error(`Avanza ${name}: ${data.error.message}`);
  const text = data.result?.content?.map((c) => c.text ?? '').join('') ?? '';
  if (data.result?.isError) throw new Error(`Avanza ${name}: ${text.slice(0, 300) || 'error'}`);
  try { return JSON.parse(text); } catch { return text; }
}

// ---------- Leer la tarea y su nota ----------
const HEADING = /^#{1,6}\s+(.*)$/;
const MODULE_RE = /^(m[oó]dulo|module)(\s+principal)?\s*:?$/i;
const USER_RE = /^(para el usuario|para el cliente|novedad|qu[eé] cambia para el usuario)\s*:?$/i;
const MEDIA_RE = /^(media|multimedia|capturas?|gifs?)\s*:?$/i;
/** "**Módulo:** Jobs" o "Módulo: Jobs" en una línea (notas que no usan la plantilla). */
const MODULE_LINE = /^\*{0,2}m[oó]dulo(?:\s+principal)?:?\*{0,2}:?\s*(.+)$/i;

const clean = (s) => s.replace(/\*\*/g, '').replace(/[`]/g, '').trim();

/** Nota (markdown) → { module, userText, hasMedia }. Sin plantilla, toda la nota es el texto para el usuario. */
export function parseNote(markdown = '') {
  const sections = { module: [], user: [], media: [], other: [] };
  let current = 'other';
  let module = null;
  for (const raw of markdown.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    const h = line.match(HEADING);
    if (h) {
      const name = clean(h[1]);
      if (MODULE_RE.test(name)) { current = 'module'; continue; }
      if (USER_RE.test(name)) { current = 'user'; continue; }
      if (MEDIA_RE.test(name)) { current = 'media'; continue; }
      if (current === 'module' || current === 'media') current = 'other';
    }
    const m = line.match(MODULE_LINE);
    if (m && !module) { module = clean(m[1]); continue; }
    sections[current].push(raw);
  }
  module ??= sections.module.map((l) => clean(l.replace(/^[-*+]\s+/, ''))).find(Boolean) ?? null;
  // "Telemetría › Unidades (también aplica en …)": solo la ruta.
  if (module) module = module.replace(/\s*\(.*\)\s*$/, '').trim() || null;
  const body = (sections.user.length ? sections.user : sections.other).join('\n').trim();
  return { module, userText: body, hasMedia: sections.media.some((l) => l.trim()) };
}

/**
 * Primer párrafo de texto corrido, recortado: el "texto" corto de la novedad. Si hay un encabezado, el que le sigue
 * (lo de antes suelen ser datos sueltos); nunca encabezados, viñetas ni líneas "**Dato:** valor".
 */
function firstParagraph(markdown, max = 300) {
  const afterHeading = markdown.split(/^#{1,6}\s+.+$/m).slice(1).join('\n');
  const paras = (src) => src.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p && !/^(#|[-*+]\s|\d+[.)]\s|---|!\[|\*\*[^*]+:\*\*)/.test(p));
  const para = paras(afterHeading)[0] ?? paras(markdown)[0];
  const text = clean(para ?? '').replace(/\s+/g, ' ');
  return text.length > max ? `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : text;
}

const htmlToText = (html) => (html ?? '')
  .replace(/<li[^>]*>/gi, '\n- ').replace(/<br\s*\/?>|<\/(p|li|h[1-6]|div|ul|ol)>/gi, '\n')
  .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
  .replace(/\n{3,}/g, '\n\n').trim();

const KIND = { feature: 'feature', bug: 'fix', fix: 'fix' };

/**
 * La tarea de Avanza con su nota: { id, ticket, url, title, description, kind, note }.
 * note = { id, url, title, module, userText, hasMedia } de la primera nota vinculada con texto, o null.
 */
export async function readTask(ticket) {
  const issue = await avanzaTool('get_issue', { issue_key: ticket, expires_in: 60 });
  let note = null;
  for (const link of issue.linked_notes ?? []) {
    if (link.accessible === false || link.in_trash) continue;
    const raw = await avanzaTool('get_note', { note_id: link.note_id, expires_in: 60 });
    const parsed = parseNote(raw.content_markdown ?? '');
    if (!parsed.userText && !parsed.module) continue;
    note = { id: raw.id ?? link.note_id, url: raw.url ?? link.url, title: raw.title ?? link.title ?? '', ...parsed };
    break;
  }
  return {
    id: issue.id,
    ticket: issue.key ?? ticket,
    url: issue.url,
    title: issue.title,
    description: htmlToText(issue.description),
    kind: KIND[String(issue.type?.name ?? '').toLowerCase()] ?? 'improvement',
    note,
  };
}

/** Título que verá el cliente: el de la nota sin "WD-#### · ", o el primer encabezado del texto, o el de la tarea. */
const titleFromNote = (task) => {
  const fromTitle = task.note?.title?.replace(/^\s*[A-Z][A-Z0-9]*-\d+\s*[·:|-]\s*/, '').trim();
  const fromHeading = task.note?.userText.match(/^#{1,6}\s+(.+)$/m)?.[1];
  return fromTitle || (fromHeading && clean(fromHeading)) || task.title;
};

/** La tarea de Avanza como "issue" del encargo de Claude (misma forma que traía Versio) más la nota completa. */
export function issueFromTask(task) {
  return {
    id: task.id,
    ticket: task.ticket,
    title: titleFromNote(task),
    text: task.note ? firstParagraph(task.note.userText) : firstParagraph(task.description),
    module: task.note?.module ?? null,
    kind: task.kind,
    icon: null,
    highlight: false,
    image: null,
    prs: [],
    note: task.note?.userText || null,
    avanza: { url: task.url, task_title: task.title, description: task.description || null, note_url: task.note?.url ?? null },
  };
}

// ---------- Crear la nota ----------
/** Markdown de la nota con la plantilla que lee Versio. */
export const noteMarkdown = ({ module, title, body }) =>
  `## Módulo\n\n${module || '(sin módulo)'}\n\n## Para el usuario\n\n### ${title}\n\n${body.trim()}\n`;

/**
 * Claude redacta la nota de una tarea que no tiene: lee sus PRs (código e i18n, no solo la descripción) y elige
 * el módulo del catálogo. Devuelve { module, title, body }. `modules` = rutas del menú de Reactive (puede ir vacío).
 */
export async function draftNote(task, prs, modules, logFile) {
  const prompt = `Redacta la nota de la tarea ${task.ticket} de Avanza para los usuarios de Webtrack. NO edites ni crees archivos.

**Tarea:** ${task.title}
**Descripción en Avanza:** ${task.description || '(vacía)'}
**PRs:** ${prs.length ? prs.map((pr) => `${pr.repo}#${pr.number}`).join(', ') : 'ninguno encontrado'}

Entiende qué se hizo leyendo cada PR con \`scripts/pr.sh info <N> <repo>\`, \`scripts/pr.sh diff <N> <repo>\` y
\`scripts/pr.sh i18n <N> <repo>\`: el código y los textos que cambiaron, aunque la descripción del PR esté vacía.

**Módulo:** elige UNA ruta del catálogo (copia del menú de Reactive), la más específica que cubra el cambio: la
pantalla si toca una sola, el grupo si toca varias del grupo, la sección si toca varios grupos.
${modules.length ? modules.map((m) => `- ${m}`).join('\n') : '(sin catálogo: escribe la ruta del menú como "Sección › Pantalla")'}

**Texto para el usuario**, en español y de tú: no expliques cómo usarlo paso a paso, sino QUÉ hace y por qué le
interesa, para despertar interés. Bien descriptivo: un párrafo de 2 a 3 frases, luego "**¿Qué te aporta?**" con 3 a 6
viñetas "- **Beneficio:** explicación", y una frase de cierre. Sin nombres de archivos, componentes, PRs ni detalles
técnicos internos. No prometas nada que el código no haga.

Responde SOLO con este JSON, sin texto antes ni después:
{"module": "<ruta del catálogo>", "title": "<título corto, lo que verá el cliente>", "body": "<markdown del texto para el usuario>"}`;
  const raw = String(await askClaude(prompt, logFile));
  const json = raw.match(/\{[\s\S]*\}/)?.[0];
  let draft;
  try { draft = JSON.parse(json); } catch { throw new Error(`Claude no devolvió la nota en JSON: ${raw.slice(0, 200)}`); }
  if (!draft?.title || !draft?.body) throw new Error('La nota que redactó Claude no trae título o texto.');
  return { module: draft.module || null, title: String(draft.title).trim(), body: String(draft.body).trim() };
}

/** Crea la nota de la tarea con la plantilla y la vincula. Devuelve { id, url }. */
export async function createTaskNote(ticket, { module, title, body }) {
  const note = await avanzaTool('create_note', {
    title: `${ticket} · ${title}`,
    content_markdown: noteMarkdown({ module, title, body }),
    link_issue_key: ticket,
    visibility: 'shared_team',
    status: 'published',
  });
  return { id: note.id, url: note.url };
}

// ---------- Multimedia ----------
// El dev solo genera y deja el video en Avanza: el GIF incrustado en la sección "Multimedia" de la nota y el MP4
// adjunto a la tarea (a la vista en su página; Avanza no deja incrustar videos en el texto). Versio, al sincronizar,
// toma el GIF y, como video, solo el enlace de YouTube que se escriba en la nota (el MP4 lo publica quien administra
// Versio y después se cambia por el enlace).

/** Sube un archivo (≤ 25 MB) a una nota o tarea y devuelve lo que responde Avanza (embed para imágenes inline). */
async function uploadTo(targetType, targetId, file, { mime, purpose, filename = path.basename(file) }) {
  const target = { target_type: targetType, target_id: targetId };
  const up = await avanzaTool('create_upload_url', { ...target, filename, mime_type: mime, purpose });
  const res = await fetch(up.upload_url, { method: 'PUT', headers: { 'Content-Type': mime }, body: fs.readFileSync(file) });
  if (!res.ok) throw new Error(`La subida de ${filename} a Avanza falló (${res.status})`);
  return avanzaTool('complete_upload', { ...target, storage_path: up.storage_path, filename, alt: filename });
}

const fmtDuration = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : null);
const MEDIA_SECTION = /^#{1,6}\s+(?:\*\*)?(media|multimedia)(?:\*\*)?\s*:?\s*$/im;

/** El cuerpo de la nota sin su sección "Multimedia" (hasta el siguiente encabezado del mismo nivel o el final). */
function withoutMediaSection(markdown) {
  const m = markdown.match(MEDIA_SECTION);
  if (!m) return null;
  const start = m.index;
  const level = m[0].match(/^#+/)[0].length;
  const rest = markdown.slice(start + m[0].length);
  const next = rest.search(new RegExp(`^#{1,${level}}\\s`, 'm'));
  return `${markdown.slice(0, start)}${next >= 0 ? rest.slice(next) : ''}`.trimEnd();
}

/**
 * Deja el video en Avanza: GIF incrustado en la sección "Multimedia" de la nota (si ya había una de un video anterior,
 * se reemplaza) y tutorial MP4 adjunto a la tarea, con fecha y hora en el nombre para distinguirlo de los anteriores.
 * Lanza si algo no se pudo subir. Devuelve { gif, mp4, note_url }.
 */
export async function saveMedia({ ticket, noteId, noteUrl, gif, mp4, durationSec }) {
  if (!noteId) throw new Error('La tarea no tiene nota donde dejar el video.');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 13);
  const gifUp = await uploadTo('note', noteId, gif, { mime: 'image/gif', purpose: 'inline', filename: `${ticket}-${stamp}.gif` });
  const gifEmbed = gifUp.embed?.markdown;
  if (!gifEmbed) throw new Error('Avanza no devolvió la imagen del GIF para incrustarla.');
  // Sin mp4 (--solo-gif): solo el GIF va a Avanza; el tutorial se sube a YouTube desde la carpeta central.
  const mp4Name = mp4 ? `${ticket}-tutorial-${stamp}.mp4` : null;
  if (mp4) await uploadTo('issue', ticket, mp4, { mime: 'video/mp4', purpose: 'attachment', filename: mp4Name });

  const duration = fmtDuration(durationSec);
  const section = [
    '## Multimedia',
    '',
    gifEmbed,
    '',
    ...(mp4
      ? [
          `- **Tutorial narrado (MP4):** 📎 ${mp4Name}${duration ? ` · ${duration}` : ''}`,
          `- **Dónde está el video:** en los adjuntos de la tarea ${ticket} (Avanza no permite videos dentro de las notas).`,
          '- **YouTube:** pendiente. Para publicarlo: descarga el MP4 de los adjuntos de la tarea, súbelo al canal de YouTube y cambia esta línea por el enlace. Versio toma el video solo de ese enlace.',
        ]
      : [`- **Tutorial narrado:** ${duration ? `${duration} · ` : ''}YouTube pendiente (se agrega el enlace cuando se publique).`]),
    `- **Generado:** ${new Date().toISOString().slice(0, 10)} con webtrack-motion`,
  ].join('\n');

  const current = (await avanzaTool('get_note', { note_id: noteId, expires_in: 60 })).content_markdown ?? '';
  const body = withoutMediaSection(current);
  if (body === null) await avanzaTool('append_to_note', { note_id: noteId, content_markdown: section });
  else await avanzaTool('set_note_content', { note_id: noteId, content_markdown: `${body}\n\n${section}\n`, confirm: true });
  return { gif: `${ticket}-${stamp}.gif`, mp4: mp4Name, note_url: noteUrl ?? null };
}
