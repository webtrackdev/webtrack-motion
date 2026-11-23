#!/usr/bin/env node
// MCP de webtrack-motion (stdio, JSON-RPC 2.0 por líneas, sin dependencias). Desde cualquier sesión de
// Claude: "genera el GIF y el video de WD-4541". Corre en la máquina del dev y genera ahí mismo. La tarea
// se lee de Avanza (si no tiene nota, se redacta y se crea); al terminar el GIF y el MP4 quedan en la nota de
// la tarea en Avanza (YouTube lo hace después quien administra Versio). Entrega también las rutas locales.
//
//   generate_video  arranca la generación en segundo plano (unos 15 min) con scripts/generate.mjs
//   video_status    fase, %, tiempo restante y, al terminar, dónde quedaron el GIF y el MP4
//   cancel_video    corta la generación (Claude, render y voz)
//   list_videos     lo generado o en curso en esta máquina
//
// Instalar para todas las sesiones:  claude mcp add --scope user webtrack-motion -- node <ruta>/scripts/mcp.mjs
// (dentro de este repo ya lo trae .mcp.json). Nada se escribe en stdout salvo el protocolo.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT } from './lib/pipeline.mjs';
import { isAlive, listStatuses, readStatus, slugForTicket } from './lib/tasks.mjs';
import { CREDENTIALS, checkCredentials, credentialStatus, saveCredentials } from './lib/setup.mjs';

const SERVER = { name: 'webtrack-motion', title: 'Webtrack Motion', version: '1.0.0' };
const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const TYPICAL_MIN = 15;
const INSTRUCTIONS = `Genera en esta máquina el GIF (vista previa) y el tutorial narrado (MP4) de una tarea de Webtrack,
con Claude Code y Remotion (proyecto webtrack-motion). Tarda unos 15 min: generate_video responde al momento y
video_status da el avance. Basta la tarea (WD-####): se lee de Avanza (título, descripción y nota vinculada con
módulo y texto para el usuario); si no tiene nota, Claude la redacta a partir de los PRs y se crea vinculada.
Los PRs se buscan en GitHub por la clave de la tarea. Al terminar, el GIF (incrustado) y el tutorial MP4 (adjunto)
quedan en la sección "Multimedia" de la nota de la tarea en Avanza. Este flujo NO publica en YouTube ni usa Versio:
después, quien administra Versio sincroniza la tarea, sube el tutorial a YouTube y cambia el MP4 por el enlace.
El entorno se prepara solo (dependencias, ffmpeg, navegador de render, copia de Reactive): no le pidas al usuario que
instale nada. La credencial de Avanza se toma del MCP de Avanza que el usuario ya tenga configurado en Claude Code.
Si generate_video responde needs_credentials, pídele al usuario SOLO esas credenciales (di para qué es cada una y dónde
se consigue) y guárdalas con configure_credentials; luego vuelve a llamar generate_video.`;

const PHASES = {
  preparing: 'Leyendo la tarea en Avanza',
  setup: 'Preparando el entorno (la primera vez tarda unos minutos)',
  note: 'Redactando la nota de la tarea',
  claude: 'Claude arma el clip y el tutorial',
  'render-clip': 'Renderizando el clip',
  gif: 'Armando el GIF',
  'render-tutorial': 'Renderizando el tutorial narrado',
  mux: 'Mezclando voz y música',
  upload: 'Subiendo el GIF y el MP4 a Avanza',
};

