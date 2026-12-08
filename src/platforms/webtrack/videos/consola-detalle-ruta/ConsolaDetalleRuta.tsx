// Clip WD-5529: al abrir una unidad que solo tiene notificaciones (sin caso), el panel de detalle ya
// trae las pestañas Información de Unidad e Información de Ruta y el botón de ruta, igual que un caso
// (SlidingPaneUnitNotificationInformation, CaseUnitInformationTab, CaseRouteInformationTab; reactive#1875).
// El mapa es la ilustración vectorial de los otros videos y las pestañas de dockview van simplificadas.
import { useRef, type FC, type ReactNode } from 'react';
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
import { roundedPath, type Pt } from '../../../../core/geo';
import { EndCard } from '../../../../core/templates/EndCard';
import { LaunchIntro, launchIntroLength } from '../../../../core/templates/LaunchIntro';
import { BRAND } from '../../platform';
import { fontFamily, waitUntilDone } from '../../fonts';
import { IcoIcon } from '../../components/IcoIcon';
import { MapBase } from '../../components/MapBase';
import { RouteLine } from '../../components/RouteLine';
import { Pin } from '../../components/Pin';
import { Vehicle } from '../../components/Vehicle';
import { ConsoleColumns, ConsoleHeader, DEMO_UNITS, EV, EventBadge, FiltersBar, ORG_A, ToolBtn, type ConsoleUnit } from '../../components/console-kit';
import '../../style.css';

const T = {
  clickCard: 56,
  paneIn: 58,
  clickUnitTab: 150,
  clickRouteTab: 238,
  mapFocus: 318,
  callouts: [392, 408],
  calloutsOut: 476,
  winOut: 482,
  end: { title: 492, subtitle: 508, logo: 520 }
};
const BODY_DURATION = 572;
const fontsReady = waitUntilDone();
const pulse = (f: number, c: number) => kf(f, [c + 1, c + 4, c + 10], [0, 1, 0]);

const ROUTE_NAME = 'Bodega Central → Escuintla';
const C215: ConsoleUnit = { unitId: 10, unitName: 'Camión C-215', organizationName: ORG_A, alerts: [{ ...EV.velocidad, count: 2 }], date: '2026-12-08 09:02:18', route: ROUTE_NAME, unread: true };
const UNITS = [C215, ...DEMO_UNITS.slice(0, 4)];

// Mapa: ruta ficticia sobre la ilustración vectorial.
const PTS: Pt[] = [
  [120, 600],
  [120, 470],
  [260, 380],
  [380, 380],
  [470, 300],
  [470, 230],
  [600, 120]
];
const ROUTE_D = roundedPath(PTS, 34);
const MAP_W = 640;
const MAP_H = 690;
const AVENUES = [
  { d: ROUTE_D, width: 15 },
  { d: 'M -40 250 C 200 230, 420 320, 700 280', width: 12 },
  { d: 'M 380 -40 C 390 240, 300 480, 420 760', width: 11 },
  { d: 'M 40 760 C 120 560, 20 360, 140 -40', width: 10 }
];
const LABELS = [
  { x: 60, y: 650, text: 'BODEGA CENTRAL', size: 12, weight: 800 },
  { x: 520, y: 90, text: 'ESCUINTLA', size: 12, weight: 800 },
  { x: 230, y: 270, text: 'CA-9', size: 11 }
];

/* ------------------------------------------------------------ Panel */
const Row: FC<{ icon: string; label: string; children: ReactNode }> = ({ icon, label, children }) => (
  <div style={{ marginTop: 14 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -4, fontSize: 14, fontWeight: 600, color: 'var(--label-foreground)' }}>
      <IcoIcon name={icon} size={15} color="var(--primary)" />
      {label}
    </div>
    <div style={{ marginTop: 4, fontSize: 14, fontWeight: 500, color: 'var(--foreground)' }}>{children}</div>
  </div>
);
const Hr = () => <div style={{ height: 1, background: 'var(--border)', marginTop: 16 }} />;

