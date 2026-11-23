// Preparación automática de webtrack-motion: el dev solo pide "genera el video de WD-####" y aquí se deja todo
// listo sin que tenga que resolver nada a mano. Lo usan el MCP (antes de generar) y `pnpm doctor`.
//
//   ensureEnvironment  instala lo que falte (dependencias, ffmpeg, gh, navegador de render), ubica el binario de
//                      Claude Code (también el de la extensión de VS Code) y descarga o actualiza la copia de Reactive
//   credentialStatus   qué credenciales hay y de dónde salen; la de Avanza se toma sola del MCP de Avanza que el
//                      dev ya tiene configurado en Claude Code (~/.claude.json), sin copiarla a ningún lado
//   checkCredentials   prueba en vivo que funcionen (Avanza, ElevenLabs, GitHub)
//
// webtrack-motion no usa Versio ni YouTube: el video queda en Avanza y desde ahí lo toma Versio.
//   saveCredentials    guarda en .env (ignorado por git) las que el usuario pase por el MCP
//
// Lo único que no se puede resolver solo son las credenciales que el dev no tenga en ningún lado: esas se piden.
// Nunca imprime una clave.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, envValue } from './pipeline.mjs';

// Claude Code, VS Code o un MCP no siempre heredan el PATH de la terminal: se agregan las rutas habituales.
for (const dir of ['/opt/homebrew/bin', '/usr/local/bin', path.join(os.homedir(), '.local/bin')]) {
  if (fs.existsSync(dir) && !(process.env.PATH ?? '').split(':').includes(dir)) process.env.PATH = `${process.env.PATH}:${dir}`;
}

const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', cwd: ROOT, timeout: 15 * 60_000, ...opts });
const has = (cmd) => run('which', [cmd]).status === 0;
const tail = (r) => `${r.stderr ?? ''}${r.stdout ?? ''}`.trim().split('\n').slice(-3).join(' | ');

// ---------- Credenciales ----------
export const CREDENTIALS = {
  AVANZA_MCP_KEY: {
    label: 'Clave del MCP de Avanza',
    for: 'leer la tarea y su nota, crear la nota si falta y dejar el GIF y el MP4 en la nota',
    where: 'la clave del MCP de Avanza (la que se pega al configurar el MCP de Avanza en Claude Code)',
  },
  ELEVENLABS_API_KEY: {
    label: 'Clave de ElevenLabs',
    for: 'la voz de los tutoriales narrados',
    where: 'ElevenLabs › Profile › API keys (o la clave del equipo)',
  },
  GITHUB_TOKEN: {
    label: 'Token de GitHub',
    for: 'descargar la copia de Reactive y leer los PRs de la tarea (solo si gh no tiene sesión iniciada)',
    where: 'github.com › Settings › Developer settings › Personal access tokens: acceso de lectura a los repos de webtrackdev (Contents y Pull requests: Read)',
  },
};

/** MCP de Claude Code de donde sale cada credencial: se reconoce por la URL del servidor, no por su nombre. */
const FROM_CLAUDE_MCP = {
  AVANZA_MCP_KEY: (url) => /avanza/i.test(url),
};

/** El token de un MCP http de Claude Code (usuario o proyecto) cuya URL cumple `match`. */
function claudeMcpToken(match) {
  const file = path.join(os.homedir(), '.claude.json');
  if (!fs.existsSync(file)) return '';
  let cfg;
  try { cfg = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return ''; }
  const servers = [cfg.mcpServers ?? {}, ...Object.values(cfg.projects ?? {}).map((p) => p?.mcpServers ?? {})].flatMap(Object.values);
  for (const s of servers) {
    if (!s?.url || !match(s.url)) continue;
    const auth = Object.entries(s.headers ?? {}).find(([k]) => /^(authorization|x-api-key)$/i.test(k))?.[1];
    const token = String(auth ?? '').replace(/^Bearer\s+/i, '').trim();
    if (token && !token.includes('${')) return token;
  }
  return '';
}

