import { Modal } from "../ui/Modal";

const TONS = {
  green: "border-green-200 bg-green-50 text-green-700 dark:border-green-900/60 dark:bg-green-950/40 dark:text-green-300",
  amber: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300",
  red: "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300",
  blue: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300",
  sky: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300",
  violet: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-300",
  orange: "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900/60 dark:bg-orange-950/40 dark:text-orange-300",
  slate: "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300",
};

export function Badge({ tone = "slate", children, title, className = "" }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[0.6875rem] font-semibold ${TONS[tone] || TONS.slate} ${className}`}>
      {children}
    </span>
  );
}

export function StatusBadge({ mapa, valor }) {
  const info = mapa[valor];
  return <Badge tone={info?.tone}>{info?.label || valor || "—"}</Badge>;
}

export function Section({ title, subtitle, actions, children, className = "" }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            {title && <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>}
            {subtitle && <p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, tone = "slate", icon: Icon, onClick, active }) {
  const cor = {
    green: "text-green-700 dark:text-green-400",
    amber: "text-amber-600 dark:text-amber-400",
    red: "text-red-600 dark:text-red-400",
    blue: "text-sky-600 dark:text-sky-400",
    slate: "text-slate-900 dark:text-white",
  }[tone];
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`flex min-w-0 flex-col gap-1 rounded-2xl border bg-white p-4 text-left transition dark:bg-slate-950 ${active ? "border-green-600 ring-2 ring-green-600/20" : "border-slate-200 dark:border-slate-700"} ${onClick ? "hover:border-green-500 active:scale-[0.99]" : ""}`}
    >
      <span className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {Icon && <Icon className="shrink-0" />} <span className="truncate">{label}</span>
      </span>
      <span className={`text-3xl font-bold tabular-nums ${cor}`}>{value}</span>
      {hint && <span className="truncate text-xs text-slate-500 dark:text-slate-400">{hint}</span>}
    </Tag>
  );
}

const campoBase = "w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-600/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export function Field({ label, hint, error, required, children, className = "", group = false }) {
  // Grupos de botões não podem ficar dentro de <label>: o clique no rótulo acionaria o primeiro botão.
  const Tag = group ? "div" : "label";
  return (
    <Tag role={group ? "group" : undefined} aria-label={group ? label : undefined} className={`flex min-w-0 flex-col gap-1 ${className}`}>
      {label && (
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          {label} {required && <span className="text-red-500">*</span>}
        </span>
      )}
      {children}
      {error ? <span className="text-xs text-red-600">{error}</span> : hint ? <span className="text-xs text-slate-500 dark:text-slate-400">{hint}</span> : null}
    </Tag>
  );
}

export function Input({ className = "", ...props }) {
  return <input className={`${campoBase} h-11 ${className}`} {...props} />;
}

export function Select({ options = [], placeholder, className = "", ...props }) {
  return (
    <select className={`${campoBase} h-11 ${className}`} {...props}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

export function Textarea({ className = "", ...props }) {
  return <textarea className={`${campoBase} min-h-[80px] py-2 ${className}`} {...props} />;
}

export function Btn({ variant = "primary", size = "md", className = "", children, ...props }) {
  const v = {
    primary: "bg-green-700 text-white hover:bg-green-800 disabled:bg-green-700/50",
    secondary: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800",
    danger: "bg-red-600 text-white hover:bg-red-700",
    ghost: "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
  }[variant];
  const s = { sm: "h-9 px-3 text-xs", md: "h-11 px-4 text-sm" }[size];
  return (
    <button type="button" className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed ${v} ${s} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${value === t.value ? "bg-green-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}
        >
          {t.icon && <t.icon />} {t.label}
          {t.count !== undefined && (
            <span className={`rounded-full px-2 text-[0.6875rem] ${value === t.value ? "bg-white/20" : "bg-slate-100 dark:bg-slate-800"}`}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
      {Icon && <Icon className="text-3xl text-slate-400" />}
      <p className="font-semibold text-slate-800 dark:text-slate-100">{title}</p>
      {text && <p className="max-w-md text-sm text-slate-500 dark:text-slate-400">{text}</p>}
      {action}
    </div>
  );
}

export function ConfirmDialog({ open, title, children, confirmLabel = "Confirmar", tone = "primary", onConfirm, onClose, busy }) {
  return (
    <Modal isOpen={open} onClose={busy ? () => {} : onClose} title={title}>
      <div className="flex flex-col gap-4 text-sm text-slate-700 dark:text-slate-300">
        {children}
        <div className="flex justify-end gap-2">
          <Btn variant="secondary" onClick={onClose} disabled={busy}>Cancelar</Btn>
          <Btn variant={tone} onClick={onConfirm} disabled={busy}>{busy ? "Aguarde..." : confirmLabel}</Btn>
        </div>
      </div>
    </Modal>
  );
}

export function ProgressBar({ value, max, tone = "green" }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const cor = tone === "amber" ? "bg-amber-500" : "bg-green-600";
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" title={`${value}/${max}`}>
      <div className={`h-full rounded-full ${cor} transition-all`} style={{ width: `${pct}%` }} />
    </div>
  );
}