const UnitInfo: FC = () => (
  <div>
    <Row icon="MapPin" label="Ubicación">
      Km 18.5 Carretera al Pacífico
    </Row>
    <Hr />
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
      <Row icon="Crosshair" label="Latitud">
        14.512386
      </Row>
      <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: 16 }}>
        <Row icon="Crosshair" label="Longitud">
          -90.611452
        </Row>
      </div>
    </div>
    <Hr />
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
      <Row icon="Activity" label="Estado">
        <span className="inline-flex w-fit items-center rounded-full border border-success-tint-border bg-success-tint px-2 py-0.5 text-(length:--text-badge) [font-weight:var(--text-badge--font-weight)] text-success-ink">En Línea</span>
      </Row>
      <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: 16 }}>
        <Row icon="Target" label="Último Evento">
          Velocidad
        </Row>
      </div>
    </div>
    <Hr />
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
      <Row icon="Calendar" label="Fecha GPS">
        2026-12-08 09:02:18
      </Row>
      <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: 16 }}>
        <Row icon="Speedometer" label="Velocidad">
          92 km/h
        </Row>
      </div>
    </div>
  </div>
);

const RouteInfo: FC<{ progress: number }> = ({ progress }) => (
  <div>
    <Row icon="Route" label="Nombre de la Ruta">
      {ROUTE_NAME}
    </Row>
    <Hr />
    <Row icon="Percent" label="Progreso">
      <div className="relative w-full overflow-hidden rounded-full bg-primary/20" style={{ height: 16, marginTop: 4 }}>
        <div className="flex h-full items-center justify-center bg-info text-xs font-medium text-white" style={{ width: `${progress}%` }}>
          {Math.round(progress)}%
        </div>
      </div>
    </Row>
    <Hr />
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
      <Row icon="Activity" label="Estado">
        <span data-slot="status-badge" className="status-badge status-badge--success">
          <span className="status-dot" />
          Activa
        </span>
      </Row>
      <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: 16 }}>
        <Row icon="MapPin" label="Ubicación Actual">
          Km 18.5 Carretera al Pacífico
        </Row>
      </div>
    </div>
    <Hr />
    <Row icon="Calendar" label="Fecha de Inicio">
      2026-12-08 07:45:00
    </Row>
  </div>
);

const NotificationsTable: FC = () => (
  <div style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden', fontSize: 13 }}>
    <div style={{ display: 'grid', gridTemplateColumns: '0.5fr 1.3fr 1.1fr 1.6fr', padding: '10px 14px', background: 'var(--muted)', fontWeight: 700, color: 'var(--label-foreground)' }}>
      <span>ID</span>
      <span>Fecha GPS</span>
      <span>Evento</span>
      <span>Ubicación de la Notificación</span>
    </div>
    {[
      ['88412', '2026-12-08 09:02:18', 'Km 18.5 Carretera al Pacífico'],
      ['88397', '2026-12-08 08:58:40', 'Km 15 Carretera al Pacífico']
    ].map((r) => (
      <div key={r[0]} style={{ display: 'grid', gridTemplateColumns: '0.5fr 1.3fr 1.1fr 1.6fr', alignItems: 'center', padding: '11px 14px', borderTop: '1px solid var(--border)', color: 'var(--foreground)' }}>
        <span>{r[0]}</span>
        <span>{r[1]}</span>
        <span>
          <EventBadge e={EV.velocidad} />
        </span>
        <span>{r[2]}</span>
      </div>
    ))}
  </div>
);

const TABS = ['Notificaciones', 'Información de Unidad', 'Información de Ruta'];