/** Valor de una credencial y de dónde salió: .env / entorno, o el MCP de Claude Code. Además lo deja en process.env. */
export function credential(name) {
  const own = envValue(name);
  if (own) return { value: own, source: '.env' };
  const fromClaude = FROM_CLAUDE_MCP[name] ? claudeMcpToken(FROM_CLAUDE_MCP[name]) : '';
  if (fromClaude) {
    process.env[name] = fromClaude; // para este proceso y los que lance (generate.mjs, Claude, narrate)
    return { value: fromClaude, source: 'Claude Code (MCP ya configurado)' };
  }
  return { value: '', source: null };
}

const ghLoggedIn = () => has('gh') && run('gh', ['auth', 'status']).status === 0;

/** Qué credenciales hay y cuáles faltan. GitHub solo hace falta si gh no tiene sesión. */
export function credentialStatus() {
  const needed = ['AVANZA_MCP_KEY', 'ELEVENLABS_API_KEY', ...(ghLoggedIn() ? [] : ['GITHUB_TOKEN'])];
  const status = needed.map((key) => ({ key, ...CREDENTIALS[key], source: credential(key).source }));
  return { present: status.filter((c) => c.source), missing: status.filter((c) => !c.source) };
}

/** Guarda credenciales en .env (crea o reemplaza la línea). Solo las conocidas y con valor. */
export function saveCredentials(values) {
  const file = path.join(ROOT, '.env');
  let text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const saved = [];
  for (const [key, raw] of Object.entries(values ?? {})) {
    const value = String(raw ?? '').trim().replace(/^Bearer\s+/i, '');
    if (!CREDENTIALS[key] || !value) continue;
    const line = `${key}=${value}`;
    const re = new RegExp(`^\\s*${key}\\s*=.*$`, 'm');
    text = re.test(text) ? text.replace(re, line) : `${text}${text && !text.endsWith('\n') ? '\n' : ''}${line}\n`;
    process.env[key] = value;
    saved.push(key);
  }
  if (saved.length) fs.writeFileSync(file, text, { mode: 0o600 });
  return saved;
}

/** Prueba en vivo cada credencial presente. Devuelve [{ key, ok, detail }]. */
export async function checkCredentials() {
  const results = [];
  const check = async (key, fn) => {
    if (!credential(key).value) return;
    try { results.push({ key, ok: true, detail: await fn() }); } catch (e) { results.push({ key, ok: false, detail: e.message }); }
  };
  await check('AVANZA_MCP_KEY', async () => {
    const { avanzaTool } = await import('./avanza.mjs');
    await avanzaTool('list_projects', {});
    return 'Avanza responde';
  });
  await check('ELEVENLABS_API_KEY', async () => {
    const res = await fetch('https://api.elevenlabs.io/v1/user', { headers: { 'xi-api-key': credential('ELEVENLABS_API_KEY').value }, signal: AbortSignal.timeout(15_000) });
    const body = await res.json().catch(() => ({}));
    // Una clave con permisos limitados responde "missing_permissions": es válida.
    if (res.status === 401 && body?.detail?.status !== 'missing_permissions') throw new Error('ElevenLabs rechazó la clave');
    return 'ElevenLabs responde';
  });
  if (!ghLoggedIn()) {
    await check('GITHUB_TOKEN', async () => {
      const r = run('gh', ['api', 'repos/webtrackdev/reactive', '--jq', '.full_name'], { env: { ...process.env, GH_TOKEN: credential('GITHUB_TOKEN').value } });
      if (r.status !== 0) throw new Error(`el token no puede leer webtrackdev/reactive: ${tail(r)}`);
      return 'lee webtrackdev/reactive';
    });
  }
  return results;
}

