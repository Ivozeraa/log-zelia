// Peças visuais da área de Gestão: cabeçalho com abas, filtros em "chips",
// campo de busca e selos de situação.
import { NavLink } from "react-router-dom";
import { FaKey, FaSearch, FaTimes, FaUserGraduate, FaUsers } from "react-icons/fa";
import { PageTitle } from "../ui/PageTitle";

const ABAS_GESTAO = [
  { to: "/app/gestao", end: true, rotulo: "Equipe", descricao: "Usuários e permissões", icone: FaUsers },
  { to: "/app/gestao/alunos", rotulo: "Alunos", descricao: "Cadastro, turmas e fichas", icone: FaUserGraduate },
  { to: "/app/gestao/senhas-alunos", rotulo: "Senhas dos alunos", descricao: "Redefinir acesso", icone: FaKey },
];

/** Título da área, abas e os botões da aba atual. */
export function CabecalhoGestao({ subtitulo, acoes }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <PageTitle title="Gestão" subtitle={subtitulo} />
        {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
      </div>
      <nav aria-label="Seções da gestão" className="-mx-1 overflow-x-auto">
        <div className="flex min-w-max gap-1 border-b border-slate-200 px-1 dark:border-slate-800">
          {ABAS_GESTAO.map(({ to, end, rotulo, icone: Icone }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${isActive
                ? "border-green-700 text-green-800 dark:border-green-500 dark:text-green-300"
                : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"}`}
            >
              <Icone className="text-xs" aria-hidden="true" />
              {rotulo}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

/** Filtro rápido com contagem: clicar de novo no ativo volta para "todos". */
export function ChipFiltro({ ativo, rotulo, total, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition ${ativo
        ? "border-green-700 bg-green-700 text-white"
        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"}`}
    >
      {rotulo}
      <span className={`rounded-full px-1.5 text-xs font-semibold ${ativo ? "bg-white/20" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>{total}</span>
    </button>
  );
}

export function CampoBusca({ valor, onChange, placeholder, rotulo = "Buscar" }) {
  return (
    <label className="relative block w-full">
      <span className="sr-only">{rotulo}</span>
      <FaSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400" aria-hidden="true" />
      <input
        type="search"
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-9 text-sm text-slate-900 outline-none transition focus:border-green-600 focus:ring-4 focus:ring-green-600/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
      />
      {valor && (
        <button type="button" onClick={() => onChange("")} aria-label="Limpar busca" className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
          <FaTimes className="text-xs" />
        </button>
      )}
    </label>
  );
}

const TONS = {
  verde: "bg-green-50 text-green-800 ring-green-200 dark:bg-green-950/40 dark:text-green-300 dark:ring-green-900",
  azul: "bg-blue-50 text-blue-800 ring-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:ring-blue-900",
  violeta: "bg-violet-50 text-violet-800 ring-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:ring-violet-900",
  ambar: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900",
  vermelho: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/40 dark:text-red-300 dark:ring-red-900",
  cinza: "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
};

export function Selo({ tom = "cinza", children }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONS[tom] || TONS.cinza}`}>{children}</span>;
}

/** Bloco de "nenhum resultado" com a próxima ação sugerida. */
export function Vazio({ titulo, texto, acao }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-slate-300 px-6 py-10 text-center dark:border-slate-700">
      <p className="font-semibold text-slate-800 dark:text-slate-100">{titulo}</p>
      {texto && <p className="max-w-md text-sm text-slate-500 dark:text-slate-400">{texto}</p>}
      {acao && <div className="mt-2">{acao}</div>}
    </div>
  );
}
