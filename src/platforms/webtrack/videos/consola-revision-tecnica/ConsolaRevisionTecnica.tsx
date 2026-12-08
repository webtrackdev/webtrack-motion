// Clip WD-5542: una unidad con el equipo dañado (por ejemplo un botón de pánico pegado) se marca como
// "Posible falla de equipo"; desde la tarjeta se envía a revisión técnica con el motivo y sus eventos
// dejan de aparecer en la consola hasta cerrar la revisión (NotificationItem + SendToReviewDialog,
// reactive#1875).
import { useRef, type FC } from 'react';
import { Check, ChevronDown, ChevronRight, CircleAlert, CircleCheck, CircleDot, ClipboardList, Hourglass, Info, PauseCircle, ShieldOff, TriangleAlert, Wrench, X } from 'lucide-react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { SPRING, kf, sp } from '../../../../core/anim';
import { Backdrop } from '../../../../core/Backdrop';
import { Camera, type CamKey } from '../../../../core/Camera';
import { AppWindow, uiToStage, windowMotion } from '../../../../core/AppWindow';
import { Cursor, type Waypoint } from '../../../../core/Cursor';
import { Callout } from '../../../../core/Callout';
import { Caption } from '../../../../core/Caption';
import { useAnchors } from '../../../../core/anchors';
import { caretOn, typed, typedEnd } from '../../../../core/typing';
import { EndCard } from '../../../../core/templates/EndCard';
import { LaunchIntro, launchIntroLength } from '../../../../core/templates/LaunchIntro';
import { BRAND } from '../../platform';
import { fontFamily, waitUntilDone } from '../../fonts';
import { IcoIcon } from '../../components/IcoIcon';
import { KpiCards, SwitchUI, type KpiItem } from '../../components/jobshub-kit';
import { CaseCard, ColumnHeader, ConsoleHeader, DEMO_CASES, DEMO_UNITS, EV, FiltersBar, NotificationCard, cn, type ConsoleUnit } from '../../components/console-kit';
import '../../style.css';

const REASON = 'Botón de pánico dañado, envía alertas sin que nadie lo presione.';
const T = {
  clickSend: 56,
  dialogIn: 60,
  clickRisk: 128,
  clickReason: 156,
  typeStart: 162,
  clickSubmit: 0,
  sent: 0,
  catalog: 0,
  callouts: [0, 0],
  calloutsOut: 0,
  winOut: 0,
  end: { title: 0, subtitle: 0, logo: 0 }
};
T.clickSubmit = typedEnd(REASON, T.typeStart, 1.1) + 18;
T.sent = T.clickSubmit + 8;
T.catalog = T.sent + 66;
T.callouts = [T.catalog + 120, T.catalog + 136];
T.calloutsOut = T.callouts[0] + 68;
T.winOut = T.calloutsOut + 6;
T.end = { title: T.winOut + 10, subtitle: T.winOut + 26, logo: T.winOut + 38 };
const BODY_DURATION = T.winOut + 90;
const fontsReady = waitUntilDone();
const pulse = (f: number, c: number) => kf(f, [c + 1, c + 4, c + 10], [0, 1, 0]);

const C118: ConsoleUnit = { unitId: 11, unitName: 'Camión C-118', organizationName: 'Transportes Alfa', alerts: [{ ...EV.panico, count: 24 }], date: '2026-12-08 09:03:40', unread: true };
const OTHERS = DEMO_UNITS.slice(1, 4);

const chip = (active: boolean) =>
  cn(
    'inline-flex h-(--app-control-h-sm) items-center gap-1.5 rounded-full border px-3 text-sm font-semibold',
    active ? 'border-primary-tint-border bg-primary-tint text-primary-ink' : 'border-input bg-card text-label-foreground'
  );

