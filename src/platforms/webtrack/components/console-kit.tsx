// Piezas de la Consola (Central de monitoreo) para los clips de WD-5534. Réplicas del HTML y las
// clases reales de reactive (views/screens/Console, PR #1875, solo lectura): encabezado con estado
// y toolbar, columnas de notificaciones y casos (.case-card), EventBadge y toasts de alertas
// (ConsoleAlertToast / ConsoleAlertsSummaryToast). Textos del i18n real de Console.
import type { CSSProperties, FC, ReactNode } from 'react';
import { BellOff, BellRing, ChevronDown, Clock, FolderOpen, Gauge, MapPin, Music, Route, TriangleAlert, Wrench, X } from 'lucide-react';
import { IcoIcon } from './IcoIcon';
import '@webtrack/views/screens/Console/views/ConsoleScreen/ConsoleScreen.css';

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

/* ------------------------------------------------------------------ Button */
// Receta real de src/components/ui/button.tsx (variantes y tallas que usa la Consola).
const BUTTON_BASE =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap outline-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";
const VARIANT = {
  primary: 'bg-primary text-primary-foreground',
  ghost: 'text-foreground',
  'soft-primary': 'border border-primary-tint-border bg-primary-tint text-primary-ink',
  'soft-success': 'border border-success-tint-border bg-success-tint text-success-ink',
  'soft-secondary': 'border border-neutral-tint-border bg-control-muted text-label-foreground',
  'soft-danger': 'border border-danger-tint-border bg-danger-tint text-destructive',
  secondary: 'bg-secondary text-secondary-foreground',
  'soft-info': 'border border-info-tint-border bg-info-tint text-info-ink'
};
const SIZE = {
  default: 'h-9 px-4 py-2 has-[>svg]:px-3',
  sm: 'h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5'
};

export const Btn: FC<{
  variant?: keyof typeof VARIANT;
  size?: keyof typeof SIZE;
  className?: string;
  children?: ReactNode;
  anchor?: string;
  press?: number;
  hover?: boolean;
  style?: CSSProperties;
}> = ({ variant = 'primary', size = 'default', className, children, anchor, press = 0, hover, style }) => (
  <button
    type="button"
    data-anchor={anchor}
    className={cn(BUTTON_BASE, VARIANT[variant], SIZE[size], hover && variant === 'ghost' && 'bg-accent', className)}
    style={{ transform: press > 0 ? `scale(${1 - press * 0.07})` : undefined, ...style }}
  >
    {children}
  </button>
);

/** DefaultButton del toolbar: botón-icono; los colores de estado van en su variante soft-*. */
export const ToolBtn: FC<{ icon?: string; node?: ReactNode; variant?: keyof typeof VARIANT; anchor?: string; press?: number }> = ({
  icon,
  node,
  variant = 'soft-secondary',
  anchor,
  press
}) => (
  <Btn variant={variant} className="btn-icon" anchor={anchor} press={press}>
    {node ?? <IcoIcon name={icon ?? 'Plus'} size={16} />}
  </Btn>
);

/* --------------------------------------------------------------- EventBadge */
export type ConsoleEvent = { eventId: number; name: string; color: string; count?: number };

// Eventos del catálogo real (events-es.json). Colores de ejemplo, ya oscurecidos como hace darkenLightColor.
export const EV = {
  panico: { eventId: 1, name: 'Pánico', color: '#d92d20' },
  velocidad: { eventId: 4, name: 'Velocidad', color: '#c2410c' },
  entraGeo: { eventId: 8, name: 'Entra a Geocerca', color: '#1d4ed8' },
  saleGeo: { eventId: 9, name: 'Sale de Geocerca', color: '#7c3aed' },
  sabotaje: { eventId: 3, name: 'Sabotaje', color: '#b42318' },
  impacto: { eventId: 68, name: 'Sensor de Impacto', color: '#be123c' },
  apagado: { eventId: 12, name: 'Apagado', color: '#475467' },
  manual: { eventId: 63, name: 'Evento Manual', color: '#0e7490' },
  desconectado: { eventId: 6, name: 'Desconectado', color: '#64748b' }
} satisfies Record<string, ConsoleEvent>;

