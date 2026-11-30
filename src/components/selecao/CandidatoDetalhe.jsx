import { useEffect, useMemo, useState } from "react";
import { FaEdit, FaTrash, FaCheckCircle, FaTimesCircle, FaUndo, FaUserSlash, FaHistory, FaFileAlt, FaListOl, FaIdCard } from "react-icons/fa";
import { Modal } from "../ui/Modal";
import { Badge, Btn, ConfirmDialog, Field, StatusBadge, Tabs, Textarea } from "./ui";
import {
  COMPONENTES, SITUACOES_DOCUMENTACAO, SITUACOES_DOCUMENTO, SITUACOES_INSCRICAO, SITUACOES_CLASSIFICACAO,
  formatarData, formatarMedia, mergeRegras,
} from "../../utils/selecao/regras";
import { avisosParaDeferir } from "../../utils/selecao/documentos";
import { atualizarCandidato, atualizarDocumento, excluirCandidato, listarHistorico, marcarTodosDocumentos } from "../../services/selecaoService";
import { notify } from "../../utils/notify";

const ROTULOS_CAMPOS = {
  nome: "Nome", nome_social: "Nome social", data_nascimento: "Nascimento", cpf: "CPF", curso_id: "Curso",
  modalidade_codigo: "Modalidade", rede_origem: "Rede de origem", escola_origem: "Escola de origem", reside_regiao: "Reside na região",
  pcd: "PCD", pcd_tipo: "Tipo de deficiência", notas: "Notas", situacao_inscricao: "Situação da inscrição", motivo_situacao: "Motivo",
  observacoes: "Observações", bairro: "Bairro", endereco: "Endereço", situacao: "Situação do documento", observacao: "Observação do documento",
  data_recebimento_documentacao: "Recebimento da documentação", responsavel_nome: "Responsável", responsavel_telefone: "Telefone do responsável",
  publicada: "Publicada", etapa: "Etapa",
};

function valorLegivel(campo, v, ctx) {
  if (v === null || v === undefined || v === "") return "—";
  if (campo === "curso_id") return ctx.cursos[v] || "curso";
  if (campo === "modalidade_codigo") return ctx.modalidades[v] || v;
  if (campo === "situacao_inscricao") return SITUACOES_INSCRICAO[v]?.label || v;
  if (campo === "situacao") return SITUACOES_DOCUMENTO[v]?.label || v;
  if (campo === "tipo_id") return ctx.tipos[v] || "documento";
  if (campo === "notas") return "alteradas";
  if (typeof v === "boolean") return v ? "Sim" : "Não";
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(v))) return formatarData(v);
  return String(v);
}

function Info({ label, children }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
      <p className="truncate text-sm text-slate-900 dark:text-white" title={typeof children === "string" ? children : undefined}>{children || "—"}</p>
    </div>
  );
}

