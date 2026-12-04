#!/usr/bin/env node
// Sube a YouTube los tutoriales de la base de conocimientos (por defecto, Ruta Logística) por medio de Versio,
// sin pasar por Claude (no gasta créditos). Llama al MCP de Versio por HTTP igual que lo haría Claude:
//   prepare_video_upload -> PUT del MP4 -> publish_youtube (título y descripción del manifiesto).
//
//   node scripts/kb-youtube.mjs                 sube la siguiente tanda (6 videos: cuota diaria de YouTube)
//   node scripts/kb-youtube.mjs --dry-run       muestra qué subiría, sin tocar nada (no pide token)
//   node scripts/kb-youtube.mjs --max 3         tamaño de la tanda
//   node scripts/kb-youtube.mjs --only 03,17    solo esos tutoriales (número del artículo)
//   node scripts/kb-youtube.mjs --status        canal conectado, visibilidad y avance
//   node scripts/kb-youtube.mjs --sql           regenera el SQL de CourseUrl con lo ya subido
//   opciones: --dir <carpeta con youtube.json>  (por defecto out/kb/ruta-logistica-voz)
//
// Manifiesto: <dir>/youtube.json (título, descripción y artículo de cada video).
// Avance:     <dir>/youtube-subidos.json (se reanuda donde quedó; un video subido no se vuelve a subir).
// SQL:        <dir>/youtube-courseurl.sql (UPDATE de KBArticles.CourseUrl con el enlace de cada video).
//
// La visibilidad (público / no listado / privado) es la del canal en Versio › Ajustes › YouTube: el script
// no la cambia. Para que el video se reproduzca en el modal de Reactive debe ser "no listado" o "público".
//
// Token: VERSIO_MCP_TOKEN (entorno o .env de webtrack-motion) o, si no está, el mismo que usa Claude Code
// (~/.claude.json, servidor MCP "versio"). Nunca se imprime.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k) => args.includes(`--${k}`);
const opt = (k, d) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d;
};

const DIR = path.resolve(ROOT, opt('dir', 'out/kb/ruta-logistica-voz'));
const MANIFEST = path.join(DIR, 'youtube.json');
const STATE = path.join(DIR, 'youtube-subidos.json');
const SQL = path.join(DIR, 'youtube-courseurl.sql');
const APP = opt('app', 'reactive');
const MAX = Number(opt('max', '6'));
const ONLY = opt('only', '')
  .split(',')
  .map((s) => s.trim().padStart(2, '0'))
  .filter((s) => s !== '00');
const DRY = flag('dry-run');
const MB = 1024 * 1024;
const MAX_BYTES = 50 * MB; // límite global de Storage del proyecto de Versio (plan gratuito de Supabase)

const die = (msg) => {
  console.error(`\n✗ ${msg}`);
  process.exit(1);
};
const readJson = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);

