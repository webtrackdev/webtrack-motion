// Clip WD-5533: notificaciones del sistema con la pestaña de la Consola oculta. Se activan desde el
// botón de la campana (BrowserNotificationsDialog), el navegador pide permiso y, en otra pestaña, la
// alerta llega como notificación del sistema; al hacer clic se vuelve a la Consola (reactive#1875).
// La barra del navegador, el aviso de permiso y la notificación del sistema son del navegador y del
// sistema operativo: se dibujan simplificados.
import { useRef, type FC } from 'react';
import { BellRing, Check, Info, Lock, X } from 'lucide-react';
import { AbsoluteFill, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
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
import { SwitchUI } from '../../components/jobshub-kit';
import { Btn, ConsoleColumns, ConsoleHeader, DEMO_UNITS, FiltersBar } from '../../components/console-kit';
import '../../style.css';

const T = {
  clickBell: 52,
  dialogIn: 54,
  clickEnable: 118,
  bubbleIn: 122,
  clickAllow: 170,
  granted: 174,
  clickClose: 222,
  clickTab: 262,
  notifIn: 300,
  clickNotif: 366,
  back: 370,
  callouts: [430, 446],
  calloutsOut: 514,
  winOut: 520,
  end: { title: 530, subtitle: 546, logo: 558 }
};
const BODY_DURATION = 610;
const fontsReady = waitUntilDone();
const pulse = (f: number, c: number) => kf(f, [c + 1, c + 4, c + 10], [0, 1, 0]);
const DOMAIN = 'app.ejemplo.com';
const CHROME_H = 76;

/* ---------------------------------------------------------- Navegador */
const Tab: FC<{ active: boolean; title: string; icon: React.ReactNode; anchor?: string }> = ({ active, title, icon, anchor }) => (
  <div
    data-anchor={anchor}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      width: 220,
      height: 32,
      padding: '0 12px',
      marginTop: 8,
      borderRadius: '10px 10px 0 0',
      background: active ? '#ffffff' : 'transparent',
      fontSize: 12,
      fontWeight: 600,
      color: active ? '#1f2937' : '#5f6672'
    }}
  >
    {icon}
    <span style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{title}</span>
  </div>
);

const BrowserChrome: FC<{ tab: 0 | 1 }> = ({ tab }) => (
  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: CHROME_H, background: '#dfe3ea', zIndex: 5 }}>
    <div style={{ display: 'flex', alignItems: 'flex-end', height: 40, paddingLeft: 78, gap: 2 }}>
      <div style={{ position: 'absolute', left: 16, top: 15, display: 'flex', gap: 8 }}>
        {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
          <span key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c }} />
        ))}
      </div>
      <Tab active={tab === 0} anchor="tab0" title="Consola" icon={<Img src={staticFile('webtrack/brand/webtrack-mark.png')} style={{ width: 14, height: 14 }} />} />
      <Tab active={tab === 1} anchor="tab1" title="Informe mensual - Documento" icon={<span style={{ width: 14, height: 14, borderRadius: 3, background: '#4285f4' }} />} />
    </div>
    <div style={{ height: 36, background: '#ffffff', display: 'flex', alignItems: 'center', padding: '0 14px', borderBottom: '1px solid #e3e6ec' }}>
      <div data-anchor="addr" style={{ display: 'flex', alignItems: 'center', gap: 8, height: 26, padding: '0 12px', borderRadius: 13, background: '#f1f3f6', width: 520, fontSize: 12.5, color: '#3c4043' }}>
        <Lock size={12} />
        <span>{tab === 0 ? `${DOMAIN}/console` : 'docs.ejemplo.com/informe-mensual'}</span>
      </div>
    </div>
  </div>
);

/** Aviso de permiso del navegador (simplificado). */
const PermissionBubble: FC<{ p: number; allowPress: number }> = ({ p, allowPress }) => (
  <div
    style={{
      position: 'absolute',
      top: CHROME_H - 6,
      left: 18,
      width: 330,
      padding: '16px 18px',
      borderRadius: 12,
      background: '#ffffff',
      boxShadow: '0 8px 30px rgba(15,23,40,.22)',
      zIndex: 6,
      opacity: p,
      transform: `translateY(${(1 - p) * -10}px)`,
      fontSize: 13,
      color: '#202124'
    }}
  >
    <div style={{ fontWeight: 600 }}>{DOMAIN} quiere</div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10, color: '#3c4043' }}>
      <BellRing size={16} />
      Mostrar notificaciones
    </div>
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
      <span style={{ padding: '7px 16px', borderRadius: 16, border: '1px solid #dadce0', color: '#1a73e8', fontWeight: 600 }}>Bloquear</span>
      <span data-anchor="allow" style={{ padding: '7px 16px', borderRadius: 16, background: '#1a73e8', color: '#fff', fontWeight: 600, transform: `scale(${1 - allowPress * 0.07})` }}>
        Permitir
      </span>
    </div>
  </div>
);

