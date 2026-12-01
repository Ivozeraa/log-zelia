import { useState, useEffect, useCallback, useEffectEvent } from "react";
import { FaStar, FaSpinner, FaTimes, FaSearch, FaInbox, FaThumbsUp, FaThumbsDown, FaRegComment, FaRegEnvelope } from "react-icons/fa";
import { CustomSelect } from "../ui/CustomSelect";
import { notify } from "../../utils/notify";
import { supabase } from "../../utils/supabase";
import { MiniStars } from "./Estrelas";
import { FeedbackModal } from "./FeedbackModal";

export const AdminFeedbacks = () => {
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [filtroNota, setFiltroNota] = useState("");
  const [filtroLido, setFiltroLido] = useState("");
  const [selected, setSelected] = useState(null);

  const fetchFeedbacks = useCallback(async () => {
    const { data, error } = await supabase
      .from("feedbacks")
      .select("*")
      .order("criado_em", { ascending: false });

    if (error) {
      notify.error("Erro ao carregar feedbacks.");
    } else {
      setFeedbacks(data ?? []);
    }
    setLoading(false);
  }, []);

  // Carrega ao abrir a tela usando sempre a versão atual da função.
  const carregarAoAbrir = useEffectEvent(() => { void fetchFeedbacks(); });
  useEffect(() => { carregarAoAbrir(); }, []);

  const handleUpdate = (updated) => {
    setFeedbacks((prev) =>
      prev.map((f) => (f.id === updated.id ? updated : f)),
    );
  };

  const filtered = feedbacks.filter((f) => {
    const matchBusca =
      !busca ||
      f.nome?.toLowerCase().includes(busca.toLowerCase()) ||
      f.email?.toLowerCase().includes(busca.toLowerCase()) ||
      f.titulo?.toLowerCase().includes(busca.toLowerCase()) ||
      f.comentario?.toLowerCase().includes(busca.toLowerCase());
    const matchNota = !filtroNota || String(f.avaliacao) === filtroNota;
    const matchLido =
      filtroLido === "" ||
      (filtroLido === "nao_lido" && !f.lido_admin) ||
      (filtroLido === "lido" && f.lido_admin);
    return matchBusca && matchNota && matchLido;
  });

  // Stats
  const mediaGeral =
    feedbacks.length > 0
      ? (
          feedbacks.reduce((a, f) => a + f.avaliacao, 0) / feedbacks.length
        ).toFixed(1)
      : "—";
  const naoLidos = feedbacks.filter((f) => !f.lido_admin).length;
  const recomendamPct =
    feedbacks.length > 0
      ? Math.round(
          (feedbacks.filter((f) => f.recomendaria === true).length /
            feedbacks.length) *
            100,
        )
      : "—";

  const NOTA_FILTER_OPTIONS = [
    { value: "", label: "Todas as notas" },
    { value: "5", label: "⭐⭐⭐⭐⭐ Excelente" },
    { value: "4", label: "⭐⭐⭐⭐ Bom" },
    { value: "3", label: "⭐⭐⭐ Regular" },
    { value: "2", label: "⭐⭐ Ruim" },
    { value: "1", label: "⭐ Muito ruim" },
  ];

  const LIDO_OPTIONS = [
    { value: "", label: "Todos" },
    { value: "nao_lido", label: "Não lidos" },
    { value: "lido", label: "Lidos" },
  ];

  return (
    <>
      {selected && (
        <FeedbackModal
          feedback={selected}
          onClose={() => setSelected(null)}
          onUpdate={handleUpdate}
        />
      )}

      <div className="flex flex-col gap-5">
        {/* Quick stats */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            {
              label: "Total de feedbacks",
              value: feedbacks.length,
              icon: FaRegComment,
            },
            { label: "Nota média", value: mediaGeral, icon: FaStar },
            { label: "Não lidos", value: naoLidos, icon: FaRegEnvelope },
            {
              label: "Recomendam",
              value: recomendamPct === "—" ? "—" : `${recomendamPct}%`,
              icon: FaThumbsUp,
            },
          ].map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="flex flex-col gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-3"
            >
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Icon size={11} />
                {label}
              </div>
              <span className="text-2xl font-bold text-slate-800 dark:text-white">
                {value}
              </span>
            </div>
          ))}
        </div>

        {/* Distribution bar */}
        {feedbacks.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Distribuição de notas
            </span>
            <div className="flex flex-col gap-1.5">
              {[5, 4, 3, 2, 1].map((nota) => {
                const count = feedbacks.filter(
                  (f) => f.avaliacao === nota,
                ).length;
                const pct =
                  feedbacks.length > 0 ? (count / feedbacks.length) * 100 : 0;
                return (
                  <div key={nota} className="flex items-center gap-3 text-xs">
                    <span className="w-16 text-slate-500 flex items-center gap-1">
                      {nota} <FaStar size={9} className="text-amber-400" />
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-slate-400">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="relative flex-1">
            <FaSearch
              size={12}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Buscar por nome, e-mail, título ou comentário..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-200"
            />
          </div>
          <div className="sm:w-48">
            <CustomSelect
              value={filtroNota}
              onChange={setFiltroNota}
              options={NOTA_FILTER_OPTIONS}
            />
          </div>
          <div className="sm:w-36">
            <CustomSelect
              value={filtroLido}
              onChange={setFiltroLido}
              options={LIDO_OPTIONS}
            />
          </div>
          {(busca || filtroNota || filtroLido) && (
            <button
              type="button"
              onClick={() => {
                setBusca("");
                setFiltroNota("");
                setFiltroLido("");
              }}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors whitespace-nowrap"
            >
              <FaTimes size={10} /> Limpar
            </button>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-400">
              <FaSpinner className="animate-spin" size={16} /> Carregando
              feedbacks...
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center text-slate-400">
              <FaInbox size={28} />
              <p className="text-sm font-medium">Nenhum feedback encontrado.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
                  {[
                    "",
                    "Nome / Cargo",
                    "Nota",
                    "Título",
                    "Recomenda",
                    "Data",
                    "",
                  ].map((h, i) => (
                    <th
                      key={i}
                      className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((f) => (
                  <tr
                    key={f.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                  >
                    {/* Lido indicator */}
                    <td className="px-3 py-3">
                      {!f.lido_admin && (
                        <span
                          className="block w-2 h-2 rounded-full bg-green-600"
                          title="Não lido"
                        />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800 dark:text-white leading-tight">
                        {f.nome}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {f.cargo || f.email}
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <MiniStars value={f.avaliacao} />
                        <span className="text-xs text-slate-400">
                          {f.avaliacao}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-45">
                      <p className="truncate text-slate-700 dark:text-slate-300">
                        {f.titulo || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {f.recomendaria === null ? (
                        <span className="text-slate-400 text-xs">—</span>
                      ) : f.recomendaria ? (
                        <span className="flex items-center gap-1 text-green-700 text-xs font-semibold">
                          <FaThumbsUp size={11} /> Sim
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-red-500 text-xs font-semibold">
                          <FaThumbsDown size={11} /> Não
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500 dark:text-slate-400 text-xs">
                      {new Date(f.criado_em).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelected(f)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:border-green-600 hover:text-green-700 transition-colors whitespace-nowrap"
                      >
                        Ver detalhes
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {!loading && filtered.length > 0 && (
          <p className="text-xs text-slate-400 text-right">
            {filtered.length} feedback{filtered.length !== 1 ? "s" : ""} exibido
            {filtered.length !== 1 ? "s" : ""}
            {feedbacks.length !== filtered.length &&
              ` de ${feedbacks.length} no total`}
          </p>
        )}
      </div>
    </>
  );
};
