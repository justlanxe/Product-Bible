import { useEffect, useId, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useStore } from '@/lib/store';
import type { Settings } from '@/lib/types';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
export const I = ({ n, className }: { n: string; className?: string }) => (
  <i className={cx('bi', n.startsWith('bi-') ? n : `bi-${n}`, className)} aria-hidden="true" />
);

/* ---------- Buttons ---------- */
type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-brand-fg hover:brightness-110 shadow-sm',
  secondary: 'bg-tint text-okt hover:brightness-95',
  outline: 'border border-line bg-card text-fg hover:bg-soft',
  danger: 'bg-danger text-white dark:text-red-950 hover:brightness-110',
  ghost: 'text-muted hover:bg-soft hover:text-fg',
};
export function Button({
  variant = 'primary',
  icon,
  loading,
  className,
  children,
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon?: string; loading?: boolean }) {
  return (
    <button
      {...p}
      disabled={p.disabled || loading}
      className={cx(
        'inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50',
        VARIANTS[variant],
        className,
      )}
    >
      {loading ? (
        <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        icon && <I n={icon} />
      )}
      {children}
    </button>
  );
}
export function IconButton({
  icon,
  label,
  onClick,
  tone,
  disabled,
}: {
  icon: string;
  label: string;
  onClick?: () => void;
  tone?: 'danger';
  disabled?: boolean;
}) {
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        disabled={disabled}
        className={cx(
          'grid size-9 place-items-center rounded-lg text-muted transition hover:bg-soft disabled:opacity-40',
          tone === 'danger' ? 'hover:text-danger' : 'hover:text-fg',
        )}
      >
        <I n={icon} />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute -top-8 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-xs text-white opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}

/* ---------- Badges ---------- */
type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'gray';
const TONE: Record<Tone, string> = {
  ok: 'bg-tint text-okt',
  warn: 'bg-warn-tint text-warn',
  bad: 'bg-danger-tint text-danger',
  info: 'bg-info-tint text-info',
  gray: 'bg-soft text-muted',
};
const STATUS: Record<string, [Tone, string]> = {
  Active: ['ok', 'check-circle-fill'],
  Verified: ['ok', 'check-circle-fill'],
  Passed: ['ok', 'check-circle-fill'],
  Approved: ['ok', 'check-circle-fill'],
  Success: ['ok', 'check-circle-fill'],
  Submitted: ['ok', 'check-circle-fill'],
  Unlocked: ['ok', 'unlock-fill'],
  Available: ['ok', 'check-circle-fill'],
  Pending: ['warn', 'hourglass-split'],
  'In Progress': ['warn', 'hourglass-split'],
  'Needs Revision': ['warn', 'arrow-repeat'],
  'Awaiting approval': ['warn', 'hourglass-split'],
  'Not ready': ['gray', 'circle'],
  Warning: ['warn', 'exclamation-triangle-fill'],
  Draft: ['warn', 'pencil-square'],
  'Not Started': ['gray', 'circle'],
  Failed: ['bad', 'x-circle-fill'],
  Rejected: ['bad', 'x-circle-fill'],
  Inactive: ['bad', 'dash-circle-fill'],
  Locked: ['bad', 'lock-fill'],
  Archived: ['gray', 'archive-fill'],
  Unprotected: ['gray', 'unlock'],
  'Not Required': ['gray', 'dash-circle'],
  Processing: ['info', 'arrow-clockwise'],
  Info: ['info', 'info-circle-fill'],
};
export function Badge({ status, label, tone }: { status: string; label?: string; tone?: Tone }) {
  const [t, icon] = STATUS[status] ?? ['gray', 'circle'];
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold',
        TONE[tone ?? t],
      )}
    >
      <I n={icon} className="text-[11px]" />
      {label ?? status}
    </span>
  );
}

