// Clip WD-5530: licencias concurrentes de consola. Al llegar al límite de la organización, el diálogo
// muestra el uso y los conectados; un supervisor (permiso MR006) elige a quién desconectar, confirma
// y entra (ConsoleLicenseLimitDialog + ConnectedUsersList, reactive#1875).
import { useRef, type FC } from 'react';
import { ArrowLeft, Check, RefreshCw, TriangleAlert, Unplug, Users, X } from 'lucide-react';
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
import { Btn, ColumnHeader, ConsoleColumns, ConsoleHeader, DEMO_UNITS, FiltersBar, cn } from '../../components/console-kit';
import '../../style.css';

const T = {
  dialogIn: 26,
  clickUser: 104,
  clickDisconnect: 150,
  clickConfirm: 226,
  connected: 236,
  callouts: [330, 346],
  calloutsOut: 414,
  winOut: 420,
  end: { title: 430, subtitle: 446, logo: 458 }
};
const BODY_DURATION = 510;
const fontsReady = waitUntilDone();
const pulse = (f: number, c: number) => kf(f, [c + 1, c + 4, c + 10], [0, 1, 0]);

const USERS = [
  { id: 1, name: 'Lucía Barrios', since: '2026-12-08 07:02', act: 'hace 2 min' },
  { id: 2, name: 'Diego Paz', since: '2026-12-08 07:15', act: 'hace 9 min' },
  { id: 3, name: 'Mario León', since: '2026-12-08 06:40', act: 'hace 3 h' }
];