// ---------- Entorno ----------
const playwrightBrowser = () => {
  for (const cache of [path.join(os.homedir(), 'Library/Caches/ms-playwright'), path.join(os.homedir(), '.cache/ms-playwright')]) {
    if (!fs.existsSync(cache)) continue;
    for (const d of fs.readdirSync(cache).filter((n) => n.startsWith('chromium_headless_shell-')).sort().reverse()) {
      for (const sub of fs.readdirSync(path.join(cache, d))) {
        const bin = path.join(cache, d, sub, 'chrome-headless-shell');
        if (fs.existsSync(bin)) return bin;
      }
    }
  }
  return null;
};

/** El binario de Claude Code: el del PATH o, si el dev solo usa la extensión de VS Code / Cursor, el que trae la extensión. */
export function claudeBinary() {
  if (process.env.CLAUDE_BIN && fs.existsSync(process.env.CLAUDE_BIN)) return process.env.CLAUDE_BIN;
  if (has('claude')) return 'claude';
  for (const base of ['.vscode/extensions', '.cursor/extensions', '.vscode-insiders/extensions', '.windsurf/extensions']) {
    const dir = path.join(os.homedir(), base);
    if (!fs.existsSync(dir)) continue;
    const ext = fs.readdirSync(dir).filter((d) => d.startsWith('anthropic.claude-code-')).sort().reverse();
    for (const e of ext) {
      const bin = path.join(dir, e, 'resources', 'native-binary', 'claude');
      if (fs.existsSync(bin)) return bin;
    }
  }
  return null;
}

