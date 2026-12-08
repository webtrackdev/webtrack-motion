// Clip WD-5528: sonidos por evento con la galería agrupada (Sistema, Mi organización, Míos) y subida
// de un sonido propio (SlidingPaneEditNotificationsSounds, SoundAssignmentsEditor, SoundPicker,
// SoundLibrary y SoundUploadDialog; reactive#1875).
import { useRef, type FC, type ReactNode } from 'react';
import { Check, ChevronDown, CircleCheck, Info, Pencil, Play, Plus, Save, Trash2, Upload, VolumeX, X } from 'lucide-react';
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
import { Btn, ConsoleColumns, ConsoleHeader, DEMO_UNITS, EV, EventBadge, FiltersBar, cn } from '../../components/console-kit';
import '@webtrack/views/components/FormActions/FormActions.css';
import '@webtrack/views/components/UnderlineTabSelector/UnderlineTabSelector.css';
import '../../style.css';

const T = {
  clickBell: 44,
  paneIn: 46,
  clickPicker: 112,
  clickOption: 146,
  clickPlay: 176,
  clickTab: 216,
  clickUpload: 258,
  dialogIn: 262,
  clickSubmit: 330,
  uploaded: 336,
  callouts: [420, 436],
  calloutsOut: 504,
  winOut: 510,
  end: { title: 520, subtitle: 536, logo: 548 }
};
const BODY_DURATION = 600;
const fontsReady = waitUntilDone();
const pulse = (f: number, c: number) => kf(f, [c + 1, c + 4, c + 10], [0, 1, 0]);

const TONE: Record<number, string> = { 1: 'danger', 2: 'warning', 3: 'info' };
const CAT: Record<number, string> = { 1: 'Urgente', 2: 'Aviso', 3: 'Informativo' };
const Cat: FC<{ c: number }> = ({ c }) => (
  <span data-slot="status-badge" className={`status-badge status-badge--${TONE[c]}`}>
    {CAT[c]}
  </span>
);

const iconBtn = 'inline-flex size-9 shrink-0 items-center justify-center rounded-md';

const Picker: FC<{ label: string; anchor?: string; playAnchor?: string; playPress?: number }> = ({ label, anchor, playAnchor, playPress = 0 }) => (
  <div className="flex items-center gap-2">
    <button type="button" data-anchor={anchor} className="inline-flex h-9 max-w-[260px] items-center gap-2 rounded-md border border-primary bg-transparent px-4 text-sm font-medium text-primary">
      <span className="truncate">{label}</span>
      <ChevronDown size={14} className="shrink-0" />
    </button>
    <button type="button" data-anchor={playAnchor} className={cn(iconBtn, 'border border-primary-tint-border bg-primary-tint text-primary-ink')} style={{ transform: `scale(${1 - playPress * 0.08})` }}>
      <Play size={14} />
    </button>
  </div>
);

const MenuItem: FC<{ children: ReactNode; hover?: boolean; anchor?: string }> = ({ children, hover, anchor }) => (
  <div data-anchor={anchor} className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm" style={{ background: hover ? 'var(--accent)' : undefined, color: 'var(--popover-foreground)' }}>
    {children}
  </div>
);
const MenuLabel: FC<{ children: ReactNode }> = ({ children }) => <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">{children}</div>;
const Sep = () => <div className="-mx-1 my-1 h-px bg-border" />;

const SoundsMenu: FC<{ open: number; hover: string | null }> = ({ open, hover }) => (
  <div
    className="rounded-md border bg-popover p-1 shadow-md"
    style={{ position: 'absolute', right: 46, top: 'calc(100% + 4px)', width: 300, zIndex: 30, opacity: open, transform: `translateY(${(1 - open) * -6}px)`, visibility: open > 0.01 ? 'visible' : 'hidden' }}
  >
    <MenuItem>
      <VolumeX size={14} />
      Silenciada
    </MenuItem>
    <Sep />
    <MenuLabel>Sistema</MenuLabel>
    {(
      [
        ['Sirena 1', 1],
        ['Beep de alerta 1', 2],
        ['Beep de notificación 1', 3]
      ] as const
    ).map(([n, c]) => (
      <MenuItem key={n} hover={hover === n}>
        <span className="min-w-0 flex-1 truncate">{n}</span>
        <Cat c={c} />
      </MenuItem>
    ))}
    <Sep />
    <MenuLabel>Mi organización</MenuLabel>
    <MenuItem hover={hover === 'Alerta bodega'} anchor="opt-org">
      <span className="min-w-0 flex-1 truncate">Alerta bodega</span>
      <Cat c={2} />
    </MenuItem>
    <Sep />
    <MenuLabel>Míos</MenuLabel>
    <MenuItem>
      <span className="min-w-0 flex-1 truncate">Mi aviso corto</span>
      <Cat c={3} />
    </MenuItem>
  </div>
);

