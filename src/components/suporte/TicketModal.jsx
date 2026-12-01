import { useState } from "react";
import { FaTimes, FaSpinner } from "react-icons/fa";
import { Button } from "../ui/Button";
import { notify } from "../../utils/notify";
import { supabase } from "../../utils/supabase";
import { CATEGORIA_LABELS } from "./constantes";

export const TicketModal = ({ ticket, onClose, onStatusChange }) => {
  const [novoStatus, setNovoStatus] = useState(ticket.status);
  const [resposta, setResposta] = useState(ticket.resposta_admin || "");
  const [saving, setSaving] = useState(false);

  const STATUS_EDIT_OPTIONS = [
    { value: "aberto", label: "Aberto" },
    { value: "em_andamento", label: "Em andamento" },
    { value: "resolvido", label: "Resolvido" },
    { value: "fechado", label: "Fechado" },
  ];

  const handleSave = async () => {
    setSaving(true);

    const updates = {
      status: novoStatus,
      resposta_admin: resposta || null,
    };

    if (novoStatus === "resolvido" && ticket.status !== "resolvido") {
      updates.resolvido_em = new Date().toISOString();
    }

    const { error, data } = await supabase
      .from("chamados")
      .update(updates)
      .eq("id", ticket.id);

    console.log("UPDATES:", updates);
    console.log("DATA:", data);
    console.error("ERROR:", error);

    setSaving(false);

    if (error) {
      notify.error("Erro ao salvar alterações.");
      return;
    }

    notify.success("Chamado atualizado com sucesso!");
    onStatusChange({ ...ticket, ...updates });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-950 overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-700 px-6 py-4">
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">
              Chamado #{ticket.id?.slice(0, 8)}
            </p>
            <h3 className="text-base font-bold text-slate-800 dark:text-white leading-snug">
              {ticket.assunto}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="mt-0.5 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <FaTimes size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-col gap-5 px-6 py-5">
          {/* Meta */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-slate-400">Nome</span>
              <span className="font-semibold text-slate-800 dark:text-white">
                {ticket.nome}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-slate-400">E-mail</span>
              <span className="font-semibold text-slate-800 dark:text-white break-all">
                {ticket.email}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-slate-400">Categoria</span>
              <span className="font-semibold text-slate-800 dark:text-white">
                {CATEGORIA_LABELS[ticket.categoria] ?? ticket.categoria}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-slate-400">Abertura</span>
              <span className="font-semibold text-slate-800 dark:text-white">
                {ticket.criado_em
                  ? new Date(ticket.criado_em).toLocaleDateString("pt-BR")
                  : "—"}
              </span>
            </div>
          </div>

          {/* Descrição */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Descrição
            </span>
            <p className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {ticket.descricao}
            </p>
          </div>

          {/* Status */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Status
            </span>
            <div className="flex gap-2 flex-wrap">
              {STATUS_EDIT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setNovoStatus(opt.value)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                    novoStatus === opt.value
                      ? "border-green-700 bg-green-700 text-white"
                      : "border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:border-green-600 hover:text-green-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Resposta */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Resposta ao usuário
            </span>
            <textarea
              rows={3}
              value={resposta}
              onChange={(e) => setResposta(e.target.value)}
              placeholder="Escreva uma resposta para o usuário (opcional)..."
              className="resize-none rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-200"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 border-t border-slate-200 dark:border-slate-700 px-6 py-4">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <span className="flex items-center gap-2">
                <FaSpinner className="animate-spin" size={12} /> Salvando...
              </span>
            ) : (
              "Salvar alterações"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};
