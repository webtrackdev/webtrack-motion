#!/usr/bin/env node
// Genera de punta a punta el GIF y el tutorial narrado (MP4) de una tarea, en esta máquina, y los deja en Avanza.
// Lo lanza el MCP de webtrack-motion (generate_video) en segundo plano; también se usa a mano:
//
//   pnpm generate WD-4541                         la tarea se lee de Avanza
//   pnpm generate WD-4541 --issue overrides.json  pisa título, texto, módulo o tipo y agrega PRs
//
// 1. La tarea viene de Avanza (título, descripción y nota vinculada). Si no tiene nota, Claude la redacta a partir
//    de sus PRs y se crea vinculada a la tarea. Los PRs se buscan en GitHub por la clave de la tarea.
// 2. Claude arma el clip y el tutorial con el skill `video`; se renderizan, se arma el GIF, se mezcla la voz.
// 3. El GIF queda incrustado en la sección "Multimedia" de la nota y el tutorial MP4 adjunto a la tarea, en
//    Avanza. Si no se puede, el estado queda en "failed" con el motivo y los archivos siguen en out/videos/<tarea>/.
//    Publicar en YouTube no es parte de este flujo: lo hace después quien administra Versio.
//
// Credenciales: ver lib/setup.mjs. Estado en out/tasks/<slug>.status.json (lo lee video_status).
// SIGTERM corta todo lo que lanzó.
import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT, LIMIT_RE, RANGES, askClaude, brief, claudeFraction, jobDir, jobFromIssue, render, slugOf, tutorialOf
} from './lib/pipeline.mjs';
import { prepareTask, requireKeys, saveVideo } from './lib/flow.mjs';
import { ensureEnvironment } from './lib/setup.mjs';
import { videosDir, writeStatus } from './lib/tasks.mjs';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const ticketArg = args.find((a, i) => !a.startsWith('--') && !/^--issue$/.test(args[i - 1] ?? ''));
if (!ticketArg) {
  console.error('Uso: pnpm generate WD-#### [--issue overrides.json]');
  process.exit(1);
}

const slug = slugOf({ ticket: ticketArg.toUpperCase(), id: ticketArg });
const started = Date.now();
let status = { ticket: ticketArg.toUpperCase(), slug, state: 'running', phase: 'preparing', progress: 0, pid: process.pid, started_at: new Date(started).toISOString() };
const save = (patch) => { status = { ...status, ...patch, updated_at: new Date().toISOString() }; writeStatus(slug, status); };
save({});

// Cancelar (cancel_video manda SIGTERM al grupo): queda registrado y sale sin marcar error.
let canceled = false;
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    canceled = true;
    save({ state: 'canceled', phase: null, finished_at: new Date().toISOString() });
    process.exit(130);
  });
}

/** Avance global como el de la barra de Versio; nunca retrocede. */
const report = (phase, fraction) => {
  const [from, to] = RANGES[phase];
  const progress = Math.round(from + (to - from) * Math.min(1, Math.max(0, fraction)));
  if (phase !== status.phase || progress > status.progress) save({ phase, progress: Math.max(progress, status.progress) });
};

const logDir = path.join(ROOT, 'out', 'jobs');
fs.mkdirSync(logDir, { recursive: true });
const log = path.join(logDir, `${slug}.log`);

try {
  requireKeys();

  // 0. Entorno: instala lo que falte y descarga o actualiza la copia de Reactive (la primera vez tarda unos minutos).
  report('setup', 0);
  const env = ensureEnvironment({ onStep: (text) => save({ step: text }) });
  const failed = env.filter((s) => !s.ok);
  if (failed.length) throw new Error(`No se pudo preparar el entorno: ${failed.map((s) => `${s.label}: ${s.how}`).join(' · ')}`);
  save({ step: null });
  report('setup', 1);

  // 1. La tarea de Avanza (y su nota: si no tiene, se redacta y se crea).
  const overrides = opt('issue') ? JSON.parse(fs.readFileSync(path.resolve(opt('issue')), 'utf8')) : {};
  const { issue, note } = await prepareTask(ticketArg, {
    overrides, logFile: path.join(logDir, `${slug}.note.log`), onPhase: (phase) => report(phase, 0.3),
  });
  save({
    source: 'avanza', title: issue.title ?? null, module: issue.module ?? null,
    prs: issue.prs.map((pr) => `${pr.repo}#${pr.number}`),
    avanza: { task_url: issue.avanza?.url ?? null, note_url: note.url, note_created: note.created },
  });

  // 2. Claude arma el clip y el tutorial (carpetas temporales de jobs/, empezando de cero).
  [jobDir(slug), jobDir(tutorialOf(slug))].forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
  save({ log: path.relative(ROOT, log) });
  report('claude', 0);
  const timer = setInterval(() => report('claude', claudeFraction(slug, started)), 15_000);
  let summary;
  try {
    summary = await askClaude(brief(jobFromIssue(issue), slug), log);
  } finally {
    clearInterval(timer);
  }

  // 3. Render, GIF, voz y compresión.
  const files = await render(slug, report);

  // Copia estable para el usuario: out/videos/<tarea>/ (los de out/<plataforma>/ se pisan).
  const dir = videosDir(status.ticket);
  fs.mkdirSync(dir, { recursive: true });
  const gif = path.join(dir, `${status.ticket}.gif`);
  const mp4 = path.join(dir, `${status.ticket}.mp4`);
  fs.copyFileSync(files.gif, gif);
  fs.copyFileSync(files.video, mp4);
  save({
    files: { gif, mp4, gif_mb: +(fs.statSync(gif).size / 1048576).toFixed(1), mp4_mb: +(fs.statSync(mp4).size / 1048576).toFixed(1) },
    tutorial: files.tutorial,
    summary: summary ? String(summary).slice(0, 2000) : null,
  });

  // 4. GIF a la nota y MP4 a los adjuntos de la tarea, en Avanza.
  report('upload', 0);
  let saved;
  try {
    saved = await saveVideo({ issue, note, gif, mp4 });
  } catch (e) {
    throw new Error(`El video se generó pero NO se pudo dejar en Avanza: ${e.message}. Los archivos están en ${path.relative(ROOT, dir)}/.`);
  }
  save({ saved, state: 'done', phase: null, progress: 100, finished_at: new Date().toISOString() });
  // Como el worker: no queda React en jobs/ por cada video (si falla, sí se conserva para revisarlo).
  [jobDir(slug), jobDir(tutorialOf(slug))].forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
  console.log(`✓ ${status.ticket}: GIF en la nota y MP4 en los adjuntos de la tarea, en Avanza ${saved.note_url ?? ''}`);
} catch (e) {
  if (canceled) process.exit(130);
  const limit = LIMIT_RE.test(e.message);
  save({
    state: 'failed', phase: null, finished_at: new Date().toISOString(),
    error: limit ? `Claude llegó a su límite de uso: ${e.message}` : e.message,
    kept: [jobDir(slug), jobDir(tutorialOf(slug))].filter((d) => fs.existsSync(d)).map((d) => path.relative(ROOT, d)),
  });
  console.error(`✗ ${status.ticket}: ${e.message}`);
  process.exit(1);
}