const DetailPane: FC<{ p: number; tab: number; progress: number; frame: number; carT: number }> = ({ p, tab, progress, frame, carT }) => (
  <>
    <div style={{ position: 'absolute', inset: 0, background: 'rgba(15,23,40,.35)', opacity: p }} />
    <div
      style={{
        position: 'absolute',
        right: 0,
        top: 0,
        width: 1340,
        height: 810,
        background: 'var(--card)',
        boxShadow: '-24px 0 60px -20px rgba(15,23,40,.35)',
        transform: `translateX(${(1 - p) * 1360}px)`,
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      <div style={{ height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ fontSize: 18, fontWeight: 800, color: 'var(--heading-foreground)' }}>Camión C-215</span>
          <span data-anchor="routeBtn">
            <ToolBtn icon="Map" variant="soft-info" />
          </span>
        </div>
        <X size={18} style={{ color: 'var(--muted-foreground)' }} />
      </div>
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: `${MAP_W}px 1fr`, minHeight: 0 }}>
        <div style={{ borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ padding: '8px 16px', background: 'var(--muted)', borderBottom: '1px solid var(--border)', fontWeight: 700, fontSize: 14, color: 'var(--heading-foreground)' }}>Mapa</div>
          <div data-anchor="map" style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
            <MapBase width={MAP_W} height={MAP_H} avenues={AVENUES} labels={LABELS} seed={7} />
            <svg width={MAP_W} height={MAP_H} style={{ position: 'absolute', inset: 0 }}>
              <RouteLine d={ROUTE_D} progress={1} color={BRAND.primary} width={7} flowFrame={frame} />
            </svg>
            <Pin x={PTS[0][0]} y={PTS[0][1]} color={BRAND.success} scale={1}>
              <span style={{ width: 8, height: 8, borderRadius: 9, background: '#fff', display: 'block' }} />
            </Pin>
            <Pin x={PTS[PTS.length - 1][0]} y={PTS[PTS.length - 1][1]} color={BRAND.danger} scale={1}>
              <span style={{ width: 8, height: 8, borderRadius: 9, background: '#fff', display: 'block' }} />
            </Pin>
            <Vehicle d={ROUTE_D} t={carT} color={BRAND.primary} frame={frame} />
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ display: 'flex', height: 38, background: 'var(--muted)', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
            {TABS.map((t, i) => (
              <div
                key={t}
                data-anchor={`tab${i}`}
                style={{
                  padding: '0 18px',
                  display: 'flex',
                  alignItems: 'center',
                  fontSize: 13,
                  fontWeight: 600,
                  background: tab === i ? 'var(--card)' : 'transparent',
                  color: tab === i ? 'var(--heading-foreground)' : 'var(--muted-foreground)',
                  borderTop: tab === i ? '2px solid var(--primary)' : '2px solid transparent',
                  borderRight: '1px solid var(--border)'
                }}
              >
                {t}
              </div>
            ))}
          </div>
          <div style={{ padding: '16px 24px', flex: 1, overflow: 'hidden' }}>
            {tab === 0 && <NotificationsTable />}
            {tab === 1 && <UnitInfo />}
            {tab === 2 && <RouteInfo progress={progress} />}
          </div>
        </div>
      </div>
    </div>
  </>
);

