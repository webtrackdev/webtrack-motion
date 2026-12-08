// Clip WD-5526: con el interruptor de notificaciones a consola apagado en la organización, el panel lo
// avisa y, al guardar, el diálogo dice en qué nivel está apagado y deja habilitarlo y continuar
// (ConsoleAlertSwitchNotice + ConsoleAlertSwitchDialog en SlidingPaneGeofenceRule, reactive#1875).
import { useRef } from 'react';
import { Check, CircleCheck, X } from 'lucide-react';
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
import { AlertSwitchDialog, GeofenceRulePane, NotificationTabs, NotificationsPageHeader, RulesTable, RulesToolbar, type RuleRow } from '../../components/notifications-kit';
import '../../style.css';

const T = {
  clickAdd: 44,
  paneIn: 46,
  clickSave: 156,
  dialogIn: 160,
  clickEnable: 238,
  toast: 244,
  newRow: 252,
  callouts: [350, 366],
  calloutsOut: 434,
  winOut: 440,
  end: { title: 450, subtitle: 466, logo: 478 }
};
const BODY_DURATION = 530;
const fontsReady = waitUntilDone();
const pulse = (f: number, c: number) => kf(f, [c + 1, c + 4, c + 10], [0, 1, 0]);

const ROWS: RuleRow[] = [
  { geofence: 'Bodega Central', trigger: 'Entrar y salir', console: 'Consola Central', scope: 'Por Organización', active: 48, org: 'Transportes Alfa' },
  { geofence: 'CEDI Villa Nueva', trigger: 'Entrar', console: 'Consola Central', scope: 'Por Grupo', active: 17, org: 'Transportes Alfa' }
];
const NEW_ROW: RuleRow = { geofence: 'Planta Norte', trigger: 'Entrar y salir', console: 'Consola Central', scope: 'Por Organización', active: 48, org: 'Transportes Alfa' };