const issueProp = { type: 'string', description: 'Tarea de Avanza del issue (p. ej. "WD-4541").' };
const TOOLS = [
  {
    name: 'generate_video',
    title: 'Generar GIF y video de un issue',
    description: 'Arranca en segundo plano la generación del GIF (clip corto) y del tutorial narrado (MP4 con voz y música) de una tarea, en esta máquina. La tarea se lee de Avanza; si no tiene nota vinculada, Claude la redacta (módulo y texto para el usuario) a partir de los PRs y se crea. Al terminar deja el GIF incrustado en la sección Multimedia de la nota y el tutorial MP4 en los adjuntos de la tarea, en Avanza; no publica en YouTube (eso se hace después desde Versio). Tarda unos 15 min; consulta con video_status. Los PRs se buscan en GitHub por la clave de la tarea. Si ya se está generando, no lo repite.',
    inputSchema: {
      type: 'object',
      properties: {
        issue: issueProp,
        title: { type: 'string', description: 'Opcional: pisa el título que viene de la nota de Avanza (lo que verá el cliente).' },
        text: { type: 'string', description: 'Opcional: pisa el texto corto que viene de la nota de Avanza (1 a 3 frases).' },
        module: { type: 'string', description: 'Opcional: pisa el módulo de la nota (p. ej. "Jobs", "Ruta Logística › Monitor").' },
        kind: { type: 'string', enum: ['feature', 'fix', 'improvement'], description: 'Opcional: pisa el tipo que viene de Avanza. feature = nuevo, fix = corrección, improvement = mejora.' },
        prs: { type: 'array', items: { type: 'string' }, description: 'Opcional: PRs que no mencionan la tarea ("reactive#1790" o su URL de GitHub); se suman a los encontrados.' },
      },
      required: ['issue'],
    },
    annotations: { readOnlyHint: false, openWorldHint: true },
  },
  {
    name: 'configure_credentials',
    title: 'Guardar credenciales',
    description: 'Guarda en el .env de webtrack-motion (ignorado por git) las credenciales que pidió generate_video (needs_credentials) y las prueba en vivo. Pasa solo las que el usuario te dio. Sin argumentos, dice cuáles hay, de dónde salen y si funcionan.',
    inputSchema: {
      type: 'object',
      properties: Object.fromEntries(Object.entries(CREDENTIALS).map(([k, c]) => [k, { type: 'string', description: `${c.label}: ${c.for}. Dónde: ${c.where}.` }])),
    },
    annotations: { readOnlyHint: false },
  },
  {
    name: 'video_status',
    title: 'Avance de un video',
    description: 'Estado de la generación de una tarea: fase, porcentaje, minutos que lleva y que faltan; al terminar, la nota de Avanza donde quedaron el GIF y el MP4, las rutas locales del GIF y del MP4 y el resumen de Claude; si falló, el error, el registro y los archivos si llegaron a generarse.',
    inputSchema: { type: 'object', properties: { issue: issueProp }, required: ['issue'] },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'cancel_video',
    title: 'Cancelar un video',
    description: 'Corta la generación en curso de un issue (Claude, render y voz). Lo ya armado se descarta en la próxima generación.',
    inputSchema: { type: 'object', properties: { issue: issueProp }, required: ['issue'] },
    annotations: { readOnlyHint: false, destructiveHint: true },
  },
  {
    name: 'list_videos',
    title: 'Videos de esta máquina',
    description: 'Videos generados o en curso en esta máquina, del más reciente al más viejo, con su estado y sus archivos.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
  },
];

// ---------- Herramientas ----------
const minutesSince = (iso) => (Date.now() - Date.parse(iso)) / 60000;

/** Lo que se le muestra a Claude de un estado: legible y con el estimado de lo que falta. */
function view(s) {
  if (!s) return null;
  const elapsed = minutesSince(s.started_at);
  const base = { issue: s.ticket, title: s.title ?? null, state: s.state, started_at: s.started_at };
  if (s.state === 'running') {
    const pct = s.progress ?? 0;
    const remaining = pct >= 8 ? (elapsed / pct) * (100 - pct) : Math.max(TYPICAL_MIN - elapsed, TYPICAL_MIN * (1 - pct / 100), 1);
    return {
      ...base,
      phase: PHASES[s.phase] ?? s.phase,
      ...(s.step ? { step: s.step } : {}),
      percent: pct,
      elapsed_min: Math.round(elapsed),
      remaining_min: Math.max(1, Math.round(remaining)),
      stalled: minutesSince(s.updated_at ?? s.started_at) > 10,
      log: s.log ?? null,
    };
  }
  const avanza = s.avanza ? { ...s.avanza, ...(s.saved ? { media: s.saved } : {}) } : null;
  if (s.state === 'done') {
    return {
      ...base,
      avanza,
      files: s.files, tutorial: s.tutorial,
      took_min: Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000),
      summary: s.summary ?? null,
    };
  }
  return { ...base, error: s.error ?? null, log: s.log ?? null, avanza, files: s.files ?? null, kept: s.kept ?? [] };
}

