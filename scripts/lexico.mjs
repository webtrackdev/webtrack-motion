#!/usr/bin/env node
// Busca palabras en el diccionario de Reactive (todos los es.json del i18n) para usar en guiones y textos
// el mismo término que ve el cliente en la pantalla. Solo lee el repo de Reactive.
//
//   node scripts/lexico.mjs <palabra o frase> [más...]     cuántas veces aparece y en qué textos
//   node scripts/lexico.mjs --clave workplans.dht          el texto de una clave exacta
//   node scripts/lexico.mjs --guion ruta/narracion.md      revisa un guion contra la lista "evitar" del léxico
//
// Sin acentos ni mayúsculas para comparar: "vehiculo" encuentra "Vehículo".
import fs from 'node:fs';
import path from 'node:path';

const REACTIVE = process.env.REACTIVE_DIR ?? '/Users/nerydelacruz/Documents/Webtrack/reactive';
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const archivos = [];
const recorrer = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) recorrer(p);
    else if (/^(events-)?es\.json$/.test(e.name)) archivos.push(p);
  }
};
recorrer(path.join(REACTIVE, 'src'));

const textos = [];
const aplanar = (o, pre, file) => {
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === 'object') aplanar(v, pre + k + '.', file);
    else if (typeof v === 'string') textos.push({ clave: pre + k, texto: v, file: path.relative(REACTIVE, file) });
  }
};
for (const f of archivos) {
  try { aplanar(JSON.parse(fs.readFileSync(f, 'utf8')), '', f); } catch { /* json inválido: se omite */ }
}

const args = process.argv.slice(2);
if (!args.length) {
  console.log(`${textos.length} textos en ${archivos.length} diccionarios. Uso: node scripts/lexico.mjs <palabra> | --clave <clave> | --guion <archivo>`);
  process.exit(0);
}

if (args[0] === '--clave') {
  for (const t of textos.filter((x) => x.clave === args[1] || x.clave.endsWith('.' + args[1]))) console.log(`${t.clave} = ${t.texto}   (${t.file})`);
  process.exit(0);
}

if (args[0] === '--guion') {
  // Pares "evitar → usar" del léxico (references/lexico-reactive.md, sección Evitar).
  const lexico = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '../.claude/skills/video/references/lexico-reactive.md'), 'utf8');
  const pares = [...lexico.matchAll(/^\| *([^|]+?) *\| *([^|]+?) *\|.*$/gm)]
    .map((m) => [m[1], m[2]]).filter(([a]) => !/^(evitar|-+)$/i.test(a.trim()));
  const guion = norm(fs.readFileSync(args[1], 'utf8'));
  let n = 0;
  for (const [evitar, usar] of pares) {
    for (const palabra of evitar.split('/').map((s) => s.trim()).filter(Boolean)) {
      const re = new RegExp(`\\b${norm(palabra).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g');
      const c = (guion.match(re) ?? []).length;
      if (c) { n++; console.log(`"${palabra}" ×${c} → usar: ${usar}`); }
    }
  }
  console.log(n ? `${n} término(s) a revisar` : 'Sin términos a evitar.');
  process.exit(0);
}

for (const q of args) {
  const nq = norm(q);
  const hits = textos.filter((t) => norm(t.texto).includes(nq));
  console.log(`\n"${q}": ${hits.length} textos`);
  // Primero los textos cortos (etiquetas, títulos, botones): son los que el cliente ve como nombre.
  const vistos = new Set();
  for (const t of hits.sort((a, b) => a.texto.length - b.texto.length)) {
    if (vistos.has(t.texto) || vistos.size >= 12) continue;
    vistos.add(t.texto);
    console.log(`  ${t.texto.length > 90 ? t.texto.slice(0, 90) + '…' : t.texto}   [${t.clave}]`);
  }
}
