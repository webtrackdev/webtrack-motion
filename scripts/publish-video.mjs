#!/usr/bin/env node
// Paso 2 del video de una tarea (después de `pnpm video <tarea>` y de que Claude armó los dos videos):
// renderiza el clip (-> GIF) y el tutorial narrado (-> MP4 con voz y música), comprime y deja los dos en la sección
// "Multimedia" de la nota de la tarea en Avanza. YouTube lo hace después quien administra Versio.
// Mismo render que el worker (lib/pipeline.mjs).
//
//   pnpm publish-video WD-4541              renderiza, sube a Avanza y borra las carpetas temporales
//   pnpm publish-video WD-4541 --no-upload  solo renderiza (archivos en out/webtrack/) para revisarlos
//   pnpm publish-video WD-4541 --keep       sube pero conserva las carpetas de jobs/ para seguir ajustando
//   pnpm publish-video WD-4541 --solo-gif   a Avanza solo va el GIF (el tutorial se sube a YouTube a mano)
//   --version 5.01.01.2809                  versión de la novedad, para ordenar la carpeta central
// Siempre copia el GIF y el MP4 a out/para-subir-novedades/v<versión>/ con un indice.csv (una carpeta para subir todo).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, jobDir, render, slugOf, tutorialOf } from './lib/pipeline.mjs';
import { prepareTask, requireKeys, saveVideo } from './lib/flow.mjs';
import { seconds } from './lib/pipeline.mjs';

const args = process.argv.slice(2);
const versionArg = args.includes('--version') ? args[args.indexOf('--version') + 1] : null;
const ticket = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--version');
if (!ticket) {
  console.error('Uso: pnpm publish-video WD-#### [--no-upload] [--keep] [--solo-gif] [--version <número>]');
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
  // La tarea que guardó `pnpm video` (con su nota de Avanza); si no está, se vuelve a leer de Avanza.
  const saved = fs.existsSync(taskFile) ? JSON.parse(fs.readFileSync(taskFile, 'utf8')) : null;
  const central = copyToCentral({ ticket: ticket.toUpperCase(), title: saved?.issue?.title, module: saved?.issue?.module, files });
  console.log(`✓ Copiado a ${path.relative(ROOT, central)}`);
  if (!upload) process.exit(0);

  const { issue, note } = saved?.issue && saved?.note ? saved : await prepareTask(ticket);
  console.log(`→ Subiendo el GIF a la nota y el MP4 a la tarea en Avanza (${issue.ticket})…`);
  const soloGif = args.includes('--solo-gif');
  if (soloGif) console.log('  (--solo-gif: el MP4 no se sube a Avanza; está en la carpeta central para YouTube)');
  const r = await saveVideo({ issue, note, gif: files.gif, mp4: soloGif ? null : files.video, durationSec: seconds(files.video) });
  console.log(`✓ ${issue.ticket} en Avanza (${mins()}): ${r.note_url ?? ''}\n  GIF: ${r.gif}${r.mp4 ? ` · MP4: ${r.mp4}` : ''}`);
  if (!args.includes('--keep')) {
    [jobDir(slug), jobDir(tutorialOf(slug))].forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
    console.log('  Se borraron las carpetas temporales de jobs/ (usa --keep para conservarlas).');
  }
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(1);
}

/**
 * Copia el GIF y el MP4 a una sola carpeta por versión, con nombres legibles, y actualiza su indice.csv.
 * Desde ahí se suben los tutoriales a YouTube sin buscar entre las salidas de cada render.
 */
function copyToCentral({ ticket, title, module, files }) {
  const dir = path.join(ROOT, 'out', 'para-subir-novedades', versionArg ? `v${versionArg}` : 'sin-version');
  fs.mkdirSync(dir, { recursive: true });
  const clean = (t) => (t ?? '').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const base = `${ticket} - ${clean(title) || 'sin título'}`;
  const gif = `${base}.gif`;
  const mp4 = `${base}.mp4`;
  fs.copyFileSync(files.gif, path.join(dir, gif));
  fs.copyFileSync(files.video, path.join(dir, mp4));
  const csv = path.join(dir, 'indice.csv');
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = 'Tarea,Titulo,Modulo,GIF,MP4,DuracionSeg,YouTube';
  const rows = fs.existsSync(csv) ? fs.readFileSync(csv, 'utf8').trim().split('\n').slice(1).filter((l) => !l.startsWith(`"${ticket}"`)) : [];
  rows.push([ticket, title, module, gif, mp4, Math.round(seconds(files.video) ?? 0), ''].map(q).join(','));
  fs.writeFileSync(csv, [head, ...rows.sort()].join('\n') + '\n');
  return dir;
}
