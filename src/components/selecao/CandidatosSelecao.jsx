import { useMemo, useState } from "react";
import { FaFileExcel, FaFilePdf, FaPlus, FaSearch, FaUserGraduate, FaFilter, FaTimes } from "react-icons/fa";
import { Badge, Btn, EmptyState, Input, Section, Select, StatusBadge } from "./ui";
import { SITUACOES_CLASSIFICACAO, SITUACOES_DOCUMENTACAO, SITUACOES_INSCRICAO, formatarData, formatarMedia, mergeRegras } from "../../utils/selecao/regras";
import { normalizarNome } from "../../utils/selecao/duplicidade";
import { filtrarCandidatos, FILTROS_VAZIOS, temCorrelacaoPendente } from "../../utils/selecao/filtros";
import { MODALIDADE_CORES } from "../../utils/selecao/padrao";
import { Pagination } from "../ui/Pagination";

const POR_PAGINA = 25;

function Th({ campo, ordem, onOrdenar, children, className = "" }) {
  return (
    <th className={`px-3 py-3 font-semibold ${className}`}>
      {campo ? (
        <button type="button" onClick={() => onOrdenar(campo)} className="inline-flex items-center gap-1 uppercase tracking-wide hover:text-green-700">
          {children}{ordem.campo === campo && (ordem.dir === "asc" ? " ↑" : " ↓")}
        </button>
      ) : children}
    </th>
  );
}

