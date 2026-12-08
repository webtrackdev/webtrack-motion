// Promocional de las novedades de la Consola (WD-5534), en 16:9 y 9:16. Reutiliza las escenas de los
// clips de cada mejora (sin sus subtítulos ni tarjetas) y las agrupa en cinco mensajes con rótulos:
// más contexto, menos ruido, avisos con la pestaña oculta, configuración por organización y control
// de licencias. Sin voz: lleva música (scripts/narrate.mjs mux --no-voice).
import type { FC } from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { EASE, SPRING, kf, sp } from '../../../../core/anim';
import { Backdrop } from '../../../../core/Backdrop';
import { Caption } from '../../../../core/Caption';
import { KineticText } from '../../../../core/KineticText';
import { HideOverlays, StageSize } from '../../../../core/overlays';
import { EndCard } from '../../../../core/templates/EndCard';
import { LaunchIntro, launchIntroLength } from '../../../../core/templates/LaunchIntro';
import { BRAND } from '../../platform';
import { fontFamily } from '../../fonts';
import { IcoIcon } from '../../components/IcoIcon';
import { ConsolaToasts } from '../consola-toasts/ConsolaToasts';
import { ConsolaDetalleRuta } from '../consola-detalle-ruta/ConsolaDetalleRuta';
import { ConsolaRevisionTecnica } from '../consola-revision-tecnica/ConsolaRevisionTecnica';
import { ConsolaNavegador } from '../consola-navegador/ConsolaNavegador';
import { ConsolaReglasGeocerca } from '../consola-reglas-geocerca/ConsolaReglasGeocerca';
import { ConsolaSonidos } from '../consola-sonidos/ConsolaSonidos';
import { ConsolaLicencias } from '../consola-licencias/ConsolaLicencias';
import { ConsolaUnidadesActivas } from '../consola-unidades-activas/ConsolaUnidadesActivas';
import '../../style.css';

type Clip = { C: FC; from: number; len: number };
type Chapter = { kicker: string; title: string; highlight: string; clips: Clip[] };

// `from` y `len` en frames de cada clip (entrada incluida): tramos de acción sin entrada ni cierre.
const CHAPTERS: Chapter[] = [
  {
    kicker: '01',
    title: 'Más contexto en cada alerta',
    highlight: 'contexto',
    clips: [
      { C: ConsolaToasts, from: 91, len: 150 },
      { C: ConsolaDetalleRuta, from: 107, len: 240 }
    ]
  },
  {
    kicker: '02',
    title: 'Menos ruido cuando llegan muchas',
    highlight: 'ruido',
    clips: [
      { C: ConsolaToasts, from: 247, len: 104 },
      { C: ConsolaRevisionTecnica, from: 101, len: 210 }
    ]
  },
  {
    kicker: '03',
    title: 'Avisos aunque la pestaña esté oculta',
    highlight: 'oculta',
    clips: [{ C: ConsolaNavegador, from: 301, len: 122 }]
  },
  {
    kicker: '04',
    title: 'Configuración por organización',
    highlight: 'organización',
    clips: [
      { C: ConsolaReglasGeocerca, from: 91, len: 240 },
      { C: ConsolaSonidos, from: 151, len: 100 }
    ]
  },
  {
    kicker: '05',
    title: 'Control de licencias y de uso',
    highlight: 'licencias',
    clips: [
      { C: ConsolaLicencias, from: 77, len: 234 },
      { C: ConsolaUnidadesActivas, from: 91, len: 240 }
    ]
  }
];

const INTRO_WORDS = ['Más contexto.', 'Menos ruido.', 'Siempre al tanto.'];
const INTRO = launchIntroLength(INTRO_WORDS.length);
const CARD = 54;
const XF = 8;
const END = 150;

type Placed = { kind: 'card'; ch: Chapter; at: number; len: number } | { kind: 'clip'; clip: Clip; at: number; len: number; chIdx: number };

const timeline = () => {
  const items: Placed[] = [];
  const chapterSpans: { at: number; end: number; ch: Chapter }[] = [];
  let t = INTRO - 10;
  CHAPTERS.forEach((ch, chIdx) => {
    items.push({ kind: 'card', ch, at: t, len: CARD + XF });
    t += CARD;
    const start = t;
    ch.clips.forEach((clip) => {
      items.push({ kind: 'clip', clip, at: t, len: clip.len + XF, chIdx });
      t += clip.len;
    });
    chapterSpans.push({ at: start, end: t, ch });
  });
  return { items, chapterSpans, endAt: t };
};
const TL = timeline();
export const DURATION = TL.endAt + END;

const fadeIn = (frame: number) => kf(frame, [0, XF], [0, 1]);

