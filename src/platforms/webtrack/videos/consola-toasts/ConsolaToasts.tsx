// Clip WD-5532: toasts de alertas con contexto (unidad, ubicación, hora, ruta, pendientes), los
// críticos no se cierran solos y, si llegan muchas a la vez, un solo resumen con "Ver todas" que
// filtra la lista. Réplica de ConsoleAlertToast / ConsoleAlertsSummaryToast (reactive#1875).
import { useRef, type CSSProperties } from 'react';
import { Check, X } from 'lucide-react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { SPRING, kf, sp } from '../../../../core/anim';
import { Backdrop } from '../../../../core/Backdrop';
import { Camera, type CamKey } from '../../../../core/Camera';
import { AppWindow, uiToStage, windowMotion } from '../../../../core/AppWindow';
import { Cursor, type Waypoint } from '../../../../core/Cursor';
import { Callout } from '../../../../core/Callout';
import { Caption } from '../../../../core/Caption';
import { useAnchors } from '../../../../core/anchors';
import { EndCard } from '../../../../core/templates/EndCard';
import { LaunchIntro, launchIntroLength } from '../../../../core/templates/LaunchIntro';
import { BRAND } from '../../platform';
import { fontFamily, waitUntilDone } from '../../fonts';
import { IcoIcon } from '../../components/IcoIcon';
import {
  AlertToast,
  Btn,
  CaseCard,
  ColumnHeader,
  ConsoleHeader,
  EV,
  FiltersBar,
  NotificationCard,
  SummaryToast,
  type ConsoleCase,
  type ConsoleUnit,
  type ToastEntry
} from '../../components/console-kit';
import '../../style.css';

const T = {
  toast1: 40,
  toast2: 118,
  burst: 196,
  clickAll: 284,
  filtered: 288,
  callouts: [372, 388],
  calloutsOut: 456,
  winOut: 462,
  end: { title: 472, subtitle: 488, logo: 500 }
};
const BODY_DURATION = 552;
const fontsReady = waitUntilDone();
const pulse = (f: number, c: number) => kf(f, [c + 1, c + 4, c + 10], [0, 1, 0]);

const ORG_A = 'Transportes Alfa';
const ORG_B = 'Logística Norte';
const ROUTE = 'Bodega Central → Escuintla';

const u = (unitId: number, unitName: string, organizationName: string, alerts: ConsoleUnit['alerts'], date: string, extra: Partial<ConsoleUnit> = {}): ConsoleUnit => ({
  unitId,
  unitName,
  organizationName,
  alerts,
  date,
  ...extra
});

const BASE = [
  u(1, 'Pickup P-031', ORG_A, [EV.saleGeo], '2026-12-08 08:41:12'),
  u(2, 'Camión C-077', ORG_B, [EV.apagado, EV.desconectado], '2026-12-08 08:37:55'),
  u(3, 'Moto M-112', ORG_A, [EV.entraGeo], '2026-12-08 08:30:04'),
  u(4, 'Furgón F-020', ORG_B, [EV.velocidad], '2026-12-08 08:22:47')
];
const C215 = u(10, 'Camión C-215', ORG_A, [{ ...EV.velocidad, count: 2 }], '2026-12-08 09:02:18', { route: ROUTE, unread: true });
const C118 = u(11, 'Camión C-118', ORG_A, [EV.panico], '2026-12-08 09:03:40', { unread: true });
const BURST = [
  u(12, 'Furgón F-342', ORG_B, [EV.sabotaje], '2026-12-08 09:05:02', { unread: true }),
  { ...C118, alerts: [{ ...EV.panico, count: 2 }], date: '2026-12-08 09:05:01' },
  { ...C215, alerts: [{ ...EV.velocidad, count: 3 }], date: '2026-12-08 09:05:01' },
  u(13, 'Pickup P-407', ORG_A, [EV.saleGeo, EV.velocidad], '2026-12-08 09:05:00', { unread: true }),
  u(14, 'Moto M-509', ORG_B, [EV.entraGeo], '2026-12-08 09:04:59', { unread: true })
];
const CASES: ConsoleCase[] = [
  { caseId: 301, caseName: 'Robo reportado C-090', unitName: 'Camión C-090', route: 'Planta Norte → Mixco', alerts: [EV.panico, EV.saleGeo], date: '2026-12-08 08:12:30' },
  { caseId: 298, caseName: 'Desvío de ruta P-019', unitName: 'Pickup P-019', alerts: [EV.saleGeo], date: '2026-12-08 07:58:09' },
  { caseId: 295, caseName: 'Impacto leve F-201', unitName: 'Furgón F-201', alerts: [EV.impacto], date: '2026-12-08 07:40:51' }
];