// ---------- Token y URL de Versio (nunca se imprimen) ----------
function versioServer() {
  let token = process.env.VERSIO_MCP_TOKEN?.trim();
  if (!token) {
    const env = path.join(ROOT, '.env');
    if (fs.existsSync(env)) {
      for (const line of fs.readFileSync(env, 'utf8').split('\n')) {
        const m = line.match(/^\s*VERSIO_MCP_TOKEN\s*=\s*(.*)\s*$/);
        if (m) token = m[1].replace(/^["']|["']$/g, '').trim();
      }
    }
  }
  let url = process.env.VERSIO_MCP_URL?.trim();
  const claude = path.join(os.homedir(), '.claude.json');
  if ((!token || !url) && fs.existsSync(claude)) {
    const s = JSON.parse(fs.readFileSync(claude, 'utf8')).mcpServers?.versio;
    url ||= s?.url;
    if (!token) token = s?.headers?.Authorization?.replace(/^Bearer\s+/i, '');
  }
  if (!url) die('No encontré la URL del MCP de Versio: define VERSIO_MCP_URL o conecta Versio en Claude Code.');
  if (!token) die('Falta el token de Versio: define VERSIO_MCP_TOKEN (Versio › Ajustes › MCP) en el entorno o en .env.');
  return { url, token };
}

let server;
let rpcId = 0;
/** Llama una herramienta del MCP de Versio y devuelve su resultado (JSON si se puede). */
async function tool(name, params) {
  server ??= versioServer();
  const res = await fetch(server.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${server.token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: params } }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.error) throw new Error(body?.error?.message ?? `Versio respondió ${res.status}`);
  const text = (body.result?.content ?? []).map((c) => c.text ?? '').join('\n');
  if (body.result?.isError) throw new Error(text || `${name} falló`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

// ---------- Manifiesto y avance ----------
const manifest = readJson(MANIFEST, null);
if (!manifest?.videos?.length) die(`No hay manifiesto en ${path.relative(ROOT, MANIFEST)}.`);
const state = readJson(STATE, {});
const saveState = () => fs.writeFileSync(STATE, JSON.stringify(state, null, 1));

function writeSql() {
  const q = (s) => s.replace(/'/g, "''");
  const lines = [
    '-- Enlaces de YouTube de los tutoriales de la base de conocimientos (generado por scripts/kb-youtube.mjs).',
    '-- Llena KBArticles.CourseUrl: con enlace, el artículo muestra el botón "Video explicativo" en Reactive.',
    '-- Los artículos con ArticleId fijo se actualizan por id; los nuevos, por título dentro del tema.',
    `DECLARE @KbTopicId INT = (SELECT TOP 1 [TopicId] FROM [dbo].[KBTopics] WHERE [TopicName] = N'${q(manifest.playlist)}' ORDER BY [TopicId]);`,
    '',
  ];
  for (const v of manifest.videos) {
    const up = state[v.n];
    if (!up?.url) continue;
    lines.push(`-- ${v.article}`);
    if (v.db.articleId) {
      lines.push(`UPDATE [dbo].[KBArticles] SET [CourseUrl] = N'${q(up.url)}' WHERE [ArticleId] = ${v.db.articleId};`);
    } else {
      lines.push(
        `UPDATE a SET a.[CourseUrl] = N'${q(up.url)}' FROM [dbo].[KBArticles] a INNER JOIN [dbo].[KBTopicArticles] ta ON ta.[ArticleId] = a.[ArticleId] WHERE ta.[TopicId] = @KbTopicId AND a.[ArticleTitle] = N'${q(v.db.articleTitle)}';`,
      );
    }
  }
  fs.writeFileSync(SQL, `${lines.join('\n')}\n`);
  return lines.filter((l) => l.startsWith('UPDATE')).length;
}

function progress() {
  const done = manifest.videos.filter((v) => state[v.n]?.url);
  console.log(`Avance: ${done.length} de ${manifest.videos.length} tutoriales en YouTube.`);
  for (const v of done) console.log(`  ✓ ${v.n} ${v.article} -> ${state[v.n].url} (${state[v.n].privacy})`);
}

// ---------- Subida ----------
async function upload(v) {
  const file = path.join(DIR, v.file);
  const bytes = fs.statSync(file).size;
  const t0 = Date.now();
  process.stdout.write(`→ ${v.n} ${v.article} (${(bytes / MB).toFixed(1)} MB) … `);
  const prep = await tool('prepare_video_upload', { app: APP, ticket: `KB-RL-${v.n}` });
  const put = await fetch(prep.video.upload_url, {
    method: 'PUT',
    headers: { 'Content-Type': 'video/mp4', 'x-upsert': 'true' },
    body: fs.readFileSync(file),
  });
  if (!put.ok) throw new Error(`la subida a Versio falló (${put.status}): ${(await put.text()).slice(0, 200)}`);
  const pub = await tool('publish_youtube', { app: APP, video_path: prep.video.path, title: v.title, description: v.description });
  const yt = pub?.youtube;
  if (!yt?.url) throw new Error(`Versio no devolvió el enlace del video: ${JSON.stringify(pub).slice(0, 200)}`);
  state[v.n] = { url: yt.url, videoId: yt.video_id, privacy: yt.privacy, title: v.title, at: new Date().toISOString() };
  saveState();
  console.log(`listo en ${Math.round((Date.now() - t0) / 1000)} s · ${yt.url} (${yt.privacy})`);
}

async function main() {
  if (flag('sql')) return console.log(`SQL con ${writeSql()} enlaces: ${path.relative(ROOT, SQL)}`);
  if (flag('status')) {
    const yt = await tool('youtube_status', {});
    console.log(yt?.connected ? `Canal de YouTube en Versio: ${yt.channelTitle} · visibilidad: ${yt.privacy}` : 'No hay canal de YouTube conectado en Versio.');
    return progress();
  }

  const pending = manifest.videos.filter((v) => !state[v.n]?.url && (!ONLY.length || ONLY.includes(v.n)));
  const batch = pending.slice(0, MAX);
  if (!batch.length) {
    progress();
    return console.log('\nNo queda nada por subir.');
  }
  for (const v of batch) {
    const f = path.join(DIR, v.file);
    if (!fs.existsSync(f)) die(`No existe ${path.relative(ROOT, f)}.`);
    if (fs.statSync(f).size > MAX_BYTES) die(`${v.file} pesa más de ${MAX_BYTES / MB} MB: comprímelo antes de subirlo.`);
  }

  console.log(`Tanda: ${batch.length} de ${pending.length} pendientes (cuota diaria de YouTube: unas 6 subidas).`);
  if (DRY) {
    for (const v of batch) console.log(`  · ${v.n} ${v.title}  [${(fs.statSync(path.join(DIR, v.file)).size / MB).toFixed(1)} MB]`);
    return console.log('\n(--dry-run: no se subió nada)');
  }

  const yt = await tool('youtube_status', {});
  if (!yt?.connected) die('No hay un canal de YouTube conectado en Versio (Ajustes › YouTube).');
  const privacy = yt.privacy;
  console.log(`Canal: ${yt.channelTitle} · visibilidad: ${privacy}`);
  if (privacy === 'public' && !flag('public-ok')) {
    die('El canal publica como PÚBLICO. Cámbialo a "no listado" en Versio › Ajustes › YouTube (o usa --public-ok si de verdad lo quieres público).');
  }
  if (privacy === 'private') console.log('⚠ Visibilidad PRIVADA: los videos no se van a reproducir en el modal de Reactive.');

  let ok = 0;
  for (const v of batch) {
    try {
      await upload(v);
      ok++;
    } catch (e) {
      console.log('falló');
      console.error(`  ${e.message}`);
      if (/límite diario|quota/i.test(e.message)) {
        console.error('  Se acabó la cuota de YouTube por hoy: vuelve a correr el script mañana (se reanuda solo).');
        break;
      }
    }
  }
  const links = writeSql();
  const left = manifest.videos.filter((v) => !state[v.n]?.url).length;
  console.log(`\nSubidos en esta tanda: ${ok} de ${batch.length}. Quedan ${left} de ${manifest.videos.length} por subir.`);
  console.log(`SQL de CourseUrl (${links} enlaces): ${path.relative(ROOT, SQL)}`);
}

main().catch((e) => die(e.message));
