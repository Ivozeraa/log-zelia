import { useState } from "react";
import { FaCircle } from "react-icons/fa";
import { STATUS_CONFIG } from "./constantes";

export const FaqItem = ({ pergunta, resposta }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
      >
        {pergunta}
        <span
          className={`text-green-700 text-lg transition-transform duration-200 ${open ? "rotate-45" : ""}`}
        >
          +
        </span>
      </button>
      {open && (
        <div className="px-4 pb-4 pt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-200 dark:border-slate-700">
          {resposta}
        </div>
      )}
    </div>
  );
};

export const ContactItem = ({ icon: Icon, label, value }) => (
  <div className="flex items-center gap-3 p-3 border border-slate-200 dark:border-slate-700 rounded-xl">
    <div className="w-9 h-9 rounded-lg bg-green-100 flex items-center justify-center text-green-700 shrink-0">
      <Icon size={16} />
    </div>
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <span className="text-sm font-semibold text-slate-800 dark:text-white">
        {value}
      </span>
    </div>
  </div>
);

export const StatusBadge = ({ status }) => {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.aberto;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cfg.bg} ${cfg.color}`}
    >
      <FaCircle size={6} className={cfg.dot} />
      {cfg.label}
    </span>
  );
};