export function CandidatosSelecao({ dados, filtros, setFiltros, onNovo, onAbrir, onExportExcel, onExportPdf, exportando }) {
  const { estrutura, candidatos, documentacao, medias, previa } = dados;
  const regras = mergeRegras(estrutura.processo.regras);
  const [ordem, setOrdem] = useState({ campo: "numero_inscricao", dir: "desc" });
  const [pagina, setPagina] = useState(1);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const classificacao = previa.resultado?.candidatos;

  const cursoNome = useMemo(() => Object.fromEntries(estrutura.cursos.map((c) => [c.id, c.nome])), [estrutura]);
  const modalidade = useMemo(() => Object.fromEntries(estrutura.modalidades.map((m) => [m.codigo, m])), [estrutura]);

  const filtrados = useMemo(() => {
    const lista = filtrarCandidatos(candidatos, filtros, { documentacao, classificacao });
    const dir = ordem.dir === "asc" ? 1 : -1;
    return [...lista].sort((a, b) => {
      let va; let vb;
      if (ordem.campo === "media") { va = medias[a.id]?.media ?? -1; vb = medias[b.id]?.media ?? -1; }
      else if (ordem.campo === "nome") { va = normalizarNome(a.nome); vb = normalizarNome(b.nome); }
      else { va = a[ordem.campo] ?? ""; vb = b[ordem.campo] ?? ""; }
      return va < vb ? -dir : va > vb ? dir : 0;
    });
  }, [candidatos, filtros, documentacao, classificacao, ordem, medias]);

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const visiveis = filtrados.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);
  const filtrosAtivos = Object.entries(filtros).filter(([k, v]) => k !== "busca" && v).length;

  const set = (campo) => (e) => { setPagina(1); setFiltros((f) => ({ ...f, [campo]: e.target.value })); };
  const ordenar = (campo) => setOrdem((o) => ({ campo, dir: o.campo === campo && o.dir === "desc" ? "asc" : "desc" }));
  return (
    <Section
      title="Candidatos"
      subtitle={`${filtrados.length} de ${candidatos.length} inscrição(ões)`}
      actions={
        <>
          <Btn variant="secondary" size="sm" onClick={() => onExportExcel(filtrados)} disabled={exportando || !filtrados.length}><FaFileExcel className="text-green-700" /> Excel</Btn>
          <Btn variant="secondary" size="sm" onClick={() => onExportPdf(filtrados)} disabled={exportando || !filtrados.length}><FaFilePdf className="text-red-600" /> PDF</Btn>
          <Btn size="sm" onClick={onNovo}><FaPlus /> Nova inscrição</Btn>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <FaSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input value={filtros.busca} onChange={set("busca")} placeholder="Buscar por nome, nº de inscrição, CPF ou escola" className="pl-9" />
          </div>
          <Btn variant={filtrosAtivos ? "primary" : "secondary"} onClick={() => setMostrarFiltros((v) => !v)} aria-expanded={mostrarFiltros}>
            <FaFilter /> <span className="hidden sm:inline">Filtros</span>{filtrosAtivos ? ` (${filtrosAtivos})` : ""}
          </Btn>
        </div>

        {(mostrarFiltros || filtrosAtivos > 0) && (
          <div className="grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50 sm:grid-cols-3 lg:grid-cols-6">
            <Select value={filtros.curso} onChange={set("curso")} placeholder="Todos os cursos" options={estrutura.cursos.map((c) => ({ value: c.id, label: c.nome }))} />
            <Select value={filtros.modalidade} onChange={set("modalidade")} placeholder="Todas as modalidades" options={estrutura.modalidades.map((m) => ({ value: m.codigo, label: m.nome }))} />
            <Select value={filtros.documentacao} onChange={set("documentacao")} placeholder="Documentação: todas" options={Object.entries(SITUACOES_DOCUMENTACAO).map(([v, i]) => ({ value: v, label: `Documentação: ${i.label}` }))} />
            <Select value={filtros.inscricao} onChange={set("inscricao")} placeholder="Inscrição: todas" options={Object.entries(SITUACOES_INSCRICAO).map(([v, i]) => ({ value: v, label: `Inscrição: ${i.label}` }))} />
            <Select value={filtros.classificacao} onChange={set("classificacao")} placeholder="Classificação: todas" options={Object.entries(SITUACOES_CLASSIFICACAO).map(([v, i]) => ({ value: v, label: `Classificação: ${i.label}` }))} />
            <Select value={filtros.correlacao} onChange={set("correlacao")} placeholder="Notas: todas" options={[{ value: "pendente", label: "Notas: correlação pendente" }]} />
            {filtrosAtivos > 0 && (
              <Btn variant="ghost" size="sm" className="sm:col-span-3 lg:col-span-6 justify-self-start" onClick={() => setFiltros((f) => ({ ...FILTROS_VAZIOS, busca: f.busca }))}><FaTimes /> Limpar filtros</Btn>
            )}
          </div>
        )}

        {candidatos.length === 0 ? (
          <EmptyState icon={FaUserGraduate} title="Nenhuma inscrição ainda" text="Cadastre os estudantes à medida que entregarem a documentação." action={<Btn onClick={onNovo}><FaPlus /> Nova inscrição</Btn>} />
        ) : filtrados.length === 0 ? (
          <EmptyState icon={FaSearch} title="Nenhum candidato encontrado" text="Ajuste a busca ou os filtros." />
        ) : (
          <>
            {/* Tabela (desktop) */}
            <div className="hidden overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 md:block">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                  <tr>
                    <Th ordem={ordem} onOrdenar={ordenar} campo="numero_inscricao" className="w-16">Nº</Th>
                    <Th ordem={ordem} onOrdenar={ordenar} campo="nome">Nome</Th>
                    <Th>Curso / modalidade</Th>
                    <Th ordem={ordem} onOrdenar={ordenar} campo="data_recebimento_documentacao">Recebido</Th>
                    <Th>Documentação</Th>
                    <Th>Inscrição</Th>
                    <Th ordem={ordem} onOrdenar={ordenar} campo="media" className="text-right">Média</Th>
                    <Th>Classificação</Th>
                  </tr>
                </thead>
                <tbody>
                  {visiveis.map((c) => {
                    const cls = classificacao?.[c.id];
                    const m = modalidade[c.modalidade_codigo];
                    return (
                      <tr key={c.id} onClick={() => onAbrir(c)} className="cursor-pointer border-t border-slate-100 transition hover:bg-green-50/60 dark:border-slate-800 dark:hover:bg-slate-800/60">
                        <td className="px-3 py-2.5 tabular-nums text-slate-500">{c.numero_inscricao}</td>
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-slate-900 dark:text-white">{c.nome}</p>
                          <p className="text-xs text-slate-500">{formatarData(c.data_nascimento)}{c.escola_origem ? ` · ${c.escola_origem}` : ""}</p>
                          {temCorrelacaoPendente(c) && <Badge tone="amber" className="mt-1">Correlação de disciplina pendente</Badge>}
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="text-slate-700 dark:text-slate-200">{cursoNome[c.curso_id]}</p>
                          <Badge tone={MODALIDADE_CORES[c.modalidade_codigo] || "slate"} title={m?.nome}>{m?.codigo?.replace("_", " ") || c.modalidade_codigo}</Badge>
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-slate-500">{formatarData(c.data_recebimento_documentacao)}</td>
                        <td className="px-3 py-2.5"><StatusBadge mapa={SITUACOES_DOCUMENTACAO} valor={documentacao[c.id]?.situacao} /></td>
                        <td className="px-3 py-2.5"><StatusBadge mapa={SITUACOES_INSCRICAO} valor={c.situacao_inscricao} /></td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">{formatarMedia(medias[c.id]?.media, regras.casas_decimais_exibicao)}</td>
                        <td className="px-3 py-2.5">
                          <StatusBadge mapa={SITUACOES_CLASSIFICACAO} valor={cls?.situacao || "sem_classificacao"} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Cartões (mobile) */}
            <ul className="flex flex-col gap-2 md:hidden">
              {visiveis.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => onAbrir(c)} className="flex w-full flex-col gap-2 rounded-xl border border-slate-200 p-3 text-left active:bg-slate-50 dark:border-slate-700 dark:active:bg-slate-800">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">{c.nome}</p>
                        <p className="text-xs text-slate-500">nº {c.numero_inscricao} · {cursoNome[c.curso_id]}</p>
                      </div>
                      <span className="font-bold tabular-nums text-green-700 dark:text-green-400">{formatarMedia(medias[c.id]?.media, 2)}</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Badge tone={MODALIDADE_CORES[c.modalidade_codigo]}>{c.modalidade_codigo.replace("_", " ")}</Badge>
                      <StatusBadge mapa={SITUACOES_DOCUMENTACAO} valor={documentacao[c.id]?.situacao} />
                      <StatusBadge mapa={SITUACOES_INSCRICAO} valor={c.situacao_inscricao} />
                      {temCorrelacaoPendente(c) && <Badge tone="amber">Correlação pendente</Badge>}
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            {totalPaginas > 1 && <Pagination currentPage={paginaAtual} totalPages={totalPaginas} onPageChange={setPagina} />}
          </>
        )}
      </div>
    </Section>
  );
}
