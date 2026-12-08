// Genera narracion.md y capitulos.txt de la guía desde guia.json (mismos tiempos que timeline.ts).
//   node src/platforms/webtrack/videos/consola-guia/narracion.mjs
import fs from 'node:fs';
import path from 'node:path';

const dir = path.dirname(new URL(import.meta.url).pathname);
const g = JSON.parse(fs.readFileSync(path.join(dir, 'guia.json'), 'utf8'));
const FPS = 30;
const sec = (f) => (f / FPS).toFixed(2);
const out = ['<!-- Narración de la guía de uso de la Consola (WD-5534). Generado por narracion.mjs desde guia.json: no editar a mano. -->', ''];
const chapters = ['0:00 Introducción'];
let i = 0;
const add = (start, end, text) => out.push(`<!-- #${i++} [${start} -> ${end}] -->`, text, '');
const mmss = (f) => `${Math.floor(f / FPS / 60)}:${String(Math.floor((f / FPS) % 60)).padStart(2, '0')}`;

add(sec(10), sec(g.intro - 12), g.introLine);
let t = g.intro - 10;
g.chapters.forEach((ch, n) => {
  chapters.push(`${mmss(t)} ${n + 1}. ${ch.title}`);
  add(sec(t + 6), sec(t + g.card), ch.line);
  t += g.card;
  for (const clip of ch.clips) {
    clip.lines.forEach(([off, text], k) => {
      const next = clip.lines[k + 1];
      const end = next ? t + next[0] * FPS - 6 : t + clip.len - 4;
      add(sec(t + off * FPS), sec(end), text);
    });
    t += clip.len;
  }
});
add(sec(t + 6), sec(t + g.end - 10), g.endLine);
chapters.push(`${mmss(t)} Cierre`);

fs.writeFileSync(path.join(dir, 'narracion.md'), out.join('\n'));
fs.writeFileSync(path.join(dir, 'capitulos.txt'), chapters.join('\n') + '\n');
console.log(chapters.join('\n'));
console.log(`Duración: ${mmss(t + g.end)} (${t + g.end} frames)`);