export function CandidatoDetalhe({ open, onClose, candidato, estrutura, docInfo, calc, classificacao, onEdit, onChanged, onDeleted, onDocsChanged }) {
  const [aba, setAba] = useState("resumo");
  const [historico, setHistorico] = useState([]);
  const [loadingHist, setLoadingHist] = useState(false);
  const [acao, setAcao] = useState(null); // {tipo:'deferida'|'indeferida'|'desistente'|'em_analise'|'excluir'}
  const [motivo, setMotivo] = useState("");
  const [busy, setBusy] = useState(false);
  const [docEdit, setDocEdit] = useState(null);
  const regras = mergeRegras(estrutura?.processo?.regras);

  useEffect(() => { if (open) { setAba("resumo"); setAcao(null); } }, [open, candidato?.id]);

  const ctx = useMemo(() => ({
    cursos: Object.fromEntries((estrutura?.cursos || []).map((c) => [c.id, c.nome])),
    modalidades: Object.fromEntries((estrutura?.modalidades || []).map((m) => [m.codigo, m.nome])),
    tipos: Object.fromEntries((estrutura?.tiposDocumento || []).map((t) => [t.id, t.nome])),
  }), [estrutura]);

  useEffect(() => {
    if (!open || aba !== "historico" || !candidato) return;
    let ativo = true;
    setLoadingHist(true);
    listarHistorico({ processoId: candidato.processo_id, candidatoId: candidato.id })
      .then((h) => ativo && setHistorico(h))
      .catch((e) => notify.error(e.message))
      .finally(() => ativo && setLoadingHist(false));
    return () => { ativo = false; };
  }, [open, aba, candidato]);

  if (!candidato) return null;

  const avisos = avisosParaDeferir({ candidato, docInfo, calc });

  const executarAcao = async () => {
    setBusy(true);
    try {
      if (acao.tipo === "excluir") {
        await excluirCandidato(candidato.id);
        notify.success("Inscrição excluída.");
        onDeleted?.(candidato.id);
        return;
      }
      const precisaMotivo = acao.tipo === "indeferida" || acao.tipo === "desistente";
      if (precisaMotivo && !motivo.trim()) { notify.error("Informe o motivo."); setBusy(false); return; }
      const salvo = await atualizarCandidato(candidato.id, { situacao_inscricao: acao.tipo, motivo_situacao: precisaMotivo ? motivo.trim() : null });
      notify.success(`Inscrição: ${SITUACOES_INSCRICAO[acao.tipo].label.toLowerCase()}.`);
      onChanged?.(salvo);
      setAcao(null);
    } catch (e) {
      notify.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const salvarDoc = async (doc, situacao, observacao) => {
    if (situacao === "correcao" && !observacao?.trim()) { notify.error("Descreva o que precisa ser corrigido."); return false; }
    try {
      const salvo = await atualizarDocumento(doc.id, { situacao, observacao });
      onDocsChanged?.([salvo]);
      return true;
    } catch (e) {
      notify.error(e.message);
      return false;
    }
  };

  const marcarTodos = async () => {
    try {
      const salvos = await marcarTodosDocumentos(candidato.id, "entregue");
      onDocsChanged?.(salvos);
      notify.success("Documentos marcados como entregues (exceto os em correção).");
    } catch (e) {
      notify.error(e.message);
    }
  };

  const cls = classificacao?.[candidato.id];

  return (
    <Modal isOpen={open} onClose={onClose} title={`Inscrição nº ${candidato.numero_inscricao}`}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">{candidato.nome}</h3>
            {candidato.nome_social && <p className="text-sm text-slate-500">Nome social: {candidato.nome_social}</p>}
            <p className="text-sm text-slate-500 dark:text-slate-400">{ctx.cursos[candidato.curso_id]} · {ctx.modalidades[candidato.modalidade_codigo]}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Btn size="sm" variant="secondary" onClick={() => onEdit(candidato)}><FaEdit /> Editar</Btn>
            <Btn size="sm" variant="ghost" onClick={() => { setAcao({ tipo: "excluir" }); setMotivo(""); }} className="text-red-600"><FaTrash /> Excluir</Btn>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Documentação</p>
            <StatusBadge mapa={SITUACOES_DOCUMENTACAO} valor={docInfo.situacao} />
            <p className="mt-1 text-xs text-slate-500">{docInfo.entregues}/{docInfo.total} entregues</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Inscrição</p>
            <StatusBadge mapa={SITUACOES_INSCRICAO} valor={candidato.situacao_inscricao} />
            {candidato.motivo_situacao && <p className="mt-1 truncate text-xs text-slate-500" title={candidato.motivo_situacao}>{candidato.motivo_situacao}</p>}
          </div>
          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Classificação (prévia)</p>
            <StatusBadge mapa={SITUACOES_CLASSIFICACAO} valor={cls?.situacao || "sem_classificacao"} />
            <p className="mt-1 text-xs text-slate-500">Média {formatarMedia(calc?.media, regras.casas_decimais_exibicao)}</p>
          </div>
        </div>

        <Tabs
          value={aba}
          onChange={setAba}
          tabs={[
            { value: "resumo", label: "Dados", icon: FaIdCard },
            { value: "documentos", label: "Documentos", icon: FaFileAlt, count: docInfo.pendentes + docInfo.correcao || undefined },
            { value: "classificacao", label: "Classificação", icon: FaListOl },
            { value: "historico", label: "Histórico", icon: FaHistory },
          ]}
        />

        {aba === "resumo" && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <span className="w-full text-xs font-semibold text-slate-500">Situação da inscrição (decisão da comissão)</span>
              {candidato.situacao_inscricao !== "deferida" && <Btn size="sm" onClick={() => setAcao({ tipo: "deferida" })}><FaCheckCircle /> Deferir</Btn>}
              {candidato.situacao_inscricao !== "indeferida" && <Btn size="sm" variant="secondary" onClick={() => { setAcao({ tipo: "indeferida" }); setMotivo(""); }}><FaTimesCircle /> Indeferir</Btn>}
              {candidato.situacao_inscricao !== "desistente" && <Btn size="sm" variant="secondary" onClick={() => { setAcao({ tipo: "desistente" }); setMotivo(""); }}><FaUserSlash /> Desistência</Btn>}
              {candidato.situacao_inscricao !== "em_analise" && <Btn size="sm" variant="ghost" onClick={() => setAcao({ tipo: "em_analise" })}><FaUndo /> Voltar para análise</Btn>}
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
              <Info label="Nascimento">{formatarData(candidato.data_nascimento)}</Info>
              <Info label="CPF">{candidato.cpf ? candidato.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : "—"}</Info>
              <Info label="Documento">{candidato.documento_identificacao}</Info>
              <Info label="Rede de origem">{candidato.rede_origem === "privada" ? "Privada" : "Pública"}</Info>
              <Info label="Escola de origem">{candidato.escola_origem}</Info>
              <Info label="Doc. recebida em">{formatarData(candidato.data_recebimento_documentacao)}</Info>
              <Info label="Responsável">{candidato.responsavel_nome}</Info>
              <Info label="Telefone">{candidato.responsavel_telefone || candidato.telefone}</Info>
              <Info label="Bairro">{candidato.bairro}{candidato.reside_regiao ? " (região)" : ""}</Info>
              <Info label="PCD">{candidato.pcd ? candidato.pcd_tipo || "Sim" : "Não"}</Info>
              <Info label="Cursando 9º ano">{candidato.cursando_9_ano ? "Sim" : "Não"}</Info>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
              <table className="w-full min-w-[420px] text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                  <tr><th className="px-3 py-2 text-left">Componente</th>{regras.anos.map((a) => <th key={a} className="px-2 py-2">{a}º</th>)}<th className="px-2 py-2 text-right">Média</th></tr>
                </thead>
                <tbody>
                  {COMPONENTES.filter((c) => regras.componentes.includes(c.codigo)).map((c) => (
                    <tr key={c.codigo} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="px-3 py-1.5">{c.nome}</td>
                      {regras.anos.map((a) => {
                        const v = candidato.notas?.[c.codigo]?.[String(a)];
                        return <td key={a} className="px-2 text-center tabular-nums">{v === null || v === undefined ? <span className="text-slate-400">—</span> : String(v).replace(".", ",")}</td>;
                      })}
                      <td className="px-2 text-right tabular-nums">{formatarMedia(calc?.porComponente?.[c.codigo]?.media, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {candidato.notas_historico?.disciplinas?.length > 0 && (
              <div className="rounded-xl border border-green-200 bg-green-50/50 p-3 text-xs text-slate-700 dark:border-green-900/60 dark:bg-green-950/20 dark:text-slate-300">
                <p className="mb-1 font-semibold">Notas convertidas do histórico (item 5.1 d)</p>
                <ul className="space-y-0.5">
                  {candidato.notas_historico.disciplinas.map((d) => (
                    <li key={d.nome}>
                      <strong>{d.nome}</strong> → {COMPONENTES.find((c) => c.codigo === d.destino)?.nome || d.destino}:{" "}
                      {regras.anos.map((a) => `${a}º ${d.notas?.[String(a)] ?? "—"}`.replace(".", ",")).join(" · ")}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {candidato.observacoes && <p className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/50">{candidato.observacoes}</p>}
          </div>
        )}

        {aba === "documentos" && (
          <div className="flex flex-col gap-2">
            <div className="flex justify-end"><Btn size="sm" variant="secondary" onClick={marcarTodos}><FaCheckCircle /> Marcar todos como entregues</Btn></div>
            {docInfo.itens.map(({ tipo, documento, situacao }) => (
              <div key={tipo.id} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 dark:text-slate-100">{tipo.nome} {!tipo.obrigatorio && <Badge>opcional</Badge>}</p>
                  {documento?.observacao && <p className="text-xs text-red-600 dark:text-red-400">{documento.observacao}</p>}
                  {documento?.atualizado_em && <p className="text-[11px] text-slate-400">Atualizado em {new Date(documento.atualizado_em).toLocaleString("pt-BR")}</p>}
                </div>
                {documento ? (
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(SITUACOES_DOCUMENTO).map(([valor, info]) => (
                      <button
                        key={valor}
                        type="button"
                        onClick={() => (valor === "correcao" ? setDocEdit({ doc: documento, tipo, observacao: documento.observacao || "" }) : void salvarDoc(documento, valor, valor === situacao ? documento.observacao : null))}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${situacao === valor ? "border-green-600 bg-green-700 text-white" : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"}`}
                      >
                        {info.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <Badge tone="amber">Registro não criado — recarregue</Badge>
                )}
              </div>
            ))}
            <p className="text-xs text-slate-500">Documentos entregues não deferem a inscrição automaticamente.</p>
          </div>
        )}

        {aba === "classificacao" && (
          <div className="flex flex-col gap-2 text-sm">
            {!cls ? (
              <p className="text-slate-500">Sem classificação calculada.</p>
            ) : (
              <>
                <p className="text-xs text-slate-500">Prévia calculada agora com os dados atuais (não publicada). Cada linha mostra a posição em cada disputa e o critério que a definiu.</p>
                <ol className="flex flex-col gap-2">
                  {cls.explicacao.map((linha, i) => (
                    <li key={i} className={`rounded-xl border p-3 ${linha.includes("CLASSIFICADO") ? "border-green-300 bg-green-50 dark:border-green-900 dark:bg-green-950/30" : "border-slate-200 dark:border-slate-700"}`}>{linha}</li>
                  ))}
                </ol>
              </>
            )}
          </div>
        )}

        {aba === "historico" && (
          <div className="flex flex-col gap-2">
            {loadingHist ? <p className="text-sm text-slate-500">Carregando...</p> : historico.length === 0 ? <p className="text-sm text-slate-500">Sem registros.</p> : historico.map((h) => (
              <div key={h.id} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
                <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <strong className="text-slate-700 dark:text-slate-200">{h.usuario_nome}</strong>
                  {new Date(h.created_at).toLocaleString("pt-BR")}
                  <Badge>{h.entidade === "selecao_candidato_documentos" ? "documento" : h.acao === "insert" ? "cadastro" : h.acao === "delete" ? "exclusão" : "edição"}</Badge>
                </p>
                <ul className="mt-1 space-y-0.5">
                  {Object.entries(h.alteracoes || {}).filter(([k]) => !["id", "processo_id", "escola_id", "candidato_id", "created_at", "created_by", "numero_inscricao"].includes(k) || h.acao === "insert").map(([campo, v]) => (
                    <li key={campo} className="text-slate-700 dark:text-slate-300">
                      <span className="text-slate-500">{ROTULOS_CAMPOS[campo] || campo}:</span>{" "}
                      {v && typeof v === "object" && "de" in v
                        ? <>{valorLegivel(campo, v.de, ctx)} → <strong>{valorLegivel(campo, v.para, ctx)}</strong></>
                        : <strong>{valorLegivel(campo, v, ctx)}</strong>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(acao)}
        busy={busy}
        onClose={() => setAcao(null)}
        onConfirm={executarAcao}
        tone={acao?.tipo === "excluir" || acao?.tipo === "indeferida" ? "danger" : "primary"}
        title={acao?.tipo === "excluir" ? "Excluir inscrição" : `Alterar inscrição para "${SITUACOES_INSCRICAO[acao?.tipo]?.label}"`}
        confirmLabel={acao?.tipo === "excluir" ? "Excluir definitivamente" : "Confirmar"}
      >
        {acao?.tipo === "deferida" && (
          avisos.length ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <p className="font-semibold">Atenção antes de deferir:</p>
              <ul className="ml-4 list-disc">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>
            </div>
          ) : <p>Documentação completa e notas lançadas. A inscrição passará a concorrer na classificação.</p>
        )}
        {(acao?.tipo === "indeferida" || acao?.tipo === "desistente") && (
          <Field label="Motivo" required><Textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder={acao.tipo === "indeferida" ? "Ex.: documento com rasura (item 6.1)" : "Ex.: responsável informou desistência em 10/12"} /></Field>
        )}
        {acao?.tipo === "em_analise" && <p>A inscrição deixa de concorrer até ser deferida novamente.</p>}
        {acao?.tipo === "excluir" && <p>Use apenas para cadastros feitos por engano. Para candidatos que desistiram, prefira registrar a desistência. A exclusão fica registrada no histórico do processo.</p>}
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(docEdit)}
        onClose={() => setDocEdit(null)}
        title={`Correção: ${docEdit?.tipo?.nome || ""}`}
        confirmLabel="Registrar correção"
        tone="danger"
        onConfirm={async () => { if (await salvarDoc(docEdit.doc, "correcao", docEdit.observacao)) setDocEdit(null); }}
      >
        <Field label="O que precisa ser corrigido?" required>
          <Textarea value={docEdit?.observacao || ""} onChange={(e) => setDocEdit((d) => ({ ...d, observacao: e.target.value }))} placeholder="Ex.: histórico sem carimbo da escola" />
        </Field>
      </ConfirmDialog>
    </Modal>
  );
}

