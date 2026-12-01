import { useState } from "react";
import { FaCheckCircle, FaChartBar } from "react-icons/fa";
import { PageTitle } from "../components/ui/PageTitle";
import { SectionTitle } from "../components/ui/SectionTitle";
import { Button } from "../components/ui/Button";
import { useAuth } from "../hooks/useAuth";
import { AdminFeedbacks } from "../components/feedback/PainelFeedbacks";
import { FeedbackForm } from "../components/feedback/FeedbackForm";

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export const Feedback = () => {
  const { user } = useAuth();
  const isAdmin = Number(user?.role_id) === 1;
  const [enviado, setEnviado] = useState(false);

  return (
    <div className="flex w-full flex-col gap-10">
      {/* Header */}
      <PageTitle
        title="Avaliação do sistema"
        subtitle={
          <>
            Sua opinião nos ajuda a melhorar.{" "}
            <span className="font-semibold text-green-700">
              Leva menos de 2 minutos.
            </span>
          </>
        }
      />

      {/* ---------------------------------------------------------------- */}
      {/* Admin: feedback panel */}
      {/* ---------------------------------------------------------------- */}
      {isAdmin && (
        <div className="flex flex-col gap-3">
          <SectionTitle text="Feedbacks recebidos" />

          <div className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-600 dark:bg-slate-950">
            <div className="mb-5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-green-100 flex items-center justify-center text-green-700 shrink-0">
                <FaChartBar size={16} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-800 dark:text-white">
                  Painel de avaliações
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Visualize, filtre e responda aos feedbacks enviados pelos
                  usuários.
                </p>
              </div>
            </div>

            <AdminFeedbacks />
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Feedback form */}
      {/* ---------------------------------------------------------------- */}
      <div className="flex flex-col gap-3">
        <SectionTitle text="Enviar avaliação" />

        <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-600 dark:bg-slate-950">
          {enviado ? (
            <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
                <FaCheckCircle size={32} className="text-green-700" />
              </div>
              <div>
                <p className="text-lg font-bold text-slate-800 dark:text-white">
                  Obrigado pelo feedback!
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Sua avaliação foi registrada e nos ajudará a melhorar o
                  sistema.
                </p>
              </div>
              <Button variant="outline" onClick={() => setEnviado(false)}>
                Enviar outra avaliação
              </Button>
            </div>
          ) : (
            <FeedbackForm user={user} onSent={() => setEnviado(true)} />
          )}
        </div>
      </div>
    </div>
  );
};