/* ---------- Layout bits ---------- */
export const Card = ({
  children,
  className,
  pad = true,
}: {
  children: ReactNode;
  className?: string;
  pad?: boolean;
}) => <section className={cx('rounded-xl border border-line bg-card', pad && 'p-5', className)}>{children}</section>;
export function CardHead({
  title,
  icon,
  action,
  sub,
}: {
  title: string;
  icon?: string;
  action?: ReactNode;
  sub?: string;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h3 className="flex items-center gap-2 text-base font-semibold">
          {icon && <I n={icon} className="text-brand" />}
          {title}
        </h3>
        {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
export function PageHeader({
  title,
  sub,
  crumbs,
  actions,
}: {
  title: string;
  sub?: string;
  crumbs?: { label: string; to?: string }[];
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {crumbs && (
          <nav aria-label="Breadcrumb" className="mb-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-1.5">
                {i > 0 && <I n="chevron-right" className="text-[10px]" />}
                {c.to ? (
                  <a href={`#${c.to}`} className="hover:text-brand hover:underline">
                    {c.label}
                  </a>
                ) : (
                  <span className="text-fg">{c.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
export function Stat({
  icon,
  label,
  value,
  hint,
  tone = 'ok',
}: {
  icon: string;
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: Tone;
}) {
  return (
    <Card className="flex items-center gap-4">
      <span className={cx('grid size-12 shrink-0 place-items-center rounded-xl text-xl', TONE[tone])}>
        <I n={icon} />
      </span>
      <div className="min-w-0">
        <div className="text-2xl font-bold leading-none tabular-nums">{value}</div>
        <div className="mt-1.5 truncate text-sm text-muted">{label}</div>
        {hint && <div className="truncate text-xs text-muted">{hint}</div>}
      </div>
    </Card>
  );
}

/* ---------- States ---------- */
export function Empty({
  icon = 'inbox',
  title,
  desc,
  action,
}: {
  icon?: string;
  title: string;
  desc?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <span className="mb-3 grid size-14 place-items-center rounded-full bg-soft text-2xl text-muted">
        <I n={icon} />
      </span>
      <p className="font-semibold">{title}</p>
      {desc && <p className="mt-1 max-w-sm text-sm text-muted">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export const Loading = ({ label = 'Loading…' }: { label?: string }) => (
  <div className="flex items-center justify-center gap-3 py-12 text-sm text-muted" role="status">
    <span className="size-5 animate-spin rounded-full border-2 border-brand border-t-transparent" />
    {label}
  </div>
);
export const ErrorState = ({
  title = 'Unable to load product information.',
  onRetry,
}: {
  title?: string;
  onRetry?: () => void;
}) => (
  <Empty
    icon="exclamation-octagon"
    title={title}
    desc="Please check your connection and try again."
    action={
      onRetry && (
        <Button variant="outline" icon="arrow-clockwise" onClick={onRetry}>
          Try again
        </Button>
      )
    }
  />
);
export function Alert({
  kind = 'info',
  title,
  children,
  action,
}: {
  kind?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const m = {
    info: ['info', 'info-circle-fill'],
    success: ['ok', 'check-circle-fill'],
    warning: ['warn', 'exclamation-triangle-fill'],
    error: ['bad', 'x-octagon-fill'],
  }[kind] as [Tone, string];
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={cx('flex items-start gap-3 rounded-lg p-3.5 text-sm', TONE[m[0]])}
    >
      <I n={m[1]} className="mt-0.5 text-base" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? 'mt-0.5 opacity-90' : ''}>{children}</div>}
      </div>
      {action}
    </div>
  );
}
export function ToastHost() {
  const { toasts, dismissToast } = useStore();
  const icon = {
    success: 'check-circle-fill',
    error: 'x-octagon-fill',
    info: 'info-circle-fill',
    warning: 'exclamation-triangle-fill',
  } as const;
  const color = {
    success: 'text-brand-2',
    error: 'text-red-400',
    info: 'text-sky-400',
    warning: 'text-amber-400',
  } as const;
  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-80 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pop pointer-events-auto flex items-start gap-3 rounded-lg bg-slate-900 p-3.5 text-sm text-white shadow-xl ring-1 ring-white/10"
        >
          <I n={icon[t.kind]} className={cx('mt-0.5 text-lg', color[t.kind])} />
          <p className="flex-1">{t.msg}</p>
          <button
            aria-label="Dismiss notification"
            onClick={() => dismissToast(t.id)}
            className="text-slate-400 hover:text-white"
          >
            <I n="x-lg" />
          </button>
        </div>
      ))}
    </div>
  );
}

/* ---------- Modal ---------- */
export function Modal({
  open,
  onClose,
  title,
  icon,
  children,
  footer,
  size = 'md',
  dismissable = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  dismissable?: boolean;
}) {
  useEffect(() => {
    if (!open || !dismissable) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose, dismissable]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-70 grid place-items-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && dismissable && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'pop w-full rounded-xl border border-line bg-card shadow-2xl',
          { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-3xl' }[size],
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            {icon && <I n={icon} className="text-brand" />}
            {title}
          </h2>
          {dismissable && (
            <button
              aria-label="Close dialog"
              onClick={onClose}
              className="grid size-8 place-items-center rounded-lg text-muted hover:bg-soft"
            >
              <I n="x-lg" />
            </button>
          )}
        </div>
        <div className="px-5 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}
export function Confirm({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  danger,
  icon = 'question-circle',
  typed,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  icon?: string;
  typed?: string;
}) {
  const [t, setT] = useState('');
  // Clear the typed confirmation whenever the dialog opens or closes.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    setT('');
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      icon={danger ? 'exclamation-triangle' : icon}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            disabled={!!typed && t !== typed}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm text-muted">{message}</div>
      {typed && (
        <div className="mt-4">
          <Field label={`Type "${typed}" to confirm`}>
            <Input value={t} onChange={(e) => setT(e.target.value)} />
          </Field>
        </div>
      )}
    </Modal>
  );
}

/* ---------- Dropdown ---------- */
export function Dropdown({
  trigger,
  children,
  align = 'right',
  width = 'w-56',
  label,
}: {
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  width?: string;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', k);
    return () => {
      document.removeEventListener('mousedown', h);
      document.removeEventListener('keydown', k);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen(!open)}
        className="rounded-lg transition hover:bg-soft"
      >
        {trigger}
      </button>
      {open && (
        <div
          role="menu"
          className={cx(
            'pop absolute top-full z-40 mt-2 rounded-xl border border-line bg-card p-1.5 shadow-xl',
            width,
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
export const MenuItem = ({
  icon,
  children,
  onClick,
  danger,
  active,
}: {
  icon: string;
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
  active?: boolean;
}) => (
  <button
    role="menuitem"
    onClick={onClick}
    className={cx(
      'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm hover:bg-soft',
      danger ? 'text-danger' : 'text-fg',
      active && 'bg-soft font-semibold',
    )}
  >
    <I n={icon} className="w-4" />
    <span className="flex-1">{children}</span>
    {active && <I n="check2" className="text-brand" />}
  </button>
);
export const MenuItemRow = MenuItem;

/* ---------- Forms ---------- */
export function Field({
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-sm font-medium">
        {label}
        {required && <span className="text-danger"> *</span>}
      </span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && (
        <span className="mt-1 flex items-center gap-1 text-xs font-medium text-danger">
          <I n="exclamation-circle" />
          {error}
        </span>
      )}
    </label>
  );
}
const inputCls =
  'w-full rounded-lg border border-line bg-card px-3 py-2.5 text-sm text-fg placeholder:text-muted/70 transition hover:border-muted/50 focus:border-brand-2 focus:outline-none focus:ring-2 focus:ring-brand-2/30 disabled:bg-soft disabled:text-muted';
export const Input = ({ icon, className, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { icon?: string }) =>
  icon ? (
    <span className="relative block">
      <I n={icon} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input {...p} className={cx(inputCls, 'pl-9', className)} />
    </span>
  ) : (
    <input {...p} className={cx(inputCls, className)} />
  );
export const Select = ({ className, children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...p} className={cx(inputCls, 'pr-8', className)}>
    {children}
  </select>
);
export const Textarea = ({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea rows={3} {...p} className={cx(inputCls, 'resize-y', className)} />
);
export function PasswordField({
  value,
  onChange,
  placeholder,
  autoComplete,
  invalid,
  name,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
  invalid?: boolean;
  name?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative block">
      <I n="lock" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input
        name={name}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={invalid}
        className={cx(inputCls, 'pl-9 pr-11', invalid && 'border-danger')}
      />
      <button
        type="button"
        aria-label={show ? 'Hide password' : 'Show password'}
        onClick={() => setShow(!show)}
        className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted hover:bg-soft hover:text-fg"
      >
        <I n={show ? 'eye-slash' : 'eye'} />
      </button>
    </span>
  );
}
export function Toggle({
  checked,
  onChange,
  label,
  desc,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  desc?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {desc && <p className="text-xs text-muted">{desc}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cx('relative h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-brand' : 'bg-line')}
      >
        <span
          className={cx(
            'absolute top-0.5 size-5 rounded-full bg-white shadow transition-all',
            checked ? 'left-5.5' : 'left-0.5',
          )}
        />
      </button>
    </div>
  );
}
export function FileUpload({
  value,
  onChange,
  label = 'Product image',
}: {
  value: string;
  onChange: (url: string) => void;
  label?: string;
}) {
  const [drag, setDrag] = useState(false);
  const [err, setErr] = useState('');
  const take = (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) return setErr('Please choose an image file (PNG or JPG).');
    if (f.size > 5e6) return setErr('Image must be smaller than 5 MB.');
    setErr('');
    const r = new FileReader();
    r.onload = () => onChange(String(r.result));
    r.readAsDataURL(f);
  };
  return (
    <div>
      {value ? (
        <div className="relative overflow-hidden rounded-xl border border-line bg-soft">
          {/* eslint-disable-next-line @next/next/no-img-element -- uploaded data-URL images; next/image adds nothing here */}
          <img src={value} alt="Product preview" className="h-48 w-full object-contain" />
          <div className="absolute right-2 top-2 flex gap-1.5">
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-card/95 px-3 text-xs font-semibold shadow hover:bg-card">
              <I n="arrow-repeat" /> Replace
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => take(e.target.files?.[0])} />
            </label>
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-card/95 px-3 text-xs font-semibold text-danger shadow hover:bg-card"
            >
              <I n="trash" /> Remove
            </button>
          </div>
        </div>
      ) : (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            take(e.dataTransfer.files[0]);
          }}
          className={cx(
            'flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed px-4 py-9 text-center transition focus-within:ring-2 focus-within:ring-brand-2',
            drag ? 'border-brand-2 bg-tint' : 'border-line hover:border-brand-2 hover:bg-soft',
          )}
        >
          <span className="mb-2 grid size-12 place-items-center rounded-full bg-tint text-xl text-okt">
            <I n="cloud-upload" />
          </span>
          <span className="text-sm font-semibold">
            {label}: drag and drop, or <span className="text-brand underline">browse</span>
          </span>
          <span className="mt-1 text-xs text-muted">PNG or JPG, up to 5 MB</span>
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => take(e.target.files?.[0])} />
        </label>
      )}
      {err && (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-danger">
          <I n="exclamation-circle" />
          {err}
        </p>
      )}
    </div>
  );
}
export function OtpInput({
  value,
  onChange,
  invalid,
  disabled,
  length = 6,
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  length?: number;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const chars = Array.from({ length }, (_, i) => value[i] ?? '');
  const set = (i: number, c: string) => {
    const next = chars.slice();
    next[i] = c;
    onChange(next.join('').slice(0, length));
  };
  return (
    <div className="flex justify-center gap-2" role="group" aria-label="6-digit one-time password">
      {chars.map((c, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={c}
          disabled={disabled}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={1}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, '').slice(-1);
            set(i, d);
            if (d) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !c) refs.current[i - 1]?.focus();
            if (e.key === 'ArrowLeft') refs.current[i - 1]?.focus();
            if (e.key === 'ArrowRight') refs.current[i + 1]?.focus();
          }}
          onPaste={(e) => {
            e.preventDefault();
            const d = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
            onChange(d);
            refs.current[Math.min(d.length, length - 1)]?.focus();
          }}
          className={cx(
            'size-11 rounded-lg border bg-card text-center font-mono text-lg font-bold focus:border-brand-2 focus:outline-none focus:ring-2 focus:ring-brand-2/30 sm:size-12',
            invalid ? 'border-danger' : 'border-line',
            invalid && 'shake',
          )}
        />
      ))}
    </div>
  );
}

/* ---------- Tabs / Accordion ---------- */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string; icon?: string; count?: number }[];
  value: T;
  onChange: (t: T) => void;
}) {
  return (
    <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={cx(
            '-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition',
            value === t.id ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-fg',
          )}
        >
          {t.icon && <I n={t.icon} />}
          {t.label}
          {t.count !== undefined && (
            <span
              className={cx(
                'rounded-full px-2 py-0.5 text-xs',
                value === t.id ? 'bg-tint text-okt' : 'bg-soft text-muted',
              )}
            >
              {t.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
export function Accordion({ items }: { items: { title: string; body: ReactNode }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  const id = useId();
  return (
    <div className="divide-y divide-line rounded-xl border border-line">
      {items.map((it, i) => (
        <div key={i}>
          <button
            aria-expanded={open === i}
            aria-controls={`${id}${i}`}
            onClick={() => setOpen(open === i ? null : i)}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold hover:bg-soft"
          >
            {it.title}
            <I n="chevron-down" className={cx('transition', open === i && 'rotate-180')} />
          </button>
          {open === i && (
            <div id={`${id}${i}`} className="px-4 pb-4 text-sm text-muted">
              {it.body}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------- Data table ---------- */
export interface Col<T> {
  key: string;
  header: string;
  render: (r: T) => ReactNode;
  sort?: (r: T) => string | number;
  className?: string;
}
export function DataTable<T>({
  rows,
  cols,
  rowKey,
  empty,
  pageSize = 8,
  defaultSort,
}: {
  rows: T[];
  cols: Col<T>[];
  rowKey: (r: T) => string;
  empty: ReactNode;
  pageSize?: number;
  defaultSort?: { key: string; dir: 1 | -1 };
}) {
  const [sort, setSort] = useState(defaultSort ?? null);
  const [page, setPage] = useState(1);
  // Go back to the first page when the number of rows changes (search, filter, tab).
  const [rowCount, setRowCount] = useState(rows.length);
  if (rowCount !== rows.length) {
    setRowCount(rows.length);
    setPage(1);
  }
  const sorted = useMemo(() => {
    const c = cols.find((x) => x.key === sort?.key);
    if (!c?.sort || !sort) return rows;
    const s = c.sort;
    return [...rows].sort((a, b) => (s(a) > s(b) ? 1 : s(a) < s(b) ? -1 : 0) * sort.dir);
  }, [rows, sort, cols]);
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const cur = Math.min(page, pages);
  const slice = sorted.slice((cur - 1) * pageSize, cur * pageSize);
  if (!rows.length) return <Card pad={false}>{empty}</Card>;
  return (
    <Card pad={false} className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-180 text-left text-sm">
          <thead className="bg-soft text-xs uppercase tracking-wide text-muted">
            <tr>
              {cols.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={sort?.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}
                  className={cx('px-4 py-3 font-semibold', c.className)}
                >
                  {c.sort ? (
                    <button
                      onClick={() =>
                        setSort(
                          sort?.key === c.key ? { key: c.key, dir: sort.dir === 1 ? -1 : 1 } : { key: c.key, dir: 1 },
                        )
                      }
                      className="flex items-center gap-1 uppercase tracking-wide hover:text-fg"
                    >
                      {c.header}
                      <I
                        n={sort?.key === c.key ? (sort.dir === 1 ? 'sort-up' : 'sort-down') : 'chevron-expand'}
                        className="text-[11px]"
                      />
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {slice.map((r) => (
              <tr key={rowKey(r)} className="transition hover:bg-soft/60">
                {cols.map((c) => (
                  <td key={c.key} className={cx('px-4 py-3 align-middle', c.className)}>
                    {c.render(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-muted">
        <span>
          Showing {(cur - 1) * pageSize + 1}–{Math.min(cur * pageSize, sorted.length)} of {sorted.length}
        </span>
        {pages > 1 && (
          <div className="flex items-center gap-1" aria-label="Pagination">
            <IconButton
              icon="chevron-left"
              label="Previous page"
              disabled={cur === 1}
              onClick={() => setPage(cur - 1)}
            />
            {Array.from({ length: pages }, (_, i) => (
              <button
                key={i}
                aria-current={cur === i + 1}
                onClick={() => setPage(i + 1)}
                className={cx(
                  'size-9 rounded-lg text-sm font-semibold',
                  cur === i + 1 ? 'bg-brand text-brand-fg' : 'hover:bg-soft',
                )}
              >
                {i + 1}
              </button>
            ))}
            <IconButton
              icon="chevron-right"
              label="Next page"
              disabled={cur === pages}
              onClick={() => setPage(cur + 1)}
            />
          </div>
        )}
      </div>
    </Card>
  );
}
export function Toolbar({
  search,
  onSearch,
  placeholder,
  children,
}: {
  search: string;
  onSearch: (v: string) => void;
  placeholder: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2.5">
      <div className="min-w-56 flex-1 sm:max-w-sm">
        <Input
          icon="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
        />
      </div>
      <I n="filter" className="hidden text-muted sm:block" />
      {children}
    </div>
  );
}
export const FilterSelect = ({
  value,
  onChange,
  label,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  options: string[];
}) => (
  <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="w-auto! min-w-36">
    <option value="">{label}: All</option>
    {options.map((o) => (
      <option key={o}>{o}</option>
    ))}
  </Select>
);

/* ---------- Product image + watermark ---------- */
export function ProductImage({
  src,
  alt,
  className,
  watermark,
}: {
  src: string;
  alt: string;
  className?: string;
  watermark?: boolean;
}) {
  const { settings } = useStore();
  const [bad, setBad] = useState(false);
  return (
    <div className={cx('relative overflow-hidden bg-soft', className)}>
      {src && !bad ? (
        <img /* eslint-disable-line @next/next/no-img-element -- uploaded data-URL images */ src={src} alt={alt} onError={() => setBad(true)} className="size-full object-cover" />
      ) : (
        <div className="grid size-full place-items-center text-3xl text-muted">
          <I n="image" />
        </div>
      )}
      {watermark && settings.watermark && <WatermarkLayer s={settings} />}
    </div>
  );
}

// The Oracle Petroleum logo, used when an image watermark is chosen but none uploaded.
export const DEFAULT_WATERMARK = '/logo.svg';

// The watermark over a product image: the text, or the logo image, in the chosen position.
// A size container, so it scales with the image (cqw units below).
export function WatermarkLayer({ s }: { s: Settings }) {
  const op = s.watermarkOpacity / 100;
  if (s.watermarkKind === 'image') {
    const src = s.watermarkImage || DEFAULT_WATERMARK;
    const mark = (style: React.CSSProperties, width: string) => (
      // eslint-disable-next-line @next/next/no-img-element -- a data URL or the bundled logo
      <img src={src} alt="" draggable={false} className="absolute h-auto" style={{ width, opacity: op, ...style }} />
    );
    return (
      <div className="@container pointer-events-none absolute inset-0 select-none overflow-hidden" aria-hidden="true">
        {s.watermarkPosition === 'diagonal' &&
          // A staggered pattern of small tilted logos across the whole image.
          [
            [25, 18],
            [75, 18],
            [50, 50],
            [25, 82],
            [75, 82],
          ].map(([x, y]) => (
            <span key={`${x}-${y}`}>
              {mark({ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%,-50%) rotate(-28deg)' }, '16cqw')}
            </span>
          ))}
        {s.watermarkPosition === 'center' && mark({ left: '50%', top: '50%', transform: 'translate(-50%,-50%)' }, '42cqw')}
        {s.watermarkPosition === 'bottom' && mark({ right: '3cqw', bottom: '3cqw' }, '14cqw')}
      </div>
    );
  }
  return (
    <div className="@container pointer-events-none absolute inset-0 select-none overflow-hidden" aria-hidden="true">
      {s.watermarkPosition === 'diagonal' &&
        [18, 50, 82].map((t) => (
          <span
            key={t}
            className="absolute left-1/2 whitespace-nowrap font-mono text-[clamp(12px,2.6cqw,22px)] font-bold tracking-wider text-white [text-shadow:0_1px_3px_rgba(0,0,0,.6)]"
            style={{ top: `${t}%`, opacity: op, transform: 'translate(-50%,-50%) rotate(-28deg)' }}
          >
            {s.watermarkText}
          </span>
        ))}
      {s.watermarkPosition === 'center' && (
        <span
          className="absolute left-1/2 top-1/2 w-4/5 -translate-x-1/2 -translate-y-1/2 text-center font-mono text-[clamp(13px,3.2cqw,26px)] font-bold tracking-wider text-white [text-shadow:0_1px_3px_rgba(0,0,0,.6)]"
          style={{ opacity: op }}
        >
          {s.watermarkText}
        </span>
      )}
      {s.watermarkPosition === 'bottom' && (
        <span
          className="absolute inset-x-0 bottom-0 bg-black/40 py-1.5 text-center font-mono text-[clamp(12px,2.2cqw,18px)] font-bold tracking-wider text-white"
          style={{ opacity: Math.max(op, 0.5) }}
        >
          {s.watermarkText}
        </span>
      )}
    </div>
  );
}

/* ---------- Mini charts ---------- */
export function Donut({
  data,
  size = 132,
}: {
  data: { label: string; value: number; color: string }[];
  size?: number;
}) {
  const total = data.reduce((a, b) => a + b.value, 0) || 1;
  const r = 15.9155;
  // Where each slice starts, as a percent of the ring.
  const starts = data.map((_, i) => data.slice(0, i).reduce((a, b) => a + (b.value / total) * 100, 0));
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg
        width={size}
        height={size}
        viewBox="0 0 42 42"
        role="img"
        aria-label={data.map((d) => `${d.label} ${d.value}`).join(', ')}
      >
        <circle cx="21" cy="21" r={r} fill="none" stroke="var(--line)" strokeWidth="5" />
        {data.map((d, i) => {
          const len = (d.value / total) * 100;
          return (
            <circle
              key={d.label}
              cx="21"
              cy="21"
              r={r}
              fill="none"
              stroke={d.color}
              strokeWidth="5"
              strokeDasharray={`${Math.max(len - 0.6, 0)} ${100 - len + 0.6}`}
              strokeDashoffset={25 - starts[i]}
            />
          );
        })}
        <text x="21" y="22.5" textAnchor="middle" className="fill-fg text-[7px] font-bold">
          {total}
        </text>
      </svg>
      <ul className="space-y-1.5 text-sm">
        {data.map((d) => (
          <li key={d.label} className="flex items-center gap-2">
            <span className="size-2.5 rounded-sm" style={{ background: d.color }} />
            <span className="text-muted">{d.label}</span>
            <b className="ml-auto pl-3 tabular-nums">{d.value}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
export function StackBar({
  label,
  icon,
  parts,
}: {
  label: string;
  icon: string;
  parts: { name: string; value: number; color: string }[];
}) {
  const total = parts.reduce((a, b) => a + b.value, 0) || 1;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="flex items-center gap-2 font-semibold">
          <I n={icon} className="text-brand" />
          {label}
        </span>
        <span className="text-muted">{total} total</span>
      </div>
      <div
        className="flex h-3 overflow-hidden rounded-full bg-soft"
        role="img"
        aria-label={parts.map((p) => `${p.name}: ${p.value}`).join(', ')}
      >
        {parts.map(
          (p) =>
            p.value > 0 && <div key={p.name} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />,
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {parts.map((p) => (
          <span key={p.name} className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm" style={{ background: p.color }} />
            {p.name} <b className="text-fg">{p.value}</b>
          </span>
        ))}
      </div>
    </div>
  );
}
export const Mono = ({ children }: { children: ReactNode }) => (
  <span className="font-mono text-xs font-medium text-muted">{children}</span>
);