const CheckboxUI: FC<{ checked: boolean }> = ({ checked }) => (
  <span
    className={cn('grid size-4 shrink-0 place-items-center rounded-[4px] border shadow-xs', checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}
  >
    {checked && <Check size={12} strokeWidth={3} />}
  </span>
);

const LicenseDialog: FC<{ p: number; selected: boolean; confirming: boolean; press: { disc: number; conf: number } }> = ({ p, selected, confirming, press }) => (
  <div style={{ position: 'absolute', inset: 0, zIndex: 40, pointerEvents: 'none' }}>
    <div className="bg-black/50" style={{ position: 'absolute', inset: 0, opacity: p }} />
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ transform: `scale(${0.95 + 0.05 * p})`, opacity: p, width: 672 }}>
        <div className="relative grid w-full gap-0 rounded-card border bg-popover p-0 shadow-float">
          <div className="flex flex-col gap-3 p-6 pb-5 text-start">
            <div className="flex items-center gap-3">
              <div data-slot="icon-tile" className="icon-tile icon-tile--warning">
                <Users size={18} />
              </div>
              <div className="text-lg leading-none font-semibold">No hay licencias de consola disponibles</div>
            </div>
            <div className="text-sm text-muted-foreground">Se alcanzó el máximo de 3 licencias concurrentes de la organización Transportes Alfa.</div>
            <div className="mt-1 flex flex-col gap-2 rounded-[var(--radius-control)] border px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-label text-muted-foreground">Licencias en uso</span>
                <span className="font-extrabold text-foreground tabular-nums">3 de 3</span>
              </div>
              <div className="relative h-2 w-full overflow-hidden rounded-full bg-track">
                <div className="h-full w-full bg-(image:--progress-gradient)" />
              </div>
            </div>
          </div>
          {confirming ? (
            <div className="flex flex-col gap-3 border-t px-6 py-5">
              <span className="text-label text-muted-foreground">Se desconectará a</span>
              <div className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border px-4 py-3">
                <span className="truncate font-semibold text-foreground">Mario León</span>
                <span className="truncate text-meta text-muted-foreground">Transportes Alfa</span>
              </div>
              <div className="relative grid w-full grid-cols-[calc(var(--spacing)*4)_1fr] items-start gap-x-3 rounded-lg border border-warning/30 bg-warning/15 px-4 py-3 text-(length:--text-alert) text-warning">
                <TriangleAlert className="size-4 translate-y-0.5" />
                <div className="col-start-2 text-warning/90">Perderá lo que tenga sin guardar en la consola, como un comentario de caso a medio escribir, y recibirá un aviso con tu nombre.</div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3 border-t px-6 py-5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-label text-muted-foreground">3 usuarios conectados</span>
                <span className="inline-flex h-8 items-center rounded-md px-3 text-sm font-medium text-primary">Seleccionar todos</span>
              </div>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {USERS.map((u) => {
                  const checked = selected && u.id === 3;
                  return (
                    <li key={u.id} data-anchor={`user${u.id}`} className={cn('flex items-center gap-3 rounded-[var(--radius-control)] border px-4 py-3', checked && 'border-primary')}>
                      <CheckboxUI checked={checked} />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-semibold text-foreground">{u.name}</span>
                        <span className="truncate text-meta text-muted-foreground">Transportes Alfa</span>
                      </div>
                      <div className="flex shrink-0 flex-col items-end text-meta text-muted-foreground tabular-nums">
                        <span>Desde {u.since}</span>
                        <span>Activo {u.act}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 border-t px-6 py-4">
            {!confirming && <span className="text-meta text-muted-foreground">{selected ? '1 seleccionado' : 'Elige a quién desconectar'}</span>}
            {confirming ? (
              <div className="ms-auto flex items-center gap-2">
                <Btn variant="ghost">
                  <ArrowLeft size={16} />
                  Volver
                </Btn>
                <button type="button" data-anchor="confirm" className="inline-flex h-9 items-center gap-2 rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground" style={{ transform: `scale(${1 - press.conf * 0.07})` }}>
                  <Unplug size={16} />
                  Sí, desconectar a 1
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Btn variant="ghost">Cerrar</Btn>
                <button type="button" className="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-4 text-sm font-medium shadow-xs">
                  <RefreshCw size={16} />
                  Reintentar
                </button>
                <button
                  type="button"
                  data-anchor="disconnect"
                  className={cn('inline-flex h-9 items-center gap-2 rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground', !selected && 'opacity-50')}
                  style={{ transform: `scale(${1 - press.disc * 0.07})` }}
                >
                  <Unplug size={16} />
                  {selected ? 'Desconectar a 1' : 'Desconectar'}
                </button>
              </div>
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

  const dialog = frame < T.dialogIn ? 0 : Math.min(sp(frame, T.dialogIn, SPRING.snappy), 1 - kf(frame, [T.clickConfirm + 2, T.clickConfirm + 10], [0, 1]));
  const connected = frame >= T.connected;
  const cardsIn = connected ? sp(frame, T.connected, SPRING.smooth) : 0;

  const cursor: Waypoint[] | null = anchors && [
    { f: T.clickUser - 30, ...A('user3', 80, 120) },
    { f: T.clickUser, ...A('user3', -200, 0), click: true },
    { f: T.clickDisconnect, ...A('disconnect'), click: true },
    { f: T.clickConfirm, ...A('confirm'), click: true }
  ];

  const dialogC = uiToStage(720, 405);
  const head = uiToStage(400, 240);
  const cam: CamKey[] = [
    { f: 0, fx: 960, fy: 540, z: 1, rx: 0, ry: 0 },
    { f: 22, fx: 960, fy: 540, z: 1 },
    { f: 52, fx: dialogC.x, fy: dialogC.y - 10, z: 1.45 },
    { f: 228, fx: dialogC.x, fy: dialogC.y - 10, z: 1.45 },
    { f: 252, fx: head.x, fy: head.y, z: 1.45 },
    { f: 314, fx: head.x, fy: head.y, z: 1.45, rx: 0, ry: 0 },
    { f: 348, fx: 1300, fy: 560, z: 0.88, rx: 4, ry: -12 },
    { f: 420, fx: 1320, fy: 560, z: 0.9, rx: 4, ry: -12 }
  ];

  return (
    <AbsoluteFill style={{ fontFamily, background: BRAND.bg }}>
      <Backdrop />
      <AbsoluteFill style={{ visibility: frame < T.winOut + 26 ? 'visible' : 'hidden' }}>
        <Camera keys={cam}>
          <AppWindow style={{ ...windowMotion(frame, 0, T.winOut), background: 'var(--background)' }}>
            <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
              <div style={{ position: 'absolute', inset: 0, padding: '22px 28px', display: 'flex', flexDirection: 'column' }}>
                <ConsoleHeader state={connected ? 'Connected' : 'LicenseLimitReached'} />
                <FiltersBar />
                {connected ? (
                  <div style={{ opacity: cardsIn, flex: 1, display: 'flex', minHeight: 0 }}>
                    <ConsoleColumns units={DEMO_UNITS} />
                  </div>
                ) : (
                  <div className="console-layout" style={{ flexGrow: 1, display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                    <div style={{ borderRight: '1px solid var(--border)' }}>
                      <ColumnHeader title="Notificaciones entrantes" count={0} />
                      <div className="p-12 text-center" style={{ fontSize: 18, fontWeight: 700, color: 'var(--heading-foreground)' }}>
                        El número de usuarios permitidos en consola ha sido alcanzado.
                      </div>
                    </div>
                    <div>
                      <ColumnHeader title="Casos abiertos" count={0} />
                    </div>
                  </div>
                )}
              </div>
              <LicenseDialog
                p={dialog}
                selected={frame >= T.clickUser + 2}
                confirming={frame >= T.clickDisconnect + 2}
                press={{ disc: pulse(frame, T.clickDisconnect), conf: pulse(frame, T.clickConfirm) }}
              />
            </div>
            {cursor && <Cursor path={cursor} hideAt={T.clickConfirm + 16} scale={0.85} />}
          </AppWindow>
          <Callout at={T.callouts[0]} out={T.calloutsOut} x={1690} y={330} tint={BRAND.danger} icon={<X size={28} strokeWidth={3} />} title="Antes" body="No había forma de limitar cuántos usuarios se conectan a la vez a la consola." />
          <Callout at={T.callouts[1]} out={T.calloutsOut + 3} x={1720} y={560} tint={BRAND.success} icon={<Check size={28} strokeWidth={3} />} title="Ahora" body="Licencias por operador u organización; un supervisor libera una y entra." />
        </Camera>
      </AbsoluteFill>

      <Caption at={46} out={100} text="Se llenaron las licencias de consola" />
      <Caption at={104} out={146} text="Elige a quién desconectar" />
      <Caption at={152} out={226} text="Confirma la desconexión" />
      <Caption at={236} out={320} text="La licencia queda libre y entras" />

      {frame >= T.winOut && <EndCard title="Licencias bajo control." highlight={['control']} subtitle="Central de monitoreo · Consola" fontSize={120} at={T.end} />}
    </AbsoluteFill>
  );
};

const SHIFT = launchIntroLength(0) - 8;
export const DURATION = BODY_DURATION + SHIFT;

export const ConsolaLicencias = () => (
  <AbsoluteFill style={{ background: BRAND.bg }}>
    <Backdrop />
    <Sequence from={SHIFT}>
      <Body />
    </Sequence>
    <LaunchIntro title="Licencias concurrentes" badge="NUEVO" icon={<IcoIcon name="Users" size={84} />} />
  </AbsoluteFill>
);
