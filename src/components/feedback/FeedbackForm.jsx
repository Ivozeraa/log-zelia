import { useState } from "react";
import { FaSpinner, FaThumbsUp, FaThumbsDown } from "react-icons/fa";
import { Button } from "../ui/Button";
import { FormInput } from "../ui/FormInput";
import { CustomSelect } from "../ui/CustomSelect";
import { notify } from "../../utils/notify";
import { supabase } from "../../utils/supabase";
import { CARGOS, DIMENSOES, TAGS_POSITIVAS, TAGS_MELHORIA } from "./constantes";
import { StarRating, TagButton } from "./Estrelas";

export const FeedbackForm = ({ user, onSent }) => {
  const [nome, setNome] = useState(user?.nome || "");
  const [email, setEmail] = useState(user?.email || "");
  const [cargo, setCargo] = useState("");
  const [avaliacao, setAvaliacao] = useState(0);
  const [dimensoes, setDimensoes] = useState({
    nota_usabilidade: 0,
    nota_desempenho: 0,
    nota_funcionalidades: 0,
  });
  const [titulo, setTitulo] = useState("");
  const [comentario, setComentario] = useState("");
  const [positivos, setPositivos] = useState([]);
  const [melhoria, setMelhoria] = useState([]);
  const [recomendaria, setRecomendaria] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const toggleTag = (list, setList, tag) => {
    setList((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!nome || !email || avaliacao === 0) {
      notify.warning("Preencha seu nome, e-mail e a avaliação geral.");
      return;
    }

    setSubmitting(true);

    const payload = {
      usuario_id: user?.id || null,
      escola_id: user?.escola_id || null,
      nome,
      email,
      cargo: cargo || null,
      avaliacao,
      nota_usabilidade: dimensoes.nota_usabilidade || null,
      nota_desempenho: dimensoes.nota_desempenho || null,
      nota_funcionalidades: dimensoes.nota_funcionalidades || null,
      titulo: titulo || null,
      comentario: comentario || null,
      pontos_positivos: positivos.length > 0 ? positivos : null,
      pontos_melhoria: melhoria.length > 0 ? melhoria : null,
      recomendaria: recomendaria,
    };

    const { error } = await supabase
      .from("feedbacks")
      .insert(payload)
      .select();

    if (error) {
      notify.error(error.message);
      return;
    }
    setSubmitting(false);

    if (error) {
      notify.error("Erro ao enviar feedback. Tente novamente.");
      return;
    }

    notify.success("Feedback enviado! Obrigado pela avaliação.");
    onSent();
  };

  return (
    <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
      {/* Identificação */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
          Identificação
        </span>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              label="Cargo"
              value={cargo}
              onChange={setCargo}
              options={CARGOS}
              placeholder="Selecionar cargo"
            />
          </div>
        </div>
      </div>

      {/* Avaliação geral */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
          Como você avalia o sistema no geral?
        </span>
        <StarRating value={avaliacao} onChange={setAvaliacao} size={32} />
      </div>

      {/* Dimensões */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
          Avalie cada aspecto (opcional)
        </span>
        <div className="flex flex-col gap-3">
          {DIMENSOES.map(({ key, label }) => (
            <div
              key={key}
              className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="text-sm text-slate-700 dark:text-slate-300">
                {label}
              </span>
              <StarRating
                value={dimensoes[key]}
                onChange={(val) =>
                  setDimensoes((prev) => ({ ...prev, [key]: val }))
                }
                size={20}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Pontos positivos */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
          O que você mais gosta? (opcional)
        </span>
        <div className="flex flex-wrap gap-2">
          {TAGS_POSITIVAS.map((tag) => (
            <TagButton
              key={tag}
              label={tag}
              selected={positivos.includes(tag)}
              onClick={() => toggleTag(positivos, setPositivos, tag)}
            />
          ))}
        </div>
      </div>

      {/* Pontos de melhoria */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
          O que pode melhorar? (opcional)
        </span>
        <div className="flex flex-wrap gap-2">
          {TAGS_MELHORIA.map((tag) => (
            <TagButton
              key={tag}
              label={tag}
              selected={melhoria.includes(tag)}
              onClick={() => toggleTag(melhoria, setMelhoria, tag)}
            />
          ))}
        </div>
      </div>

      {/* Título e comentário */}
      <div className="flex flex-col gap-4">
        <FormInput
          label="Título do feedback (opcional)"
          type="text"
          placeholder="Ex: Ótima ferramenta para o dia a dia"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
        />
        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-slate-700 dark:text-slate-400">
            Comentário (opcional)
          </label>
          <textarea
            rows={4}
            placeholder="Conte com detalhes o que achou do sistema..."
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            className="resize-none rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 outline-none transition focus:border-green-800 focus:ring-2 focus:ring-green-200 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>
      </div>

      {/* Recomendaria */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
          Você recomendaria este sistema a um colega?
        </span>
        <div className="flex gap-3">
          {[
            {
              val: true,
              label: "Sim",
              icon: FaThumbsUp,
              active: "border-green-700 bg-green-700 text-white",
            },
            {
              val: false,
              label: "Não",
              icon: FaThumbsDown,
              active: "border-red-500 bg-red-500 text-white",
            },
          ].map(({ val, label, icon: Icon, active }) => (
            <button
              key={String(val)}
              type="button"
              onClick={() =>
                setRecomendaria((prev) => (prev === val ? null : val))
              }
              className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
                recomendaria === val
                  ? active
                  : "border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:border-slate-400"
              }`}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Submit */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
        <Button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto"
        >
          {submitting ? (
            <span className="flex items-center gap-2">
              <FaSpinner className="animate-spin" size={12} /> Enviando...
            </span>
          ) : (
            "Enviar avaliação"
          )}
        </Button>
      </div>
    </form>
  );
};
