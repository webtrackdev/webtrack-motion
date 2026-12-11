// Imágenes de la base de conocimientos (KB) a partir de las réplicas de los videos: la pantalla de la app a 1920×1080, sin
// cámara, tarjetas, subtítulos ni cursor, y encima recuadros rojos con su letra (A, B, C…), estilo de los artículos de
// Plan de Trabajo (PlanTrabajoT05_Img1.png; colores, grosor, radio y letra de kb-rl-voz/captura/kb-anotar.mjs).
//
// Cada recuadro se MIDE en el DOM por sus anclas (`data-anchor`, las mismas que usan los jobs). La imagen FALLA
// (cancelRender) si un ancla no existe, el recuadro o su letra quedan fuera de cuadro, el contenedor lo recorta, otro
// elemento lo tapa, dos recuadros se montan (salvo uno dentro de otro) o la letra cae sobre otro recuadro. Nunca coordenadas a ojo.
//
// Uso (por job): jobs/<job>/kb-img.tsx hace `registerRoot(kbImgRoot([...]))` y jobs/<job>/kb-img.json da la carpeta y el prefijo.
// Se generan con:  node scripts/kb-imagenes.mjs <job>
import { useLayoutEffect, useRef, useState, type FC, type ReactNode } from 'react';
import { AbsoluteFill, Composition, cancelRender, continueRender, delayRender, getInputProps } from 'remotion';
import { UI_H, UI_W } from '../../../core/AppWindow';
import { withBrand } from '../../../core/platform';
import { BRAND } from '../platform';
import { fontFamily, waitUntilDone } from '../fonts';
import '../style.css';

export const KB_W = 1920;
export const KB_H = 1080;
/** La UI de las réplicas mide 1440×810 (UI_W × UI_H); se amplía a 1920×1080 (4/3) como una pantalla completa. */
const S = KB_W / UI_W;

/** Estilo de kb-anotar.mjs. */
const RED = '#E53935';
const LETTER = 34;

export type KbMark = {
  /** Anclas (data-anchor) que abarca el recuadro: su unión. */
  a: string | string[];
  /** Margen del recuadro en px de la imagen (por defecto 6, como kb-anotar); negativo en columnas vecinas.
   *  Con [izq, arriba, der, abajo] cada lado por separado (p. ej. campos apilados cuyo margen inferior va dentro del ancla). */
  pad?: number | [number, number, number, number];
  /** Posición forzada de la letra si la automática tapa algo: dentro | der | abajo | arriba; dentro-der: dentro, arriba a la
   *  derecha (paneles grandes pegados al borde o a otro panel, con su título a la izquierda); izq-abajo: a la izquierda, alineada
   *  con el borde inferior (cuando arriba a la izquierda hay algo que no se debe tapar). */
  letra?: 'dentro' | 'der' | 'abajo' | 'arriba' | 'dentro-der' | 'izq-abajo';
  /** Acepta que su contenedor lo recorte (p. ej. una fila más ancha que la tabla visible): el recuadro abarca lo visible. */
  recorte?: boolean;
  /** Qué explica la letra (solo documentación del job; el texto del artículo va en el SQL). */
  nota?: string;
};
export type KbImage = {
  /** La pantalla en su estado elegido, YA con sus anclas (p. ej. dentro de MeasureCtx.Provider value). Mide UI_W × UI_H. */
  view: ReactNode;
  marks: KbMark[];
  /** Título del paso en el artículo (documentación). */
  titulo?: string;
};

type R = { l: number; t: number; r: number; b: number };
type Placed = { box: R; letter: R; ch: string };
const fontsReady = waitUntilDone();
const inter = (a: R, b: R) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const fmt = (r: R) => `[${[r.l, r.t, r.r, r.b].map(Math.round).join(', ')}]`;

/** Rectángulo visible de un elemento: recortado por los ancestros con overflow distinto de visible (kb-anotar). */
const visibleRect = (e: Element): R => {
  const b = e.getBoundingClientRect();
  let r: R = { l: b.left, t: b.top, r: b.right, b: b.bottom };
  for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
    const st = getComputedStyle(a);
    if (st.overflowX === 'visible' && st.overflowY === 'visible') continue;
    const c = a.getBoundingClientRect();
    r = { l: Math.max(r.l, c.left), t: Math.max(r.t, c.top), r: Math.min(r.r, c.right), b: Math.min(r.b, c.bottom) };
  }
  return r;
};

