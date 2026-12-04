// Flujo de una tarea, el mismo para `pnpm generate` (MCP generate_video), `pnpm video` y `pnpm publish-video`.
// Todo pasa por Avanza; webtrack-motion no usa Versio ni YouTube:
//   1. prepareTask: la tarea viene de Avanza (título, descripción y nota). Si no tiene nota, Claude la redacta a
//      partir de sus PRs y se crea vinculada a la tarea. Los PRs se buscan en GitHub por la clave de la tarea.
//   2. saveVideo: el GIF y el tutorial MP4 quedan en la sección "Multimedia" de la nota. Después, quien administra
//      Versio sincroniza la tarea, publica el tutorial en YouTube y cambia el MP4 por el enlace.
import fs from 'node:fs';
import path from 'node:path';
import { MAX_BYTES, ROOT, findPrsByTicket, seconds } from './pipeline.mjs';
import { createTaskNote, draftNote, issueFromTask, readTask, saveMedia } from './avanza.mjs';
import { credentialStatus } from './setup.mjs';

/** Sin estas credenciales no se puede leer la tarea ni generar: mejor saberlo antes de 15 min de trabajo. */
export function requireKeys() {
  const { missing } = credentialStatus();
  if (missing.length) throw new Error(`Faltan credenciales: ${missing.map((c) => `${c.key} (${c.for}; ${c.where})`).join(' · ')}. Pásalas con el MCP (configure_credentials) o ponlas en el .env.`);
}

const MAX_PRS = 8;
const prKey = (pr) => `${pr.repo}#${pr.number}`;

/** Catálogo de módulos de Reactive (rutas del menú) que trae el repo: modules.json. */
function moduleCatalog() {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'modules.json'), 'utf8')).modules.map((m) => m.path);
  } catch {
    return [];
  }
}

/**
 * Tarea lista para el encargo de Claude: { task, issue, note: { created, id, url } }.
 * `overrides` (opcional) pisa título, texto, módulo, tipo y agrega PRs.
 */
export async function prepareTask(ticket, { overrides = {}, logFile, onPhase = () => {} } = {}) {
  const task = await readTask(ticket);
  const prs = [...(overrides.prs ?? []), ...findPrsByTicket(task.ticket)]
    .filter((pr, i, all) => all.findIndex((p) => prKey(p) === prKey(pr)) === i)
    .slice(0, MAX_PRS);

  let created = false;
  if (!task.note) {
    onPhase('note');
    const draft = await draftNote(task, prs, moduleCatalog(), logFile);
    const note = await createTaskNote(task.ticket, draft);
    task.note = { id: note.id, url: note.url, title: `${task.ticket} · ${draft.title}`, module: draft.module, userText: `### ${draft.title}\n\n${draft.body}`, hasMedia: false };
    created = true;
  }

  const issue = { ...issueFromTask(task), prs };
  for (const k of ['title', 'text', 'module', 'kind']) if (overrides[k]) issue[k] = overrides[k];
  return { task, issue, note: { created, id: task.note.id, url: task.note.url } };
}

/**
 * Deja el GIF y el tutorial MP4 en la nota de la tarea en Avanza (lanza si no se pudo).
 * Devuelve { gif, mp4, note_url }: nombres de los archivos en Avanza y la nota.
 */
export async function saveVideo({ issue, note, gif, mp4, durationSec }) {
  for (const file of [gif, mp4].filter(Boolean)) {
    const size = fs.statSync(file).size;
    if (size > MAX_BYTES) throw new Error(`${path.basename(file)} pesa ${(size / 1048576).toFixed(1)} MB y Avanza acepta hasta 25 MB`);
  }
  return saveMedia({ ticket: issue.ticket, noteId: note.id, noteUrl: note.url, gif, mp4, durationSec: durationSec ?? (mp4 ? seconds(mp4) : null) });
}