export const EventBadge: FC<{ e: ConsoleEvent; count?: number }> = ({ e, count }) => (
  <span
    data-slot="status-badge"
    data-tone="custom"
    className="status-badge status-badge--custom event-badge"
    style={{ '--status-badge-color': e.color } as CSSProperties}
  >
    <span className="shrink-0" style={{ display: 'inline-flex' }}>
      <IcoIcon name={`Alert-${e.eventId}`} size={12} />
    </span>
    <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{e.name}</span>
    {(count ?? e.count ?? 1) > 1 ? <span className="event-badge__count">{count ?? e.count}</span> : null}
  </span>
);

/* ------------------------------------------------------- NotificationItem */
export type ConsoleUnit = {
  unitId: number;
  unitName: string;
  organizationName: string;
  alerts: ConsoleEvent[];
  route?: string;
  date: string;
  unread?: boolean;
};

/** Tarjeta .case-card de la columna "Notificaciones entrantes" con sus acciones. */
export type CardFailure = { count: number; eventName: string; anchor?: string; press?: number };

export const NotificationCard: FC<{ u: ConsoleUnit; anchor?: string; style?: CSSProperties; highlight?: number; failure?: CardFailure; inReview?: number }> = ({
  u,
  anchor,
  style,
  highlight = 0,
  failure,
  inReview = 0
}) => {
  const visible = u.alerts.slice(0, 3);
  const hidden = u.alerts.length - visible.length;
  return (
    <div
      data-anchor={anchor}
      className={cn('case-card surface-card', failure && 'case-card--failure', u.unread && 'case-card--unread')}
      style={{ ...style, boxShadow: highlight > 0 ? `0 0 0 ${3 * highlight}px color-mix(in srgb, var(--primary) ${40 * highlight}%, transparent)` : undefined }}
    >
      <div className="case-card__grid">
        <div className="case-card__main">
          <h6 className="case-card__title">
            {u.unread ? <span className="unread-indicator" /> : null}
            <span className="case-card__name">{u.unitName}</span>
            {inReview > 0 && (
              <span
                className="ms-2 inline-flex w-fit shrink-0 items-center gap-1 rounded-full border border-primary-tint-border bg-primary-tint px-2 py-0.5 text-(length:--text-badge) [font-weight:var(--text-badge--font-weight)] text-primary-ink"
                style={{ opacity: inReview, transform: `scale(${0.8 + 0.2 * inReview})` }}
              >
                <Wrench className="size-3" />
                En revisión
              </span>
            )}
          </h6>
          {failure && (
            <div className="mb-2 flex items-center gap-2 rounded-control border border-warning-tint-border bg-warning-tint px-2.5 py-1.5 text-xs font-semibold text-warning-ink">
              <TriangleAlert className="size-4 shrink-0" />
              <span className="min-w-0 flex-1">
                Posible falla de equipo: {failure.count} {failure.eventName} pendientes
              </span>
              <button
                type="button"
                data-anchor={failure.anchor}
                className="inline-flex h-6 items-center gap-1 rounded-md border border-warning bg-transparent px-2 text-xs text-warning"
                style={{ transform: `scale(${1 - (failure.press ?? 0) * 0.08})` }}
              >
                <Wrench className="size-3" />
                Enviar a revisión
              </button>
            </div>
          )}
          <div className="event-alerts-row">
            {visible.map((a) => (
              <EventBadge key={a.eventId} e={a} />
            ))}
            {hidden > 0 && <span className="event-alerts-row__more">+{hidden}</span>}
          </div>
          <div className="case-card__field">
            <span className="case-card__field-label">Organización:</span> <span className="case-card__field-value">{u.organizationName}</span>
          </div>
          {u.route && (
            <div className="case-card__field">
              <span className="case-card__field-label">Ruta:</span> <span className="case-card__field-value">{u.route}</span>
            </div>
          )}
          <div className="case-card__date">{u.date}</div>
        </div>
        <div className="case-card__actions">
          <ToolBtn icon="inbox-filled" variant="primary" />
        </div>
      </div>
    </div>
  );
};

