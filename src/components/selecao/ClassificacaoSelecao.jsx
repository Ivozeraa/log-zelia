import { useEffect, useMemo, useState } from "react";
import { FaSave, FaFileExcel, FaFilePdf, FaBullhorn, FaTrash, FaEye, FaExclamationTriangle, FaChevronDown, FaLock, FaArrowRight } from "react-icons/fa";
import { Badge, Btn, ConfirmDialog, EmptyState, Field, Section, Select, Textarea } from "./ui";
import { formatarData, formatarMedia, mergeRegras } from "../../utils/selecao/regras";
import { MODALIDADE_CORES } from "../../utils/selecao/padrao";
import { carregarSnapshot, excluirSnapshot, publicarSnapshot, salvarSnapshot } from "../../services/selecaoService";
import { notify } from "../../utils/notify";

function ListaModalidade({ lista, casas, onAbrir, nomeMod }) {
  const [aberto, setAberto] = useState(null);
  const linha = (e, aprovado) => (
    <li key={`${lista.codigo}-${e.candidato_id}`} className="border-t border-slate-100 first:border-t-0 dark:border-slate-800">
      <button type="button" onClick={() => setAberto((a) => (a === e.candidato_id ? null : e.candidato_id))} className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50">
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${aprovado ? "bg-green-700 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>{e.posicao}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-slate-900 dark:text-white">{e.nome}</span>
          <span className="text-[0.6875rem] text-slate-500">nº {e.numero_inscricao} · nasc. {formatarData(e.data_nascimento)}{e.origem === "cotista" ? " · veio da cota" : ""}{!aprovado ? ` · ${e.posicao_espera}º na espera` : ""}</span>
        </span>
        {e.empate_nao_resolvido && <FaExclamationTriangle className="shrink-0 text-red-500" title="Empate não resolvido pelo edital" />}
        <span className="shrink-0 font-semibold tabular-nums">{formatarMedia(e.media, casas)}</span>
        <FaChevronDown className={`shrink-0 text-xs text-slate-400 transition ${aberto === e.candidato_id ? "rotate-180" : ""}`} />
      </button>
      {aberto === e.candidato_id && (
        <div className="mx-3 mb-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
          <p>Média {formatarMedia(e.media, casas)} ({e.notas_lancadas}/{e.notas_esperadas} notas) · LP {formatarMedia(e.media_lp, 2)} · MAT {formatarMedia(e.media_mat, 2)}</p>
          <p className="mt-1">{e.atras_de ? <>Atrás de <strong>{e.atras_de.nome}</strong>: {e.atras_de.detalhe}.</> : "Primeiro colocado nesta lista."}</p>
          {e.segue_para && <p className="mt-1">Não selecionado na cota → passou a disputar <strong>{nomeMod(e.segue_para)}</strong>.</p>}
          {onAbrir && <button type="button" className="mt-2 font-semibold text-green-700 hover:underline" onClick={() => onAbrir(e.candidato_id)}>Abrir inscrição <FaArrowRight className="inline" /></button>}
        </div>
      )}
    </li>
  );

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2 dark:bg-slate-800">
        <div className="flex items-center gap-2">
          <Badge tone={MODALIDADE_CORES[lista.codigo]}>{lista.codigo.replace("_", " ")}</Badge>
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{lista.nome}</span>
        </div>
        <span className="text-xs text-slate-500">
          <strong className="text-slate-900 dark:text-white">{lista.preenchidas}</strong>/{lista.vagas_total} vagas
          {lista.vagas_recebidas.length > 0 && ` (${lista.vagas_base} do edital + ${lista.vagas_recebidas.map((v) => `${v.quantidade} de ${nomeMod(v.de)}`).join(" + ")})`}
        </span>
      </div>
      {lista.sobra > 0 && (
        <p className="border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          {lista.sobra} vaga(s) sem candidato{lista.sobra_remanejada_para ? ` → remanejada(s) para ${nomeMod(lista.sobra_remanejada_para)}` : " — não há destino de remanejamento"}
        </p>
      )}
      {lista.aprovados.length === 0 && lista.espera.length === 0 ? (
        <p className="p-3 text-sm text-slate-500">Nenhum candidato nesta disputa.</p>
      ) : (
        <ul>
          {lista.aprovados.map((e) => linha(e, true))}
          {lista.espera.length > 0 && <li className="bg-slate-50 px-3 py-1 text-[0.6875rem] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/60">Classificáveis (lista de espera)</li>}
          {lista.espera.map((e) => linha(e, false))}
        </ul>
      )}
    </div>
  );
}