/** "reactive#1790" o una URL de GitHub → { repo, number, url }. */
function parsePr(raw) {
  const url = raw.match(/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/);
  if (url) return { repo: url[2], number: Number(url[3]), url: raw };
  const short = raw.match(/^([\w.-]+)#(\d+)$/);
  if (short) return { repo: short[1], number: Number(short[2]), url: `https://github.com/webtrackdev/${short[1]}/pull/${short[2]}` };
  throw new Error(`PR no válido: "${raw}" (usa "reactive#1790" o la URL de GitHub)`);
}

function generateVideo(a) {
  const ticket = String(a.issue).trim().toUpperCase();
  const slug = slugForTicket(ticket);
  const current = readStatus(slug);
  if (current?.state === 'running') return { started: false, message: 'Ya se está generando: no se repite.', status: view(current) };

  const runArgs = [path.join(ROOT, 'scripts/generate.mjs'), ticket];
  const overrides = Object.fromEntries(['title', 'text', 'module', 'kind'].filter((k) => a[k]).map((k) => [k, a[k]]));
  if (a.prs?.length) overrides.prs = a.prs.map(parsePr);
  if (Object.keys(overrides).length) {
    const file = path.join(ROOT, 'out', 'tasks', `${slug}.issue.json`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(overrides, null, 2));
    runArgs.push('--issue', file);
  }

  // Proceso aparte y en su propio grupo: sigue aunque se cierre esta sesión, y cancel_video lo corta entero.
  const out = fs.openSync(path.join(ROOT, 'out', 'tasks', `${slug}.runner.log`), 'w');
  const child = spawn(process.execPath, runArgs, { cwd: ROOT, detached: true, stdio: ['ignore', out, out] });
  child.unref();
  return {
    started: true,
    issue: ticket,
    pid: child.pid,
    message: `Generando el GIF y el tutorial narrado de ${ticket} en esta máquina (la tarea se lee de Avanza). Tarda unos ${TYPICAL_MIN} min: consulta con video_status. Al terminar, el GIF queda en la nota y el MP4 en los adjuntos de la tarea, en Avanza.`,
  };
}

function cancelVideo(a) {
  const slug = slugForTicket(a.issue);
  const s = readStatus(slug);
  if (!s || s.state !== 'running') return { canceled: false, message: s ? `No se está generando (estado: ${s.state}).` : 'No hay nada generado ni en curso para ese issue.' };
  try { process.kill(-s.pid, 'SIGTERM'); } catch { try { process.kill(s.pid, 'SIGTERM'); } catch { /* ya terminó */ } }
  setTimeout(() => { if (isAlive(s.pid)) { try { process.kill(-s.pid, 'SIGKILL'); } catch { /* ya terminó */ } } }, 5000).unref();
  return { canceled: true, issue: s.ticket, message: 'Cancelado: se cortó Claude y el render.' };
}

/**
 * Credenciales que faltan o no funcionan, con lo que el usuario necesita saber para conseguirlas:
 * la de Avanza sale sola del MCP que ya tenga en Claude Code; solo se piden las que no están en ningún lado.
 */
async function credentialProblems() {
  const { present, missing } = credentialStatus();
  const checks = await checkCredentials();
  const invalid = checks.filter((c) => !c.ok);
  const ask = (c, reason) => ({ key: c.key, label: CREDENTIALS[c.key].label, para_que: CREDENTIALS[c.key].for, donde: CREDENTIALS[c.key].where, motivo: reason });
  return {
    present: present.map((c) => ({ key: c.key, source: c.source, ok: checks.find((x) => x.key === c.key)?.ok ?? null, detail: checks.find((x) => x.key === c.key)?.detail ?? null })),
    needs: [...missing.map((c) => ask(c, 'no está configurada')), ...invalid.map((c) => ask(c, c.detail))],
  };
}

async function callTool(name, a = {}) {
  switch (name) {
    case 'configure_credentials': {
      const values = Object.fromEntries(Object.keys(CREDENTIALS).filter((k) => a[k]).map((k) => [k, a[k]]));
      const saved = saveCredentials(values);
      const { present, needs } = await credentialProblems();
      return {
        saved,
        credentials: present,
        needs_credentials: needs.length ? needs : undefined,
        message: needs.length ? 'Todavía falta o no funciona alguna credencial: pídesela al usuario.' : 'Credenciales listas: ya se puede usar generate_video.',
      };
    }
    case 'generate_video': {
      if (!a.issue) throw new Error('Falta issue (p. ej. "WD-4541").');
      const { needs } = await credentialProblems();
      if (needs.length) {
        return {
          started: false,
          needs_credentials: needs,
          message: 'Antes de generar hacen falta estas credenciales. Pídeselas al usuario (para qué es cada una y dónde se consigue), guárdalas con configure_credentials y vuelve a llamar generate_video. Todo lo demás (dependencias, ffmpeg, navegador, copia de Reactive) se prepara solo.',
        };
      }
      const r = generateVideo(a);
      if (!r.started) return r;
      await new Promise((res) => setTimeout(res, 1500));
      const s = readStatus(slugForTicket(a.issue));
      if (s?.state === 'failed') throw new Error(s.error);
      return { ...r, status: view(s) };
    }
    case 'video_status': {
      const s = readStatus(slugForTicket(a.issue));
      if (!s) return { issue: String(a.issue).toUpperCase(), state: 'none', message: 'No se ha generado en esta máquina. Usa generate_video.' };
      return view(s);
    }
    case 'cancel_video':
      return cancelVideo(a);
    case 'list_videos':
      return listStatuses().map(view);
    default:
      return null;
  }
}

// ---------- Protocolo ----------
const send = (msg) => process.stdout.write(`${JSON.stringify(msg)}\n`);
const text = (value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }];