export type ConsoleCase = { caseId: number; caseName: string; unitName: string; route?: string; alerts: ConsoleEvent[]; date: string };

/** Tarjeta de la columna "Casos abiertos" (misma .case-card). */
export const CaseCard: FC<{ c: ConsoleCase }> = ({ c }) => (
  <div className="case-card surface-card">
    <div className="case-card__grid">
      <div className="case-card__main">
        <h6 className="case-card__title">
          <span className="case-card__name">
            {c.caseName}
          </span>
        </h6>
        <div className="event-alerts-row">
          {c.alerts.map((a) => (
            <EventBadge key={a.eventId} e={a} />
          ))}
        </div>
        <div className="case-card__field">
          <span className="case-card__field-label">Unidad:</span> <span className="case-card__field-value">{c.unitName}</span>
        </div>
        {c.route && (
          <div className="case-card__field">
            <span className="case-card__field-label">Ruta:</span> <span className="case-card__field-value">{c.route}</span>
          </div>
        )}
        <div className="case-card__date">{c.date}</div>
      </div>
      <div className="case-card__actions">
        <div className="flex gap-1.5">
          <ToolBtn icon="Play" variant="soft-success" />
          <ToolBtn icon="DangerZone" variant="secondary" />
          <ToolBtn icon="Communication" variant="soft-secondary" />
        </div>
      </div>
    </div>
  </div>
);

/* ----------------------------------------------------------- Encabezado */
export const ConsoleHeader: FC<{
  bellActive?: boolean;
  state?: 'Connected' | 'LicenseLimitReached';
  anchors?: Partial<Record<'bell' | 'sounds' | 'orgSounds', string>>;
  press?: Partial<Record<'bell' | 'sounds' | 'orgSounds', number>>;
}> = ({ bellActive = true, state = 'Connected', anchors = {}, press = {} }) => (
  <div className="flex items-start justify-between">
    <div>
      <h1 className="pb-0">Consola</h1>
      <div className="flex items-center">
        <h3>Consola Central</h3>
        <span
          className={cn(
            'ms-4 mb-2 inline-flex w-fit shrink-0 items-center justify-center gap-1 rounded-full border px-2 py-0.5 text-(length:--text-badge) [font-weight:var(--text-badge--font-weight)]',
            state === 'Connected' ? 'border-success-tint-border bg-success-tint text-success-ink' : 'border-danger-tint-border bg-danger-tint text-destructive'
          )}
        >
          {state === 'Connected' ? 'Conectado' : 'Sin licencias disponibles'}
        </span>
      </div>
    </div>
    <div className="flex gap-2">
      <ToolBtn icon="multiple" />
      <ToolBtn node={bellActive ? <BellRing size={18} /> : <BellOff size={18} />} variant={bellActive ? 'primary' : 'soft-secondary'} anchor={anchors.bell} press={press.bell} />
      <ToolBtn icon="Bell" anchor={anchors.sounds} press={press.sounds} />
      <ToolBtn node={<Music size={18} />} anchor={anchors.orgSounds} press={press.orgSounds} />
      <ToolBtn icon="Megaphone" variant="soft-success" />
    </div>
  </div>
);

/** SmartFilter plegado (simplificado: solo su encabezado). */
export const FiltersBar: FC = () => (
  <div className="surface-card mb-4 flex items-center justify-between" style={{ height: 50, padding: '0 18px' }}>
    <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--heading-foreground)' }}>Filtros</span>
    <ChevronDown size={18} color="var(--muted-foreground)" />
  </div>
);

