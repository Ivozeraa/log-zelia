import { useId, useMemo, useState } from "react";
import { PaginaSite } from "./PaginaSite";
import { useRpcPublica } from "./useRpcPublica";

const normal = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const SITUACAO = { aprovado: ["Classificado", "bg-green-100 text-green-800"], lista_espera: ["Lista de espera", "bg-amber-100 text-amber-800"] };

function Resultado({ config }) {
  const { dados, carregando, erro } = useRpcPublica("site_selecao_resultado", { p_escola_id: config.escolaId });
  const [curso, setCurso] = useState("");
  const [busca, setBusca] = useState("");
  const idCurso = useId();
  const idBusca = useId();
  const linhas = useMemo(() => dados?.linhas || [], [dados]);
  const cursos = useMemo(() => [...new Set(linhas.map((l) => l.curso))], [linhas]);
  const visiveis = linhas.filter((l) => (!curso || l.curso === curso) && (!busca || normal(l.nome).includes(normal(busca))));

  if (carregando) return <p className="text-slate-500 dark:text-slate-400">Carregando...</p>;
  if (!dados) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="m-0 font-montserrat text-3xl font-black">{erro ? "Não foi possível carregar o resultado" : "O resultado ainda não foi publicado"}</h1>
        <p className="m-0 max-w-xl text-slate-600 dark:text-slate-300">{erro ? "Tente de novo em instantes." : "A lista aparece aqui assim que a escola publicar a classificação. Acompanhe as datas no edital."}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 font-montserrat text-3xl font-black md:text-[42px]">Resultado da Seleção {dados.ano_letivo}</h1>
          <p className="m-0 mt-2 text-slate-600 dark:text-slate-300">Classificação {dados.etapa === "final" ? "final" : "preliminar"}{dados.publicada_em ? `, publicada em ${new Date(dados.publicada_em).toLocaleDateString("pt-BR")}` : ""}.</p>
        </div>
        {dados.resultado_crede_url && <a href={dados.resultado_crede_url} target="_blank" rel="noopener noreferrer" className="rounded-full bg-green-700 px-5 py-3 font-bold text-white no-underline">Resultado oficial da CREDE</a>}
      </div>
      <div className="flex flex-wrap gap-4">
        <div className="flex flex-col gap-1.5"><label htmlFor={idCurso} className="text-sm font-semibold">Curso</label>
          <select id={idCurso} value={curso} onChange={(e) => setCurso(e.target.value)} className="h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3">
            <option value="">Todos os cursos</option>{cursos.map((c) => <option key={c} value={c}>{c}</option>)}
          </select></div>
        <div className="flex min-w-[240px] flex-1 flex-col gap-1.5"><label htmlFor={idBusca} className="text-sm font-semibold">Buscar pelo nome</label>
          <input id={idBusca} type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Digite parte do nome" className="h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3" /></div>
      </div>
      <div className="overflow-x-auto rounded-[22px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full min-w-full! border-collapse text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-slate-600 dark:text-slate-300"><tr>
            <th scope="col" className="px-4 py-3 font-semibold">Nome</th><th scope="col" className="px-4 py-3 font-semibold">Posição</th>
            <th scope="col" className="px-4 py-3 font-semibold">Situação</th><th scope="col" className="px-4 py-3 font-semibold">Curso</th>
            <th scope="col" className="px-4 py-3 font-semibold">Modalidade</th><th scope="col" className="px-4 py-3 font-semibold">Média</th></tr></thead>
          <tbody>
            {visiveis.map((l, i) => {
              const [rotulo, cor] = SITUACAO[l.situacao] || SITUACAO.lista_espera;
              return (
                <tr key={`${l.curso}-${l.modalidade}-${l.situacao}-${l.posicao}-${i}`} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="min-w-[150px] px-4 py-3 font-semibold text-slate-900 dark:text-white">{l.nome}</td><td className="px-4 py-3 font-semibold">{l.posicao}º</td>
                  <td className="whitespace-nowrap px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${cor}`}>{rotulo}</span></td>
                  <td className="px-4 py-3">{l.curso}</td><td className="min-w-[180px] px-4 py-3">{l.modalidade}</td><td className="px-4 py-3">{Number(l.media).toFixed(2).replace(".", ",")}</td>
                </tr>
              );
            })}
            {!visiveis.length && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">Nenhum nome encontrado com esses filtros.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function PaginaSelecao() {
  return <PaginaSite titulo="Resultado da seleção">{(config) => <Resultado config={config} />}</PaginaSite>;
}
