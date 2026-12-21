import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Inbox, Loader2, X, type LucideIcon } from 'lucide-react';
import { cx } from '../../lib/format';
import { DIFFICULTY_META, STATUS_META } from '../../lib/domain';

// ───────────── Buttons ─────────────
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
export function Button({ variant = 'secondary', icon: Icon, loading, children, className, size = 'md', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon?: LucideIcon; loading?: boolean; size?: 'sm' | 'md' }) {
  const v = {
    primary: 'bg-gold text-gold-ink hover:brightness-110 border border-gold shadow-[0_6px_18px_-8px_var(--gold)]',
    secondary: 'bg-surface-2 text-ink border border-line hover:border-line-strong hover:bg-surface-3',
    ghost: 'text-ink-2 hover:text-ink hover:bg-surface-2 border border-transparent',
    danger: 'bg-transparent text-scarlet border border-[color-mix(in_oklab,var(--scarlet)_45%,transparent)] hover:bg-[color-mix(in_oklab,var(--scarlet)_12%,transparent)]',
  }[variant];
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={cx('inline-flex items-center justify-center gap-2 rounded-[10px] font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap',
        size === 'sm' ? 'h-8 px-3 text-[12.5px]' : 'h-[38px] px-4 text-[13.5px]', v, className)}
    >
      {loading ? <Loader2 size={15} className="animate-spin" /> : Icon ? <Icon size={size === 'sm' ? 14 : 16} strokeWidth={2} /> : null}
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, label, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button {...rest} title={label} aria-label={label} className={cx('inline-grid place-items-center h-8 w-8 rounded-lg text-ink-2 hover:text-ink hover:bg-surface-3 transition cursor-pointer disabled:opacity-40', className)}>
      <Icon size={16} />
    </button>
  );
}

// ───────────── Layout primitives ─────────────
export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow: string; title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 mb-6 animate-rise">
      <div className="min-w-0">
        <div className="eyebrow flex items-center gap-2"><span className="inline-block h-px w-6 bg-gold" />{eyebrow}</div>
        <h1 className="display text-[28px] font-bold mt-2 text-ink">{title}</h1>
        {subtitle && <p className="text-ink-2 mt-1 max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({ title, icon: Icon, actions, children, className, bodyClass, ticks = true }: { title?: ReactNode; icon?: LucideIcon; actions?: ReactNode; children: ReactNode; className?: string; bodyClass?: string; ticks?: boolean }) {
  return (
    <section className={cx('panel', ticks && 'panel-ticks', className)}>
      {title && (
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-line">
          <h2 className="flex items-center gap-2 text-[13px] font-semibold tracking-wide uppercase text-ink-2">
            {Icon && <Icon size={15} className="text-gold" />}{title}
          </h2>
          {actions}
        </div>
      )}
      <div className={cx('p-5', bodyClass)}>{children}</div>
    </section>
  );
}

export function StatTile({ label, value, icon: Icon, accent = 'var(--gold)', hint }: { label: string; value: ReactNode; icon: LucideIcon; accent?: string; hint?: string }) {
  return (
    <div className="panel relative overflow-hidden px-5 py-4 group" title={hint}>
      <div className="absolute -right-6 -top-6 h-24 w-24 rotate-12 opacity-[0.08] transition-transform group-hover:rotate-[24deg]" style={{ color: accent }}><Icon size={96} /></div>
      <div className="flex items-center gap-2 eyebrow"><span className="h-1.5 w-1.5 rotate-45" style={{ background: accent }} />{label}</div>
      <div className="mt-2 font-display text-[30px] font-bold tabular-nums leading-none" style={{ color: accent }}>{value}</div>
      {hint && <div className="text-[11.5px] text-muted mt-1.5 truncate">{hint}</div>}
    </div>
  );
}

// ───────────── Badges ─────────────
export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const m = STATUS_META[status] ?? { label: status, color: 'var(--muted)' };
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap', className)}
      style={{ color: m.color, background: `color-mix(in oklab, ${m.color} 13%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${m.color} 30%, transparent)` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.color }} />{m.label}
    </span>
  );
}

/** Hexagonal difficulty chip (E…S). */
export function DifficultyBadge({ level, showLabel, size = 26 }: { level: string; showLabel?: boolean; size?: number }) {
  const m = DIFFICULTY_META[level] ?? DIFFICULTY_META.E;
  return (
    <span className="inline-flex items-center gap-2" title={`Difficulty ${level} — ${m.label}`}>
      <span className="relative inline-grid place-items-center font-display font-bold" style={{ width: size, height: size, color: m.color, fontSize: size * 0.5 }}>
        <svg viewBox="0 0 40 40" className="absolute inset-0" aria-hidden>
          <path d="M20 2 36 11v18L20 38 4 29V11Z" fill={`color-mix(in oklab, ${m.color} ${level === 'S' ? 28 : 14}%, transparent)`} stroke={m.color} strokeWidth="1.6" />
        </svg>
        <span className="relative">{level}</span>
      </span>
      {showLabel && <span className="text-[12px] text-ink-2">{m.label}</span>}
    </span>
  );
}