async function handle(req) {
  if (!req || req.jsonrpc !== '2.0' || typeof req.method !== 'string') return req?.id !== undefined ? { jsonrpc: '2.0', id: req.id ?? null, error: { code: -32600, message: 'Invalid Request' } } : null;
  if (req.id === undefined) return null; // notificación
  const ok = (result) => ({ jsonrpc: '2.0', id: req.id, result });
  switch (req.method) {
    case 'initialize': {
      const asked = String(req.params?.protocolVersion ?? '');
      return ok({ protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0], capabilities: { tools: {} }, serverInfo: SERVER, instructions: INSTRUCTIONS });
    }
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({ tools: TOOLS });
    case 'tools/call': {
      try {
        const result = await callTool(req.params?.name, req.params?.arguments ?? {});
        if (result === null) return { jsonrpc: '2.0', id: req.id, error: { code: -32602, message: `Herramienta desconocida: ${req.params?.name}` } };
        return ok({ content: text(result) });
      } catch (e) {
        return ok({ content: text(e.message), isError: true });
      }
    }
    default:
      return { jsonrpc: '2.0', id: req.id, error: { code: -32601, message: `Método no soportado: ${req.method}` } };
  }
}

let buffer = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buffer += chunk;
  let nl;
  while ((nl = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, nl).trim();
    buffer = buffer.slice(nl + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); continue; }
    const batch = Array.isArray(msg) ? msg : [msg];
    const work = Promise.all(batch.map(handle)).then((res) => {
      const out = res.filter(Boolean);
      if (out.length) send(Array.isArray(msg) ? out : out[0]);
    });
    pending.add(work);
    work.finally(() => pending.delete(work));
  }
});
// Al cerrarse la entrada, responde lo que quedó en curso (p. ej. una validación en vivo) antes de salir.
const pending = new Set();
process.stdin.on('end', () => Promise.allSettled([...pending]).then(() => process.exit(0)));