/** Un clip de 1920x1080 en su tramo; en vertical se escala y se recorta a lo ancho. */
const ClipWindow: FC<{ clip: Clip; vertical: boolean }> = ({ clip, vertical }) => {
  const frame = useCurrentFrame();
  const { C } = clip;
  const inner = (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, overflow: 'hidden' }}>
      <StageSize.Provider value={{ width: 1920, height: 1080 }}>
        <HideOverlays.Provider value>
          <Sequence from={-clip.from} layout="none">
            <C />
          </Sequence>
        </HideOverlays.Provider>
      </StageSize.Provider>
    </div>
  );
  if (!vertical) return <AbsoluteFill style={{ opacity: fadeIn(frame) }}>{inner}</AbsoluteFill>;
  const s = 0.82;
  return (
    <AbsoluteFill style={{ opacity: fadeIn(frame) }}>
      <div
        style={{
          position: 'absolute',
          left: (1080 - 1920 * s) / 2,
          top: 640,
          width: 1920,
          height: 1080,
          transform: `scale(${s})`,
          transformOrigin: '0 0',
          borderRadius: 40,
          overflow: 'hidden',
          boxShadow: '0 40px 90px -30px rgba(15,23,40,.45)'
        }}
      >
        {inner}
      </div>
    </AbsoluteFill>
  );
};

/** Tarjeta de capítulo: número y mensaje que entra palabra por palabra. */
const ChapterCard: FC<{ ch: Chapter; vertical: boolean }> = ({ ch, vertical }) => {
  const frame = useCurrentFrame();
  const k = sp(frame, 2, SPRING.snappy);
  const out = kf(frame, [CARD - 4, CARD + XF], [0, 1], EASE.in);
  return (
    <AbsoluteFill style={{ opacity: fadeIn(frame) }}>
      <Backdrop />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: vertical ? '0 90px' : '0 200px', opacity: 1 - out }}>
        <div style={{ fontFamily, fontSize: vertical ? 40 : 34, fontWeight: 800, letterSpacing: '0.2em', color: BRAND.primary, opacity: k, transform: `translateY(${(1 - k) * 20}px)`, marginBottom: 24 }}>
          {ch.kicker} · CONSOLA
        </div>
        <KineticText
          text={ch.title}
          start={4}
          highlight={[ch.highlight]}
          style={{ fontFamily, fontSize: vertical ? 104 : 120, justifyContent: 'center', textAlign: 'center', maxWidth: vertical ? 900 : 1500 }}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Rótulo del capítulo arriba en vertical (sobre el clip). */
const VerticalTitle: FC<{ ch: Chapter; at: number; end: number }> = ({ ch, at, end }) => {
  const frame = useCurrentFrame();
  if (frame < at || frame > end + 6) return null;
  const p = sp(frame, at, SPRING.smooth);
  const q = kf(frame, [end - 6, end + 4], [0, 1], EASE.in);
  return (
    <div style={{ position: 'absolute', left: 80, right: 80, top: 250, fontFamily, opacity: p * (1 - q), transform: `translateY(${(1 - p) * 30}px)` }}>
      <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: '0.2em', color: BRAND.primary, marginBottom: 18 }}>{ch.kicker} · CONSOLA</div>
      <div style={{ fontSize: 76, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.08, color: BRAND.ink }}>{ch.title}</div>
    </div>
  );
};

const Promo: FC<{ vertical: boolean }> = ({ vertical }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: BRAND.bg, fontFamily }}>
      <Backdrop />
      {TL.items.map((it, i) => (
        <Sequence key={i} from={it.at} durationInFrames={it.len}>
          {it.kind === 'card' ? <ChapterCard ch={it.ch} vertical={vertical} /> : <ClipWindow clip={it.clip} vertical={vertical} />}
        </Sequence>
      ))}
      {TL.chapterSpans.map((s, i) =>
        vertical ? (
          <VerticalTitle key={i} ch={s.ch} at={s.at} end={s.end} />
        ) : (
          <Caption key={i} at={s.at + 10} out={s.end - 12} text={s.ch.title} />
        )
      )}
      {frame >= TL.endAt - 2 && (
        <Sequence from={TL.endAt}>
          <AbsoluteFill>
            <Backdrop />
            <EndCard title="La Consola, renovada." highlight={['renovada']} subtitle="Central de monitoreo" fontSize={vertical ? 110 : 140} at={{ title: 6, subtitle: 22, logo: 34 }} />
          </AbsoluteFill>
        </Sequence>
      )}
      <LaunchIntro words={INTRO_WORDS} title="Consola renovada" badge="NUEVO" icon={<IcoIcon name="Bell" size={vertical ? 56 : 84} />} textScale={vertical ? 0.46 : 1} />
    </AbsoluteFill>
  );
};

export const ConsolaPromocional = () => <Promo vertical={false} />;
export const ConsolaPromocionalVertical = () => <Promo vertical />;
