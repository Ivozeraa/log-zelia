import { useState, useEffect } from "react";
import { FaHeadset, FaQuestionCircle, FaEnvelope, FaWhatsapp, FaClock, FaCheckCircle, FaInbox } from "react-icons/fa";
import { PageTitle } from "../components/ui/PageTitle";
import { SectionTitle } from "../components/ui/SectionTitle";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { FormInput } from "../components/ui/FormInput";
import { CustomSelect } from "../components/ui/CustomSelect";
import { notify } from "../utils/notify";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "../utils/supabase";
import { FAQ_ITEMS, CATEGORIAS } from "../components/suporte/constantes";
import { FaqItem, ContactItem } from "../components/suporte/Elementos";
import { AdminChamados } from "../components/suporte/PainelChamados";

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export const Suporte = () => {
  const { user } = useAuth();
  const isAdmin = Number(user?.role_id) === 1;

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState(user?.email || "");
  const [categoria, setCategoria] = useState("");
  const [assunto, setAssunto] = useState("");
  const [descricao, setDescricao] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [stats, setStats] = useState({
    abertos: 0,
    resolvidosMes: 0,
    tempoMedio: "—",
  });
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    const loadStats = async () => {
      if (!user?.id) return;
      setLoadingStats(true);

      const filtro =
        Number(user.role_id) === 1 ? {} : { escola_id: user.escola_id };
      let query = supabase
        .from("chamados")
        .select("id, status, criado_em, resolvido_em");
      if (filtro.escola_id) query = query.eq("escola_id", filtro.escola_id);

      const { data, error } = await query;
      if (error) {
        setLoadingStats(false);
        return;
      }

      const abertos = data.filter((c) => c.status === "aberto").length;

      const inicioMes = new Date();
      inicioMes.setDate(1);
      inicioMes.setHours(0, 0, 0, 0);

      const resolvidosMes = data.filter(
        (c) =>
          c.status === "resolvido" &&
          c.resolvido_em &&
          new Date(c.resolvido_em) >= inicioMes,
      ).length;

      const resolvidos = data.filter(
        (c) => c.status === "resolvido" && c.criado_em && c.resolvido_em,
      );

      let tempoMedio = "—";
      if (resolvidos.length > 0) {
        const mediaMs =
          resolvidos.reduce((acc, c) => {
            return (
              acc +
              (new Date(c.resolvido_em).getTime() -
                new Date(c.criado_em).getTime())
            );
          }, 0) / resolvidos.length;
        const horas = Math.round(mediaMs / (1000 * 60 * 60));
        tempoMedio = horas < 24 ? `${horas}h` : `${Math.round(horas / 24)}d`;
      }

      setStats({ abertos, resolvidosMes, tempoMedio });
      setLoadingStats(false);
    };

    loadStats();
  }, [user]);

  const resetForm = () => {
    setNome("");
    setEmail(user?.email || "");
    setCategoria("");
    setAssunto("");
    setDescricao("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!nome || !email || !categoria || !assunto || !descricao) {
      notify.warning("Preencha todos os campos antes de enviar.");
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from("chamados").insert({
      usuario_id: user?.id,
      escola_id: user?.escola_id || null,
      nome,
      email,
      categoria,
      assunto,
      descricao,
      status: "aberto",
    });
    setSubmitting(false);

    if (error) {
      notify.error("Erro ao enviar dúvida. Tente novamente.");
      return;
    }

    setEnviado(true);
    notify.success("Dúvida enviada com sucesso!");
    setStats((prev) => ({ ...prev, abertos: prev.abertos + 1 }));
  };

  return (
    <div className="flex w-full flex-col gap-10">
      {/* ------------------------------------------------------------------ */}
      {/* Header */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
        <PageTitle
          title="Suporte"
          subtitle={
            <>
              Ficou com alguma dúvida?{" "}
              <span className="font-semibold text-green-700">
                Nossa equipe responde em até 24h.
              </span>
            </>
          }
        />
        <div className="flex items-center gap-2 rounded-full bg-green-100 px-4 py-1.5 text-xs font-semibold text-green-700">
          <FaClock size={12} />
          <span>Seg – Sex, 8h às 18h</span>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Overview cards */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-col gap-2">
        <SectionTitle text="Visão Geral" />
        <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          <Card
            title="Chamados abertos"
            content={loadingStats ? "..." : stats.abertos}
          />
          <Card
            title="Resolvidos este mês"
            content={loadingStats ? "..." : stats.resolvidosMes}
          />
          <Card
            title="Tempo médio de resposta"
            content={loadingStats ? "..." : stats.tempoMedio}
          />
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Admin: ticket management */}
      {/* ------------------------------------------------------------------ */}
      {isAdmin && (
        <div className="flex flex-col gap-3">
          <SectionTitle text="Gerenciar Chamados" />

          <div className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-600 dark:bg-slate-950">
            <div className="mb-5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-green-100 flex items-center justify-center text-green-700 flex-shrink-0">
                <FaInbox size={16} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-800 dark:text-white">
                  Todos os chamados
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Visualize, filtre e atualize o status de cada chamado.
                </p>
              </div>
            </div>

            <AdminChamados />
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Send ticket + FAQ + Contact */}
      {/* ------------------------------------------------------------------ */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Send form */}
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-600 dark:bg-slate-950">
          <div className="mb-5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-green-100 flex items-center justify-center text-green-700 flex-shrink-0">
              <FaHeadset size={16} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800 dark:text-white">
                Enviar dúvida
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Descreva seu problema e entraremos em contato.
              </p>
            </div>
          </div>

          {enviado ? (
            <div className="flex flex-col items-center justify-center gap-4 py-10 text-center">
              <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center">
                <FaCheckCircle size={28} className="text-green-700" />
              </div>
              <div>
                <p className="text-base font-semibold text-slate-800 dark:text-white">
                  Dúvida enviada com sucesso!
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Nossa equipe responderá em breve no seu e-mail.
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  resetForm();
                  setEnviado(false);
                }}
              >
                Enviar nova dúvida
              </Button>
            </div>
          ) : (
            <form
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
              onSubmit={handleSubmit}
            >
              <FormInput
                label="Seu nome"
                type="text"
                placeholder="Nome completo"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
              />
              <FormInput
                label="E-mail"
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <div className="sm:col-span-2">
                <CustomSelect
                  label="Categoria"
                  value={categoria}
                  onChange={(val) => setCategoria(val)}
                  options={CATEGORIAS}
                  placeholder="Selecionar categoria"
                />
              </div>
              <div className="sm:col-span-2">
                <FormInput
                  label="Assunto"
                  type="text"
                  placeholder="Resumo do problema"
                  value={assunto}
                  onChange={(e) => setAssunto(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2 flex flex-col gap-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-400">
                  Descrição
                </label>
                <textarea
                  placeholder="Descreva sua dúvida com detalhes..."
                  rows={5}
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  className="h-36 resize-none rounded-xl border border-slate-300 bg-white px-3 py-3 text-slate-900 outline-none transition focus:border-green-800 focus:ring-2 focus:ring-green-200 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={resetForm}
                >
                  Limpar
                </Button>
                <Button
                  type="submit"
                  className="w-full sm:w-auto"
                  disabled={submitting}
                >
                  {submitting ? "Enviando..." : "Enviar dúvida"}
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* FAQ + Contact */}
        <div className="flex flex-col gap-6">
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-600 dark:bg-slate-950">
            <div className="mb-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-green-100 flex items-center justify-center text-green-700 flex-shrink-0">
                <FaQuestionCircle size={16} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-800 dark:text-white">
                  Perguntas frequentes
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Respostas para as dúvidas mais comuns.
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {FAQ_ITEMS.map((item) => (
                <FaqItem key={item.pergunta} {...item} />
              ))}
            </div>
          </div>

          <div className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-600 dark:bg-slate-950">
            <div className="mb-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-green-100 flex items-center justify-center text-green-700 flex-shrink-0">
                <FaHeadset size={16} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-800 dark:text-white">
                  Outros canais
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Fale conosco por outros meios.
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <ContactItem
                icon={FaEnvelope}
                label="E-mail"
                value="logzelia@gmail.com"
              />
              <ContactItem
                icon={FaWhatsapp}
                label="WhatsApp"
                value="(85) 9 9819-9334"
              />
              <ContactItem
                icon={FaClock}
                label="Horário de atendimento"
                value="Seg – Sex, 8h às 18h"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