/** Copia ligera del repo de una plataforma: solo src, sin historial. Si ya existe, la pone al día con la rama. */
function syncRepo(source, { offline }) {
  const dir = path.resolve(ROOT, source.repo);
  const branch = source.branch ?? 'main';
  const sub = source.src ?? 'src';
  const name = source.git.replace(/^https:\/\/github.com\//, '').replace(/\.git$/, '');
  // Con token (sin sesión de gh) se manda como cabecera solo en este comando: no queda guardado en .git/config.
  const token = credential('GITHUB_TOKEN').value;
  const auth = !ghLoggedIn() && token ? ['-c', `http.https://github.com/.extraheader=AUTHORIZATION: basic ${Buffer.from(`x-access-token:${token}`).toString('base64')}`] : [];
  if (ghLoggedIn()) run('gh', ['auth', 'setup-git']); // que git use la sesión de gh (repos privados)
  if (!fs.existsSync(path.join(dir, '.git'))) {
    if (offline) return { ok: false, label: `Copia de ${name}`, how: 'falta descargarla (necesita red)' };
    fs.mkdirSync(path.dirname(dir), { recursive: true });
    const clone = run('git', [...auth, 'clone', '--depth', '1', '--branch', branch, '--filter=blob:none', '--sparse', source.git, dir]);
    if (clone.status !== 0) {
      fs.rmSync(dir, { recursive: true, force: true });
      return { ok: false, label: `Copia de ${name}`, how: `no se pudo descargar: sin acceso de lectura a ${name} en GitHub (${tail(clone)})`, credential: 'GITHUB_TOKEN' };
    }
    run('git', ['-C', dir, 'sparse-checkout', 'set', sub]);
  } else if (!offline) {
    const fetch = run('git', [...auth, '-C', dir, 'fetch', '--depth', '1', 'origin', branch]);
    if (fetch.status === 0) run('git', ['-C', dir, 'reset', '--hard', '--quiet', 'FETCH_HEAD']);
  }
  if (!fs.existsSync(path.join(dir, sub))) {
    fs.rmSync(dir, { recursive: true, force: true });
    return { ok: false, label: `Copia de ${name}`, how: 'la copia estaba incompleta: se borró, vuelve a intentarlo' };
  }
  return { ok: true, label: `Copia de ${name}@${branch}`, detail: run('git', ['-C', dir, 'log', '-1', '--format=%h %cr']).stdout.trim() };
}

/**
 * Deja la máquina lista: instala lo que falte y descarga o actualiza las plataformas. `onStep(texto)` informa el avance.
 * Con `offline` solo revisa (sin instalar ni red). Devuelve [{ ok, label, detail?, how?, credential? }].
 */
export function ensureEnvironment({ onStep = () => {}, offline = false } = {}) {
  const steps = [];
  const step = (s) => { steps.push(s); return s; };
  const install = (label, cmd, args) => {
    onStep(`Instalando ${label}…`);
    const r = run(cmd, args);
    return r.status === 0 ? null : tail(r);
  };
  const brew = has('brew');

  const [major] = process.versions.node.split('.').map(Number);
  step(major >= 20 ? { ok: true, label: 'Node', detail: process.versions.node } : { ok: false, label: `Node ${process.versions.node}`, how: 'hace falta Node 20 o más nuevo' });

  // Dependencias del proyecto (Remotion, React…): pnpm, o pnpm vía npx si no está instalado.
  if (!fs.existsSync(path.join(ROOT, 'node_modules', 'remotion'))) {
    if (offline) step({ ok: false, label: 'Dependencias', how: 'faltan (pnpm install)' });
    else {
      const err = has('pnpm') ? install('las dependencias', 'pnpm', ['install', '--frozen-lockfile']) : install('las dependencias', 'npx', ['--yes', 'pnpm@10', 'install', '--frozen-lockfile']);
      step(err ? { ok: false, label: 'Dependencias', how: `no se pudieron instalar: ${err}` } : { ok: true, label: 'Dependencias', detail: 'instaladas' });
    }
  } else step({ ok: true, label: 'Dependencias' });

  // Programas del sistema: con Homebrew se instalan solos.
  for (const [tool, pkg] of [['ffmpeg', 'ffmpeg'], ['ffprobe', 'ffmpeg'], ['gh', 'gh']]) {
    if (has(tool)) { step({ ok: true, label: tool }); continue; }
    if (offline || !brew) { step({ ok: false, label: tool, how: brew ? 'falta' : `falta e instalarlo solo necesita Homebrew (https://brew.sh); o instala ${pkg} a mano` }); continue; }
    const err = install(pkg, 'brew', ['install', pkg]);
    step(err || !has(tool) ? { ok: false, label: tool, how: `no se pudo instalar con brew: ${err ?? ''}` } : { ok: true, label: tool, detail: 'instalado' });
  }

  // Navegador de render (el que descarga Remotion falla en macOS).
  if (playwrightBrowser()) step({ ok: true, label: 'Navegador de render' });
  else if (offline) step({ ok: false, label: 'Navegador de render', how: 'falta' });
  else {
    const err = install('el navegador de render', 'npx', ['--yes', 'playwright', 'install', 'chromium-headless-shell']);
    step(err || !playwrightBrowser() ? { ok: false, label: 'Navegador de render', how: `no se pudo instalar: ${err ?? ''}` } : { ok: true, label: 'Navegador de render', detail: 'instalado' });
  }

  // Claude Code (el que arma los videos en segundo plano).
  const claude = claudeBinary();
  if (claude) { process.env.CLAUDE_BIN = claude; step({ ok: true, label: 'Claude Code', detail: claude === 'claude' ? 'en el PATH' : 'el de la extensión del editor' }); }
  else step({ ok: false, label: 'Claude Code', how: 'no se encontró el binario de Claude Code (ni en el PATH ni en la extensión del editor)' });

  // GitHub: sesión de gh o token. Con token, gh lo toma de GH_TOKEN (también los procesos hijos: Claude y pr.sh).
  if (!ghLoggedIn() && credential('GITHUB_TOKEN').value) process.env.GH_TOKEN = credential('GITHUB_TOKEN').value;

  // Plataformas con repo: copia de solo lectura en .cache/platforms/<id>.
  const platforms = JSON.parse(fs.readFileSync(path.join(ROOT, 'platforms.json'), 'utf8'));
  for (const p of Object.values(platforms)) {
    if (p.source?.type !== 'repo' || !p.source.git) continue;
    onStep(`Descargando o actualizando la copia de ${p.name}…`);
    step(syncRepo(p.source, { offline }));
  }
  return steps;
}
