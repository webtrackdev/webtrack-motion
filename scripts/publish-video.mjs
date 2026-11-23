#!/usr/bin/env node
// Paso 2 del video de una tarea (después de `pnpm video <tarea>` y de que Claude armó los dos videos):
// renderiza el clip (-> GIF) y el tutorial narrado (-> MP4 con voz y música), comprime y deja los dos en la sección
// "Multimedia" de la nota de la tarea en Avanza. YouTube lo hace después quien administra Versio.
// Mismo render que el worker (lib/pipeline.mjs).
//
//   pnpm publish-video WD-4541              renderiza, sube a Avanza y borra las carpetas temporales
//   pnpm publish-video WD-4541 --no-upload  solo renderiza (archivos en out/webtrack/) para revisarlos
//   pnpm publish-video WD-4541 --keep       sube pero conserva las carpetas de jobs/ para seguir ajustando
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, jobDir, render, slugOf, tutorialOf } from './lib/pipeline.mjs';
import { prepareTask, requireKeys, saveVideo } from './lib/flow.mjs';

const args = process.argv.slice(2);
const ticket = args.find((a) => !a.startsWith('--'));
if (!ticket) {
  console.error('Uso: pnpm publish-video WD-#### [--no-upload] [--keep]');
  process.exit(1);
}
const slug = slugOf({ ticket: ticket.toUpperCase(), id: ticket });
const taskFile = path.join(ROOT, 'out', 'tasks', `${slug}.json`);
const started = Date.now();
const mins = () => `${Math.round((Date.now() - started) / 6000) / 10} min`;

/** Avance en consola: una línea por fase y el % de cuadros cada 10 %. */
function consoleReport() {
  let last = { phase: null, step: -1 };
  const names = { 'render-clip': 'Renderizando el clip', gif: 'Armando el GIF', 'render-tutorial': 'Renderizando el tutorial', mux: 'Mezclando voz y música' };
  return (phase, fraction) => {
    const step = Math.floor(fraction * 10);
    if (phase !== last.phase) console.log(`→ ${names[phase] ?? phase}…`);
    else if (step > last.step && step < 10) process.stdout.write(`  ${step * 10}%\r`);
    last = { phase, step: phase === last.phase ? Math.max(step, last.step) : step };
  };
}

try {
  if (!fs.existsSync(path.join(jobDir(slug), 'index.tsx'))) {
    throw new Error(`No existe ${path.relative(ROOT, jobDir(slug))}: primero \`pnpm video ${ticket}\` y que Claude arme los videos.`);
  }
  const upload = !args.includes('--no-upload');
  if (upload) requireKeys();
  const files = await render(slug, consoleReport());
  console.log(`✓ Render listo (${mins()}): ${path.relative(ROOT, files.gif)} y ${path.relative(ROOT, files.video)}${files.tutorial ? '' : ' (sin tutorial: se usa el clip como MP4)'}`);
  if (!upload) process.exit(0);

  // La tarea que guardó `pnpm video` (con su nota de Avanza); si no está, se vuelve a leer de Avanza.
  const saved = fs.existsSync(taskFile) ? JSON.parse(fs.readFileSync(taskFile, 'utf8')) : null;
  const { issue, note } = saved?.issue && saved?.note ? saved : await prepareTask(ticket);
  console.log(`→ Subiendo el GIF a la nota y el MP4 a la tarea en Avanza (${issue.ticket})…`);
  const r = await saveVideo({ issue, note, gif: files.gif, mp4: files.video });
  console.log(`✓ ${issue.ticket} en Avanza (${mins()}): ${r.note_url ?? ''}\n  GIF: ${r.gif} · MP4: ${r.mp4}`);
  if (!args.includes('--keep')) {
    [jobDir(slug), jobDir(tutorialOf(slug))].forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
    console.log('  Se borraron las carpetas temporales de jobs/ (usa --keep para conservarlas).');
  }
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(1);
}