/** Letra fuera del recuadro, a su izquierda (o a la derecha si no cabe); en recuadros chicos, arriba (kb-anotar). */
const placeLetter = (u: R, box: R, forced?: KbMark['letra']): R => {
  const w = u.r - u.l;
  const h = u.b - u.t;
  const chico = h < 50 && w < 300 && box.t - 36 >= 4;
  let lx = chico ? box.l - 17 : box.l - 40;
  if (lx < 4) lx = box.r + 6;
  if (lx + LETTER > KB_W - 4) lx = Math.max(4, box.l - 17);
  let ly = chico ? box.t - 36 : Math.max(4, box.t);
  if (forced === 'dentro') [lx, ly] = [box.l + 8, box.t + 8];
  if (forced === 'dentro-der') [lx, ly] = [box.r - 8 - LETTER, box.t + 8];
  if (forced === 'der') [lx, ly] = [box.r + 6, u.t + h / 2 - 17];
  if (forced === 'abajo') [lx, ly] = [box.l - 17, box.b + 4];
  if (forced === 'arriba') [lx, ly] = [box.l - 17, box.t - 36];
  if (forced === 'izq-abajo') [lx, ly] = [box.l - 40, box.b - LETTER];
  return { l: lx, t: ly, r: lx + LETTER, b: ly + LETTER };
};

