// Clip WD-5527: avisos de geocerca como reglas en Notificaciones › Consola, pestaña "Por Geocerca".
// Una regla por geocerca, disparador, consola y ámbito, sin abrir el panel de cada unidad
// (GeofenceRulesTab + SlidingPaneGeofenceRule, reactive#1875).
import { useRef } from 'react';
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
import { FiltersBar } from '../../components/console-kit';
import { GEOFENCES, GeofenceRulePane, NotificationTabs, NotificationsPageHeader, RulesTable, RulesToolbar, type RuleRow } from '../../components/notifications-kit';
import '../../style.css';

const T = {
  clickTab: 50,
  clickAdd: 100,
  paneIn: 102,
  clickGeo: 150,
  clickGeoOpt: 176,
  clickTrigger: 210,
  clickSave: 256,
  newRow: 266,
  callouts: [352, 368],
  calloutsOut: 436,
  winOut: 442,
  end: { title: 452, subtitle: 468, logo: 480 }
};
const BODY_DURATION = 532;
const fontsReady = waitUntilDone();
const pulse = (f: number, c: number) => kf(f, [c + 1, c + 4, c + 10], [0, 1, 0]);

const ROWS: RuleRow[] = [
  { geofence: 'Bodega Central', trigger: 'Entrar y salir', console: 'Consola Central', scope: 'Por Organización', active: 48, org: 'Transportes Alfa' },
  { geofence: 'CEDI Villa Nueva', trigger: 'Entrar', console: 'Consola Central', scope: 'Por Grupo', active: 17, org: 'Transportes Alfa' }
];
const NEW_ROW: RuleRow = { geofence: 'Planta Norte', trigger: 'Salir', console: 'Consola Central', scope: 'Por Organización', active: 48, org: 'Transportes Alfa' };