export const ColumnHeader: FC<{ title: string; count: number }> = ({ title, count }) => (
  <div className="console-column-header">
    <span className="console-column-header__title">{title}</span>
    {count > 0 && <span className="console-column-header__count">{count}</span>}
  </div>
);

/* ------------------------------------------------------------- Toasts */
const ToastShell: FC<{ critical?: boolean; children: ReactNode; actions: ReactNode; style?: CSSProperties; contentOpacity?: number }> = ({ critical, children, actions, style, contentOpacity = 1 }) => (
  <div
    role="alert"
    className={cn('relative w-[360px] rounded-card border border-border bg-card p-4 text-card-foreground shadow-overlay', critical && 'border-l-4 border-l-danger')}
    style={style}
  >
    <div style={{ opacity: contentOpacity }}>
      <span className="absolute top-3 right-3 rounded-inner p-1 text-muted-foreground">
        <X size={14} />
      </span>
      <div className="flex flex-col gap-2 pr-6">{children}</div>
      <div className="mt-3 flex justify-end gap-2">{actions}</div>
    </div>
  </div>
);

const Line: FC<{ icon: ReactNode; children: ReactNode }> = ({ icon, children }) => (
  <div className="flex min-w-0 items-center gap-1.5 text-meta text-muted-foreground">
    <span className="shrink-0">{icon}</span>
    <span className="min-w-0 truncate">{children}</span>
  </div>
);

export type ToastEntry = {
  e: ConsoleEvent;
  count?: number;
  critical?: boolean;
  unitName: string;
  organizationName: string;
  location?: string;
  speed?: string;
  date: string;
  route?: string;
  pending?: number;
};

export const AlertToast: FC<{ t: ToastEntry; style?: CSSProperties; seeAnchor?: string; seePress?: number; contentOpacity?: number }> = ({ t, style, seeAnchor, seePress, contentOpacity }) => (
  <ToastShell
    critical={t.critical}
    style={style}
    contentOpacity={contentOpacity}
    actions={
      <>
        <Btn size="sm" variant="ghost">
          Descartar
        </Btn>
        <Btn size="sm" variant="primary" anchor={seeAnchor} press={seePress}>
          Ver
        </Btn>
      </>
    }
  >
    <div className="flex flex-wrap items-center gap-2">
      <EventBadge e={t.e} count={t.count} />
      {t.critical && (
        <span data-slot="status-badge" data-tone="danger" className="status-badge status-badge--danger">
          Crítica
        </span>
      )}
    </div>
    <div className="text-sm font-semibold">
      {t.unitName}
      <span className="font-normal text-muted-foreground"> · {t.organizationName}</span>
    </div>
    {(t.location || t.speed) && <Line icon={t.location ? <MapPin size={13} /> : <Gauge size={13} />}>{[t.location, t.speed].filter(Boolean).join(' · ')}</Line>}
    <Line icon={<Clock size={13} />}>{t.date}</Line>
    {t.route && <Line icon={<Route size={13} />}>{t.route}</Line>}
    {t.pending != null && t.pending > 0 && <div className="text-meta font-semibold">{t.pending === 1 ? '1 alerta sin atender' : `${t.pending} alertas sin atender`}</div>}
  </ToastShell>
);

export type SummaryRow = { e: ConsoleEvent; count?: number; label: string; time: string };

