#!/usr/bin/env node
// Deja webtrack-motion listo para generar videos, igual que lo hace el MCP antes de cada video: instala lo que
// falte (dependencias, ffmpeg, gh, navegador de render), descarga o actualiza la copia de Reactive y revisa que
// las credenciales funcionen. Nunca imprime una clave. No hace falta correrlo: el MCP lo hace solo.
//
//   pnpm doctor            prepara todo y prueba las credenciales en vivo
//   pnpm doctor --check    solo revisa (sin instalar ni red): para scripts y el worker
//
// Las credenciales de Avanza y Versio se toman del MCP que ya tengas configurado en Claude Code; las que falten
// van en .env (o se pasan por el MCP con configure_credentials).
import { checkCredentials, credentialStatus, ensureEnvironment } from './lib/setup.mjs';

const args = process.argv.slice(2);
const offline = args.includes('--check');
const quiet = args.includes('--quiet');
const say = (...m) => { if (!quiet) console.log(...m); };
let problems = 0;
const line = (s) => {
  if (s.ok) say(`  ✓ ${s.label}${s.detail ? ` — ${s.detail}` : ''}`);
  else { problems += 1; say(`  ✗ ${s.label}\n      → ${s.how}`); }
};

say('Entorno');
ensureEnvironment({ offline, onStep: (t) => say(`  … ${t}`) }).forEach(line);

say('\nCredenciales');
const { present, missing } = credentialStatus();
const checks = offline ? [] : await checkCredentials();
for (const c of present) {
  const check = checks.find((x) => x.key === c.key);
  line(check && !check.ok
    ? { ok: false, label: `${c.key} no funciona (${c.source})`, how: `${check.detail}. Dónde se consigue: ${c.where}` }
    : { ok: true, label: c.key, detail: `${c.source}${check ? ` · ${check.detail}` : ''}` });
}
for (const c of missing) line({ ok: false, label: `Falta ${c.key}`, how: `${c.for}. Dónde se consigue: ${c.where}. Ponla en .env o pásala por el MCP (configure_credentials).` });

say(problems ? `\n${problems} pendiente(s).` : '\nTodo listo para generar videos.');
process.exit(problems ? 1 : 0);