const SendDialog: FC<{ p: number; risk: boolean; reason: string; caret: boolean; riskPress: number; submitPress: number }> = ({ p, risk, reason, caret, riskPress, submitPress }) => (
  <div style={{ position: 'absolute', inset: 0, zIndex: 40, pointerEvents: 'none' }}>
    <div className="bg-black/50" style={{ position: 'absolute', inset: 0, opacity: p }} />
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ transform: `scale(${0.95 + 0.05 * p})`, opacity: p, width: 576 }}>
        <div className="relative grid w-full gap-4 rounded-card border bg-popover p-6 shadow-float">
          <span className="absolute top-4 right-4 opacity-70">
            <X className="size-4" />
          </span>
          <div className="flex items-start gap-3">
            <div data-slot="icon-tile" className="icon-tile">
              <Wrench size={18} />
            </div>
            <div className="flex flex-col gap-1">
              <div className="text-lg leading-none font-semibold">Enviar Camión C-118 a revisión</div>
              <div className="text-sm text-muted-foreground">Transportes Alfa · Los eventos elegidos dejan de aparecer en la consola hasta que se cierre la revisión</div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 rounded-tile bg-muted p-3">
            <div className="flex flex-col gap-0.5">
              <span className="form-label mb-0">Última hora</span>
              <span className="text-xl font-extrabold text-heading-foreground tabular-nums">24</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="form-label mb-0">Últimas 24 h</span>
              <span className="text-xl font-extrabold text-heading-foreground tabular-nums">312</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="form-label mb-0">Primera / última</span>
              <span className="text-sm font-bold text-heading-foreground tabular-nums">08:12 / 09:03</span>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="form-label mb-0">Eventos a revisar</span>
            <div className="flex flex-wrap gap-2">
              <span className={chip(false)}>Todos los eventos</span>
              <span className={chip(true)}>
                <Check className="size-3.5" />
                Pánico <span className="tabular-nums opacity-80">· 312</span>
              </span>
              <span className={chip(false)}>
                Desconectado <span className="tabular-nums opacity-80">· 3</span>
              </span>
            </div>
            <span className="text-xs text-muted-foreground">Cantidades de las últimas 24 h. Los eventos no elegidos siguen llegando normal.</span>
          </div>
          <div className="relative grid w-full grid-cols-[calc(var(--spacing)*4)_1fr] items-start gap-x-3 gap-y-0.5 rounded-lg border border-destructive/30 bg-destructive/15 px-4 py-3 text-(length:--text-alert) text-destructive">
            <TriangleAlert className="size-4 translate-y-0.5" />
            <div className="col-start-2 font-medium">Vas a enviar Pánico a revisión</div>
            <div className="col-start-2 flex flex-col gap-2 text-destructive/90">
              <span>Si esta unidad tiene una emergencia real, no aparecerá en ninguna consola hasta que se cierre la revisión.</span>
              <span className="flex items-center gap-2 font-semibold">
                <span
                  data-anchor="risk"
                  className={cn('grid size-4 place-items-center rounded-[4px] border', risk ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card')}
                  style={{ transform: `scale(${1 - riskPress * 0.15})` }}
                >
                  {risk && <Check size={12} strokeWidth={3} />}
                </span>
                Entiendo el riesgo
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="form-label mb-0">
              Motivo <span className="text-destructive">*</span>
            </span>
            <div data-anchor="reason" className="rounded-md border border-input px-3 py-2 text-sm" style={{ minHeight: 64, color: reason ? 'var(--foreground)' : 'var(--placeholder)' }}>
              {reason || 'Por ejemplo: botón de pánico pegado, el piloto confirma que no hay emergencia.'}
              {reason && caret && <span style={{ borderLeft: '1.5px solid var(--foreground)', marginLeft: 1 }}>&nbsp;</span>}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-center text-xs text-muted-foreground">La revisión queda pendiente en Revisiones técnicas con el motivo y la evidencia de arriba.</span>
            <div className="flex justify-center gap-2">
              <span className="inline-flex h-(--app-control-h) items-center rounded-md border bg-background px-4 text-sm font-medium shadow-xs">Cancelar</span>
              <span
                data-anchor="submit"
                className={cn('inline-flex h-(--app-control-h) items-center gap-2 rounded-control bg-(image:--brand-gradient) px-5 text-sm font-medium text-primary-foreground shadow-primary', !(risk && reason) && 'opacity-50')}
                style={{ transform: `scale(${1 - submitPress * 0.06})` }}
              >
                <Wrench className="size-4" />
                Enviar a revisión
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
);


/* ------------------------------------------- Revisiones técnicas (catálogo) */
const KPIS: KpiItem[] = [
  { key: 'open', title: 'Abiertas', icon: <ClipboardList size={18} />, tone: 'primary', value: 3, detail: '1 pendientes · 2 en revisión o downtime' },
  { key: 'overdue', title: 'Vencidas', icon: <CircleAlert size={18} />, tone: 'danger', value: 1, detail: 'Abiertas hace más de 7 días' },
  { key: 'withheld', title: 'Alertas retenidas hoy', icon: <ShieldOff size={18} />, tone: 'info', value: 418, detail: 'Guardadas como evidencia, no llegaron a la consola' },
  { key: 'downtimes', title: 'Downtimes viejos', icon: <PauseCircle size={18} />, tone: 'warning', value: 2, detail: 'Más de 30 días abiertos' }
];
const filterBtn = (active: boolean) =>
  cn(
    'inline-flex h-(--app-control-h-sm) items-center gap-2 rounded-control border px-3 text-sm font-semibold',
    active ? 'border-primary-tint-border bg-primary-tint text-primary-ink' : 'border-input bg-card text-label-foreground'
  );
const Spark: FC<{ v: number[] }> = ({ v }) => {
  const max = Math.max(1, ...v);
  return (
    <div className="flex h-5 items-end gap-0.5">
      {v.map((x, i) => (
        <span key={i} className={i === v.length - 1 ? 'w-1.5 bg-primary' : 'w-1.5 bg-primary-tint-strong'} style={{ height: `${Math.max(8, (x / max) * 100)}%` }} />
      ))}
    </div>
  );
};
const tone = (t: string) => `status-badge status-badge--${t}`;
const age = (t: 'success' | 'warning' | 'danger', label: string) => {
  const c = { success: 'border-success-tint-border bg-success-tint text-success-ink', warning: 'border-warning-tint-border bg-warning-tint text-warning-ink', danger: 'border-danger-tint-border bg-danger-tint text-destructive' }[t];
  return <span className={cn('inline-flex w-fit items-center rounded-full border px-2 py-0.5 text-(length:--text-badge) [font-weight:var(--text-badge--font-weight)]', c)}>{label}</span>;
};
const REVIEW_ROWS = [
  { unit: 'Camión C-118', events: 'Pánico', status: [1, 'Pendiente', 'warning'] as const, age: age('success', '0 h'), withheld: '0', spark: [0, 0, 0, 0, 0, 0, 1], reason: REASON, date: '08/12/2026 09:05', by: 'Ana Morales', isNew: true },
  { unit: 'Furgón F-342', events: 'Sabotaje', status: [2, 'En revisión', 'info'] as const, age: age('warning', '3 d'), withheld: '1,204', spark: [120, 340, 260, 190, 150, 90, 54], reason: 'Sensor de sabotaje con falso contacto.', date: '05/12/2026 14:20', by: 'Diego Paz', isNew: false },
  { unit: 'Pickup P-019', events: 'Todos los eventos', status: [2, 'En revisión', 'info'] as const, age: age('danger', '9 d'), withheld: '3,876', spark: [610, 580, 640, 520, 590, 470, 364], reason: 'Equipo reinicia en ciclo, se envió a técnico.', date: '29/11/2026 10:02', by: 'Lucía Barrios', isNew: false }
];
const COLS = '1fr 0.7fr 0.8fr 0.9fr 0.6fr 0.7fr 0.8fr 2fr 1fr 0.9fr';
const CatalogPage: FC<{ glow: number }> = ({ glow }) => (
  <div style={{ position: 'absolute', inset: 0, padding: '22px 28px', background: 'var(--background)' }}>
    <div className="page-header">
      <nav className="page-breadcrumb">
        <span>General</span>
        <ChevronRight />
        <span data-slot="breadcrumb-page">Revisiones técnicas</span>
      </nav>
      <h1 className="page-title">Revisiones técnicas</h1>
      <p style={{ fontSize: 13, color: 'var(--muted-foreground)', marginTop: 4 }}>Unidades enviadas a revisión por falla de equipo y downtimes que llevan tiempo abiertos</p>
    </div>
    <div style={{ marginTop: 14 }}>
      <KpiCards items={KPIS} />
    </div>
    <section className="surface-card mb-4 flex flex-col gap-3 p-4" style={{ marginTop: 4 }}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={filterBtn(false)}>
          Transportes Alfa
          <ChevronDown className="size-4 opacity-70" />
        </span>
        <span className={filterBtn(true)}>
          <CircleDot className="size-4" />
          Estado: Abiertas
          <ChevronDown className="size-4 opacity-70" />
        </span>
        <span className={filterBtn(false)}>
          <Hourglass className="size-4" />
          Antigüedad
          <ChevronDown className="size-4 opacity-70" />
        </span>
        <span className="ms-2 flex items-center gap-2 text-sm text-label-foreground">
          <SwitchUI checked={false} />
          Incluir downtimes
        </span>
      </div>
    </section>
    <div className="flex justify-end" style={{ marginBottom: 10 }}>
      <span className="btn-icon inline-flex size-9 items-center justify-center rounded-md border border-neutral-tint-border bg-control-muted text-label-foreground opacity-50">
        <Info size={16} />
      </span>
    </div>
    <div className="surface-card" style={{ padding: '6px 0' }}>
      <div style={{ display: 'grid', gridTemplateColumns: COLS, gap: 8, padding: '10px 18px', fontSize: 10.5, fontWeight: 800, letterSpacing: '.05em', textTransform: 'uppercase', color: 'var(--muted-foreground)' }}>
        {['Unidad', 'Tipo', 'Eventos', 'Estado', 'Abierta', 'Retenidas', 'Frecuencia 7 d', 'Motivo', 'Fecha', 'Enviada por'].map((c) => (
          <span key={c}>{c}</span>
        ))}
      </div>
      {REVIEW_ROWS.map((r) => (
        <div
          key={r.unit}
          style={{
            display: 'grid',
            gridTemplateColumns: COLS,
            gap: 8,
            padding: '11px 18px',
            fontSize: 12,
            borderTop: '1px solid var(--border)',
            color: 'var(--foreground)',
            alignItems: 'center',
            background: r.isNew ? `color-mix(in srgb, var(--success) ${14 * glow}%, transparent)` : undefined
          }}
        >
          <span style={{ fontWeight: 700 }}>{r.unit}</span>
          <span>
            <span className={tone('primary')}>
              <span className="status-dot" />
              Revisión
            </span>
          </span>
          <span>{r.events}</span>
          <span>
            <span className={tone(r.status[2])}>
              <span className="status-dot" />
              {r.status[1]}
            </span>
          </span>
          <span>{r.age}</span>
          <span>{r.withheld}</span>
          <Spark v={r.spark} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.reason}</span>
          <span>{r.date}</span>
          <span>{r.by}</span>
        </div>
      ))}
    </div>
  </div>
);

