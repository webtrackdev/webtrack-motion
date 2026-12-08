// Pantalla Notificaciones › Consola con la pestaña "Por Geocerca" y el panel "Nueva regla de geocerca"
// (WD-5527), más el aviso y el diálogo del interruptor de notificaciones a consola (WD-5526).
// Réplicas de listNotification/index.tsx, GeofenceRulesTab, SlidingPaneGeofenceRule y
// ConsoleAlertSwitch (reactive#1875, solo lectura). Textos del i18n real de Notifications y Console.
import type { CSSProperties, FC, ReactNode } from 'react';
import { BellOff, Building2, ChevronRight, Network, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { IcoIcon } from './IcoIcon';
import { Label, Menu, SelectField } from './FormKit';
import { Btn, cn } from './console-kit';
import '@webtrack/views/components/FormActions/FormActions.css';
import '@webtrack/views/components/UnderlineTabSelector/UnderlineTabSelector.css';

/* ------------------------------------------------------------ Página */
export const NotificationsPageHeader: FC = () => (
  <div className="page-header">
    <nav className="page-breadcrumb">
      <span>Notificaciones</span>
      <ChevronRight />
      <span data-slot="breadcrumb-page">Consola</span>
    </nav>
    <h1 className="page-title">Consola</h1>
  </div>
);

const TABS = [
  { id: 1, title: 'Por Unidad', icon: 'Unidades' },
  { id: 2, title: 'Por Organización', icon: 'Organization' },
  { id: 3, title: 'Por Grupo', icon: 'Groups' },
  { id: 4, title: 'Por Geocerca', icon: 'Geofences' }
];

export const NotificationTabs: FC<{ active: number; anchorPrefix?: string }> = ({ active, anchorPrefix }) => (
  <ul className="nav nav-pills">
    {TABS.map((t) => (
      <li className="nav-item" key={t.id}>
        <a data-anchor={anchorPrefix ? `${anchorPrefix}${t.id}` : undefined} className={cn('nav-link group', active === t.id && 'active')} style={{ lineHeight: 1, display: 'flex', alignItems: 'center' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: 32, width: 32 }}>
            <IcoIcon name={t.icon} size={18} />
          </div>
          <span className="font-bold">{t.title}</span>
        </a>
      </li>
    ))}
  </ul>
);

/** Toolbar de la pestaña: AddButton (soft-success), EditButton (soft-warning) y DeleteButton (soft-danger). */
export const RulesToolbar: FC<{ addAnchor?: string; addPress?: number }> = ({ addAnchor, addPress = 0 }) => (
  <div className="flex justify-end gap-2" style={{ margin: '12px 0' }}>
    <button type="button" data-anchor={addAnchor} className="btn-icon inline-flex size-9 items-center justify-center rounded-md border border-success-tint-border bg-success-tint text-success-ink" style={{ transform: `scale(${1 - addPress * 0.07})` }}>
      <Plus size={16} />
    </button>
    <button type="button" className="btn-icon inline-flex size-9 items-center justify-center rounded-md border border-warning-tint-border bg-warning-tint text-warning-ink opacity-50">
      <Pencil size={16} />
    </button>
    <button type="button" className="btn-icon inline-flex size-9 items-center justify-center rounded-md border border-danger-tint-border bg-danger-tint text-destructive opacity-50">
      <Trash2 size={16} />
    </button>
  </div>
);

export type RuleRow = { geofence: string; trigger: string; console: string; scope: string; active: number; org: string };

const COLS = '1.4fr 1fr 1.2fr 1.4fr 0.9fr 1.2fr';
export const RulesTable: FC<{ rows: RuleRow[]; rowStyle?: (i: number) => CSSProperties }> = ({ rows, rowStyle }) => (
  <div className="surface-card" style={{ padding: '6px 0' }}>
    <div style={{ display: 'grid', gridTemplateColumns: COLS, padding: '12px 22px', fontSize: 11, fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--muted-foreground)' }}>
      <span>Geocerca</span>
      <span>Avisar al</span>
      <span>Consola</span>
      <span>Aplica a</span>
      <span>Unidades activas</span>
      <span>Organización</span>
    </div>
    {rows.map((r, i) => (
      <div key={r.geofence + r.scope} style={{ display: 'grid', gridTemplateColumns: COLS, padding: '13px 22px', fontSize: 13, borderTop: '1px solid var(--border)', color: 'var(--foreground)', alignItems: 'center', ...rowStyle?.(i) }}>
        <span style={{ fontWeight: 700 }}>{r.geofence}</span>
        <span>{r.trigger}</span>
        <span>{r.console}</span>
        <span>{r.scope}</span>
        <span>{r.active}</span>
        <span>{r.org}</span>
      </div>
    ))}
  </div>
);

/* ------------------------------------------------------------ Panel */
const Radio: FC<{ on?: boolean; children: ReactNode; anchor?: string }> = ({ on, children, anchor }) => (
  <div data-anchor={anchor} className="flex items-center gap-2" style={{ fontSize: 13, color: 'var(--foreground)' }}>
    <span style={{ width: 16, height: 16, borderRadius: '50%', border: `1.5px solid ${on ? 'var(--primary)' : 'var(--input)'}`, display: 'grid', placeItems: 'center' }}>
      {on && <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--primary)' }} />}
    </span>
    {children}
  </div>
);

export type RulePaneState = {
  p: number;
  geofence: string;
  geofenceOpen: number;
  geofenceHover: number | null;
  trigger: 1 | 2 | 3;
  console: string;
  scope: 'O' | 'G' | 'U';
  notice: boolean;
  savePress: number;
  noticeBtnPress?: number;
};

export const GEOFENCES = ['Bodega Central', 'Planta Norte', 'CEDI Villa Nueva'];

export const GeofenceRulePane: FC<{ s: RulePaneState }> = ({ s }) => (
  <>
    <div style={{ position: 'absolute', inset: 0, background: 'rgba(15,23,40,.35)', opacity: s.p }} />
    <div
      style={{
        position: 'absolute',
        right: 0,
        top: 0,
        width: 800,
        height: 810,
        background: 'var(--card)',
        boxShadow: '-24px 0 60px -20px rgba(15,23,40,.35)',
        transform: `translateX(${(1 - s.p) * 820}px)`
      }}
    >
      <div style={{ height: 70, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 28px', borderBottom: '1px solid var(--border)' }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--heading-foreground)' }}>Nueva regla de geocerca</div>
          <div style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>Consola</div>
        </div>
        <X size={18} style={{ color: 'var(--muted-foreground)' }} />
      </div>
      <div style={{ padding: '18px 28px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 20px' }}>
          <div style={{ marginBottom: 12 }}>
            <Label>Operador</Label>
            <SelectField value="Operador Demo" />
          </div>
          <div style={{ marginBottom: 12 }}>
            <Label>Organización</Label>
            <SelectField value="Transportes Alfa" />
          </div>
        </div>
        <div style={{ marginBottom: 12, position: 'relative', zIndex: 20 }}>
          <Label required>Geocerca</Label>
          <SelectField value={s.geofence} placeholder="Seleccione..." anchor="geofence" open={s.geofenceOpen > 0.5}>
            <Menu open={s.geofenceOpen} options={GEOFENCES} prefix="geo-opt" hover={s.geofenceHover} selected={s.geofence} />
          </SelectField>
        </div>
        <div style={{ marginBottom: 16 }}>
          <Label>Avisar al</Label>
          <div className="mt-2 flex flex-wrap gap-6">
            <Radio on={s.trigger === 1}>Entrar</Radio>
            <Radio on={s.trigger === 2} anchor="trigger2">
              Salir
            </Radio>
            <Radio on={s.trigger === 3}>Entrar y salir</Radio>
          </div>
        </div>
        <div style={{ marginBottom: 12 }}>
          <Label required>Consola</Label>
          <SelectField value={s.console} />
        </div>
        <div className="mt-2">
          <Label>Aplica a</Label>
          <div className="underline-tab underline-tab--md mt-2 mb-4">
            {(
              [
                ['O', 'Por Organización'],
                ['G', 'Por Grupo'],
                ['U', 'Unidades']
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" data-anchor={`scope${id}`} className={cn('underline-tab__btn', s.scope === id && 'underline-tab__btn--active')}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-meta text-muted-foreground">
          {s.scope === 'G'
            ? 'Aplica a las unidades del grupo asignadas a la geocerca, incluidas las que se agreguen después.'
            : s.scope === 'U'
              ? 'Aplica solo a las unidades seleccionadas que estén asignadas a la geocerca.'
              : 'Aplica a las unidades de la organización asignadas a la geocerca, incluidas las que se asignen después.'}
        </p>
        {s.notice && <AlertSwitchNotice press={s.noticeBtnPress ?? 0} />}
      </div>
      <div className="form-actions form-actions--lg form-actions--footer" style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <button type="button" className="form-actions__save" data-anchor="save" style={{ transform: `scale(${1 - s.savePress * 0.06})` }}>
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

/* --------------------------------------------- Interruptor (WD-5526) */
export const AlertSwitchNotice: FC<{ press: number }> = ({ press }) => (
  <div
    data-slot="alert"
    className="relative mt-2 grid w-full grid-cols-[calc(var(--spacing)*4)_1fr] items-start gap-x-3 gap-y-0.5 rounded-lg border border-warning/30 bg-warning/15 px-4 py-3 text-(length:--text-alert) text-warning"
  >
    <BellOff className="size-4 translate-y-0.5" />
    <div className="col-start-2 font-medium">Notificaciones a consola deshabilitadas</div>
    <div className="col-start-2 text-warning/90">
      <p>La organización Transportes Alfa tiene apagadas las notificaciones a consola. Las alertas no llegarán a ninguna consola hasta habilitarlas.</p>
      <button
        type="button"
        data-anchor="noticeEnable"
        className="mt-2 inline-flex h-8 items-center rounded-md border border-warning bg-transparent px-3 text-sm font-medium text-warning"
        style={{ transform: `scale(${1 - press * 0.07})` }}
      >
        Habilitar
      </button>
    </div>
  </div>
);

export const AlertSwitchDialog: FC<{ p: number; enablePress: number; resolved?: boolean }> = ({ p, enablePress, resolved }) => (
  <div style={{ position: 'absolute', inset: 0, zIndex: 40, pointerEvents: 'none' }}>
    <div className="bg-black/50" style={{ position: 'absolute', inset: 0, opacity: p }} />
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ transform: `scale(${0.95 + 0.05 * p})`, opacity: p, width: 520 }}>
        <div className="relative grid w-full gap-4 rounded-card border bg-popover p-6 shadow-float">
          <span className="absolute top-4 right-4 opacity-70">
            <X className="size-4" />
          </span>
          <div className="flex flex-col gap-2 text-left">
            <div className="text-lg leading-none font-semibold">Notificaciones a consola deshabilitadas</div>
            <div className="text-sm text-muted-foreground">
              {resolved
                ? 'Las notificaciones a consola ya están habilitadas.'
                : 'Las notificaciones a consola están deshabilitadas a nivel de organización. Mientras sigan así no se generan alertas hacia consolas.'}
            </div>
          </div>
          <ul className="flex flex-col gap-2">
            <li className="flex items-center gap-2 rounded-control border border-border px-3 py-2">
              <Building2 size={16} className="shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">Transportes Alfa</div>
                <div className="text-meta text-muted-foreground">Organización · 48 unidades</div>
              </div>
              <span data-slot="status-badge" className="status-badge status-badge--warning">
                Puedes habilitarlo
              </span>
            </li>
          </ul>
          <div className="flex flex-row justify-end gap-2">
            <Btn variant="ghost">Cancelar</Btn>
            <button type="button" className="inline-flex h-9 items-center rounded-md border border-secondary px-4 text-sm font-medium text-secondary">
              Guardar de todos modos
            </button>
            <Btn variant="primary" anchor="dlgEnable" press={enablePress}>
              Habilitar y continuar
            </Btn>
          </div>
        </div>
      </div>
    </div>
  </div>
);

export { Network };
