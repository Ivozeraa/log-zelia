import { useState } from "react";
import { FaSpinner, FaTimes } from "react-icons/fa";
import { Button } from "../ui/Button";
import { notify } from "../../utils/notify";
import { supabase } from "../../utils/supabase";
import { DIMENSOES, NOTA_LABELS } from "./constantes";
import { MiniStars } from "./Estrelas";

export const FeedbackModal = ({ feedback, onClose, onUpdate }) => {
  const [resposta, setResposta] = useState(feedback.resposta_admin || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase
      .from("feedbacks")
      .update({ resposta_admin: resposta || null, lido_admin: true })
      .eq("id", feedback.id);
    setSaving(false);

    if (error) {
      notify.error("Erro ao salvar resposta.");
      return;
    }
    notify.success("Resposta salva!");
    onUpdate({ ...feedback, resposta_admin: resposta, lido_admin: true });
    onClose();
  };

  const handleMarkRead = async () => {
    const { error } = await supabase
      .from("feedbacks")
      .update({ lido_admin: true })
      .eq("id", feedback.id);
    if (!error) onUpdate({ ...feedback, lido_admin: true });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-950 overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-700 px-6 py-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <MiniStars value={feedback.avaliacao} />
              <span className="text-xs text-slate-400">
                {feedback.avaliacao}/5 — {NOTA_LABELS[feedback.avaliacao]}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-800 dark:text-white leading-snug">
              {feedback.titulo || "Sem título"}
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
          {/* Author */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-slate-400">Nome</span>
              <span className="font-semibold text-slate-800 dark:text-white">
                {feedback.nome}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-slate-400">Cargo</span>
              <span className="font-semibold text-slate-800 dark:text-white">
                {feedback.cargo || "—"}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-slate-400">E-mail</span>
              <span className="font-semibold text-slate-800 dark:text-white break-all">
                {feedback.email}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-slate-400">Recomendaria?</span>
              <span
                className={`font-semibold ${feedback.recomendaria ? "text-green-700" : "text-red-500"}`}
              >
                {feedback.recomendaria === null
                  ? "—"
                  : feedback.recomendaria
                    ? "Sim"
                    : "Não"}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-slate-400">Enviado em</span>
              <span className="font-semibold text-slate-800 dark:text-white">
                {new Date(feedback.criado_em).toLocaleDateString("pt-BR")}
              </span>
            </div>
          </div>

          {/* Dimensões */}
          {(feedback.nota_usabilidade ||
            feedback.nota_desempenho ||
            feedback.nota_funcionalidades) && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Notas por dimensão
              </span>
              <div className="flex flex-col gap-2">
                {DIMENSOES.map(({ key, label }) =>
                  feedback[key] ? (
                    <div
                      key={key}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="text-slate-600 dark:text-slate-400">
                        {label}
                      </span>
                      <div className="flex items-center gap-2">
                        <MiniStars value={feedback[key]} />
                        <span className="text-xs text-slate-400">
                          {feedback[key]}/5
                        </span>
                      </div>
                    </div>
                  ) : null,
                )}
              </div>
            </div>
          )}

          {/* Tags */}
          {(feedback.pontos_positivos?.length > 0 ||
            feedback.pontos_melhoria?.length > 0) && (
            <div className="grid grid-cols-2 gap-4">
              {feedback.pontos_positivos?.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                    Pontos positivos
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {feedback.pontos_positivos.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {feedback.pontos_melhoria?.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                    A melhorar
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {feedback.pontos_melhoria.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Comentário */}
          {feedback.comentario && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Comentário
              </span>
              <p className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                {feedback.comentario}
              </p>
            </div>
          )}

          {/* Resposta admin */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Resposta interna (opcional)
            </span>
            <textarea
              rows={3}
              value={resposta}
              onChange={(e) => setResposta(e.target.value)}
              placeholder="Adicione uma anotação ou resposta interna..."
              className="resize-none rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-200"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-between gap-3 border-t border-slate-200 dark:border-slate-700 px-6 py-4">
          {!feedback.lido_admin && (
            <button
              type="button"
              onClick={handleMarkRead}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors underline underline-offset-2"
            >
              Marcar como lido
            </button>
          )}
          <div className="flex gap-3 ml-auto">
            <Button variant="outline" onClick={onClose}>
              Fechar
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? (
                <span className="flex items-center gap-2">
                  <FaSpinner className="animate-spin" size={12} />
                  Salvando...
                </span>
              ) : (
                "Salvar"
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