export function SampleTag() {
  return <span className="rounded px-1.5 py-px text-[9.5px] font-mono uppercase tracking-widest text-muted border border-line" title="Sample record created by the seed script">Sample</span>;
}

export function Chip({ children, color = 'var(--gold)' }: { children: ReactNode; color?: string }) {
  return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium" style={{ color, background: `color-mix(in oklab, ${color} 12%, transparent)` }}>{children}</span>;
}

export function ProgressBar({ value, color = 'var(--gold)', height = 6 }: { value: number; color?: string; height?: number }) {
  return (
    <div className="w-full overflow-hidden rounded-full bg-surface-3" style={{ height }}>
      <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: `linear-gradient(90deg, color-mix(in oklab, ${color} 60%, transparent), ${color})` }} />
    </div>
  );
}

// ───────────── States ─────────────
export function Loading({ label = 'Retrieving records…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted">
      <div className="relative h-10 w-10">
        <svg viewBox="0 0 40 40" className="absolute inset-0 animate-spin [animation-duration:2.4s]"><path d="M20 2 36 11v18L20 38 4 29V11Z" fill="none" stroke="var(--gold)" strokeWidth="1.5" strokeDasharray="20 8" /></svg>
      </div>
      <span className="eyebrow">{label}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="panel flex flex-col items-center gap-3 py-12 px-6 text-center">
      <AlertTriangle className="text-scarlet" />
      <p className="text-ink-2 max-w-md">{message}</p>
      {onRetry && <Button size="sm" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function EmptyState({ title, message, icon: Icon = Inbox, action }: { title: string; message?: string; icon?: LucideIcon; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-12 px-6 text-center">
      <div className="grid place-items-center h-12 w-12 rounded-xl bg-surface-2 border border-line text-gold mb-1"><Icon size={20} /></div>
      <p className="display font-semibold text-ink">{title}</p>
      {message && <p className="text-ink-2 text-sm max-w-sm">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

// ───────────── Overlays ─────────────
export function Modal({ open, onClose, title, eyebrow, children, footer, width = 560 }: { open: boolean; onClose: () => void; title: string; eyebrow?: string; children: ReactNode; footer?: ReactNode; width?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLElement>('input,select,textarea,button')?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-4 no-print">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className="panel panel-ticks relative w-full max-h-[90vh] flex flex-col animate-rise" style={{ maxWidth: width }}>
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-line">
          <div>
            {eyebrow && <div className="eyebrow">{eyebrow}</div>}
            <h3 className="display text-lg font-bold mt-0.5">{title}</h3>
          </div>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
        {footer && <div className="flex justify-end gap-2 px-6 py-4 border-t border-line bg-surface-2/40 rounded-b-[14px]">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger, busy, onConfirm, onClose }: { open: boolean; title: string; message: ReactNode; confirmLabel?: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={title} eyebrow={danger ? 'Irreversible action' : 'Confirmation'} width={440}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={onConfirm}>{confirmLabel}</Button></>}>
      <div className="text-ink-2 leading-relaxed">{message}</div>
    </Modal>
  );
}

// ───────────── Form fields ─────────────
export function Field({ label, error, children, hint, className }: { label: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="field-label">{label}</span>
      {children}
      {error ? <span className="block text-[12px] text-scarlet mt-1">{error}</span> : hint ? <span className="block text-[11.5px] text-muted mt-1">{hint}</span> : null}
    </label>
  );
}

export function Select({ value, onChange, options, placeholder, className, ...rest }: { value: string; onChange: (v: string) => void; options: readonly (string | { value: string; label: string })[]; placeholder?: string; className?: string; 'aria-label'?: string }) {
  return (
    <select className={cx('input', className)} value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
    </select>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: LucideIcon }[] }) {
  return (
    <div className="inline-flex rounded-[10px] border border-line bg-bg-2 p-0.5">
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)} aria-pressed={value === o.value}
          className={cx('inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12.5px] transition cursor-pointer', value === o.value ? 'bg-surface-3 text-ink shadow-sm' : 'text-muted hover:text-ink')}>
          {o.icon && <o.icon size={14} />}{o.label}
        </button>
      ))}
    </div>
  );
}