const Body = () => {
  const frame = useCurrentFrame();
  const ref = useRef<HTMLDivElement>(null);
  const anchors = useAnchors(ref, fontsReady);
  const A = (n: string, dx = 0, dy = 0) => (anchors?.[n] ? { x: anchors[n].cx + dx, y: anchors[n].cy + dy } : { x: 0, y: 0 });

  const pane = frame < T.paneIn ? 0 : Math.min(sp(frame, T.paneIn, SPRING.smooth), 1 - kf(frame, [T.clickEnable + 6, T.clickEnable + 18], [0, 1]));
  const dialog = frame < T.dialogIn ? 0 : Math.min(sp(frame, T.dialogIn, SPRING.snappy), 1 - kf(frame, [T.clickEnable + 2, T.clickEnable + 10], [0, 1]));
  const toast = frame < T.toast ? 0 : Math.min(sp(frame, T.toast, SPRING.snappy), 1 - kf(frame, [T.toast + 80, T.toast + 92], [0, 1]));
  const rows = frame >= T.newRow ? [NEW_ROW, ...ROWS] : ROWS;
  const newIn = frame >= T.newRow ? sp(frame, T.newRow, SPRING.snappy) : 0;
  const glow = kf(frame, [T.newRow + 4, T.newRow + 14, T.newRow + 60, T.newRow + 74], [0, 1, 1, 0]);

  const cursor: Waypoint[] | null = anchors && [
    { f: T.clickAdd - 28, ...A('add', -120, 100) },
    { f: T.clickAdd, ...A('add'), click: true },
    { f: T.clickSave, ...A('save'), click: true },
    { f: T.clickEnable, ...A('dlgEnable'), click: true },
    { f: T.clickEnable + 30, ...A('dlgEnable', -180, 160) }
  ];

  const notice = uiToStage(1040, 610);
  const save = uiToStage(1040, 660);
  const dialogC = uiToStage(720, 405);
  const table = uiToStage(720, 380);
  const cam: CamKey[] = [
    { f: 0, fx: 960, fy: 540, z: 1, rx: 0, ry: 0 },
    { f: 22, fx: 960, fy: 540, z: 1.05 },
    { f: 50, fx: 960, fy: 540, z: 1.05 },
    { f: 78, fx: notice.x, fy: notice.y, z: 1.7 },
    { f: 140, fx: notice.x, fy: notice.y, z: 1.7 },
    { f: 154, fx: save.x, fy: save.y, z: 1.55 },
    { f: 164, fx: save.x, fy: save.y, z: 1.55 },
    { f: 182, fx: dialogC.x, fy: dialogC.y, z: 1.65 },
    { f: 240, fx: dialogC.x, fy: dialogC.y, z: 1.65 },
    { f: 266, fx: table.x, fy: table.y - 30, z: 1.3 },
    { f: 334, fx: table.x, fy: table.y - 30, z: 1.3, rx: 0, ry: 0 },
    { f: 368, fx: 1300, fy: 560, z: 0.88, rx: 4, ry: -12 },
    { f: 440, fx: 1320, fy: 560, z: 0.9, rx: 4, ry: -12 }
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
                <NotificationTabs active={4} />
                <RulesToolbar addAnchor="add" addPress={pulse(frame, T.clickAdd)} />
                <RulesTable
                  rows={rows}
                  rowStyle={(i) => (i === 0 && frame >= T.newRow ? { opacity: newIn, background: `color-mix(in srgb, var(--success) ${14 * glow}%, transparent)` } : {})}
                />
              </div>
              <GeofenceRulePane
                s={{ p: pane, geofence: 'Planta Norte', geofenceOpen: 0, geofenceHover: null, trigger: 3, console: 'Consola Central', scope: 'O', notice: frame < T.clickEnable + 4, savePress: pulse(frame, T.clickSave) }}
              />
              <AlertSwitchDialog p={dialog} enablePress={pulse(frame, T.clickEnable)} />
              {/* Toast de éxito (sonner, richColors) */}
              <div
                style={{
                  position: 'absolute',
                  top: 24,
                  right: 24,
                  width: 356,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '14px 16px',
                  borderRadius: 8,
                  background: 'hsl(143, 85%, 96%)',
                  border: '1px solid hsl(145, 92%, 87%)',
                  color: 'hsl(140, 100%, 27%)',
                  fontSize: 13,
                  fontWeight: 500,
                  boxShadow: '0 4px 12px rgba(0,0,0,.1)',
                  opacity: toast,
                  transform: `translateY(${(1 - toast) * -30}px)`,
                  zIndex: 50
                }}
              >
                <CircleCheck size={18} />
                Notificaciones a consola habilitadas
              </div>
            </div>
            {cursor && <Cursor path={cursor} hideAt={T.clickEnable + 36} scale={0.85} />}
          </AppWindow>
          <Callout at={T.callouts[0]} out={T.calloutsOut} x={1690} y={330} tint={BRAND.danger} icon={<X size={28} strokeWidth={3} />} title="Antes" body="Entra o Sale de Geocerca y la alerta manual no respetaban el interruptor de consola." />
          <Callout at={T.callouts[1]} out={T.calloutsOut + 3} x={1720} y={560} tint={BRAND.success} icon={<Check size={28} strokeWidth={3} />} title="Ahora" body="Lo respetan, la pantalla te avisa y te deja habilitarlo sin salir." />
        </Camera>
      </AbsoluteFill>

      <Caption at={70} out={146} text="Te avisa si la consola está apagada" />
      <Caption at={156} out={236} text="Al guardar, ves en qué nivel" />
      <Caption at={240} out={340} text="Habilítala y continúa en un clic" />

      {frame >= T.winOut && <EndCard title="Ninguna regla en silencio." highlight={['silencio']} subtitle="Notificaciones · Consola" fontSize={116} at={T.end} />}
    </AbsoluteFill>
  );
};

const SHIFT = launchIntroLength(0) - 8;
export const DURATION = BODY_DURATION + SHIFT;

export const ConsolaInterruptor = () => (
  <AbsoluteFill style={{ background: BRAND.bg }}>
    <Backdrop />
    <Sequence from={SHIFT}>
      <Body />
    </Sequence>
    <LaunchIntro title="Interruptor de consola" badge="CORRECCIÓN" icon={<IcoIcon name="Bell" size={84} />} />
  </AbsoluteFill>
);