export const SummaryToast: FC<{ title: string; rows: SummaryRow[]; more: number; critical?: boolean; style?: CSSProperties; viewAllAnchor?: string; viewAllPress?: number }> = ({
  title,
  rows,
  more,
  critical,
  style,
  viewAllAnchor,
  viewAllPress
}) => (
  <ToastShell
    critical={critical}
    style={style}
    actions={
      <>
        <Btn size="sm" variant="ghost">
          Descartar
        </Btn>
        <Btn size="sm" variant="primary" anchor={viewAllAnchor} press={viewAllPress}>
          Ver todas
        </Btn>
      </>
    }
  >
    <div className="text-card-title">{title}</div>
    <ul className="flex flex-col gap-1.5">
      {rows.map((r) => (
        <li key={r.label} className="flex w-full min-w-0 items-center gap-2 rounded-inner px-1 py-0.5">
          <EventBadge e={r.e} count={r.count} />
          <span className="min-w-0 truncate text-sm">{r.label}</span>
          <span className="ml-auto shrink-0 text-meta text-muted-foreground">{r.time}</span>
        </li>
      ))}
    </ul>
    {more > 0 && <div className="text-meta text-muted-foreground">y {more} más</div>}
  </ToastShell>
);

export { FolderOpen };

/* ------------------------------------------------------- Datos de demo */
export const ORG_A = 'Transportes Alfa';
export const ORG_B = 'Logística Norte';

export const DEMO_UNITS: ConsoleUnit[] = [
  { unitId: 11, unitName: 'Camión C-118', organizationName: ORG_A, alerts: [EV.panico], date: '2026-12-08 09:03:40' },
  { unitId: 1, unitName: 'Pickup P-031', organizationName: ORG_A, alerts: [EV.saleGeo], date: '2026-12-08 08:41:12' },
  { unitId: 2, unitName: 'Camión C-077', organizationName: ORG_B, alerts: [EV.apagado, EV.desconectado], date: '2026-12-08 08:37:55' },
  { unitId: 3, unitName: 'Moto M-112', organizationName: ORG_A, alerts: [EV.entraGeo], date: '2026-12-08 08:30:04' },
  { unitId: 4, unitName: 'Furgón F-020', organizationName: ORG_B, alerts: [EV.velocidad], date: '2026-12-08 08:22:47' }
];

export const DEMO_CASES: ConsoleCase[] = [
  { caseId: 301, caseName: 'Robo reportado C-090', unitName: 'Camión C-090', route: 'Planta Norte → Mixco', alerts: [EV.panico, EV.saleGeo], date: '2026-12-08 08:12:30' },
  { caseId: 298, caseName: 'Desvío de ruta P-019', unitName: 'Pickup P-019', alerts: [EV.saleGeo], date: '2026-12-08 07:58:09' },
  { caseId: 295, caseName: 'Impacto leve F-201', unitName: 'Furgón F-201', alerts: [EV.impacto], date: '2026-12-08 07:40:51' }
];

/** Splitview de la Consola: notificaciones a la izquierda y casos a la derecha. */
export const ConsoleColumns: FC<{ units: ConsoleUnit[]; cases?: ConsoleCase[]; cardStyle?: (i: number) => CSSProperties; highlight?: Record<number, number>; anchorPrefix?: string }> = ({
  units,
  cases = DEMO_CASES,
  cardStyle,
  highlight = {},
  anchorPrefix
}) => (
  <div className="console-layout" style={{ flexGrow: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
    <div style={{ borderRight: '1px solid var(--border)', overflow: 'hidden' }}>
      <ColumnHeader title="Notificaciones entrantes" count={units.length} />
      <div style={{ padding: '0.5rem' }}>
        {units.map((x, i) => (
          <NotificationCard key={x.unitId} u={x} style={cardStyle?.(i)} highlight={highlight[x.unitId]} anchor={anchorPrefix ? `${anchorPrefix}${x.unitId}` : undefined} />
        ))}
      </div>
    </div>
    <div style={{ overflow: 'hidden' }}>
      <ColumnHeader title="Casos abiertos" count={cases.length} />
      <div style={{ padding: '0.5rem' }}>
        {cases.map((c) => (
          <CaseCard key={c.caseId} c={c} />
        ))}
      </div>
    </div>
  </div>
);
