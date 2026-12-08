// Clip WD-5531: reporte "Uso de Consola por Unidades" (Central de monitoreo › Uso de Consola › Por
// unidades): unidades que generaron al menos una alerta a consola por mes, por consola, por
// organización y en detalle (consoleActiveUnitsReport, reactive#1863). Indicadores con IndicatorCards.
import { useRef, type FC } from 'react';
import { Bell, Check, ChevronDown, ChevronRight, Layers, Monitor, Truck, X } from 'lucide-react';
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
import { KpiCards, type KpiItem } from '../../components/jobshub-kit';
import { cn } from '../../components/console-kit';
import '@webtrack/views/components/PillSelector/PillSelector.css';
import '../../style.css';

const T = {
  clickSearch: 40,
  results: 46,
  clickOrg: 170,
  clickUnits: 258,
  callouts: [350, 366],
  calloutsOut: 434,
  winOut: 440,
  end: { title: 450, subtitle: 466, logo: 478 }
};
const BODY_DURATION = 530;
const fontsReady = waitUntilDone();
const pulse = (f: number, c: number) => kf(f, [c + 1, c + 4, c + 10], [0, 1, 0]);

const count = (frame: number, to: number) => Math.round(kf(frame, [T.results + 4, T.results + 34], [0, to]));

const TABLES: Record<number, { cols: string[]; grid: string; rows: string[][] }> = {
  0: {
    cols: ['Mes', 'Consola', 'Unidades', 'Alertas'],
    grid: '0.8fr 1.6fr 1fr 1fr',
    rows: [
      ['2026-11', 'Consola Central', '128', '8,214'],
      ['2026-11', 'Consola Norte', '41', '2,903'],
      ['2026-11', 'Consola Sur', '25', '1,363']
    ]
  },
  1: {
    cols: ['Mes', 'Organización', 'Unidades (sin repetir)', 'Unidades (suma por consola)', 'Alertas'],
    grid: '0.7fr 1.4fr 1.2fr 1.4fr 0.9fr',
    rows: [
      ['2026-11', 'Transportes Alfa', '121', '127', '8,050'],
      ['2026-11', 'Logística Norte', '65', '67', '4,430']
    ]
  },
  2: {
    cols: ['Mes', 'Consola', 'Unidad', 'Alertas', 'Días con alertas', 'Primera alerta', 'Última alerta'],
    grid: '0.6fr 1.1fr 1fr 0.6fr 0.9fr 1.2fr 1.2fr',
    rows: [
      ['2026-11', 'Consola Central', 'Camión C-118', '214', '19', '2026-11-01 06:12', '2026-11-30 21:40'],
      ['2026-11', 'Consola Central', 'Camión C-215', '187', '22', '2026-11-02 07:05', '2026-11-29 18:22'],
      ['2026-11', 'Consola Norte', 'Furgón F-342', '96', '11', '2026-11-04 09:30', '2026-11-27 16:48'],
      ['2026-11', 'Consola Sur', 'Pickup P-031', '54', '8', '2026-11-08 12:10', '2026-11-26 10:02']
    ]
  }
};