const TOAST1: ToastEntry = {
  e: EV.velocidad,
  count: 2,
  unitName: 'Camión C-215',
  organizationName: ORG_A,
  location: 'Km 18.5 Carretera al Pacífico',
  speed: '92 km/h',
  date: '2026-12-08 09:02:18',
  route: ROUTE,
  pending: 2
};
const TOAST2: ToastEntry = {
  e: EV.panico,
  critical: true,
  unitName: 'Camión C-118',
  organizationName: ORG_A,
  location: 'Geocerca Bodega Central',
  speed: '0 km/h',
  date: '2026-12-08 09:03:40',
  pending: 1
};

/** Entrada estilo sonner (top-right): baja y aparece. */
const enter = (frame: number, at: number): CSSProperties => {
  const p = frame < at ? 0 : sp(frame, at, SPRING.snappy);
  return { opacity: Math.min(1, p * 1.6), transform: `translateY(${(1 - p) * -36}px)` };
};
const leave = (frame: number, at: number): number => kf(frame, [at, at + 8], [1, 0]);

const Body = () => {
  const frame = useCurrentFrame();
  const ref = useRef<HTMLDivElement>(null);
  const anchors = useAnchors(ref, fontsReady);
  const A = (n: string, dx = 0, dy = 0) => (anchors?.[n] ? { x: anchors[n].cx + dx, y: anchors[n].cy + dy } : { x: 0, y: 0 });

  const filtered = frame >= T.filtered;
  const list: ConsoleUnit[] = filtered
    ? BURST.map((x) => ({ ...x, unread: false }))
    : frame >= T.burst
      ? BURST
      : frame >= T.toast2
        ? [C118, C215, ...BASE.slice(0, 2)]
        : frame >= T.toast1
          ? [C215, ...BASE.slice(0, 3)]
          : BASE;
  const newAt = frame >= T.burst ? T.burst : frame >= T.toast2 ? T.toast2 : T.toast1;
  const cardIn = (i: number): CSSProperties => {
    const isNew = !filtered && frame >= T.toast1 && list[i]?.unread;
    if (!isNew) return {};
    const p = sp(frame, newAt + i * 2, SPRING.snappy);
    return { opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * -14}px)` };
  };

  // Pila de sonner: el más nuevo adelante, el anterior asoma detrás; el resumen los reemplaza.
  const t1Behind = frame >= T.toast2 ? sp(frame, T.toast2, SPRING.snappy) : 0;
  const singles = frame < T.burst + 8 ? leave(frame, T.burst) : 0;
  const summaryOpacity = frame < T.clickAll + 2 ? 1 : leave(frame, T.clickAll + 2);
  const filterBadge = frame < T.filtered ? 0 : sp(frame, T.filtered, SPRING.snappy);

  const cursor: Waypoint[] | null = anchors && [
    { f: T.clickAll - 34, ...A('viewAll', -90, 120) },
    { f: T.clickAll, ...A('viewAll'), click: true }
  ];

  const toastZone = uiToStage(1210, 170);
  const listZone = uiToStage(420, 400);
  const cam: CamKey[] = [
    { f: 0, fx: 960, fy: 540, z: 1, rx: 0, ry: 0 },
    { f: 22, fx: 960, fy: 540, z: 1 },
    { f: 52, fx: toastZone.x, fy: toastZone.y, z: 1.75 },
    { f: 274, fx: toastZone.x, fy: toastZone.y + 30, z: 1.75 },
    { f: 304, fx: listZone.x, fy: listZone.y, z: 1.55 },
    { f: 360, fx: listZone.x, fy: listZone.y, z: 1.55, rx: 0, ry: 0 },
    { f: 392, fx: 1300, fy: 560, z: 0.88, rx: 4, ry: -12 },
    { f: 462, fx: 1320, fy: 560, z: 0.9, rx: 4, ry: -12 }
  ];

  return (
    <AbsoluteFill style={{ fontFamily, background: BRAND.bg }}>
      <Backdrop />
      <AbsoluteFill style={{ visibility: frame < T.winOut + 26 ? 'visible' : 'hidden' }}>
        <Camera keys={cam}>
          <AppWindow style={{ ...windowMotion(frame, 0, T.winOut), background: 'var(--background)' }}>
            <div ref={ref} style={{ position: 'absolute', inset: 0, padding: '22px 28px', display: 'flex', flexDirection: 'column' }}>
              <ConsoleHeader />
              <FiltersBar />
              <div className="mb-2 flex items-center gap-2 text-meta" data-anchor="filterBadge" style={{ height: 32, opacity: filterBadge, marginTop: -6 }}>
                <span className="inline-flex w-fit items-center rounded-full border border-primary-tint-border bg-primary-tint px-2 py-0.5 text-(length:--text-badge) [font-weight:var(--text-badge--font-weight)] text-primary-ink">
                  Mostrando 5 unidades del aviso
                </span>
                <Btn size="sm" variant="ghost">
                  Quitar filtro
                </Btn>
              </div>
              <div className="console-layout" style={{ flexGrow: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0, marginTop: filterBadge > 0 ? 0 : -32 }}>
                <div style={{ borderRight: '1px solid var(--border)', overflow: 'hidden' }}>
                  <ColumnHeader title="Notificaciones entrantes" count={list.length} />
                  <div style={{ padding: '0.5rem' }}>
                    {list.map((x, i) => (
                      <NotificationCard key={x.unitId} u={x} style={cardIn(i)} />
                    ))}
                  </div>
                </div>
                <div style={{ overflow: 'hidden' }}>
                  <ColumnHeader title="Casos abiertos" count={CASES.length} />
                  <div style={{ padding: '0.5rem' }}>
                    {CASES.map((c) => (
                      <CaseCard key={c.caseId} c={c} />
                    ))}
                  </div>
                </div>
              </div>

              {/* Toaster top-right */}
              <div style={{ position: 'absolute', top: 24, right: 24, width: 360 }}>
                <div style={{ position: 'absolute', top: 0, right: 0, ...enter(frame, T.toast1), ...(frame >= T.toast1 ? { opacity: singles } : {}), zIndex: 1 }}>
                  {/* Detrás en la pila de sonner: toma el alto del de adelante y oculta su contenido. */}
                  <div
                    data-anchor="toast1"
                    style={{
                      height: anchors?.toast1 && anchors?.toast2 && t1Behind > 0 ? anchors.toast1.h + (anchors.toast2.h - anchors.toast1.h) * Math.min(1, t1Behind) : undefined,
                      overflow: 'hidden',
                      borderRadius: 'var(--radius-card)',
                      transformOrigin: '50% 100%',
                      transform: `translateY(${t1Behind * 16}px) scale(${1 - t1Behind * 0.05})`
                    }}
                  >
                    <AlertToast t={TOAST1} style={{ height: t1Behind > 0 ? '100%' : undefined }} contentOpacity={1 - Math.min(1, t1Behind * 1.4)} />
                  </div>
                </div>
                <div style={{ position: 'absolute', top: 0, right: 0, ...enter(frame, T.toast2), ...(frame >= T.toast2 ? { opacity: singles } : {}), zIndex: 2 }}>
                  <div data-anchor="toast2">
                    <AlertToast t={TOAST2} />
                  </div>
                </div>
                <div style={{ position: 'absolute', top: 0, right: 0, zIndex: 3, ...(frame < T.burst ? { opacity: 0 } : enter(frame, T.burst)), ...(frame >= T.clickAll + 2 ? { opacity: summaryOpacity } : {}) }}>
                  <SummaryToast
                    critical
                    title="9 alertas nuevas en 5 unidades"
                    rows={[
                      { e: EV.panico, count: 2, label: 'Camión C-118', time: '09:05:01' },
                      { e: EV.sabotaje, label: 'Furgón F-342', time: '09:05:02' },
                      { e: EV.velocidad, count: 3, label: 'Camión C-215', time: '09:05:01' }
                    ]}
                    more={2}
                    viewAllAnchor="viewAll"
                    viewAllPress={pulse(frame, T.clickAll)}
                  />
                </div>
              </div>
            </div>
            {cursor && <Cursor path={cursor} hideAt={T.clickAll + 22} scale={0.85} />}
          </AppWindow>
          <Callout at={T.callouts[0]} out={T.calloutsOut} x={1690} y={330} tint={BRAND.danger} icon={<X size={28} strokeWidth={3} />} title="Antes" body="El aviso solo decía el evento, y con muchas alertas se apilaban y tapaban la pantalla." />
          <Callout at={T.callouts[1]} out={T.calloutsOut + 3} x={1720} y={560} tint={BRAND.success} icon={<Check size={28} strokeWidth={3} />} title="Ahora" body="Unidad, ubicación, hora y ruta en cada aviso; si llegan muchas, un solo resumen." />
        </Camera>
      </AbsoluteFill>

      <Caption at={50} out={114} text="Cada alerta llega con su contexto" />
      <Caption at={126} out={190} text="Las críticas no se cierran solas" />
      <Caption at={204} out={274} text="Si llegan muchas, un solo resumen" />
      <Caption at={286} out={360} text="Ver todas filtra la lista" />

      {frame >= T.winOut && <EndCard title="Menos ruido, más contexto." highlight={['contexto']} subtitle="Central de monitoreo · Consola" fontSize={120} at={T.end} />}
    </AbsoluteFill>
  );
};

const SHIFT = launchIntroLength(0) - 8;
export const DURATION = BODY_DURATION + SHIFT;

export const ConsolaToasts = () => (
  <AbsoluteFill style={{ background: BRAND.bg }}>
    <Backdrop />
    <Sequence from={SHIFT}>
      <Body />
    </Sequence>
    <LaunchIntro title="Alertas agrupadas" badge="NUEVO" icon={<IcoIcon name="Bell" size={84} />} />
  </AbsoluteFill>
);
