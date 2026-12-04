#!/usr/bin/env node
// Paso 1 del video de una tarea, en la máquina de cada dev (sin worker): lee la tarea de Avanza (si no tiene
// nota, Claude la redacta a partir de los PRs y se crea vinculada) y muestra el encargo para Claude (el mismo
// que usa el worker). Claude arma el clip y el tutorial narrado, y al final `pnpm publish-video <tarea>`
// renderiza y deja el GIF en la nota y el MP4 en los adjuntos de la tarea, en Avanza.
//
//   pnpm video WD-4541           lee la tarea de Avanza
//   pnpm video WD-4541 --fresh   borra lo armado antes para esa tarea y empieza de cero
//   pnpm video WD-4541 --kind fix --title "…" --text "…" --module "…"
//                                datos de la novedad tal como están en Versio (mandan sobre la nota de Avanza:
//                                el badge sale de --kind). Tómalos de get_version del MCP de Versio.
//
// Credenciales: ver scripts/lib/setup.mjs (la de Avanza se toma del MCP de Avanza de Claude Code).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, brief, jobDir, jobFromIssue, slugOf, tutorialOf } from './lib/pipeline.mjs';
import { prepareTask, requireKeys } from './lib/flow.mjs';

const args = process.argv.slice(2);
const VALUED = ['kind', 'title', 'text', 'module', 'version', 'app'];
const opt = (k) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const ticket = args.find((a, i) => !a.startsWith('--') && !VALUED.includes((args[i - 1] ?? '').replace(/^--/, '')));
const overrides = Object.fromEntries(['kind', 'title', 'text', 'module'].map((k) => [k, opt(k)]).filter(([, v]) => v));
if (overrides.kind && !['feature', 'fix', 'improvement', 'internal'].includes(overrides.kind)) {
  console.error('--kind debe ser feature, fix, improvement o internal');
  process.exit(1);
}
if (!ticket) {
  console.error('Uso: pnpm video WD-#### [--fresh]');
  process.exit(1);
}

try {
  requireKeys();
  const slug = slugOf({ ticket: ticket.toUpperCase(), id: ticket });
  const taskDir = path.join(ROOT, 'out', 'tasks');
  fs.mkdirSync(taskDir, { recursive: true });
  const { issue, note } = await prepareTask(ticket, {
    overrides,
    logFile: path.join(taskDir, `${slug}.note.log`),
    onPhase: () => console.log('→ La tarea no tiene nota: Claude la redacta a partir de los PRs…'),
  });
  fs.writeFileSync(path.join(taskDir, `${slug}.json`), JSON.stringify({ source: 'avanza', ticket: issue.ticket, slug, issue, note, fetched_at: new Date().toISOString() }, null, 2));

  const dirs = [jobDir(slug), jobDir(tutorialOf(slug))];
  if (args.includes('--fresh')) dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
  const existing = dirs.filter((d) => fs.existsSync(d)).map((d) => path.relative(ROOT, d));

  console.log(`# ${issue.ticket} · desde Avanza${Object.keys(overrides).length ? ` (con datos de Versio: ${Object.keys(overrides).join(', ')})` : ''}`);
  if (!overrides.kind) console.log('\n> ⚠ Sin --kind: el tipo (y el badge) salen de Avanza. Para una novedad de Versio pasa sus datos con --kind/--title/--text/--module.');
  console.log(`\n> Nota${note.created ? ' creada ahora' : ''}: ${note.url}${issue.module ? ` · Módulo: ${issue.module}` : ''}`);
  if (!issue.prs.length) console.log('\n> ⚠ No se encontró ningún PR que mencione la tarea en GitHub: el video se basará en la nota y la pantalla real.');
  if (existing.length) console.log(`\n> Ya hay trabajo de antes en ${existing.join(' y ')}: continúa sobre eso o empieza de cero con --fresh.`);
  console.log(`\n${brief(jobFromIssue(issue), slug)}`);
  console.log(`
**Al terminar (flujo local, sin worker)**
1. Muéstrale al usuario 2 o 3 stills del clip y del tutorial y espera su visto bueno.
2. Corre \`pnpm publish-video ${issue.ticket}\`: renderiza el clip y el tutorial, arma el GIF, mezcla la voz,
   comprime y deja el GIF en la sección Multimedia de la nota y el MP4 en los adjuntos de la tarea, en Avanza.
   Para solo renderizar y revisar los archivos sin publicar: \`pnpm publish-video ${issue.ticket} --no-upload\`.`);
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(1);
}