const ReportTable: FC<{ tab: number; p: number }> = ({ tab, p }) => {
  const t = TABLES[tab];
  return (
    <div className="surface-card" style={{ padding: '6px 0', opacity: p, transform: `translateY(${(1 - p) * 10}px)` }}>
      <div style={{ display: 'grid', gridTemplateColumns: t.grid, padding: '12px 22px', fontSize: 11, fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--muted-foreground)' }}>
        {t.cols.map((c) => (
          <span key={c}>{c}</span>
        ))}
      </div>
      {t.rows.map((r, i) => (
        <div key={i} style={{ display: 'grid', gridTemplateColumns: t.grid, padding: '12px 22px', fontSize: 13, borderTop: '1px solid var(--border)', color: 'var(--foreground)', alignItems: 'center' }}>
          {r.map((v, j) => (
            <span key={j} style={{ fontWeight: j === 1 ? 700 : 500 }}>
              {v}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
};

const Body = () => {
  const frame = useCurrentFrame();
  const ref = useRef<HTMLDivElement>(null);
  const anchors = useAnchors(ref, fontsReady);
  const A = (n: string, dx = 0, dy = 0) => (anchors?.[n] ? { x: anchors[n].cx + dx, y: anchors[n].cy + dy } : { x: 0, y: 0 });

  const res = frame < T.results ? 0 : sp(frame, T.results, SPRING.smooth);
  const tab = frame >= T.clickUnits + 2 ? 2 : frame >= T.clickOrg + 2 ? 1 : 0;
  const tabAt = tab === 2 ? T.clickUnits + 2 : tab === 1 ? T.clickOrg + 2 : T.results + 6;
  const tableIn = frame < tabAt ? 0 : sp(frame, tabAt, SPRING.snappy);

  const items: KpiItem[] = [
    { key: 'units', title: 'Unidades activas', icon: <Truck size={18} />, tone: 'primary', value: count(frame, 186), detail: 'Unidades distintas con al menos una alerta a consola' },
    { key: 'sum', title: 'Suma por consola', icon: <Layers size={18} />, tone: 'info', value: count(frame, 194), detail: '8 unidades alertaron a más de una consola' },
    { key: 'consoles', title: 'Consolas con alertas', icon: <Monitor size={18} />, tone: 'success', value: count(frame, 3), detail: 'En 2 organizaciones' },
    { key: 'alerts', title: 'Alertas', icon: <Bell size={18} />, tone: 'warning', value: count(frame, 12480).toLocaleString('en-US'), detail: '67.1 alertas por unidad en promedio' }
  ];

  const cursor: Waypoint[] | null = anchors && [
    { f: T.clickSearch - 26, ...A('search', -90, 90) },
    { f: T.clickSearch, ...A('search'), click: true },
    { f: T.clickOrg, ...A('pill1'), click: true },
    { f: T.clickUnits, ...A('pill2'), click: true },
    { f: T.clickUnits + 30, ...A('pill2', 120, 140) }
  ];

  const kpis = uiToStage(720, 330);
  const table = uiToStage(720, 470);
  const cam: CamKey[] = [
    { f: 0, fx: 960, fy: 540, z: 1, rx: 0, ry: 0 },
    { f: 22, fx: 960, fy: 540, z: 1.05 },
    { f: 60, fx: kpis.x, fy: kpis.y, z: 1.18 },
    { f: 140, fx: kpis.x, fy: kpis.y, z: 1.18 },
    { f: 166, fx: table.x, fy: table.y, z: 1.22 },
    { f: 334, fx: table.x, fy: table.y, z: 1.22, rx: 0, ry: 0 },
    { f: 368, fx: 1300, fy: 560, z: 0.88, rx: 4, ry: -12 },
    { f: 440, fx: 1320, fy: 560, z: 0.9, rx: 4, ry: -12 }
  ];

  return (
    <AbsoluteFill style={{ fontFamily, background: BRAND.bg }}>
      <Backdrop />
      <AbsoluteFill style={{ visibility: frame < T.winOut + 26 ? 'visible' : 'hidden' }}>
        <Camera keys={cam}>
          <AppWindow style={{ ...windowMotion(frame, 0, T.winOut), background: 'var(--background)' }}>
            <div ref={ref} style={{ position: 'absolute', inset: 0, padding: '26px 32px' }}>
              <div className="page-header">
                <nav className="page-breadcrumb">
                  <span>General</span>
                  <ChevronRight />
                  <span>Uso de Consola</span>
                  <ChevronRight />
                  <span data-slot="breadcrumb-page">Por unidades</span>
                </nav>
                <h1 className="page-title">Uso de Consola por Unidades</h1>
                <p className="page-subtitle" style={{ fontSize: 13, color: 'var(--muted-foreground)', marginTop: 4 }}>
                  Unidades que generaron al menos una alerta hacia una consola, por mes. Los días se cuentan en hora UTC.
                </p>
              </div>
              <div className="surface-card mb-4 flex items-center justify-between" style={{ height: 50, padding: '0 18px', marginTop: 14 }}>
                <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--heading-foreground)' }}>Filtros</span>
                <div className="flex items-center gap-3">
                  <span style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>Noviembre 2026</span>
                  <button type="button" data-anchor="search" className="inline-flex h-8 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground" style={{ transform: `scale(${1 - pulse(frame, T.clickSearch) * 0.07})` }}>
                    Buscar
                  </button>
                  <ChevronDown size={18} color="var(--muted-foreground)" />
                </div>
              </div>
              <div className="flex flex-col gap-[var(--app-block-gap)]" style={{ opacity: res, transform: `translateY(${(1 - res) * 16}px)` }}>
                <KpiCards items={items} />
                <div className="pill-selector pill-selector--md">
                  {['Por consola', 'Por organización', 'Detalle de unidades'].map((l, i) => (
                    <button key={l} type="button" data-anchor={`pill${i}`} className={cn('pill-selector__btn', tab === i && 'pill-selector__btn--active')}>
                      {l}
                    </button>
                  ))}
                </div>
                <ReportTable tab={tab} p={tableIn} />
              </div>
            </div>
            {cursor && <Cursor path={cursor} hideAt={T.clickUnits + 36} scale={0.85} />}
          </AppWindow>
          <Callout at={T.callouts[0]} out={T.calloutsOut} x={1690} y={330} tint={BRAND.danger} icon={<X size={28} strokeWidth={3} />} title="Antes" body="No se medía cuántas unidades generaban alertas a consola cada mes." />
          <Callout at={T.callouts[1]} out={T.calloutsOut + 3} x={1720} y={560} tint={BRAND.success} icon={<Check size={28} strokeWidth={3} />} title="Ahora" body="Unidades activas por mes, por consola y por organización, listas para el cobro." />
        </Camera>
      </AbsoluteFill>

      <Caption at={50} out={160} text="Unidades activas del mes" />
      <Caption at={166} out={250} text="Por consola y por organización" />
      <Caption at={256} out={340} text="Y el detalle de cada unidad" />

      {frame >= T.winOut && <EndCard title="Cada unidad, contada." highlight={['contada']} subtitle="Central de monitoreo · Uso de Consola" fontSize={120} at={T.end} />}
    </AbsoluteFill>
  );
};

const SHIFT = launchIntroLength(0) - 8;
export const DURATION = BODY_DURATION + SHIFT;

export const ConsolaUnidadesActivas = () => (
  <AbsoluteFill style={{ background: BRAND.bg }}>
    <Backdrop />
    <Sequence from={SHIFT}>
      <Body />
    </Sequence>
    <LaunchIntro title="Unidades activas" badge="NUEVO" icon={<IcoIcon name="BarChart" size={84} />} />
  </AbsoluteFill>
);