type PaneState = { p: number; tab: 0 | 1; speedSound: string; menu: number; hover: string | null; playPress: number; uploadPress: number; uploaded: number; savePress: number };

const SoundsPane: FC<{ s: PaneState }> = ({ s }) => (
  <>
    <div style={{ position: 'absolute', inset: 0, background: 'rgba(15,23,40,.35)', opacity: s.p }} />
    <div style={{ position: 'absolute', right: 0, top: 0, width: 800, height: 810, background: 'var(--card)', boxShadow: '-24px 0 60px -20px rgba(15,23,40,.35)', transform: `translateX(${(1 - s.p) * 820}px)` }}>
      <div style={{ height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 28px', borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontSize: 18, fontWeight: 800, color: 'var(--heading-foreground)' }}>Editar sonido de notificaciones</span>
        <X size={18} style={{ color: 'var(--muted-foreground)' }} />
      </div>
      <div style={{ padding: '18px 28px' }}>
        <div className="underline-tab underline-tab--md mb-4">
          <button type="button" className={cn('underline-tab__btn', s.tab === 0 && 'underline-tab__btn--active')}>
            Asignación
          </button>
          <button type="button" data-anchor="tabMine" className={cn('underline-tab__btn', s.tab === 1 && 'underline-tab__btn--active')}>
            Mis sonidos
          </button>
        </div>
        {s.tab === 0 ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-4 rounded-control border border-border p-3">
              <div className="flex min-w-0 items-center gap-2">
                <Info size={16} className="shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold">Sonido Predeterminado</div>
                  <div className="text-meta text-muted-foreground">El sonido predeterminado se reproducirá para todas las notificaciones nuevas en la consola, excepto para las alertas que si esten especificadas.</div>
                </div>
              </div>
              <Picker label="Usar el de la organización" />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-control border border-border p-3">
              <EventBadge e={EV.panico} />
              <div className="flex items-center gap-3">
                <Picker label="Sirena 1" />
                <span className={cn(iconBtn, 'text-foreground')}>
                  <X size={14} />
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-control border border-border p-3" style={{ position: 'relative', zIndex: 20 }}>
              <EventBadge e={EV.velocidad} />
              <div className="flex items-center gap-3" style={{ position: 'relative' }}>
                <Picker label={s.speedSound} anchor="picker" playAnchor="play" playPress={s.playPress} />
                <span className={cn(iconBtn, 'text-foreground')}>
                  <X size={14} />
                </span>
                <SoundsMenu open={s.menu} hover={s.hover} />
              </div>
            </div>
            <div>
              <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-success-tint-border bg-success-tint px-3 text-sm font-medium text-success-ink">
                <Plus size={14} />
                Agregar Evento
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {[
              { name: 'Aviso llegada', c: 2, n: true },
              { name: 'Mi aviso corto', c: 3, n: false }
            ]
              .filter((x) => !x.n || s.uploaded > 0)
              .map((x) => (
                <div
                  key={x.name}
                  className="flex items-center justify-between gap-3 rounded-control border border-border p-3"
                  style={x.n ? { opacity: s.uploaded, boxShadow: `0 0 0 ${3 * kfGlow(s.uploaded)}px color-mix(in srgb, var(--success) 35%, transparent)` } : undefined}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-sm font-semibold">{x.name}</span>
                    <Cat c={x.c} />
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className={cn(iconBtn, 'border border-primary-tint-border bg-primary-tint text-primary-ink')}>
                      <Play size={14} />
                    </span>
                    <span className={cn(iconBtn, 'text-foreground')}>
                      <Pencil size={14} />
                    </span>
                    <span className={cn(iconBtn, 'text-foreground')}>
                      <Trash2 size={14} />
                    </span>
                  </div>
                </div>
              ))}
            <div>
              <button
                type="button"
                data-anchor="upload"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-primary-tint-border bg-primary-tint px-3 text-sm font-medium text-primary-ink"
                style={{ transform: `scale(${1 - s.uploadPress * 0.07})` }}
              >
                <Upload size={14} />
                Subir sonido
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="form-actions form-actions--lg form-actions--footer" style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <button type="button" className="form-actions__save">
          <Save size={18} />
          Guardar
        </button>
        <button type="button" className="form-actions__cancel">
          Cancelar
        </button>
      </div>
    </div>
  </>
);
const kfGlow = (u: number) => (u >= 1 ? 1 : u);

const UploadDialog: FC<{ p: number; submitPress: number }> = ({ p, submitPress }) => (
  <div style={{ position: 'absolute', inset: 0, zIndex: 40, pointerEvents: 'none' }}>
    <div className="bg-black/50" style={{ position: 'absolute', inset: 0, opacity: p }} />
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ transform: `scale(${0.95 + 0.05 * p})`, opacity: p, width: 480 }}>
        <div className="relative grid w-full gap-4 rounded-card border bg-popover p-6 shadow-float">
          <span className="absolute top-4 right-4 opacity-70">
            <X className="size-4" />
          </span>
          <div className="flex flex-col gap-2 text-left">
            <div className="text-lg leading-none font-semibold">Subir sonido propio</div>
            <div className="text-sm text-muted-foreground">Formatos wav, mp3 u ogg, hasta 1 MB y 10 segundos. Escúchalo antes de guardarlo.</div>
          </div>
          <div className="flex flex-col gap-2">
            <label className="form-label" style={{ margin: 0 }}>
              Archivo
            </label>
            <div className="flex h-9 items-center rounded-md border border-input px-3 text-sm">
              <span className="me-3 font-semibold">Seleccionar archivo</span>
              <span className="text-muted-foreground">aviso-llegada.mp3</span>
            </div>
            <div className="flex items-center gap-2 text-meta text-muted-foreground">
              <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-primary-tint-border bg-primary-tint px-3 text-sm font-medium text-primary-ink">
                <Play size={14} />
                Probar Sonido
              </span>
              Duración: 2.4 s
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label className="form-label" style={{ margin: 0 }}>
              Nombre
            </label>
            <div className="flex h-9 items-center rounded-md border border-input px-3 text-sm">Aviso llegada</div>
          </div>
          <div className="flex flex-col gap-2">
            <label className="form-label" style={{ margin: 0 }}>
              Intención
            </label>
            <div className="flex gap-6 text-sm">
              {[1, 2, 3].map((c) => (
                <div key={c} className="flex items-center gap-2">
                  <span style={{ width: 16, height: 16, borderRadius: '50%', border: `1.5px solid ${c === 2 ? 'var(--primary)' : 'var(--input)'}`, display: 'grid', placeItems: 'center' }}>
                    {c === 2 && <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--primary)' }} />}
                  </span>
                  {CAT[c]}
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-row justify-end gap-2">
            <Btn variant="ghost">Cancelar</Btn>
            <Btn variant="primary" anchor="submit" press={submitPress}>
              <Upload size={14} />
              Subir sonido
            </Btn>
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

  const pane = frame < T.paneIn ? 0 : sp(frame, T.paneIn, SPRING.smooth);
  const menu = frame < T.clickPicker + 2 ? 0 : Math.min(sp(frame, T.clickPicker + 2, SPRING.snappy), 1 - kf(frame, [T.clickOption + 3, T.clickOption + 9], [0, 1]));
  const dialog = frame < T.dialogIn ? 0 : Math.min(sp(frame, T.dialogIn, SPRING.snappy), 1 - kf(frame, [T.clickSubmit + 2, T.clickSubmit + 10], [0, 1]));
  const uploaded = frame < T.uploaded ? 0 : sp(frame, T.uploaded, SPRING.snappy);
  const toast = frame < T.uploaded ? 0 : Math.min(sp(frame, T.uploaded, SPRING.snappy), 1 - kf(frame, [T.uploaded + 66, T.uploaded + 78], [0, 1]));

  const cursor: Waypoint[] | null = anchors && [
    { f: T.clickBell - 28, ...A('bell', -110, 120) },
    { f: T.clickBell, ...A('bell'), click: true },
    { f: T.clickPicker, ...A('picker'), click: true },
    { f: T.clickOption, ...A('opt-org', -40, 0), click: true },
    { f: T.clickPlay, ...A('play'), click: true },
    { f: T.clickTab, ...A('tabMine'), click: true },
    { f: T.clickUpload, ...A('upload'), click: true },
    { f: T.clickSubmit, ...A('submit'), click: true }
  ];

  const bell = uiToStage(1280, 60);
  const rows = uiToStage(1060, 290);
  const menuC = uiToStage(1150, 470);
  const lib = uiToStage(1000, 210);
  const dialogC = uiToStage(720, 405);
  const cam: CamKey[] = [
    { f: 0, fx: 960, fy: 540, z: 1, rx: 0, ry: 0 },
    { f: 18, fx: 960, fy: 540, z: 1 },
    { f: 36, fx: bell.x, fy: bell.y + 30, z: 1.8 },
    { f: 50, fx: bell.x, fy: bell.y + 30, z: 1.8 },
    { f: 80, fx: rows.x, fy: rows.y, z: 1.55 },
    { f: 112, fx: rows.x, fy: rows.y, z: 1.55 },
    { f: 128, fx: menuC.x, fy: menuC.y, z: 1.6 },
    { f: 190, fx: menuC.x, fy: menuC.y - 60, z: 1.6 },
    { f: 210, fx: lib.x, fy: lib.y, z: 1.7 },
    { f: 262, fx: lib.x, fy: lib.y, z: 1.7 },
    { f: 280, fx: dialogC.x, fy: dialogC.y, z: 1.6 },
    { f: 334, fx: dialogC.x, fy: dialogC.y, z: 1.6 },
    { f: 352, fx: lib.x, fy: lib.y, z: 1.7 },
    { f: 400, fx: lib.x, fy: lib.y, z: 1.7, rx: 0, ry: 0 },
    { f: 438, fx: 1300, fy: 560, z: 0.88, rx: 4, ry: -12 },
    { f: 510, fx: 1320, fy: 560, z: 0.9, rx: 4, ry: -12 }
  ];

  return (
    <AbsoluteFill style={{ fontFamily, background: BRAND.bg }}>
      <Backdrop />
      <AbsoluteFill style={{ visibility: frame < T.winOut + 26 ? 'visible' : 'hidden' }}>
        <Camera keys={cam}>
          <AppWindow style={{ ...windowMotion(frame, 0, T.winOut), background: 'var(--background)' }}>
            <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
              <div style={{ position: 'absolute', inset: 0, padding: '22px 28px', display: 'flex', flexDirection: 'column' }}>
                <ConsoleHeader anchors={{ sounds: 'bell' }} press={{ sounds: pulse(frame, T.clickBell) }} />
                <FiltersBar />
                <ConsoleColumns units={DEMO_UNITS} />
              </div>
              <SoundsPane
                s={{
                  p: pane,
                  tab: frame >= T.clickTab + 2 ? 1 : 0,
                  speedSound: frame >= T.clickOption + 3 ? 'Alerta bodega' : 'Beep de alerta 1',
                  menu,
                  hover: frame >= T.clickOption - 10 && frame < T.clickOption + 4 ? 'Alerta bodega' : null,
                  playPress: pulse(frame, T.clickPlay),
                  uploadPress: pulse(frame, T.clickUpload),
                  uploaded,
                  savePress: 0
                }}
              />
              <UploadDialog p={dialog} submitPress={pulse(frame, T.clickSubmit)} />
              <div
                style={{
                  position: 'absolute',
                  top: 24,
                  right: 24,
                  width: 300,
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
                Sonido subido
              </div>
            </div>
            {cursor && <Cursor path={cursor} hideAt={T.clickSubmit + 16} scale={0.85} />}
          </AppWindow>
          <Callout at={T.callouts[0]} out={T.calloutsOut} x={1690} y={330} tint={BRAND.danger} icon={<X size={28} strokeWidth={3} />} title="Antes" body="Siete sonidos fijos, solo por usuario y sin poder subir uno propio." />
          <Callout at={T.callouts[1]} out={T.calloutsOut + 3} x={1720} y={560} tint={BRAND.success} icon={<Check size={28} strokeWidth={3} />} title="Ahora" body="Galería ampliable por intención, sonidos de la organización y propios." />
        </Camera>
      </AbsoluteFill>

      <Caption at={30} out={104} text="Abre los sonidos de notificación" />
      <Caption at={112} out={206} text="Elige un sonido por evento" />
      <Caption at={214} out={326} text="Sube tu propio sonido" />
      <Caption at={334} out={412} text="Listo para asignarlo" />

      {frame >= T.winOut && <EndCard title="Cada alerta con su sonido." highlight={['sonido']} subtitle="Central de monitoreo · Consola" fontSize={116} at={T.end} />}
    </AbsoluteFill>
  );
};

const SHIFT = launchIntroLength(0) - 8;
export const DURATION = BODY_DURATION + SHIFT;

export const ConsolaSonidos = () => (
  <AbsoluteFill style={{ background: BRAND.bg }}>
    <Backdrop />
    <Sequence from={SHIFT}>
      <Body />
    </Sequence>
    <LaunchIntro title="Sonidos personalizados" badge="NUEVO" icon={<IcoIcon name="Bell" size={84} />} />
  </AbsoluteFill>
);