const Body = () => {
  const frame = useCurrentFrame();
  const ref = useRef<HTMLDivElement>(null);
  const anchors = useAnchors(ref, fontsReady);
  const A = (n: string, dx = 0, dy = 0) => (anchors?.[n] ? { x: anchors[n].cx + dx, y: anchors[n].cy + dy } : { x: 0, y: 0 });

  const pane = frame < T.paneIn ? 0 : sp(frame, T.paneIn, SPRING.smooth);
  const tab = frame >= T.clickRouteTab + 2 ? 2 : frame >= T.clickUnitTab + 2 ? 1 : 0;
  const progress = kf(frame, [T.clickRouteTab + 6, T.clickRouteTab + 30], [0, 64]);
  const carT = kf(frame, [0, BODY_DURATION], [0.5, 0.72]);

  const cursor: Waypoint[] | null = anchors && [
    { f: T.clickCard - 30, ...A('card10', 120, 120) },
    { f: T.clickCard, ...A('card10', -40, -10), click: true },
    { f: T.clickUnitTab, ...A('tab1'), click: true },
    { f: T.clickRouteTab, ...A('tab2'), click: true },
    { f: T.clickRouteTab + 30, ...A('tab2', 40, 220) }
  ];

  const card = uiToStage(360, 300);
  const tabs = uiToStage(1020, 300);
  const map = uiToStage(420, 420);
  const cam: CamKey[] = [
    { f: 0, fx: 960, fy: 540, z: 1, rx: 0, ry: 0 },
    { f: 20, fx: 960, fy: 540, z: 1 },
    { f: 44, fx: card.x, fy: card.y, z: 1.6 },
    { f: 64, fx: card.x, fy: card.y, z: 1.6 },
    { f: 92, fx: 960, fy: 540, z: 1.05 },
    { f: 112, fx: 960, fy: 540, z: 1.05 },
    { f: 136, fx: tabs.x, fy: tabs.y, z: 1.6 },
    { f: 300, fx: tabs.x, fy: tabs.y, z: 1.6 },
    { f: 326, fx: map.x, fy: map.y, z: 1.45 },
    { f: 370, fx: map.x, fy: map.y, z: 1.45, rx: 0, ry: 0 },
    { f: 410, fx: 1300, fy: 560, z: 0.88, rx: 4, ry: -12 },
    { f: 482, fx: 1320, fy: 560, z: 0.9, rx: 4, ry: -12 }
  ];

  return (
    <AbsoluteFill style={{ fontFamily, background: BRAND.bg }}>
      <Backdrop />
      <AbsoluteFill style={{ visibility: frame < T.winOut + 26 ? 'visible' : 'hidden' }}>
        <Camera keys={cam}>
          <AppWindow style={{ ...windowMotion(frame, 0, T.winOut), background: 'var(--background)' }}>
            <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
              <div style={{ position: 'absolute', inset: 0, padding: '22px 28px', display: 'flex', flexDirection: 'column' }}>
                <ConsoleHeader />
                <FiltersBar />
                <ConsoleColumns units={UNITS} anchorPrefix="card" highlight={{ 10: pulse(frame, T.clickCard) }} />
              </div>
              <DetailPane p={pane} tab={tab} progress={progress} frame={frame} carT={carT} />
            </div>
            {cursor && <Cursor path={cursor} hideAt={T.clickRouteTab + 36} scale={0.85} />}
          </AppWindow>
          <Callout at={T.callouts[0]} out={T.calloutsOut} x={1690} y={330} tint={BRAND.danger} icon={<X size={28} strokeWidth={3} />} title="Antes" body="La ruta y la información de la unidad aparecían recién al crear el caso." />
          <Callout at={T.callouts[1]} out={T.calloutsOut + 3} x={1720} y={560} tint={BRAND.success} icon={<Check size={28} strokeWidth={3} />} title="Ahora" body="Desde la notificación ves la unidad y su ruta para decidir si abrir el caso." />
        </Camera>
      </AbsoluteFill>

      <Caption at={30} out={100} text="Abre una unidad con notificaciones" />
      <Caption at={140} out={226} text="Revisa la información de la unidad" />
      <Caption at={230} out={316} text="Y la información de su ruta" />
      <Caption at={320} out={384} text="Con la ruta en el mapa" />

      {frame >= T.winOut && <EndCard title="Todo el contexto, sin abrir el caso." highlight={['contexto']} subtitle="Central de monitoreo · Consola" fontSize={104} at={T.end} />}
    </AbsoluteFill>
  );
};

const SHIFT = launchIntroLength(0) - 8;
export const DURATION = BODY_DURATION + SHIFT;

export const ConsolaDetalleRuta = () => (
  <AbsoluteFill style={{ background: BRAND.bg }}>
    <Backdrop />
    <Sequence from={SHIFT}>
      <Body />
    </Sequence>
    <LaunchIntro title="Ruta y unidad" badge="MEJORA" icon={<IcoIcon name="Route" size={84} />} />
  </AbsoluteFill>
);
