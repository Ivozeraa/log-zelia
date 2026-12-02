import { useEffect, useMemo, useRef, useState } from "react";
import { FaChevronDown, FaEdit, FaExchangeAlt, FaFileAlt, FaFileUpload, FaPlus, FaTrash, FaUsersSlash } from "react-icons/fa";

import { useAuth } from "../hooks/useAuth";
import { notify } from "../utils/notify";
import { Button } from "../components/ui/Button";
import { CustomSelect } from "../components/ui/CustomSelect";
import { Modal } from "../components/ui/Modal";
import { Pagination } from "../components/ui/Pagination";
import logoImg from "../assets/images/logoEEEP.png";
import { downloadCsv } from "../utils/alunosArquivos";
import { CabecalhoGestao, CampoBusca, ChipFiltro, Selo, Vazio } from "../components/gestao/ui";
import { BOTAO_CONTORNO, BOTAO_EXCLUIR, SITUACOES, textoBusca } from "../components/gestao/regras";
import { AlunoModal } from "../components/gestao/alunos/AlunoModal";
import { ImportarAlunosModal } from "../components/gestao/alunos/ImportarAlunosModal";
import { ExcluirTurmaModal, TransferirTurmaModal } from "../components/gestao/alunos/AcoesTurmaModal";
import { ConfirmarExclusaoModal } from "../components/gestao/ConfirmarExclusaoModal";
import {
  carregarAlunos, escolaDoEscopo, excluirAluno, excluirAlunosDaTurma, importarAlunos, ocorrenciasDosAlunos, salvarAluno, transferirTurma,
} from "../services/gestaoService";

const POR_PAGINA = 15;
const situacao = (valor) => SITUACOES.find((s) => s.value === (valor || "normal")) || SITUACOES[0];
const porNome = (a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR");

/** Menu "Mais ações" com as operações de turma inteira (menos usadas e mais arriscadas). */
function MaisAcoes({ itens }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!aberto) return undefined;
    const fechar = (e) => { if (!ref.current?.contains(e.target)) setAberto(false); };
    const tecla = (e) => { if (e.key === "Escape") setAberto(false); };
    document.addEventListener("mousedown", fechar);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("mousedown", fechar); document.removeEventListener("keydown", tecla); };
  }, [aberto]);
  return (
    <div className="relative" ref={ref}>
      <Button variant="secondary" className={BOTAO_CONTORNO} onClick={() => setAberto((v) => !v)} aria-expanded={aberto} aria-haspopup="menu">
        Mais ações <FaChevronDown className="text-xs" />
      </Button>
      {aberto && (
        <>
          {/* No celular o menu vira um painel no rodapé da tela; no computador, um menu sob o botão. */}
          <div className="fixed inset-0 z-40 bg-black/40 sm:hidden" aria-hidden="true" onClick={() => setAberto(false)} />
          <div
            role="menu"
            aria-label="Mais ações"
            className="fixed inset-x-3 bottom-3 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:z-30 sm:mt-2 sm:w-72 sm:p-1 sm:shadow-lg"
            style={{ marginBottom: "env(safe-area-inset-bottom)" }}
          >
            <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400 sm:hidden">Mais ações</p>
            {itens.map(({ rotulo, descricao, icone: Icone, perigo, onClick }) => (
              <button key={rotulo} type="button" role="menuitem" onClick={() => { setAberto(false); onClick(); }} className={`flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-slate-50 sm:py-2.5 dark:hover:bg-slate-800 ${perigo ? "text-red-700 dark:text-red-400" : "text-slate-800 dark:text-slate-100"}`}>
                <Icone className="mt-0.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0"><span className="block text-sm font-semibold">{rotulo}</span><span className="block text-xs text-slate-500 dark:text-slate-400">{descricao}</span></span>
              </button>
            ))}
            <button type="button" onClick={() => setAberto(false)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200 sm:hidden">Cancelar</button>
          </div>
        </>
      )}
    </div>
  );
}

