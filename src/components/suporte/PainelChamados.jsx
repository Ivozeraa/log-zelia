import { useState, useEffect, useCallback, useEffectEvent } from "react";
import { FaInbox, FaSearch, FaTimes, FaSpinner } from "react-icons/fa";
import { CustomSelect } from "../ui/CustomSelect";
import { notify } from "../../utils/notify";
import { supabase } from "../../utils/supabase";
import { CATEGORIAS, STATUS_CONFIG, CATEGORIA_LABELS } from "./constantes";
import { StatusBadge } from "./Elementos";
import { TicketModal } from "./TicketModal";

export const AdminChamados = () => {
  const [chamados, setChamados] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [selectedTicket, setSelectedTicket] = useState(null);

  const fetchChamados = useCallback(async () => {
    const { data, error } = await supabase
      .from("chamados")
      .select("*")
      .order("criado_em", { ascending: false });

    if (error) {
      notify.error("Erro ao carregar chamados.");
    } else {
      setChamados(data ?? []);
    }
    setLoading(false);
  }, []);

  // Carrega ao abrir a tela usando sempre a versão atual da função.
  const carregarAoAbrir = useEffectEvent(() => { void fetchChamados(); });
  useEffect(() => { carregarAoAbrir(); }, []);

  const handleStatusChange = (updated) => {
    setChamados((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const filtered = chamados.filter((c) => {
    const matchBusca =
      !busca ||
      c.nome?.toLowerCase().includes(busca.toLowerCase()) ||
      c.email?.toLowerCase().includes(busca.toLowerCase()) ||
      c.assunto?.toLowerCase().includes(busca.toLowerCase());
    const matchStatus = !filtroStatus || c.status === filtroStatus;
    const matchCategoria = !filtroCategoria || c.categoria === filtroCategoria;
    return matchBusca && matchStatus && matchCategoria;
  });

  const statusCounts = chamados.reduce((acc, c) => {
    acc[c.status] = (acc[c.status] || 0) + 1;
    return acc;
  }, {});

  const CATEGORIA_FILTER_OPTIONS = [
    { value: "", label: "Todas as categorias" },
    ...CATEGORIAS.filter((c) => c.value !== ""),
  ];

  return (
    <>
      {selectedTicket && (
        <TicketModal
          ticket={selectedTicket}
          onClose={() => setSelectedTicket(null)}
          onStatusChange={handleStatusChange}
        />
      )}

      <div className="flex flex-col gap-4">
        {/* Summary pills */}
        <div className="flex flex-wrap gap-2">
          {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
            <button
              key={key}
              type="button"
              onClick={() =>
                setFiltroStatus((prev) => (prev === key ? "" : key))
              }
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                filtroStatus === key
                  ? `${cfg.bg} ${cfg.color} border-transparent`
                  : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
              {cfg.label}
              <span className="rounded-full bg-white/60 dark:bg-slate-800 px-1.5 py-px text-[0.625rem] font-bold">
                {statusCounts[key] ?? 0}
              </span>
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          {/* Search */}
          <div className="relative flex-1">
            <FaSearch
              size={12}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Buscar por nome, e-mail ou assunto..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-200"
            />
          </div>

          {/* Categoria filter */}
          <div className="sm:w-52 relative">
            <CustomSelect
              value={filtroCategoria}
              onChange={setFiltroCategoria}
              options={CATEGORIA_FILTER_OPTIONS}
              placeholder="Todas as categorias"
            />
          </div>

          {(busca || filtroStatus || filtroCategoria) && (
            <button
              type="button"
              onClick={() => {
                setBusca("");
                setFiltroStatus("");
                setFiltroCategoria("");
              }}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors whitespace-nowrap"
            >
              <FaTimes size={10} /> Limpar filtros
            </button>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-400">
              <FaSpinner className="animate-spin" size={16} />
              Carregando chamados...
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center text-slate-400">
              <FaInbox size={28} />
              <p className="text-sm font-medium">Nenhum chamado encontrado.</p>
              {(busca || filtroStatus || filtroCategoria) && (
                <p className="text-xs">Tente ajustar os filtros acima.</p>
              )}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
                  {[
                    "Nome / E-mail",
                    "Assunto",
                    "Categoria",
                    "Status",
                    "Abertura",
                    "",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800 dark:text-white leading-tight">
                        {c.nome}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">{c.email}</p>
                    </td>
                    <td className="px-4 py-3 max-w-[200px]">
                      <p className="truncate text-slate-700 dark:text-slate-300">
                        {c.assunto}
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-400">
                      {CATEGORIA_LABELS[c.categoria] ?? c.categoria}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500 dark:text-slate-400">
                      {c.criado_em
                        ? new Date(c.criado_em).toLocaleDateString("pt-BR")
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedTicket(c)}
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
            {filtered.length} chamado{filtered.length !== 1 ? "s" : ""} exibido
            {filtered.length !== 1 ? "s" : ""}
            {chamados.length !== filtered.length &&
              ` de ${chamados.length} no total`}
          </p>
        )}
      </div>
    </>
  );
};