export function ClassificacaoSelecao({ dados, podeGerir = false, onAbrirCandidato, onExportarResultado, exportando }) {
  const { estrutura, previa, snapshots } = dados;
  const regras = mergeRegras(estrutura.processo.regras);
  const [cursoId, setCursoId] = useState(estrutura.cursos[0]?.id || "");
  const [vendo, setVendo] = useState(null); // snapshot completo
  const [carregando, setCarregando] = useState(false);
  const [salvarAberto, setSalvarAberto] = useState(false);
  const [observacao, setObservacao] = useState("");
  const [publicar, setPublicar] = useState(null);
  const [etapaPub, setEtapaPub] = useState("preliminar");
  const [excluir, setExcluir] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (!estrutura.cursos.some((c) => c.id === cursoId)) setCursoId(estrutura.cursos[0]?.id || ""); }, [estrutura.cursos, cursoId]);

  const resultado = vendo ? vendo.resultado : previa.resultado;
  const nomeMod = (codigo) => estrutura.modalidades.find((m) => m.codigo === codigo)?.nome || codigo;
  const curso = resultado?.cursos.find((c) => c.curso_id === cursoId);
  const casas = (vendo?.regras || regras).casas_decimais_exibicao;
  const publicado = snapshots.find((s) => s.publicada && s.etapa === "final") || snapshots.find((s) => s.publicada);

  const snapshotParaExport = useMemo(() => vendo || (previa.resultado && {
    versao: null, etapa: "previa", publicada: false, regras: previa.resultado.regras, motor_versao: previa.resultado.motor_versao,
    gerada_em: previa.resultado.gerado_em, resultado: previa.resultado,
  }), [vendo, previa]);

  // Última versão publicada de cada etapa (a lista vem da mais nova para a mais antiga).
  const publicadoPreliminar = snapshots.find((s) => s.publicada && s.etapa === "preliminar") || null;
  const publicadoFinal = snapshots.find((s) => s.publicada && s.etapa === "final") || null;
  const cursoNome = estrutura.cursos.find((c) => c.id === cursoId)?.nome || "";

  const exportarPublicado = async (s, formato, somenteCurso) => {
    try {
      const completo = vendo?.id === s.id ? vendo : await carregarSnapshot(s.id);
      await onExportarResultado(completo, formato, somenteCurso ? cursoId : undefined);
    } catch (e) {
      notify.error(e.message);
    }
  };

  const ver = async (s) => {
    setCarregando(true);
    try { setVendo(await carregarSnapshot(s.id)); } catch (e) { notify.error(e.message); } finally { setCarregando(false); }
  };

  const salvar = async () => {
    setBusy(true);
    try {
      const s = await salvarSnapshot({ processo: estrutura.processo, resultado: previa.resultado, observacao });
      notify.success(`Versão ${s.versao} salva para conferência.`);
      setSalvarAberto(false); setObservacao("");
      await dados.recarregarSnapshots();
    } catch (e) { notify.error(e.message); } finally { setBusy(false); }
  };

  const confirmarPublicacao = async () => {
    setBusy(true);
    try {
      await publicarSnapshot(publicar.id, etapaPub);
      notify.success(`Resultado ${etapaPub} publicado (versão ${publicar.versao}).`);
      setPublicar(null);
      await dados.recarregarSnapshots();
      if (vendo?.id === publicar.id) setVendo(await carregarSnapshot(publicar.id));
    } catch (e) { notify.error(e.message); } finally { setBusy(false); }
  };

  const confirmarExclusao = async () => {
    setBusy(true);
    try {
      await excluirSnapshot(excluir.id);
      if (vendo?.id === excluir.id) setVendo(null);
      setExcluir(null);
      await dados.recarregarSnapshots();
    } catch (e) { notify.error(e.message); } finally { setBusy(false); }
  };

  if (previa.erro) return <Section title="Classificação"><p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{previa.erro}</p></Section>;
  if (!estrutura.cursos.length) return <Section title="Classificação"><EmptyState title="Cadastre os cursos e vagas" text="Configure o processo antes de classificar." /></Section>;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_320px]">
      <div className="flex min-w-0 flex-col gap-4">
        <Section
          title={vendo ? `Versão ${vendo.versao} — ${vendo.publicada ? `publicada (${vendo.etapa})` : "salva para conferência"}` : "Prévia da classificação"}
          subtitle={vendo
            ? `Gerada em ${new Date(vendo.gerada_em).toLocaleString("pt-BR")} · motor ${vendo.motor_versao}. Conteúdo congelado.`
            : "Atualizada automaticamente a cada cadastro ou correção. Só concorrem inscrições deferidas. Nada é publicado sem ação explícita."}
          actions={
            <>
              {vendo && <Btn variant="secondary" size="sm" onClick={() => setVendo(null)}>Voltar à prévia</Btn>}
              <Btn variant="secondary" size="sm" disabled={exportando || !snapshotParaExport} onClick={() => onExportarResultado(snapshotParaExport, "excel")}><FaFileExcel className="text-green-700" /> Excel</Btn>
              <Btn variant="secondary" size="sm" disabled={exportando || !snapshotParaExport} onClick={() => onExportarResultado(snapshotParaExport, "pdf")} title="Resultado de todos os cursos no modelo oficial"><FaFilePdf className="text-red-600" /> PDF</Btn>
              {estrutura.cursos.length > 1 && (
                <Btn variant="secondary" size="sm" disabled={exportando || !snapshotParaExport || !cursoId} onClick={() => onExportarResultado(snapshotParaExport, "pdf", cursoId)} title="Somente o curso selecionado"><FaFilePdf className="text-red-600" /> PDF do curso</Btn>
              )}
              {!vendo && <Btn size="sm" onClick={() => setSalvarAberto(true)} disabled={!previa.resultado?.resumo?.concorrentes}><FaSave /> Salvar versão</Btn>}
            </>
          }
        >
          {resultado && (
            <div className="mb-4 grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60"><p className="text-xl font-bold">{resultado.resumo.concorrentes}</p><p className="text-xs text-slate-500">concorrendo</p></div>
              <div className="rounded-xl bg-green-50 p-2 dark:bg-green-950/30"><p className="text-xl font-bold text-green-700 dark:text-green-400">{resultado.resumo.aprovados}</p><p className="text-xs text-slate-500">classificados</p></div>
              <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60"><p className="text-xl font-bold">{resultado.resumo.vagas}</p><p className="text-xs text-slate-500">vagas</p></div>
              <div className={`rounded-xl p-2 ${resultado.resumo.empates_no_corte ? "bg-red-50 dark:bg-red-950/30" : "bg-slate-50 dark:bg-slate-800/60"}`}><p className="text-xl font-bold">{resultado.resumo.empates_nao_resolvidos}</p><p className="text-xs text-slate-500">empates sem critério</p></div>
            </div>
          )}
          {resultado?.empates?.length > 0 && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
              <p className="flex items-center gap-2 font-semibold"><FaExclamationTriangle /> Empates não resolvidos pelos critérios do edital (decisão da comissão — item 12.1)</p>
              <ul className="ml-6 mt-1 list-disc">
                {resultado.empates.map((e, i) => <li key={i}>{e.curso} · {nomeMod(e.modalidade)}: {e.candidatos.join(" × ")} (posições {e.posicoes.join(" e ")}){e.afeta_corte && <strong> — afeta o corte</strong>}</li>)}
              </ul>
            </div>
          )}
          <div className="mb-4 flex flex-wrap gap-2">
            {estrutura.cursos.map((c) => (
              <button key={c.id} type="button" onClick={() => setCursoId(c.id)} className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition ${c.id === cursoId ? "border-green-700 bg-green-700 text-white" : "border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"}`}>{c.nome}</button>
            ))}
          </div>
          {carregando ? <p className="text-sm text-slate-500">Carregando versão...</p> : !curso ? (
            <EmptyState title="Sem dados para este curso" />
          ) : (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {curso.modalidades.map((l) => <ListaModalidade key={l.codigo} lista={l} casas={casas} nomeMod={nomeMod} onAbrir={vendo ? null : onAbrirCandidato} />)}
              </div>
              {curso.nao_concorrem.length > 0 && (
                <details className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
                  <summary className="cursor-pointer font-semibold text-slate-700 dark:text-slate-200">{curso.nao_concorrem.length} inscrição(ões) fora da disputa</summary>
                  <ul className="mt-2 space-y-1">{curso.nao_concorrem.map((e) => <li key={e.candidato_id} className="text-slate-600 dark:text-slate-300">nº {e.numero_inscricao} — {e.nome}: <span className="text-slate-500">{e.motivo}</span></li>)}</ul>
                </details>
              )}
            </div>
          )}
        </Section>
      </div>

      <div className="flex flex-col gap-5">
      <Section title="Resultados publicados" subtitle="Exporte cada etapa separadamente, sempre a partir da versão publicada.">
        <div className="flex flex-col gap-3">
          {[
            { etapa: "preliminar", titulo: "Resultado preliminar", s: publicadoPreliminar },
            { etapa: "final", titulo: "Resultado final", s: publicadoFinal },
          ].map(({ etapa, titulo, s: pub }) => (
            <div key={etapa} className={`rounded-xl border p-3 text-sm ${pub ? "border-green-300 dark:border-green-900" : "border-dashed border-slate-300 dark:border-slate-700"}`}>
              <div className="flex items-center justify-between gap-2">
                <strong className="text-slate-900 dark:text-white">{titulo}</strong>
                {pub ? <Badge tone="green">versão {pub.versao}</Badge> : <Badge>não publicado</Badge>}
              </div>
              {pub ? (
                <>
                  <p className="text-xs text-slate-500">Publicado em {new Date(pub.publicada_em).toLocaleString("pt-BR")}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <Btn size="sm" variant="secondary" disabled={exportando} onClick={() => exportarPublicado(pub, "pdf")} aria-label={`PDF do ${titulo.toLowerCase()}`}><FaFilePdf className="text-red-600" /> PDF</Btn>
                    {estrutura.cursos.length > 1 && cursoNome && (
                      <Btn size="sm" variant="secondary" disabled={exportando} onClick={() => exportarPublicado(pub, "pdf", true)} title={`Somente ${cursoNome}`}><FaFilePdf className="text-red-600" /> {cursoNome}</Btn>
                    )}
                    <Btn size="sm" variant="secondary" disabled={exportando} onClick={() => exportarPublicado(pub, "excel")} aria-label={`Excel do ${titulo.toLowerCase()}`}><FaFileExcel className="text-green-700" /> Excel</Btn>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-500">{etapa === "final" ? "Publique uma versão como resultado final (após os recursos)." : "Publique uma versão como resultado preliminar."}</p>
              )}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Versões" subtitle={podeGerir ? "Cada versão congela o resultado para conferência, recurso e publicação." : "Salve versões para conferência. A publicação é feita pela direção ou coordenação."}>
        {publicado && (
          <div className="mb-3 rounded-xl border border-green-300 bg-green-50 p-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200">
            <FaLock className="mr-1 inline" /> Publicado: versão {publicado.versao} ({publicado.etapa}) em {new Date(publicado.publicada_em).toLocaleString("pt-BR")}
          </div>
        )}
        {snapshots.length === 0 ? <p className="text-sm text-slate-500">Nenhuma versão salva.</p> : (
          <ul className="flex flex-col gap-2">
            {snapshots.map((s) => (
              <li key={s.id} className={`rounded-xl border p-3 text-sm ${vendo?.id === s.id ? "border-green-600" : "border-slate-200 dark:border-slate-700"}`}>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-slate-900 dark:text-white">Versão {s.versao}</strong>
                  {s.publicada ? <Badge tone="green">{s.etapa === "final" ? "Final" : "Preliminar"} publicada</Badge> : <Badge>Conferência</Badge>}
                </div>
                <p className="text-xs text-slate-500">{new Date(s.gerada_em).toLocaleString("pt-BR")} · {s.resumo?.aprovados ?? "—"} classificados</p>
                {s.observacao && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{s.observacao}</p>}
                <div className="mt-2 flex flex-wrap gap-1">
                  <Btn size="sm" variant="secondary" onClick={() => ver(s)}><FaEye /> Ver</Btn>
                  {!s.publicada && podeGerir && <Btn size="sm" onClick={() => { setPublicar(s); setEtapaPub(snapshots.some((x) => x.publicada && x.etapa === "preliminar") ? "final" : "preliminar"); }}><FaBullhorn /> Publicar</Btn>}
                  {!s.publicada && podeGerir && <Btn size="sm" variant="ghost" onClick={() => setExcluir(s)} aria-label="Excluir versão"><FaTrash /></Btn>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
      </div>

      <ConfirmDialog open={salvarAberto} onClose={() => setSalvarAberto(false)} onConfirm={salvar} busy={busy} title="Salvar versão da classificação" confirmLabel="Salvar versão">
        <p>A prévia atual será congelada como uma nova versão, com todas as posições e justificativas. Ela <strong>não</strong> será publicada.</p>
        <Field label="Observação (opcional)"><Textarea value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder="Ex.: conferência após análise de documentos de 11/12" /></Field>
      </ConfirmDialog>

      <ConfirmDialog open={Boolean(publicar)} onClose={() => setPublicar(null)} onConfirm={confirmarPublicacao} busy={busy} title={`Publicar versão ${publicar?.versao}`} confirmLabel="Publicar resultado">
        <Field label="Etapa do resultado" required>
          <Select value={etapaPub} onChange={(e) => setEtapaPub(e.target.value)} options={[{ value: "preliminar", label: "Resultado preliminar (item 9.1)" }, { value: "final", label: "Resultado final (item 9.2)" }]} />
        </Field>
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          A publicação é registrada com seu usuário e horário e <strong>não pode ser desfeita</strong> nem alterada. Os dados continuam restritos à equipe no LogZélia; a divulgação externa usa o PDF/Excel exportado.
        </div>
      </ConfirmDialog>

      <ConfirmDialog open={Boolean(excluir)} onClose={() => setExcluir(null)} onConfirm={confirmarExclusao} busy={busy} tone="danger" title={`Excluir versão ${excluir?.versao}`} confirmLabel="Excluir">
        <p>Versões não publicadas podem ser excluídas. A exclusão fica registrada no histórico.</p>
      </ConfirmDialog>
    </div>
  );
}
