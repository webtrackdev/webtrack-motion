// Voz por módulo (voces-kb.json): cada sección de Reactive narra con su propia voz de ElevenLabs.
// El módulo llega como en Versio/Avanza ("Jobs", "Ruta Logística › Monitor", "Logística › Órdenes"…) y se
// completa con modules.json (el menú); gana la ruta más específica que tenga voz.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SEP = ' › ';
const norm = (s) => String(s ?? '').normalize('NFC').replace(/\s*[›>]\s*/g, SEP).replace(/\s+/g, ' ').trim().toLowerCase();

const load = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'voces-kb.json'), 'utf8'));
const menu = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'modules.json'), 'utf8')).modules.map((m) => m.path);

/** Ruta completa del menú para un módulo escrito como en la nota (exacta o por el final, p. ej. "Ruta Logística › Monitor"). */
export function fullPath(module) {
  const m = norm(module);
  if (!m) return null;
  const paths = menu();
  const exact = paths.find((p) => norm(p) === m);
  if (exact) return exact;
  const ends = paths.filter((p) => norm(p).endsWith(SEP + m));
  if (ends.length > 1) return { ambiguous: ends };
  return ends[0] ?? null;
}

/**
 * Voz de un módulo: { name, id, matched } o { error }.
 * Busca primero en 'alias' (temas del KB fuera del menú) y luego sube por la ruta del menú hasta una clave con voz.
 */
export function voiceFor(module) {
  const cfg = load();
  // Cada módulo guarda el ID de ElevenLabs; 'voces' solo da el nombre legible de ese ID.
  const byName = (id, matched) => {
    const name = Object.keys(cfg.voces).find((n) => cfg.voces[n] === id);
    return name ? { name, id, matched } : { error: `voces-kb.json: el ID "${id}" de "${matched}" no está en "voces" (revisa que esté bien copiado)` };
  };
  const m = norm(module);
  if (!m) return { error: 'el video no tiene módulo (usa --modulo="<ruta del menú>" o un archivo modulo.txt en su carpeta)' };
  for (const [k, v] of Object.entries(cfg.alias ?? {})) if (norm(k) === m) return byName(v, k);
  const full = fullPath(module);
  if (full?.ambiguous) return { error: `el módulo "${module}" es ambiguo (${full.ambiguous.join(' | ')}): escribe la ruta completa del menú` };
  const parts = (full ?? module).split(SEP);
  for (let i = parts.length; i > 0; i--) {
    const key = Object.keys(cfg.modulos).find((k) => norm(k) === norm(parts.slice(0, i).join(SEP)));
    if (key === undefined) continue;
    if (cfg.modulos[key]) return byName(cfg.modulos[key], key);
    return { error: `voces-kb.json: "${key}" todavía no tiene voz asignada` };
  }
  return { error: `voces-kb.json: el módulo "${module}"${full ? ` (${full})` : ''} no tiene voz asignada` };
}

/** Modelo de ElevenLabs para un ID de voz (voces-kb.json → modelos) o null para usar el de audio.config.json. */
export function modelFor(id) {
  return load().modelos?.[id] ?? null;
}

/** Guarda el módulo de un video para que narrate.mjs elija su voz aunque lo sintetice otra persona o Claude. */
export function rememberModule(platform, slug, module) {
  if (!module) return;
  const dir = path.join(ROOT, 'out', platform, 'audio', slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'modulo.txt'), `${module}\n`);
}

/** Módulo guardado de un video: <carpeta del video>/modulo.txt o out/<plataforma>/audio/<slug>/modulo.txt. */
export function storedModule(videoDir, platform, slug) {
  for (const f of [path.join(videoDir, 'modulo.txt'), path.join(ROOT, 'out', platform, 'audio', slug, 'modulo.txt')]) {
    if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8').trim() || null;
  }
  return null;
}
