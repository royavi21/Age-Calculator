import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { X, type LucideIcon } from 'lucide-react';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** After a failed save: scroll to and focus the first field showing an error. */
export function focusFirstInvalid(form: HTMLFormElement) {
  requestAnimationFrame(() => {
    const field = form.querySelector<HTMLElement>('[aria-invalid="true"]');
    field?.focus();
    field?.scrollIntoView({ block: 'center' });
  });
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('card', className)}>{children}</section>;
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.015em]">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {action}
    </header>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
export function Button({ variant = 'secondary', icon: Icon, children, className, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon?: LucideIcon }) {
  return (
    <button type="button" className={cx('btn', `btn-${variant}`, className)} {...props}>
      {Icon && <Icon size={18} aria-hidden />}
      {children}
    </button>
  );
}

/** Square icon control with a tooltip on hover and keyboard focus. */
export function IconButton({ icon: Icon, label, className, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button type="button" className={cx('icon-btn', className)} aria-label={label} data-tip={label} {...props}>
      <Icon size={20} aria-hidden />
    </button>
  );
}

export function Segmented<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; label: string; icon?: LucideIcon }[]; onChange: (v: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="segmented">
      <legend className="sr-only">{label}</legend>
      {options.map(({ value: v, label: text, icon: Icon }) => (
        <label key={v} className={cx(v === value && 'active')}>
          <input type="radio" className="sr-only" name={name} checked={v === value} onChange={() => onChange(v)} />
          {Icon && <Icon size={16} aria-hidden />}
          <span>{text}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
      <span>
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function EmptyState({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent"><Icon size={26} aria-hidden /></span>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card !p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums break-words">{value}</dd>
    </div>
  );
}

/** Native <dialog>: traps focus, closes on Escape and restores focus. */
export function Sheet({ title, onClose, children, size = 'sheet' }: { title: string; onClose: () => void; children: ReactNode; size?: 'sheet' | 'confirm' }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const el = ref.current!;
    const trigger = document.activeElement as HTMLElement | null;
    el.showModal();
    el.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => { el.close(); trigger?.isConnected && trigger.focus(); };
  }, []);
  return (
    <dialog ref={ref} className={size === 'sheet' ? 'sheet' : 'confirm'} aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); closeRef.current(); }}
      onClick={(e) => { if (e.target === e.currentTarget) closeRef.current(); }}>
      <div className="dialog-body">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={titleId} className="min-w-0 text-lg font-semibold break-words">{title}</h2>
          {size === 'sheet' && <IconButton icon={X} label="Close panel" onClick={onClose} />}
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function ConfirmDialog({ title, body, confirm, onConfirm, onClose }: { title: string; body: string; confirm: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose} size="confirm">
      <p className="text-muted">{body}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button data-autofocus onClick={onClose}>Cancel</Button>
        <Button variant="danger" onClick={() => { onConfirm(); onClose(); }}>{confirm}</Button>
      </div>
    </Sheet>
  );
}
