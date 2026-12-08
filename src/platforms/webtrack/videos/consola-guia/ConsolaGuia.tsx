// Guía de uso de las novedades de la Consola (WD-5534): un capítulo por mejora con el flujo completo
// en la pantalla real. Reutiliza las escenas de los clips (con sus subtítulos de pasos, sin sus
// tarjetas Antes/Ahora ni su entrada y cierre) y las narra con guion propio (narracion.md, generado
// desde guia.json con scripts/guia-narracion.mjs). Capítulos para YouTube en capitulos.txt.
import type { FC } from 'react';
import { BookOpen } from 'lucide-react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { EASE, SPRING, kf, sp } from '../../../../core/anim';
import { Backdrop } from '../../../../core/Backdrop';
import { KineticText } from '../../../../core/KineticText';
import { EndCard } from '../../../../core/templates/EndCard';
import { Hook } from '../../../../core/templates/Hook';
import { BRAND } from '../../platform';
import { fontFamily } from '../../fonts';
import { ConsolaToasts } from '../consola-toasts/ConsolaToasts';
import { ConsolaDetalleRuta } from '../consola-detalle-ruta/ConsolaDetalleRuta';
import { ConsolaRevisionTecnica } from '../consola-revision-tecnica/ConsolaRevisionTecnica';
import { ConsolaNavegador } from '../consola-navegador/ConsolaNavegador';
import { ConsolaReglasGeocerca } from '../consola-reglas-geocerca/ConsolaReglasGeocerca';
import { ConsolaInterruptor } from '../consola-interruptor/ConsolaInterruptor';
import { ConsolaSonidos } from '../consola-sonidos/ConsolaSonidos';
import { ConsolaLicencias } from '../consola-licencias/ConsolaLicencias';
import { ConsolaUnidadesActivas } from '../consola-unidades-activas/ConsolaUnidadesActivas';
import { GUIA, buildTimeline, type GuideChapter, type GuideClip } from './timeline';
import '../../style.css';

const CLIPS: Record<string, FC> = {
  reglas: ConsolaReglasGeocerca,
  interruptor: ConsolaInterruptor,
  sonidos: ConsolaSonidos,
  toasts: ConsolaToasts,
  navegador: ConsolaNavegador,
  detalle: ConsolaDetalleRuta,
  licencias: ConsolaLicencias,
  unidades: ConsolaUnidadesActivas,
  revision: ConsolaRevisionTecnica
};

const TL = buildTimeline();
export const DURATION = TL.duration;
const fadeIn = (frame: number) => kf(frame, [0, GUIA.xf], [0, 1]);

const ClipWindow: FC<{ clip: GuideClip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const C = CLIPS[clip.id];
  return (
    <AbsoluteFill style={{ opacity: fadeIn(frame) }}>
      <Sequence from={-clip.from} layout="none">
        <C />
      </Sequence>
    </AbsoluteFill>
  );
};

const ChapterCard: FC<{ ch: GuideChapter; n: number }> = ({ ch, n }) => {
  const frame = useCurrentFrame();
  const k = sp(frame, 2, SPRING.snappy);
  const sub = sp(frame, 16, SPRING.smooth);
  const out = kf(frame, [GUIA.card - 6, GUIA.card + GUIA.xf], [0, 1], EASE.in);
  return (
    <AbsoluteFill style={{ opacity: fadeIn(frame) }}>
      <Backdrop />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: 1 - out }}>
        <div style={{ fontFamily, fontSize: 34, fontWeight: 800, letterSpacing: '0.2em', color: BRAND.primary, opacity: k, transform: `translateY(${(1 - k) * 20}px)`, marginBottom: 22 }}>
          CAPÍTULO {n}
        </div>
        <KineticText text={ch.title} start={4} highlight={[ch.title.split(' ').slice(-1)[0]]} style={{ fontFamily, fontSize: 124, justifyContent: 'center', textAlign: 'center', maxWidth: 1500 }} />
        <div style={{ fontFamily, fontSize: 40, fontWeight: 600, color: BRAND.muted, marginTop: 26, opacity: sub, transform: `translateY(${(1 - sub) * 16}px)` }}>{ch.sub}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Indicador del capítulo en la esquina mientras corren sus escenas. */
const ChapterTag: FC = () => {
  const frame = useCurrentFrame();
  const current = TL.items.filter((it) => it.kind === 'clip' && frame >= it.at && frame < it.at + it.len).pop();
  if (!current || current.kind !== 'clip') return null;
  return (
    <div
      style={{
        position: 'absolute',
        top: 36,
        left: 40,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 20px 10px 14px',
        borderRadius: 999,
        background: 'rgba(15,23,40,.82)',
        color: '#fff',
        fontFamily,
        fontSize: 22,
        fontWeight: 700,
        zIndex: 80
      }}
    >
      <span style={{ display: 'grid', placeItems: 'center', width: 30, height: 30, borderRadius: 99, background: BRAND.primary, fontSize: 16 }}>{current.n}</span>
      {current.ch.title}
    </div>
  );
};

export const ConsolaGuia = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: BRAND.bg, fontFamily }}>
      <Backdrop />
      {frame < GUIA.intro + 4 && (
        <Hook
          tag="TUTORIAL · Consola"
          tagIcon={<BookOpen size={28} />}
          lines={['Novedades de', 'la Consola']}
          highlight={['Consola']}
          at={{ tag: 6, line1: 14, line2: 30, out: GUIA.intro - 14 }}
        />
      )}
      {TL.items.map((it, i) => (
        <Sequence key={i} from={it.at} durationInFrames={it.len}>
          {it.kind === 'card' ? <ChapterCard ch={it.ch} n={it.n} /> : <ClipWindow clip={it.clip} />}
        </Sequence>
      ))}
      <ChapterTag />
      {frame >= TL.endAt - 2 && (
        <Sequence from={TL.endAt}>
          <AbsoluteFill>
            <Backdrop />
            <EndCard title="La Consola, renovada." highlight={['renovada']} subtitle="Central de monitoreo · Guía de uso" fontSize={140} at={{ title: 6, subtitle: 22, logo: 34 }} />
          </AbsoluteFill>
        </Sequence>
      )}
    </AbsoluteFill>
  );
};