const KbImgFrame: FC<{ img: KbImage; id: string }> = ({ img, id }) => {
  const root = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState<Placed[] | null>(null);
  const [errs, setErrs] = useState<string[]>([]);
  const [handle] = useState(() => delayRender(`Midiendo los recuadros de ${id}`));
  useLayoutEffect(() => {
    fontsReady.then(() =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const host = root.current!;
          const r0 = host.getBoundingClientRect();
          // Escala real del contenedor (por si el navegador lo muestra reducido): todo se pasa a px de la imagen.
          const k = r0.width / KB_W;
          const toImg = (r: R): R => ({ l: (r.l - r0.left) / k, t: (r.t - r0.top) / k, r: (r.r - r0.left) / k, b: (r.b - r0.top) / k });
          const errors: string[] = [];
          const out: Placed[] = [];
          img.marks.forEach((m, i) => {
            const ch = String.fromCharCode(65 + i);
            const names = Array.isArray(m.a) ? m.a : [m.a];
            const rects: R[] = [];
            names.forEach((n) => {
              const els = host.querySelectorAll(`[data-anchor="${CSS.escape(n)}"]`);
              if (!els.length) return errors.push(`${ch}: el ancla "${n}" no existe en la pantalla`);
              if (els.length > 1) return errors.push(`${ch}: el ancla "${n}" aparece ${els.length} veces`);
              const el = els[0];
              const full = el.getBoundingClientRect();
              const vr = visibleRect(el);
              if (vr.r - vr.l < 4 || vr.b - vr.t < 4) return errors.push(`${ch}: "${n}" está oculta o recortada por su contenedor`);
              if (!m.recorte && (vr.r - vr.l < full.width - 2 || vr.b - vr.t < full.height - 2)) errors.push(`${ch}: "${n}" está recortada por su contenedor ${fmt(toImg(vr))} de ${fmt(toImg({ l: full.left, t: full.top, r: full.right, b: full.bottom }))}`);
              // Tapado: el centro debe ser del elemento y al menos una de dos esquinas internas (kb-anotar).
              // Un ancla dentro de una capa con pointer-events: none (p. ej. un modal de la réplica) no la ve
              // elementsFromPoint: se habilita mientras se mide, solo en el ancla y sus ancestros, y se restaura.
              const touched: [HTMLElement, string][] = [];
              for (let a: Element | null = el; a && a !== host; a = a.parentElement)
                if (a instanceof HTMLElement && getComputedStyle(a).pointerEvents === 'none') touched.push([a, a.style.pointerEvents]);
              touched.forEach(([a]) => (a.style.pointerEvents = 'auto'));
              // Las anclas vacías que solo existen para medir (p. ej. columnas superpuestas a la tabla) no tapan nada.
              const overlay = (h: Element) => h.hasAttribute('data-anchor') && !h.childElementCount && !h.textContent?.trim();
              const mine = (x: number, y: number) => {
                for (const h of document.elementsFromPoint(x, y)) {
                  if (el.contains(h) || h.contains(el)) return true;
                  if (!overlay(h)) return false;
                }
                return false;
              };
              const cx = (vr.l + vr.r) / 2;
              const cy = (vr.t + vr.b) / 2;
              const inset = Math.min(8, (vr.r - vr.l) / 4, (vr.b - vr.t) / 4);
              if (!mine(cx, cy) || !(mine(vr.l + inset, vr.t + inset) || mine(vr.r - inset, vr.b - inset))) errors.push(`${ch}: "${n}" está tapada por otro elemento`);
              touched.forEach(([a, v]) => (a.style.pointerEvents = v));
              rects.push(toImg(vr));
            });
            if (rects.length !== names.length) return;
            const u: R = { l: Math.min(...rects.map((r) => r.l)), t: Math.min(...rects.map((r) => r.t)), r: Math.max(...rects.map((r) => r.r)), b: Math.max(...rects.map((r) => r.b)) };
            const [dl, dt, dr, db] = Array.isArray(m.pad) ? m.pad : [m.pad ?? 6, m.pad ?? 6, m.pad ?? 6, m.pad ?? 6];
            const box: R = { l: u.l - dl, t: u.t - dt, r: u.r + dr, b: u.b + db };
            if (box.l < 0 || box.t < 0 || box.r > KB_W || box.b > KB_H) errors.push(`${ch}: el recuadro queda fuera de cuadro ${fmt(box)}`);
            const letter = placeLetter(u, box, m.letra);
            if (letter.l < 0 || letter.t < 0 || letter.r > KB_W || letter.b > KB_H) errors.push(`${ch}: la letra queda fuera de cuadro ${fmt(letter)}`);
            out.push({ box, letter, ch });
          });
          // La letra no puede caer sobre otro recuadro ni sobre otra letra.
          out.forEach((p, i) =>
            out.forEach((q, j) => {
              if (i === j) return;
              // Un recuadro que contiene al de esta letra (p. ej. la tabla entera) sí puede quedar debajo de ella.
              const parent = q.box.l <= p.box.l && q.box.t <= p.box.t && q.box.r >= p.box.r && q.box.b >= p.box.b;
              if (inter(p.letter, q.box) && !parent) errors.push(`${p.ch}: su letra tapa el recuadro ${q.ch}`);
              const child = p.box.l <= q.box.l && p.box.t <= q.box.t && p.box.r >= q.box.r && p.box.b >= q.box.b;
              if (j > i && inter(p.box, q.box) && !parent && !child) errors.push(`${p.ch}: su recuadro se monta sobre el recuadro ${q.ch} (usa pad menor)`);
              if (j > i && inter(p.letter, q.letter)) errors.push(`${p.ch}: su letra choca con la letra ${q.ch}`);
            })
          );
          // Informe en la consola del render (lo lee scripts/kb-imagenes.mjs con --log=verbose).
          console.log(`[kb-img] ${id} ` + JSON.stringify(out.map((p) => ({ ch: p.ch, box: fmt(p.box), letter: fmt(p.letter) }))));
          // Borrador (kb-imagenes.mjs --borrador): dibuja igual, con los errores encima, para revisar; nunca se copia.
          if (errors.length && getInputProps().kbBorrador) setErrs(errors);
          else if (errors.length) {
            cancelRender(new Error(`[kb-img] ${id}:\n  ` + errors.join('\n  ')));
            return;
          }
          setPlaced(out);
          continueRender(handle);
        })
      )
    );
  }, [handle, id, img]);
  return (
    <AbsoluteFill style={{ fontFamily, background: 'var(--background, #fff)' }}>
      <div ref={root} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: UI_W, height: UI_H, transform: `scale(${S})`, transformOrigin: '0 0', overflow: 'hidden' }}>{img.view}</div>
      </div>
      {errs.length > 0 && (
        <div style={{ position: 'absolute', left: 8, bottom: 8, padding: '6px 10px', background: 'rgba(0,0,0,.8)', color: '#fff', font: '600 16px monospace', whiteSpace: 'pre', zIndex: 10 }}>{errs.join('\n')}</div>
      )}
      {placed?.map((p) => (
        <div key={p.ch}>
          <div style={{ position: 'absolute', left: p.box.l, top: p.box.t, width: p.box.r - p.box.l, height: p.box.b - p.box.t, border: `3px solid ${RED}`, borderRadius: 10, boxShadow: '0 0 0 3px rgba(229,57,53,.12)', boxSizing: 'border-box', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', left: p.letter.l, top: p.letter.t, width: LETTER, height: LETTER, borderRadius: '50%', background: RED, color: '#fff', font: '800 18px Arial', display: 'grid', placeItems: 'center', boxShadow: '0 1px 4px rgba(0,0,0,.25)' }}>{p.ch}</div>
        </div>
      ))}
    </AbsoluteFill>
  );
};

/** Root con una composición por imagen: KbImg1, KbImg2… (1 cuadro, 1920×1080). Uso: registerRoot(kbImgRoot([...])). */
export const kbImgRoot = (imgs: KbImage[]) => {
  const comps = imgs.map((img, i) => {
    const id = `KbImg${i + 1}`;
    return { id, C: withBrand(BRAND, () => <KbImgFrame img={img} id={id} />) };
  });
  const Root = () => (
    <>
      {comps.map(({ id, C }) => (
        <Composition key={id} id={id} component={C} durationInFrames={1} fps={30} width={KB_W} height={KB_H} />
      ))}
    </>
  );
  return Root;
};
