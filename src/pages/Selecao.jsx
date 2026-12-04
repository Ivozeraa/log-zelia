import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FaChartPie, FaUsers, FaListOl, FaCog, FaPlus, FaGraduationCap } from "react-icons/fa";
import { PageTitle } from "../components/ui/PageTitle";
import { CustomSelect } from "../components/ui/CustomSelect";
import { useSchool } from "../hooks/useSchool";
import { useAuth } from "../hooks/useAuth";
import { podeGerirSelecao } from "../utils/roles";
import { useProcessos, useProcessoSelecao } from "../hooks/useSelecao";
import { Badge, Btn, EmptyState, Section, Select, Tabs } from "../components/selecao/ui";
import { STATUS_PROCESSO } from "../components/selecao/statusProcesso";
import { PainelSelecao } from "../components/selecao/PainelSelecao";
import { CandidatosSelecao } from "../components/selecao/CandidatosSelecao";
import { FILTROS_VAZIOS } from "../utils/selecao/filtros";
import { CandidatoForm } from "../components/selecao/CandidatoForm";
import { CandidatoDetalhe } from "../components/selecao/CandidatoDetalhe";
import { ClassificacaoSelecao } from "../components/selecao/ClassificacaoSelecao";
import { ConfiguracaoSelecao, NovoProcesso } from "../components/selecao/ConfiguracaoSelecao";
import { notify } from "../utils/notify";
import { baixarAssinatura } from "../services/selecaoService";
import logoEEEP from "../assets/images/logoEEEP.png";
import logoSeduc from "../assets/images/logoSeducCE.png";
import topoMini from "../assets/images/topo_mini.png";

const CHAVE_PROCESSO = "logzelia:selecao:processo";

function lerPreferencia(escolaId) {
  try { return window.localStorage.getItem(`${CHAVE_PROCESSO}:${escolaId}`) || ""; } catch { return ""; }
}
function gravarPreferencia(escolaId, id) {
  try { window.localStorage.setItem(`${CHAVE_PROCESSO}:${escolaId}`, id || ""); } catch { /* ignore */ }
}