const Body = () => {
  const frame = useCurrentFrame();
  const ref = useRef<HTMLDivElement>(null);
  const anchors = useAnchors(ref, fontsReady);
  const A = (n: string, dx = 0, dy = 0) => (anchors?.[n] ? { x: anchors[n].cx + dx, y: anchors[n].cy + dy } : { x: 0, y: 0 });
  const AL = (n: string, dx = 60) => (anchors?.[n] ? { x: anchors[n].x + dx, y: anchors[n].cy } : { x: 0, y: 0 });

  const geoTab = frame >= T.clickTab + 2;
  const pane = frame < T.paneIn ? 0 : Math.min(sp(frame, T.paneIn, SPRING.smooth), 1 - kf(frame, [T.clickSave + 4, T.clickSave + 16], [0, 1]));
  const geoOpen = frame < T.clickGeo + 2 ? 0 : Math.min(sp(frame, T.clickGeo + 2, SPRING.snappy), 1 - kf(frame, [T.clickGeoOpt + 3, T.clickGeoOpt + 9], [0, 1]));
  const rows = frame >= T.newRow ? [NEW_ROW, ...ROWS] : ROWS;
  const newIn = frame >= T.newRow ? sp(frame, T.newRow, SPRING.snappy) : 0;
  const glow = kf(frame, [T.newRow + 4, T.newRow + 14, T.newRow + 60, T.newRow + 74], [0, 1, 1, 0]);

  const cursor: Waypoint[] | null = anchors && [
    { f: T.clickTab - 30, ...A('tab4', -60, 120) },
    { f: T.clickTab, ...A('tab4'), click: true },
    { f: T.clickAdd, ...A('add'), click: true },
    { f: T.clickGeo, ...AL('geofence'), click: true },
    { f: T.clickGeoOpt, ...A('geo-opt-1', -60, 0), click: true },
    { f: T.clickTrigger, ...A('trigger2', -14, 0), click: true },
    { f: T.clickSave, ...A('save'), click: true }
  ];

  const tabs = uiToStage(520, 220);
  const add = uiToStage(1280, 300);
  const form = uiToStage(1040, 290);
  const save = uiToStage(1040, 640);
  const table = uiToStage(720, 400);
  const cam: CamKey[] = [
    { f: 0, fx: 960, fy: 540, z: 1, rx: 0, ry: 0 },
    { f: 20, fx: 960, fy: 540, z: 1 },
    { f: 40, fx: tabs.x, fy: tabs.y, z: 1.7 },
    { f: 62, fx: tabs.x, fy: tabs.y, z: 1.7 },
    { f: 86, fx: add.x, fy: add.y, z: 1.6 },
    { f: 104, fx: add.x, fy: add.y, z: 1.6 },
    { f: 130, fx: form.x, fy: form.y, z: 1.55 },
    { f: 226, fx: form.x, fy: form.y + 60, z: 1.55 },
    { f: 246, fx: save.x, fy: save.y, z: 1.5 },
    { f: 262, fx: save.x, fy: save.y, z: 1.5 },
    { f: 286, fx: table.x, fy: table.y, z: 1.35 },
    { f: 336, fx: table.x, fy: table.y, z: 1.35, rx: 0, ry: 0 },
    { f: 370, fx: 1300, fy: 560, z: 0.88, rx: 4, ry: -12 },
    { f: 442, fx: 1320, fy: 560, z: 0.9, rx: 4, ry: -12 }
  ];

  return (
    <AbsoluteFill style={{ fontFamily, background: BRAND.bg }}>
      <Backdrop />
      <AbsoluteFill style={{ visibility: frame < T.winOut + 26 ? 'visible' : 'hidden' }}>
        <Camera keys={cam}>
          <AppWindow style={{ ...windowMotion(frame, 0, T.winOut), background: 'var(--background)' }}>
            <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
              <div style={{ position: 'absolute', inset: 0, padding: '26px 32px' }}>
                <NotificationsPageHeader />
                <div style={{ marginTop: 16 }}>
                  <FiltersBar />
                </div>
                <NotificationTabs active={geoTab ? 4 : 1} anchorPrefix="tab" />
                <div style={{ visibility: geoTab ? 'visible' : 'hidden' }}>
                  <RulesToolbar addAnchor="add" addPress={pulse(frame, T.clickAdd)} />
                  <RulesTable
                    rows={rows}
                    rowStyle={(i) =>
                      i === 0 && frame >= T.newRow
                        ? { opacity: newIn, background: `color-mix(in srgb, var(--success) ${14 * glow}%, transparent)` }
                        : {}
                    }
                  />
                </div>
              </div>
              <GeofenceRulePane
                s={{
                  p: pane,
                  geofence: frame >= T.clickGeoOpt + 3 ? 'Planta Norte' : '',
                  geofenceOpen: geoOpen,
                  geofenceHover: frame >= T.clickGeoOpt - 10 && frame < T.clickGeoOpt + 4 ? GEOFENCES.indexOf('Planta Norte') : null,
                  trigger: frame >= T.clickTrigger + 2 ? 2 : 3,
                  console: 'Consola Central',
                  scope: 'O',
                  notice: false,
                  savePress: pulse(frame, T.clickSave)
                }}
              />
            </div>
            {cursor && <Cursor path={cursor} hideAt={T.clickSave + 14} scale={0.85} />}
          </AppWindow>
          <Callout at={T.callouts[0]} out={T.calloutsOut} x={1690} y={330} tint={BRAND.danger} icon={<X size={28} strokeWidth={3} />} title="Antes" body="Un panel por cada unidad y geocerca; las unidades nuevas no heredaban los avisos." />
          <Callout at={T.callouts[1]} out={T.calloutsOut + 3} x={1720} y={560} tint={BRAND.success} icon={<Check size={28} strokeWidth={3} />} title="Ahora" body="Una regla por geocerca para la organización, un grupo o una lista de unidades." />
        </Camera>
      </AbsoluteFill>

      <Caption at={30} out={96} text="Nueva pestaña Por Geocerca" />
      <Caption at={104} out={196} text="Elige la geocerca y cuándo avisar" />
      <Caption at={200} out={256} text="Aplica a toda la organización" />
      <Caption at={262} out={344} text="Una sola regla cubre todas sus unidades" />

      {frame >= T.winOut && <EndCard title="Una regla, todas las unidades." highlight={['regla']} subtitle="Notificaciones · Consola" fontSize={112} at={T.end} />}
    </AbsoluteFill>
  );
};

const SHIFT = launchIntroLength(0) - 8;
export const DURATION = BODY_DURATION + SHIFT;

export const ConsolaReglasGeocerca = () => (
  <AbsoluteFill style={{ background: BRAND.bg }}>
    <Backdrop />
    <Sequence from={SHIFT}>
      <Body />
    </Sequence>
    <LaunchIntro title="Avisos por geocerca" badge="NUEVO" icon={<IcoIcon name="Geofences" size={84} />} />
  </AbsoluteFill>
);
