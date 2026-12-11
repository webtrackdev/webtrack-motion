#!/usr/bin/env node
// Imágenes de un artículo de la base de conocimientos (KB) desde la réplica de su video.
//
//   node scripts/kb-imagenes.mjs <job> [n...] [--plataforma=webtrack] [--sin-copiar]
//
// Por job (src/platforms/<plataforma>/jobs/<job>/):
//   kb-img.tsx   registerRoot(kbImgRoot([{ view, marks }, ...])) (components/KbImg.tsx): una imagen por elemento, en el estado elegido
//                de la réplica y con los recuadros por ancla (data-anchor). Si un recuadro no se encuentra, queda fuera
//                de cuadro, recortado o tapado, o su letra cae sobre otro recuadro, el still falla y no se copia nada.
//   --borrador   dibuja aunque haya errores (los muestra abajo a la izquierda) y no copia nada: para ajustar las marcas.
//   kb-img.json  { "carpeta": "RutaLogistica/BaseConocimientos", "prefijo": "RutaLogisticaT08" }
//
// Salida: out/kb-img/<job>/<prefijo>_ImgN.png y, si todas salen bien, copia a
//   $KB_AZURE (por defecto ../KB-Azure/contenedor1)/<carpeta>/<prefijo>_ImgN.png
// Pesado: espera a que no haya otro render/still, usa nice y saca un still a la vez con chrome-headless-shell.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')).map(([k, v]) => [k, v ?? true]));
const [job, ...solo] = args.filter((a) => !a.startsWith('--'));
if (!job) {
  console.error('Uso: node scripts/kb-imagenes.mjs <job> [n...] [--plataforma=webtrack] [--sin-copiar] [--borrador]');
  process.exit(1);
}
const plat = opt.plataforma ?? 'webtrack';
const dir = path.join(ROOT, 'src/platforms', plat, 'jobs', job);
const entry = path.join(dir, 'kb-img.tsx');
const cfgFile = path.join(dir, 'kb-img.json');
for (const f of [entry, cfgFile]) if (!fs.existsSync(f)) { console.error(`Falta ${path.relative(ROOT, f)}`); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
if (!cfg.carpeta || !cfg.prefijo) { console.error('kb-img.json necesita "carpeta" y "prefijo"'); process.exit(1); }
const KB = process.env.KB_AZURE ?? path.resolve(ROOT, '../KB-Azure/contenedor1');
const dest = path.join(KB, cfg.carpeta);
const work = path.join(ROOT, 'out/kb-img', job);
const bundle = path.join(work, 'bundle');
fs.mkdirSync(work, { recursive: true });

// Navegador: solo chrome-headless-shell de Playwright (nunca el Chrome real).
const shellDir = path.join(process.env.HOME, 'Library/Caches/ms-playwright');
const browser =
  process.env.BROWSER ??
  fs
    .readdirSync(shellDir)
    .filter((d) => d.startsWith('chromium_headless_shell-'))
    .sort()
    .map((d) => {
      const sub = fs.readdirSync(path.join(shellDir, d)).find((s) => s.startsWith('chrome-headless-shell-'));
      return sub && path.join(shellDir, d, sub, 'chrome-headless-shell');
    })
    .filter((p) => p && fs.existsSync(p))
    .pop();
if (!browser) { console.error('Falta chrome-headless-shell: npx playwright install chromium-headless-shell'); process.exit(1); }

/** Espera a que no corra otro render ni still (una tarea pesada a la vez). */
const waitFree = () => {
  for (;;) {
    const ps = execFileSync('ps', ['-axo', 'pid=,command='], { encoding: 'utf8' })
      .split('\n')
      .filter((l) => /remotion render|remotion still|remotion bundle|still\.sh|render\.sh/.test(l) && !/grep|zsh -c/.test(l) && !l.trim().startsWith(String(process.pid)));
    if (!ps.length) return;
    console.log('Esperando a que termine otro render…');
    spawnSync('sleep', ['10']);
  }
};
const run = (cmd) => {
  waitFree();
  const r = spawnSync('nice', ['-n', '10', 'npx', 'remotion', ...cmd], { cwd: ROOT, encoding: 'utf8' });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
};

console.log(`Empaquetando ${job}…`);
const b = run(['bundle', path.relative(ROOT, entry), '--out-dir', bundle, '--log=error']);
if (!b.ok) { console.error(b.out); process.exit(1); }
const list = run(['compositions', bundle, `--browser-executable=${browser}`]);
const ids = [...new Set((list.out.match(/KbImg\d+/g) ?? []))].sort((x, y) => +x.slice(5) - +y.slice(5));
if (!ids.length) { console.error('No hay composiciones KbImgN en kb-img.tsx\n' + list.out); process.exit(1); }
const pick = solo.length ? ids.filter((id) => solo.includes(id.slice(5))) : ids;

const done = [];
let fail = 0;
for (const id of pick) {
  const file = `${cfg.prefijo}_Img${id.slice(5)}.png`;
  const out = path.join(work, file);
  const r = run(['still', bundle, id, out, `--browser-executable=${browser}`, '--log=verbose', ...(opt.borrador ? ['--props={"kbBorrador":true}'] : [])]);
  const rep = r.out.split('\n').find((l) => l.includes(`[kb-img] ${id} [`));
  if (!r.ok) {
    fail++;
    const why = r.out.split('\n').filter((l) => /\[kb-img\]|^\s+[A-Z]: /.test(l));
    console.error(`FALLA ${id} (${file}):\n${why.length ? why.join('\n') : r.out.slice(-3000)}`);
    continue;
  }
  console.log(`ok ${file}${rep ? '  ' + rep.slice(rep.indexOf('[kb-img]') + 9 + id.length) : ''}`);
  done.push([out, file]);
}
if (fail) { console.error(`${fail} imagen(es) con problema: no se copió nada a ${dest}`); process.exit(1); }
if (!opt['sin-copiar'] && !opt.borrador) {
  fs.mkdirSync(dest, { recursive: true });
  for (const [out, file] of done) fs.copyFileSync(out, path.join(dest, file));
  console.log(`Copiadas ${done.length} a ${dest}`);
}
fs.rmSync(bundle, { recursive: true, force: true });