/** Notificación del sistema operativo (simplificada): título evento · unidad y cuerpo con organización, ubicación y hora. */
const OsNotification: FC<{ p: number; press: number }> = ({ p, press }) => (
  <div
    data-anchor="osNotif"
    style={{
      position: 'absolute',
      top: CHROME_H + 14,
      right: 16,
      width: 370,
      display: 'flex',
      gap: 12,
      padding: '14px 16px',
      borderRadius: 18,
      background: 'rgba(246,246,248,.97)',
      boxShadow: '0 12px 36px rgba(15,23,40,.25)',
      zIndex: 7,
      opacity: Math.min(1, p * 1.5),
      transform: `translateX(${(1 - p) * 420}px) scale(${1 - press * 0.03})`,
      color: '#1d1d1f'
    }}
  >
    <div style={{ width: 38, height: 38, borderRadius: 10, background: '#fff', display: 'grid', placeItems: 'center', flexShrink: 0, boxShadow: '0 1px 3px rgba(0,0,0,.12)' }}>
      <Img src={staticFile('webtrack/brand/webtrack-mark.png')} style={{ width: 24, height: 24 }} />
    </div>
    <div style={{ minWidth: 0, fontSize: 13, lineHeight: 1.35 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
        <span style={{ fontWeight: 700 }}>Pánico · Camión C-118</span>
        <span style={{ color: '#86868b', fontSize: 11.5 }}>ahora</span>
      </div>
      <div style={{ color: '#86868b', fontSize: 11.5 }}>{DOMAIN}</div>
      <div>Transportes Alfa · Geocerca Bodega Central</div>
      <div>2026-12-08 09:03:40</div>
    </div>
  </div>
);

/** Otra pestaña: un documento cualquiera. */
const DocPage: FC = () => (
  <div style={{ position: 'absolute', inset: 0, background: '#eef0f4', display: 'flex', justifyContent: 'center', paddingTop: 28 }}>
    <div style={{ width: 760, height: 900, background: '#fff', borderRadius: 4, boxShadow: '0 1px 4px rgba(0,0,0,.12)', padding: '56px 72px' }}>
      <div style={{ height: 22, width: 320, background: '#d6dae2', borderRadius: 4 }} />
      {[92, 100, 96, 88, 0, 100, 94, 97, 70, 0, 100, 90, 95].map((w, i) => (
        <div key={i} style={{ height: w ? 10 : 18, width: `${w}%`, background: '#e7eaf0', borderRadius: 3, marginTop: 14 }} />
      ))}
    </div>
  </div>
);

/* --------------------------------------------------------------- Diálogo */
const BrowserNotificationsDialog: FC<{ p: number; granted: boolean; enablePress: number; closePress: number }> = ({ p, granted, enablePress, closePress }) => (
  <div style={{ position: 'absolute', inset: 0, zIndex: 4, pointerEvents: 'none' }}>
    <div className="bg-black/50" style={{ position: 'absolute', inset: 0, opacity: p }} />
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <div style={{ transform: `scale(${0.95 + 0.05 * p})`, opacity: p, width: 480 }}>
      <div data-slot="dialog-content" className="relative grid w-full gap-4 rounded-card border bg-popover p-6 shadow-float">
        <span className="absolute top-4 right-4 opacity-70">
          <X className="size-4" />
        </span>
        <div className="flex flex-col gap-2 text-left">
          <div className="text-lg leading-none font-semibold">Notificaciones del sistema</div>
          <div className="text-sm text-muted-foreground">
            Avisan de alertas y casos nuevos cuando la pestaña de la Consola está oculta o el navegador minimizado. Requieren la Consola abierta en alguna pestaña.
          </div>
        </div>
        {granted ? (
          <div className="flex items-center justify-between gap-4 rounded-control border border-border p-4">
            <span className="form-label normal-case" style={{ margin: 0 }}>
              Recibir notificaciones cuando la pestaña de la Consola está oculta
            </span>
            <SwitchUI checked />
          </div>
        ) : (
          <div
            data-slot="alert"
            className="relative grid w-full grid-cols-[calc(var(--spacing)*4)_1fr] items-start gap-x-3 gap-y-0.5 rounded-lg border border-info/30 bg-info/15 px-4 py-3 text-(length:--text-alert) text-info"
          >
            <BellRing className="size-4 translate-y-0.5" />
            <div className="col-start-2 font-medium">Sin activar</div>
            <div className="col-start-2 text-info/90">El navegador te pedirá permiso para mostrar notificaciones. Al hacer clic en una, se abre la Consola en el detalle de esa unidad.</div>
          </div>
        )}
        <p className="flex gap-2 text-meta text-muted-foreground">
          <Info size={14} className="mt-0.5 shrink-0" />
          Si el modo No molestar o Concentración de Windows o macOS está activo, el sistema puede ocultarlas.
        </p>
        <div className="flex flex-row justify-end gap-2">
          <Btn variant="ghost" anchor="dlgClose" press={closePress}>
            Cerrar
          </Btn>
          {!granted && (
            <Btn variant="primary" anchor="dlgEnable" press={enablePress}>
              Activar notificaciones del sistema
            </Btn>
          )}
        </div>
      </div>
    </div>
    </div>
  </div>
);

const Body = () => {
  const frame = useCurrentFrame();
  const ref = useRef<HTMLDivElement>(null);
  const anchors = useAnchors(ref, fontsReady);
  const A = (n: string, dx = 0, dy = 0) => (anchors?.[n] ? { x: anchors[n].cx + dx, y: anchors[n].cy + dy } : { x: 0, y: 0 });

  const granted = frame >= T.granted;
  const dialog = frame < T.dialogIn ? 0 : Math.min(sp(frame, T.dialogIn, SPRING.snappy), 1 - kf(frame, [T.clickClose + 2, T.clickClose + 10], [0, 1]));
  const bubble = frame < T.bubbleIn ? 0 : Math.min(sp(frame, T.bubbleIn, SPRING.snappy), 1 - kf(frame, [T.clickAllow + 2, T.clickAllow + 8], [0, 1]));
  const tab: 0 | 1 = frame >= T.clickTab + 2 && frame < T.back ? 1 : 0;
  const notif = frame < T.notifIn ? 0 : Math.min(sp(frame, T.notifIn, SPRING.snappy), 1 - kf(frame, [T.clickNotif + 2, T.clickNotif + 10], [0, 1]));
  const glow = kf(frame, [T.back + 4, T.back + 14, T.back + 50, T.back + 62], [0, 1, 1, 0]);

  // Las anclas se miden en layout: la página de la Consola está desplazada CHROME_H.
  const cursor: Waypoint[] | null = anchors && [
    { f: T.clickBell - 30, ...A('bell', -120, 140) },
    { f: T.clickBell, ...A('bell'), click: true },
    { f: T.clickEnable, ...A('dlgEnable'), click: true },
    { f: T.clickAllow, ...A('allow'), click: true },
    { f: T.clickClose, ...A('dlgClose'), click: true },
    { f: T.clickTab, ...A('tab1'), click: true },
    { f: T.clickNotif, ...A('osNotif', -40, 0), click: true },
    { f: T.clickNotif + 36, ...A('osNotif', -120, 160) }
  ];

  const bell = uiToStage(1280, 110);
  const dialogC = uiToStage(720, 440);
  const bubbleC = uiToStage(330, 150);
  const notifC = uiToStage(1180, 170);
  const listC = uiToStage(380, 380);
  const cam: CamKey[] = [
    { f: 0, fx: 960, fy: 540, z: 1, rx: 0, ry: 0 },
    { f: 18, fx: 960, fy: 540, z: 1 },
    { f: 42, fx: bell.x, fy: bell.y, z: 1.8 },
    { f: 56, fx: bell.x, fy: bell.y, z: 1.8 },
    { f: 76, fx: dialogC.x, fy: dialogC.y, z: 1.55 },
    { f: 122, fx: dialogC.x, fy: dialogC.y, z: 1.55 },
    { f: 140, fx: bubbleC.x, fy: bubbleC.y, z: 1.8 },
    { f: 176, fx: bubbleC.x, fy: bubbleC.y, z: 1.8 },
    { f: 194, fx: dialogC.x, fy: dialogC.y, z: 1.55 },
    { f: 226, fx: dialogC.x, fy: dialogC.y, z: 1.55 },
    { f: 250, fx: 960, fy: 540, z: 1.05 },
    { f: 292, fx: 960, fy: 540, z: 1.05 },
    { f: 316, fx: notifC.x, fy: notifC.y, z: 1.75 },
    { f: 372, fx: notifC.x, fy: notifC.y, z: 1.75 },
    { f: 392, fx: listC.x, fy: listC.y, z: 1.55 },
    { f: 420, fx: listC.x, fy: listC.y, z: 1.55, rx: 0, ry: 0 },
    { f: 450, fx: 1300, fy: 560, z: 0.88, rx: 4, ry: -12 },
    { f: 520, fx: 1320, fy: 560, z: 0.9, rx: 4, ry: -12 }
  ];

  return (
    <AbsoluteFill style={{ fontFamily, background: BRAND.bg }}>
      <Backdrop />
      <AbsoluteFill style={{ visibility: frame < T.winOut + 26 ? 'visible' : 'hidden' }}>
        <Camera keys={cam}>
          <AppWindow style={{ ...windowMotion(frame, 0, T.winOut), background: 'var(--background)' }}>
            <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
              <BrowserChrome tab={tab} />
              <div style={{ position: 'absolute', top: CHROME_H, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
                <div style={{ position: 'absolute', inset: 0, padding: '20px 28px', display: 'flex', flexDirection: 'column', visibility: tab === 0 ? 'visible' : 'hidden' }}>
                  <ConsoleHeader bellActive={granted && frame >= T.clickClose} anchors={{ bell: 'bell' }} press={{ bell: pulse(frame, T.clickBell) }} />
                  <FiltersBar />
                  <ConsoleColumns units={DEMO_UNITS} highlight={{ 11: glow }} />
                </div>
                {tab === 1 && <DocPage />}
                <BrowserNotificationsDialog p={dialog} granted={granted} enablePress={pulse(frame, T.clickEnable)} closePress={pulse(frame, T.clickClose)} />
              </div>
              <PermissionBubble p={bubble} allowPress={pulse(frame, T.clickAllow)} />
              <OsNotification p={notif} press={pulse(frame, T.clickNotif)} />
            </div>
            {cursor && <Cursor path={cursor} hideAt={T.clickNotif + 42} scale={0.85} />}
          </AppWindow>
          <Callout at={T.callouts[0]} out={T.calloutsOut} x={1690} y={330} tint={BRAND.danger} icon={<X size={28} strokeWidth={3} />} title="Antes" body="Con la pestaña oculta no veías las alertas nuevas; a lo sumo, el sonido." />
          <Callout at={T.callouts[1]} out={T.calloutsOut + 3} x={1720} y={560} tint={BRAND.success} icon={<Check size={28} strokeWidth={3} />} title="Ahora" body="Te llegan como notificación del sistema y un clic te regresa a la Consola." />
        </Camera>
      </AbsoluteFill>

      <Caption at={30} out={110} text="Abre las notificaciones del sistema" />
      <Caption at={116} out={222} text="Actívalas y permite el aviso" />
      <Caption at={262} out={316} text="Aunque estés en otra pestaña" />
      <Caption at={320} out={366} text="La alerta te llega al instante" />
      <Caption at={372} out={428} text="Un clic y vuelves a la Consola" />

      {frame >= T.winOut && <EndCard title="Ninguna alerta se te pasa." highlight={['alerta']} subtitle="Central de monitoreo · Consola" fontSize={120} at={T.end} />}
    </AbsoluteFill>
  );
};

const SHIFT = launchIntroLength(0) - 8;
export const DURATION = BODY_DURATION + SHIFT;

export const ConsolaNavegador = () => (
  <AbsoluteFill style={{ background: BRAND.bg }}>
    <Backdrop />
    <Sequence from={SHIFT}>
      <Body />
    </Sequence>
    <LaunchIntro title="Avisos en segundo plano" badge="NUEVO" icon={<IcoIcon name="Bell" size={84} />} />
  </AbsoluteFill>
);