async function carregarLogo(url = logoEEEP) {
  try {
    const blob = await (await fetch(url)).blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function Selecao() {
  const { school, schools, schoolId, isGlobalAdmin, switchSchool } = useSchool();
  const { user } = useAuth();
  const podeGerir = podeGerirSelecao(user);
  const { processos, loading: loadingProcessos, error: erroProcessos, reload: recarregarProcessos } = useProcessos(schoolId);
  const [params, setParams] = useSearchParams();
  const abaParam = params.get("aba") || "painel";
  const aba = abaParam === "configuracao" && !podeGerir ? "painel" : abaParam;
  const setAba = (valor) => setParams((p) => { const n = new URLSearchParams(p); n.set("aba", valor); return n; }, { replace: true });

  // Começa pelo último processo aberto: os dados dele carregam junto com a lista de processos.
  const [processoId, setProcessoId] = useState(() => (schoolId ? lerPreferencia(schoolId) : ""));
  const [criando, setCriando] = useState(false);
  const dados = useProcessoSelecao(processoId);
  const [filtros, setFiltros] = useState(FILTROS_VAZIOS);
  const [formAberto, setFormAberto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [detalheId, setDetalheId] = useState(null);
  const [exportando, setExportando] = useState(false);

  useEffect(() => {
    if (loadingProcessos) return;
    if (!processos.length) { setProcessoId(""); return; }
    setProcessoId((atual) => {
      if (processos.some((p) => p.id === atual)) return atual;
      const pref = lerPreferencia(schoolId);
      return processos.some((p) => p.id === pref) ? pref : processos[0].id;
    });
  }, [processos, loadingProcessos, schoolId]);

  useEffect(() => { if (processoId) gravarPreferencia(schoolId, processoId); }, [processoId, schoolId]);

  const escolaNome = useMemo(
    () => (schools || []).find((s) => String(s.id) === String(schoolId))?.nome || school?.nome || "",
    [schools, schoolId, school],
  );

  const detalhe = dados.candidatos.find((c) => c.id === detalheId) || null;

  const irParaCandidatos = useCallback((f) => {
    setFiltros({ ...FILTROS_VAZIOS, ...f });
    setAba("candidatos");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exportarCandidatos = async (lista, formato) => {
    setExportando(true);
    try {
      const { construirPlanilhaCandidatos, construirPdfInscricoes, baixarWorkbook, slugArquivo } = await import("../utils/selecao/exportacao");
      const nome = slugArquivo(`${dados.estrutura.processo.nome}-inscricoes`);
      if (formato === "excel") {
        const wb = construirPlanilhaCandidatos({ processo: dados.estrutura.processo, estrutura: dados.estrutura, candidatos: lista, documentacao: dados.documentacao });
        await baixarWorkbook(wb, `${nome}.xlsx`);
      } else {
        const filtrosTexto = lista.length === dados.candidatos.length ? `${lista.length} inscrições` : `${lista.length} de ${dados.candidatos.length} inscrições (filtradas)`;
        const doc = construirPdfInscricoes({
          processo: dados.estrutura.processo, estrutura: dados.estrutura, candidatos: lista, documentacao: dados.documentacao,
          classificacao: dados.previa.resultado?.candidatos, escolaNome, logo: await carregarLogo(), faixaRodape: await carregarLogo(topoMini), filtroDescricao: filtrosTexto,
        });
        doc.save(`${nome}.pdf`);
      }
    } catch (e) {
      console.error(e);
      notify.error("Não foi possível gerar o arquivo.");
    } finally {
      setExportando(false);
    }
  };

  const exportarResultado = async (snapshot, formato, cursoId) => {
    setExportando(true);
    try {
      const { construirPlanilhaResultado, construirPdfResultado, baixarWorkbook, slugArquivo } = await import("../utils/selecao/exportacao");
      // Ex.: selecao-2027-resultado-final-enfermagem / -resultado-v3-conferencia / -resultado-previa
      const etapa = snapshot.publicada
        ? `resultado-${snapshot.etapa === "final" ? "final" : "preliminar"}`
        : snapshot.versao ? `resultado-v${snapshot.versao}-conferencia` : "resultado-previa";
      const cursoNome = cursoId ? dados.estrutura.cursos.find((c) => c.id === cursoId)?.nome : "";
      const nome = slugArquivo(`${dados.estrutura.processo.nome}-${etapa}${cursoNome ? `-${cursoNome}` : ""}`);
      if (formato === "excel") await baixarWorkbook(construirPlanilhaResultado({ processo: dados.estrutura.processo, snapshot }), `${nome}.xlsx`);
      else {
        const assinatura = await baixarAssinatura(dados.estrutura.processo.escola_id);
        const [logo, logoDireita, faixaRodape] = await Promise.all([carregarLogo(), carregarLogo(logoSeduc), carregarLogo(topoMini)]);
        construirPdfResultado({ processo: dados.estrutura.processo, snapshot, escolaNome, logo, logoDireita, cursoId, assinatura, faixaRodape }).save(`${nome}.pdf`);
      }
    } catch (e) {
      console.error(e);
      notify.error("Não foi possível gerar o arquivo.");
    } finally {
      setExportando(false);
    }
  };

  const processoAtual = processos.find((p) => p.id === processoId);

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-3 py-4 sm:px-6 sm:py-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <PageTitle title="Seleção de Estudantes" subtitle="Inscrições, documentação, classificação e resultados do processo seletivo da EP." />
        {processos.length > 0 && !criando && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Select aria-label="Processo seletivo" value={processoId} onChange={(e) => setProcessoId(e.target.value)} options={processos.map((p) => ({ value: p.id, label: `${p.nome} (${p.ano_letivo})` }))} className="sm:w-72" />
            {processoAtual && <Badge tone={STATUS_PROCESSO[processoAtual.status]?.tone}>{STATUS_PROCESSO[processoAtual.status]?.label}</Badge>}
            {podeGerir && <Btn variant="secondary" onClick={() => setCriando(true)} title="Novo processo"><FaPlus /> <span className="sm:hidden lg:inline">Novo processo</span></Btn>}
          </div>
        )}
      </div>

      {isGlobalAdmin && (
        <Section>
          <CustomSelect label="Escola" value={schoolId || ""} onChange={(v) => void switchSchool(v)} options={(schools || []).map((s) => ({ value: s.id, label: s.nome }))} placeholder="Selecione a escola" showSearch />
        </Section>
      )}

      {!schoolId ? (
        <EmptyState icon={FaGraduationCap} title="Selecione uma escola" />
      ) : loadingProcessos ? (
        <div className="h-40 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-900" />
      ) : erroProcessos ? (
        <EmptyState title="Não foi possível carregar" text={erroProcessos} action={<Btn onClick={recarregarProcessos}>Tentar novamente</Btn>} />
      ) : !processos.length && !podeGerir ? (
        <EmptyState icon={FaGraduationCap} title="Nenhum processo seletivo cadastrado" text="A direção ou a coordenação precisa criar o processo seletivo antes de iniciar as inscrições." />
      ) : criando || !processos.length ? (
        <NovoProcesso
          escolaId={schoolId}
          onCancel={processos.length ? () => setCriando(false) : null}
          onCreated={async (id) => { setCriando(false); await recarregarProcessos(); setProcessoId(id); setAba("configuracao"); }}
        />
      ) : dados.error ? (
        <EmptyState title="Erro ao carregar o processo" text={dados.error} action={<Btn onClick={dados.reload}>Tentar novamente</Btn>} />
      ) : !dados.estrutura || (dados.loading && !dados.candidatos.length) ? (
        <div className="h-64 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-900" />
      ) : (
        <>
          <Tabs
            value={aba}
            onChange={setAba}
            tabs={[
              { value: "painel", label: "Painel", icon: FaChartPie },
              { value: "candidatos", label: "Candidatos", icon: FaUsers, count: dados.candidatos.length },
              { value: "classificacao", label: "Classificação", icon: FaListOl },
              ...(podeGerir ? [{ value: "configuracao", label: "Configuração", icon: FaCog }] : []),
            ]}
          />

          {aba === "painel" && <PainelSelecao dados={dados} irParaCandidatos={irParaCandidatos} />}
          {aba === "candidatos" && (
            <CandidatosSelecao
              dados={dados}
              filtros={filtros}
              setFiltros={setFiltros}
              onNovo={() => { setEditando(null); setFormAberto(true); }}
              onAbrir={(c) => setDetalheId(c.id)}
              onExportExcel={(lista) => exportarCandidatos(lista, "excel")}
              onExportPdf={(lista) => exportarCandidatos(lista, "pdf")}
              exportando={exportando}
            />
          )}
          {aba === "classificacao" && (
            <ClassificacaoSelecao dados={dados} podeGerir={podeGerir} onAbrirCandidato={(id) => setDetalheId(id)} onExportarResultado={exportarResultado} exportando={exportando} />
          )}
          {aba === "configuracao" && podeGerir && (
            <ConfiguracaoSelecao
              dados={dados}
              onProcessoAtualizado={() => recarregarProcessos()}
              onProcessoExcluido={async () => { setProcessoId(""); await recarregarProcessos(); setAba("painel"); }}
            />
          )}

          <CandidatoForm
            open={formAberto}
            onClose={() => setFormAberto(false)}
            estrutura={dados.estrutura}
            candidatos={dados.candidatos}
            candidato={editando}
            escolas={dados.escolasOrigem}
            onEscolaCriada={dados.salvarEscolaLocal}
            onSaved={async (salvo, { novo }) => {
              dados.atualizarCandidatoLocal(salvo);
              setFormAberto(false);
              if (novo) { await dados.recarregarDocumentos(); setDetalheId(salvo.id); }
              else if (salvo.modalidade_codigo !== editando?.modalidade_codigo) await dados.recarregarDocumentos();
            }}
          />

          <CandidatoDetalhe
            open={Boolean(detalhe)}
            onClose={() => setDetalheId(null)}
            candidato={detalhe}
            estrutura={dados.estrutura}
            docInfo={detalhe ? dados.documentacao[detalhe.id] : null}
            calc={detalhe ? dados.medias[detalhe.id] : null}
            classificacao={dados.previa.resultado?.candidatos}
            onEdit={(c) => { setDetalheId(null); setEditando(c); setFormAberto(true); }}
            onChanged={(c) => dados.atualizarCandidatoLocal(c)}
            onDeleted={(id) => { setDetalheId(null); dados.removerCandidatoLocal(id); }}
            onDocsChanged={(docs) => dados.atualizarDocumentosLocal(docs)}
          />
        </>
      )}
    </main>
  );
}