const Body = () => {
  const frame = useCurrentFrame();
  const ref = useRef<HTMLDivElement>(null);
  const anchors = useAnchors(ref, fontsReady);
  const A = (n: string, dx = 0, dy = 0) => (anchors?.[n] ? { x: anchors[n].cx + dx, y: anchors[n].cy + dy } : { x: 0, y: 0 });

  const dialog = frame < T.dialogIn ? 0 : Math.min(sp(frame, T.dialogIn, SPRING.snappy), 1 - kf(frame, [T.clickSubmit + 2, T.clickSubmit + 10], [0, 1]));
  const sent = frame >= T.sent;
  const inReview = sent ? sp(frame, T.sent + 4, SPRING.pop) : 0;
  const cat = frame < T.catalog ? 0 : sp(frame, T.catalog, SPRING.smooth);
  const catGlow = kf(frame, [T.catalog + 20, T.catalog + 32, T.catalog + 90, T.catalog + 104], [0, 1, 1, 0]);
  const toast = frame < T.sent ? 0 : Math.min(sp(frame, T.sent, SPRING.snappy), 1 - kf(frame, [T.sent + 70, T.sent + 82], [0, 1]));

  const cursor: Waypoint[] | null = anchors && [
    { f: T.clickSend - 30, ...A('sendReview', -120, 110) },
    { f: T.clickSend, ...A('sendReview'), click: true },
    { f: T.clickRisk, ...A('risk'), click: true },
    { f: T.clickReason, ...A('reason', -120, 0), click: true },
    { f: T.clickSubmit, ...A('submit'), click: true }
  ];

  const card = uiToStage(360, 250);
  const dialogC = uiToStage(720, 405);
  const reasonC = uiToStage(720, 560);
  const rowsC = uiToStage(720, 470);
  const cam: CamKey[] = [
    { f: 0, fx: 960, fy: 540, z: 1, rx: 0, ry: 0 },
    { f: 20, fx: 960, fy: 540, z: 1 },
    { f: 42, fx: card.x, fy: card.y, z: 1.75 },
    { f: 62, fx: card.x, fy: card.y, z: 1.75 },
    { f: 84, fx: dialogC.x, fy: dialogC.y, z: 1.3 },
    { f: 120, fx: dialogC.x, fy: dialogC.y, z: 1.3 },
    { f: 140, fx: reasonC.x, fy: reasonC.y, z: 1.55 },
    { f: T.clickSubmit - 4, fx: reasonC.x, fy: reasonC.y + 30, z: 1.55 },
    { f: T.sent + 20, fx: card.x, fy: card.y, z: 1.75 },
    { f: T.catalog - 4, fx: card.x, fy: card.y, z: 1.75 },
    { f: T.catalog + 20, fx: 960, fy: 540, z: 1.02 },
    { f: T.catalog + 40, fx: 960, fy: 540, z: 1.02 },
    { f: T.catalog + 64, fx: rowsC.x, fy: rowsC.y, z: 1.2 },
    { f: T.callouts[0] - 16, fx: rowsC.x, fy: rowsC.y, z: 1.2, rx: 0, ry: 0 },
    { f: T.callouts[0] + 18, fx: 1300, fy: 560, z: 0.88, rx: 4, ry: -12 },
    { f: T.winOut, fx: 1320, fy: 560, z: 0.9, rx: 4, ry: -12 }
  ];

  const units = [C118, ...OTHERS];

  return (
    <AbsoluteFill style={{ fontFamily, background: BRAND.bg }}>
      <Backdrop />
      <AbsoluteFill style={{ visibility: frame < T.winOut + 26 ? 'visible' : 'hidden' }}>
        <Camera keys={cam}>
          <AppWindow style={{ ...windowMotion(frame, 0, T.winOut), background: 'var(--background)' }}>
            <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
              <div style={{ position: 'absolute', inset: 0, padding: '22px 28px', display: 'flex', flexDirection: 'column', opacity: 1 - cat }}>
                <ConsoleHeader />
                <FiltersBar />
                <div className="console-layout" style={{ flexGrow: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                  <div style={{ borderRight: '1px solid var(--border)', overflow: 'hidden' }}>
                    <ColumnHeader title="Notificaciones entrantes" count={units.length} />
                    <div style={{ padding: '0.5rem' }}>
                      {units.map((x, i) =>
                        i === 0 ? (
                          <NotificationCard
                            key={x.unitId}
                            u={sent ? { ...x, unread: false } : x}
                            failure={sent ? undefined : { count: 24, eventName: 'Pánico', anchor: 'sendReview', press: pulse(frame, T.clickSend) }}
                            inReview={inReview}
                          />
                        ) : (
                          <NotificationCard key={x.unitId} u={x} />
                        )
                      )}
                    </div>
                  </div>
                  <div style={{ overflow: 'hidden' }}>
                    <ColumnHeader title="Casos abiertos" count={DEMO_CASES.length} />
                    <div style={{ padding: '0.5rem' }}>
                      {DEMO_CASES.map((c) => (
                        <CaseCard key={c.caseId} c={c} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              {frame >= T.catalog && (
                <div style={{ position: 'absolute', inset: 0, opacity: cat, transform: `translateX(${(1 - cat) * 40}px)` }}>
                  <CatalogPage glow={catGlow} />
                </div>
              )}
              <SendDialog
                p={dialog}
                risk={frame >= T.clickRisk + 2}
                reason={typed(frame, REASON, T.typeStart, 1.1)}
                caret={frame < T.clickSubmit && caretOn(frame)}
                riskPress={pulse(frame, T.clickRisk)}
                submitPress={pulse(frame, T.clickSubmit)}
              />
              <div
                style={{
                  position: 'absolute',
                  top: 24,
                  right: 24,
                  width: 340,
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
                Unidad enviada a revisión técnica
              </div>
            </div>
            {cursor && <Cursor path={cursor} hideAt={T.clickSubmit + 16} scale={0.85} />}
          </AppWindow>
          <Callout at={T.callouts[0]} out={T.calloutsOut} x={1690} y={330} tint={BRAND.danger} icon={<X size={28} strokeWidth={3} />} title="Antes" body="Un equipo dañado saturaba la consola y solo se atendía alerta por alerta." />
          <Callout at={T.callouts[1]} out={T.calloutsOut + 3} x={1720} y={560} tint={BRAND.success} icon={<Check size={28} strokeWidth={3} />} title="Ahora" body="La envías a revisión técnica con su evidencia y la sigues en un catálogo." />
        </Camera>
      </AbsoluteFill>

      <Caption at={30} out={84} text="La consola detecta una posible falla" />
      <Caption at={90} out={150} text="Elige los eventos y confirma el riesgo" />
      <Caption at={156} out={T.clickSubmit} text="Escribe el motivo" />
      <Caption at={T.sent + 6} out={T.catalog - 2} text="La unidad queda en revisión" />
      <Caption at={T.catalog + 6} out={T.callouts[0] - 6} text="Y la sigues en Revisiones técnicas" />

      {frame >= T.winOut && <EndCard title="Menos ruido, más control." highlight={['control']} subtitle="Central de monitoreo · Consola" fontSize={120} at={T.end} />}
    </AbsoluteFill>
  );
};

const SHIFT = launchIntroLength(0) - 8;
export const DURATION = BODY_DURATION + SHIFT;

export const ConsolaRevisionTecnica = () => (
  <AbsoluteFill style={{ background: BRAND.bg }}>
    <Backdrop />
    <Sequence from={SHIFT}>
      <Body />
    </Sequence>
    <LaunchIntro title="Revisión técnica" badge="NUEVO" icon={<IcoIcon name="Tool" size={84} />} />
  </AbsoluteFill>
);