/** Aba "Alunos" da Gestão: cadastro, turmas, importação e fichas. */
export const StudentManagement = () => {
  const { user } = useAuth();
  const [alunos, setAlunos] = useState([]);
  const [turmas, setTurmas] = useState([]);
  const [escolas, setEscolas] = useState([]);
  const [carregando, setCarregando] = useState(true);

  const [busca, setBusca] = useState("");
  const [filtroEscola, setFiltroEscola] = useState("");
  const [filtroTurma, setFiltroTurma] = useState("");
  const [filtroSituacao, setFiltroSituacao] = useState("");
  const [pagina, setPagina] = useState(1);
  const [selecionados, setSelecionados] = useState(() => new Set());

  // { tipo: "novo" | "editar" | "excluir" | "importar" | "transferir" | "excluirTurma" | "fichas", aluno? }
  const [janela, setJanela] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [formatoFichas, setFormatoFichas] = useState("pdf");

  useEffect(() => {
    let ativo = true;
    carregarAlunos({ escolaId: escolaDoEscopo(user) })
      .then((dados) => { if (ativo) { setAlunos(dados.alunos); setTurmas(dados.turmas); setEscolas(dados.escolas); } })
      .catch((e) => { console.error(e); notify.error("Não foi possível carregar os alunos."); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [user]);

  const turmaPorId = useMemo(() => new Map(turmas.map((t) => [String(t.id), t])), [turmas]);
  const escolaPorId = useMemo(() => new Map(escolas.map((e) => [String(e.id), e])), [escolas]);
  const variasEscolas = escolas.length > 1;
  const turmasDoFiltro = useMemo(() => turmas.filter((t) => !filtroEscola || String(t.escola_id) === filtroEscola).sort(porNome), [turmas, filtroEscola]);
  const alunosPorTurma = useMemo(() => {
    const mapa = new Map();
    alunos.forEach((a) => mapa.set(String(a.turma_id), (mapa.get(String(a.turma_id)) || 0) + 1));
    return mapa;
  }, [alunos]);

  const filtrados = useMemo(() => {
    const termo = textoBusca(busca);
    return alunos.filter((a) => {
      if (filtroEscola && String(a.escola_id) !== filtroEscola) return false;
      if (filtroTurma && String(a.turma_id) !== filtroTurma) return false;
      if (filtroSituacao && (a.status || "normal") !== filtroSituacao) return false;
      return !termo || textoBusca(a.nome).includes(termo) || String(a.matricula || "").toLowerCase().includes(termo);
    });
  }, [alunos, busca, filtroEscola, filtroTurma, filtroSituacao]);

  const contagemSituacao = useMemo(() => {
    const base = alunos.filter((a) => (!filtroEscola || String(a.escola_id) === filtroEscola) && (!filtroTurma || String(a.turma_id) === filtroTurma));
    return { "": base.length, ...Object.fromEntries(SITUACOES.map((s) => [s.value, base.filter((a) => (a.status || "normal") === s.value).length])) };
  }, [alunos, filtroEscola, filtroTurma]);

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const visiveis = filtrados.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);
  const filtrando = Boolean(busca || filtroEscola || filtroTurma || filtroSituacao);
  const mudarFiltro = (setter) => (valor) => { setter(valor); setPagina(1); };
  const limparFiltros = () => { setBusca(""); setFiltroEscola(""); setFiltroTurma(""); setFiltroSituacao(""); setPagina(1); };

  const todosVisiveisMarcados = visiveis.length > 0 && visiveis.every((a) => selecionados.has(a.id));
  const alternar = (id) => setSelecionados((atual) => { const novo = new Set(atual); if (novo.has(id)) novo.delete(id); else novo.add(id); return novo; });
  const alternarVisiveis = () => setSelecionados((atual) => {
    const novo = new Set(atual);
    visiveis.forEach((a) => (todosVisiveisMarcados ? novo.delete(a.id) : novo.add(a.id)));
    return novo;
  });

  const executar = async (acao, sucesso) => {
    setOcupado(true);
    try {
      await acao();
      if (sucesso) notify.success(sucesso);
      setJanela(null);
    } catch (e) {
      console.error(e);
      notify.error(e.message || "Não foi possível concluir a ação.");
    } finally {
      setOcupado(false);
    }
  };

  const salvar = (form) => executar(async () => {
    const salvo = await salvarAluno({ id: janela.aluno?.id, dados: form, autorizadoPor: user?.id });
    setAlunos((lista) => (janela.aluno ? lista.map((a) => (a.id === salvo.id ? salvo : a)) : [...lista, salvo].sort(porNome)));
  }, janela?.aluno ? "Dados do aluno atualizados." : "Aluno cadastrado.");

  const excluir = () => executar(async () => {
    await excluirAluno(janela.aluno.id);
    setAlunos((lista) => lista.filter((a) => a.id !== janela.aluno.id));
    setSelecionados((atual) => { const novo = new Set(atual); novo.delete(janela.aluno.id); return novo; });
  }, "Aluno excluído.");

  const importar = (linhas) => executar(async () => {
    const novos = await importarAlunos(linhas);
    setAlunos((lista) => [...lista, ...novos].sort(porNome));
  }, `${linhas.length} aluno(s) importado(s).`);

  const transferir = ({ origem, destino }) => executar(async () => {
    await transferirTurma({ origem, destino, escolaId: escolaDoEscopo(user) });
    setAlunos((lista) => lista.map((a) => (String(a.turma_id) === String(origem) ? { ...a, turma_id: destino } : a)));
  }, "Alunos transferidos.");

  const excluirTurma = (turmaId) => executar(async () => {
    await excluirAlunosDaTurma({ turmaId, escolaId: escolaDoEscopo(user) });
    setAlunos((lista) => lista.filter((a) => String(a.turma_id) !== String(turmaId)));
    setSelecionados(new Set());
  }, "Alunos da turma excluídos.");

  const alvoFichas = selecionados.size ? alunos.filter((a) => selecionados.has(a.id)) : filtrados;
  const gerarFichas = () => executar(async () => {
    const { montarLinhasRelatorio, montarCsvRelatorio, gerarPdfFichas } = await import("../utils/relatorioAlunos");
    const ocorrencias = await ocorrenciasDosAlunos(alvoFichas.map((a) => a.id));
    const linhas = montarLinhasRelatorio(alvoFichas, ocorrencias, {
      nomeTurma: (id) => turmaPorId.get(String(id))?.nome || "—",
      nomeEscola: (id) => escolaPorId.get(String(id))?.nome || "—",
    });
    const dia = new Date().toISOString().split("T")[0];
    if (formatoFichas === "pdf") (await gerarPdfFichas(linhas, { logo: logoImg })).save(`fichas-alunos-${dia}.pdf`);
    else downloadCsv(montarCsvRelatorio(linhas), `ocorrencias-alunos-${dia}.csv`);
  }, "Fichas geradas.");

  const turmaSugerida = filtroTurma || "";

  return (
    <div className="flex w-full min-w-0 flex-col gap-6 text-slate-900 dark:text-white">
      <CabecalhoGestao
        subtitulo="Cadastro de alunos, turmas e fichas de ocorrências."
        acoes={(
          <>
            <MaisAcoes itens={[
              { rotulo: "Transferir turma inteira", descricao: "Mover todos os alunos de uma turma para outra", icone: FaExchangeAlt, onClick: () => setJanela({ tipo: "transferir" }) },
              { rotulo: "Excluir alunos de uma turma", descricao: "Apaga os alunos e as ocorrências deles", icone: FaUsersSlash, perigo: true, onClick: () => setJanela({ tipo: "excluirTurma" }) },
            ]} />
            <Button variant="secondary" className={BOTAO_CONTORNO} onClick={() => setJanela({ tipo: "importar" })}><FaFileUpload /> Importar planilha</Button>
            <Button onClick={() => setJanela({ tipo: "novo" })}><FaPlus /> Novo aluno</Button>
          </>
        )}
      />

      <section className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_16rem] lg:grid-cols-[minmax(0,1fr)_16rem_16rem]">
          <CampoBusca valor={busca} onChange={mudarFiltro(setBusca)} placeholder="Buscar por nome ou matrícula" />
          {variasEscolas && (
            <CustomSelect value={filtroEscola} onChange={(v) => { mudarFiltro(setFiltroEscola)(v); setFiltroTurma(""); }} placeholder="Todas as escolas" options={[{ value: "", label: "Todas as escolas" }, ...escolas.map((e) => ({ value: String(e.id), label: e.nome }))]} />
          )}
          <CustomSelect value={filtroTurma} onChange={mudarFiltro(setFiltroTurma)} placeholder="Todas as turmas" showSearch options={[{ value: "", label: "Todas as turmas" }, ...turmasDoFiltro.map((t) => ({ value: String(t.id), label: `${t.nome} (${alunosPorTurma.get(String(t.id)) || 0})` }))]} />
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por situação">
          <ChipFiltro ativo={!filtroSituacao} rotulo="Todos" total={contagemSituacao[""]} onClick={() => mudarFiltro(setFiltroSituacao)("")} />
          {SITUACOES.map((s) => (
            <ChipFiltro key={s.value} ativo={filtroSituacao === s.value} rotulo={s.label} total={contagemSituacao[s.value]} onClick={() => mudarFiltro(setFiltroSituacao)(filtroSituacao === s.value ? "" : s.value)} />
          ))}
          {filtrando && <Button variant="ghost" size="sm" onClick={limparFiltros}>Limpar filtros</Button>}
        </div>
      </section>

      {/* Barra da seleção / fichas */}
      {!carregando && filtrados.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {selecionados.size
              ? <><strong className="text-slate-900 dark:text-white">{selecionados.size}</strong> aluno(s) selecionado(s) · <button type="button" className="font-semibold text-green-700 hover:underline dark:text-green-400" onClick={() => setSelecionados(new Set())}>limpar seleção</button></>
              : <><strong className="text-slate-900 dark:text-white">{filtrados.length}</strong> {filtrando ? `de ${alunos.length} ` : ""}aluno(s) · marque na lista para gerar fichas só de alguns</>}
          </p>
          <Button variant="secondary" size="sm" className={BOTAO_CONTORNO} onClick={() => setJanela({ tipo: "fichas" })}><FaFileAlt /> Fichas de ocorrências ({alvoFichas.length})</Button>
        </div>
      )}

      {carregando ? (
        <div className="rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500 dark:border-slate-800">Carregando alunos...</div>
      ) : !filtrados.length ? (
        <Vazio
          titulo={filtrando ? "Nenhum aluno com esses filtros" : "Nenhum aluno cadastrado"}
          texto={filtrando ? "Confira a busca ou limpe os filtros." : "Cadastre um aluno ou importe a turma inteira de uma planilha com nome e matrícula."}
          acao={filtrando
            ? <Button variant="secondary" onClick={limparFiltros}>Limpar filtros</Button>
            : <div className="flex flex-wrap justify-center gap-2"><Button variant="secondary" onClick={() => setJanela({ tipo: "importar" })}><FaFileUpload /> Importar planilha</Button><Button onClick={() => setJanela({ tipo: "novo" })}><FaPlus /> Novo aluno</Button></div>}
        />
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <table className="min-w-full! text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th className="w-10 px-4 py-3"><input type="checkbox" className="h-4 w-4 accent-green-700" checked={todosVisiveisMarcados} onChange={alternarVisiveis} aria-label="Selecionar alunos desta página" /></th>
                <th className="px-4 py-3 font-semibold">Aluno</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Turma</th>
                {variasEscolas && <th className="px-4 py-3 font-semibold">Escola</th>}
                <th className="px-4 py-3 font-semibold">Situação</th>
                <th className="px-4 py-3 text-right font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visiveis.map((a) => {
                const s = situacao(a.status);
                return (
                  <tr key={a.id} className={`transition hover:bg-slate-50 dark:hover:bg-slate-900/60 ${selecionados.has(a.id) ? "bg-green-50/60 dark:bg-green-950/20" : ""}`}>
                    <td className="px-4 py-3"><input type="checkbox" className="h-4 w-4 accent-green-700" checked={selecionados.has(a.id)} onChange={() => alternar(a.id)} aria-label={`Selecionar ${a.nome}`} /></td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{a.nome}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Matrícula {a.matricula || "—"}<span className="sm:hidden"> · {turmaPorId.get(String(a.turma_id))?.nome || "Sem turma"}</span></p>
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 dark:text-slate-300 sm:table-cell">{turmaPorId.get(String(a.turma_id))?.nome || "Sem turma"}</td>
                    {variasEscolas && <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{escolaPorId.get(String(a.escola_id))?.nome || "—"}</td>}
                    <td className="px-4 py-3"><Selo tom={s.tom}>{s.label}</Selo></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setJanela({ tipo: "editar", aluno: a })} aria-label={`Editar ${a.nome}`}><FaEdit /> <span className="hidden sm:inline">Editar</span></Button>
                        <Button size="icon-sm" variant="ghost" className={BOTAO_EXCLUIR} onClick={() => setJanela({ tipo: "excluir", aluno: a })} aria-label={`Excluir ${a.nome}`} title="Excluir"><FaTrash /></Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!carregando && filtrados.length > POR_PAGINA && (
        <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
          <p className="text-sm text-slate-500 dark:text-slate-400">Mostrando {(paginaAtual - 1) * POR_PAGINA + 1}–{Math.min(paginaAtual * POR_PAGINA, filtrados.length)} de {filtrados.length}</p>
          <Pagination currentPage={paginaAtual} totalPages={totalPaginas} onPageChange={setPagina} />
        </div>
      )}

      {(janela?.tipo === "novo" || janela?.tipo === "editar") && (
        <AlunoModal key={janela.aluno?.id || "novo"} aberto inicial={janela.aluno} escolas={escolas} turmas={turmas} turmaSugerida={turmaSugerida} salvando={ocupado} onFechar={() => setJanela(null)} onSalvar={salvar} />
      )}
      {janela?.tipo === "excluir" && (
        <ConfirmarExclusaoModal aberto titulo="Excluir aluno" rotuloBotao="Excluir aluno" excluindo={ocupado} onFechar={() => setJanela(null)} onConfirmar={excluir}>
          <p><strong>{janela.aluno.nome}</strong> (matrícula {janela.aluno.matricula || "—"}) e todas as ocorrências dele serão apagados.</p>
        </ConfirmarExclusaoModal>
      )}
      {janela?.tipo === "importar" && (
        <ImportarAlunosModal aberto turmas={turmasDoFiltro} turmaSugerida={turmaSugerida} matriculasExistentes={new Set(alunos.map((a) => String(a.matricula)))} importando={ocupado} onFechar={() => setJanela(null)} onImportar={importar} />
      )}
      {janela?.tipo === "transferir" && (
        <TransferirTurmaModal aberto turmas={turmasDoFiltro} contagem={alunosPorTurma} turmaSugerida={turmaSugerida} salvando={ocupado} onFechar={() => setJanela(null)} onConfirmar={transferir} />
      )}
      {janela?.tipo === "excluirTurma" && (
        <ExcluirTurmaModal aberto turmas={turmasDoFiltro} contagem={alunosPorTurma} turmaSugerida={turmaSugerida} salvando={ocupado} onFechar={() => setJanela(null)} onConfirmar={excluirTurma} />
      )}
      {janela?.tipo === "fichas" && (
        <Modal isOpen onClose={() => setJanela(null)} title="Fichas de ocorrências">
          <div className="flex flex-col gap-5">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {selecionados.size ? `Fichas dos ${alvoFichas.length} aluno(s) selecionado(s).` : `Fichas dos ${alvoFichas.length} aluno(s) ${filtrando ? "que aparecem com os filtros atuais" : "cadastrados"}.`}
            </p>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Formato">
              {[{ v: "pdf", t: "PDF", d: "Uma ficha por aluno, pronta para imprimir" }, { v: "csv", t: "Planilha (CSV)", d: "Todas as ocorrências em linhas" }].map((o) => (
                <label key={o.v} className={`flex cursor-pointer flex-col rounded-2xl border p-3 transition ${formatoFichas === o.v ? "border-green-600 bg-green-50/60 dark:bg-green-950/20" : "border-slate-200 dark:border-slate-700"}`}>
                  <span className="flex items-center gap-2 text-sm font-semibold"><input type="radio" name="formato" value={o.v} checked={formatoFichas === o.v} onChange={() => setFormatoFichas(o.v)} className="accent-green-700" />{o.t}</span>
                  <span className="ml-6 text-xs text-slate-500 dark:text-slate-400">{o.d}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
              <Button variant="secondary" onClick={() => setJanela(null)} disabled={ocupado}>Cancelar</Button>
              <Button onClick={gerarFichas} disabled={ocupado || !alvoFichas.length}>{ocupado ? "Gerando..." : "Gerar fichas"}</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
