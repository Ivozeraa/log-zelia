import { useId } from "react";

/** Linha de configuração com chave liga/desliga; a linha inteira é clicável. */
export const ConfigSwitch = ({ title, description, icon: Icone, active = false, onClick }) => {
  const isActive = Boolean(active);
  const idDescricao = useId();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isActive}
      aria-describedby={description ? idDescricao : undefined}
      onClick={onClick}
      className="flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600"
    >
      <span className="flex min-w-0 items-start gap-3">
        {Icone && (
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300" aria-hidden="true">
            <Icone />
          </span>
        )}
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</span>
          {description && <span id={idDescricao} className="mt-0.5 block text-sm text-slate-500 dark:text-slate-400">{description}</span>}
        </span>
      </span>

      <span
        aria-hidden="true"
        className={`relative h-8 w-14 shrink-0 rounded-full border transition-colors duration-200 ${isActive
          ? "border-green-600 bg-green-600 dark:border-green-500 dark:bg-green-500"
          : "border-slate-300 bg-slate-300 dark:border-slate-600 dark:bg-slate-700"}`}
      >
        <span className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-200 ${isActive ? "translate-x-6" : "translate-x-0"}`} />
      </span>
    </button>
  );
};
