import { useEffect, useMemo, useState } from "react";
import { FaArrowLeft, FaArrowRight, FaCheck, FaExclamationTriangle } from "react-icons/fa";
import { Modal } from "../ui/Modal";
import { Badge, Btn, Field, Input, Select, Textarea } from "./ui";
import { COMPONENTES, ANOS, calcularMedias, formatarMedia, mergeRegras, notaValida, parseNota } from "../../utils/selecao/regras";
import { cpfValido, encontrarDuplicados, MOTIVOS_DUPLICIDADE, normalizarNome, somenteDigitos } from "../../utils/selecao/duplicidade";
import { tiposAplicaveis } from "../../utils/selecao/documentos";
import { modalidadesCompativeis } from "../../utils/selecao/filtros";
import { atualizarCandidato, atualizarDocumento, criarCandidato, listarDocumentosDoProcesso } from "../../services/selecaoService";
import { notify } from "../../utils/notify";

const ETAPAS = ["Identificação", "Curso e cota", "Notas", "Documentos e revisão"];

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const vazio = (estrutura) => ({
  nome: "", nome_social: "", data_nascimento: "", cpf: "", documento_identificacao: "", sexo: "",
  responsavel_nome: "", responsavel_telefone: "", telefone: "", email: "", endereco: "", bairro: "", municipio: "",
  curso_id: estrutura?.cursos?.length === 1 ? estrutura.cursos[0].id : "",
  modalidade_codigo: "", escola_origem: "", rede_origem: "", reside_regiao: false, pcd: false, pcd_tipo: "",
  cursando_9_ano: false, notas: {}, data_recebimento_documentacao: hoje(), observacoes: "",
});

const TIPOS_PCD = [
  "Baixa visão", "Cegueira", "Visão monocular", "Deficiência auditiva", "Deficiência física",
  "Deficiência intelectual", "Surdez", "Surdocegueira", "Deficiência múltipla", "Transtorno do espectro autista (TEA)",
];

function formatarCpf(valor) {
  const d = somenteDigitos(valor).slice(0, 11);
  return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

function formatarTelefone(valor) {
  const d = somenteDigitos(valor).slice(0, 11);
  if (d.length <= 10) return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d)/, "$1-$2");
  return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2");
}

export function CandidatoForm({ open, onClose, estrutura, candidatos, candidato, onSaved }) {
  const editando = Boolean(candidato?.id);
  const [etapa, setEtapa] = useState(0);
  const [form, setForm] = useState(() => vazio(estrutura));
  const [docsIniciais, setDocsIniciais] = useState({});
  const [saving, setSaving] = useState(false);
  const [tentouAvancar, setTentouAvancar] = useState(false);
  const regras = mergeRegras(estrutura?.processo?.regras);

  useEffect(() => {
    if (!open) return;
    setEtapa(0);
    setTentouAvancar(false);
    setDocsIniciais({});
    setForm(candidato ? { ...vazio(estrutura), ...Object.fromEntries(Object.entries(candidato).map(([k, v]) => [k, v ?? (typeof vazio(estrutura)[k] === "boolean" ? false : "")])), cpf: formatarCpf(candidato.cpf || "") } : vazio(estrutura));
  }, [open, candidato, estrutura]);

  const set = (campo) => (e) => {
    const valor = e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e;
    setForm((f) => ({ ...f, [campo]: valor }));
  };

  // Bairro da região → sugere residência na região
  const bairrosRegiao = useMemo(() => (regras.bairros_regiao || []).map(normalizarNome), [regras.bairros_regiao]);
  useEffect(() => {
    if (!form.bairro || editando) return;
    const naRegiao = bairrosRegiao.includes(normalizarNome(form.bairro));
    setForm((f) => (f.reside_regiao === naRegiao ? f : { ...f, reside_regiao: naRegiao }));
  }, [form.bairro, bairrosRegiao, editando]);

  const compativeis = useMemo(() => modalidadesCompativeis(estrutura?.modalidades || [], form), [estrutura, form]);
  useEffect(() => {
    if (form.modalidade_codigo && !compativeis.some((m) => m.codigo === form.modalidade_codigo)) {
      setForm((f) => ({ ...f, modalidade_codigo: "" }));
    }
  }, [compativeis, form.modalidade_codigo]);

  const duplicados = useMemo(
    () => (form.nome.length >= 5 || somenteDigitos(form.cpf).length === 11 ? encontrarDuplicados({ ...form, id: candidato?.id }, candidatos) : []),
    [form, candidatos, candidato],
  );
  const bloqueioDuplicado = duplicados.some((d) => d.bloqueante);

  const calc = useMemo(() => calcularMedias(form.notas, regras), [form.notas, regras]);
  const notasInvalidas = useMemo(() => {
    const erros = [];
    for (const comp of Object.keys(form.notas || {})) for (const ano of Object.keys(form.notas[comp] || {})) if (!notaValida(form.notas[comp][ano])) erros.push(`${comp}-${ano}`);
    return erros;
  }, [form.notas]);

  const errosEtapa = useMemo(() => {
    const e = {};
    if (etapa === 0) {
      if (normalizarNome(form.nome).length < 3) e.nome = "Informe o nome completo.";
      if (!form.data_nascimento) e.data_nascimento = "Informe a data de nascimento.";
      else if (form.data_nascimento > hoje()) e.data_nascimento = "Data no futuro.";
      if (form.cpf && !cpfValido(form.cpf)) e.cpf = "CPF inválido.";
      if (bloqueioDuplicado) e.duplicado = "Cadastro duplicado.";
    }
    if (etapa === 1) {
      if (!form.curso_id) e.curso_id = "Escolha o curso.";
      if (!form.rede_origem) e.rede_origem = "Informe a rede de origem (8º e 9º ano).";
      if (!form.modalidade_codigo) e.modalidade_codigo = "Escolha a modalidade.";
      if (form.pcd && !form.pcd_tipo) e.pcd_tipo = "Informe o tipo de deficiência.";
      if (!form.data_recebimento_documentacao) e.data_recebimento_documentacao = "Informe a data.";
    }
    if (etapa === 2 && notasInvalidas.length) e.notas = "Há notas fora do intervalo 0 a 10.";
    return e;
  }, [etapa, form, bloqueioDuplicado, notasInvalidas]);

  const avancar = () => {
    setTentouAvancar(true);
    if (Object.keys(errosEtapa).length) return;
    setTentouAvancar(false);
    setEtapa((s) => Math.min(ETAPAS.length - 1, s + 1));
  };

  const setNota = (comp, ano, valor) => {
    const limpo = valor.replace(/[^0-9.,]/g, "").slice(0, 5);
    setForm((f) => ({ ...f, notas: { ...f.notas, [comp]: { ...(f.notas?.[comp] || {}), [String(ano)]: limpo } } }));
  };

  const notasParaSalvar = () => {
    const out = {};
    for (const comp of regras.componentes) {
      out[comp] = {};
      for (const ano of regras.anos) out[comp][String(ano)] = parseNota(form.notas?.[comp]?.[String(ano)]);
    }
    return out;
  };

  const tiposDoc = tiposAplicaveis(estrutura?.tiposDocumento, form.modalidade_codigo);

  const salvar = async () => {
    setSaving(true);
    try {
      const dados = { ...form, cpf: somenteDigitos(form.cpf) || null, notas: notasParaSalvar() };
      delete dados.id;
      const salvo = editando
        ? await atualizarCandidato(candidato.id, dados)
        : await criarCandidato({ processoId: estrutura.processo.id, escolaId: estrutura.processo.escola_id, dados });

      if (!editando) {
        const marcados = Object.entries(docsIniciais).filter(([, v]) => v);
        if (marcados.length) {
          const docs = (await listarDocumentosDoProcesso(estrutura.processo.id)).filter((d) => d.candidato_id === salvo.id);
          await Promise.all(
            docs.filter((d) => docsIniciais[d.tipo_id]).map((d) => atualizarDocumento(d.id, { situacao: "entregue" })),
          );
        }
      }
      notify.success(editando ? "Candidato atualizado." : `Inscrição nº ${salvo.numero_inscricao} cadastrada.`);
      onSaved?.(salvo, { novo: !editando });
    } catch (e) {
      notify.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const erro = (campo) => (tentouAvancar ? errosEtapa[campo] : undefined);

  return (
    <Modal isOpen={open} onClose={saving ? () => {} : onClose} title={editando ? `Editar inscrição nº ${candidato.numero_inscricao}` : "Nova inscrição"}>
      <div className="flex flex-col gap-5">
        <ol className="grid grid-cols-4 gap-2">
          {ETAPAS.map((nome, i) => (
            <li key={nome}>
              <button
                type="button"
                onClick={() => (i < etapa || editando ? setEtapa(i) : undefined)}
                className={`flex w-full flex-col items-start gap-1 rounded-xl border px-2 py-2 text-left text-[11px] font-semibold transition sm:px-3 sm:text-xs ${i === etapa ? "border-green-600 bg-green-50 text-green-800 dark:bg-green-950/40 dark:text-green-300" : i < etapa ? "border-green-200 text-green-700 dark:border-green-900 dark:text-green-400" : "border-slate-200 text-slate-400 dark:border-slate-700"}`}
              >
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${i < etapa ? "bg-green-600 text-white" : i === etapa ? "bg-green-700 text-white" : "bg-slate-200 text-slate-500 dark:bg-slate-700"}`}>
                  {i < etapa ? <FaCheck /> : i + 1}
                </span>
                <span className="hidden sm:block">{nome}</span>
              </button>
            </li>
          ))}
        </ol>

        {etapa === 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Nome completo" required error={erro("nome")} className="sm:col-span-2">
              <Input autoFocus value={form.nome} onChange={set("nome")} autoComplete="off" placeholder="Como consta na certidão/RG" />
            </Field>
            <Field label="Data de nascimento" required error={erro("data_nascimento")}>
              <Input type="date" value={form.data_nascimento} onChange={set("data_nascimento")} max={hoje()} />
            </Field>
            <Field label="CPF" error={erro("cpf")} hint="Usado para evitar inscrição duplicada.">
              <Input inputMode="numeric" value={form.cpf} onChange={(e) => set("cpf")(formatarCpf(e.target.value))} placeholder="000.000.000-00" />
            </Field>
            {duplicados.length > 0 && (
              <div className={`sm:col-span-2 rounded-xl border p-3 text-sm ${bloqueioDuplicado ? "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200" : "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"}`}>
                {duplicados.map((d) => (
                  <p key={d.candidato.id} className="flex items-start gap-2">
                    <FaExclamationTriangle className="mt-0.5 shrink-0" />
                    <span>{MOTIVOS_DUPLICIDADE[d.motivo]}: <strong>nº {d.candidato.numero_inscricao} — {d.candidato.nome}</strong></span>
                  </p>
                ))}
              </div>
            )}
            <Field label="Nome social" hint="Opcional (item 4.1 e do edital).">
              <Input value={form.nome_social} onChange={set("nome_social")} />
            </Field>
            <Field label="Documento apresentado">
              <Input value={form.documento_identificacao} onChange={set("documento_identificacao")} placeholder="RG, CIN ou certidão nº" />
            </Field>
            <Field label="Responsável">
              <Input value={form.responsavel_nome} onChange={set("responsavel_nome")} />
            </Field>
            <Field label="Telefone do responsável">
              <Input inputMode="tel" value={form.responsavel_telefone} onChange={(e) => set("responsavel_telefone")(formatarTelefone(e.target.value))} placeholder="(88) 90000-0000" />
            </Field>
            <Field label="Endereço">
              <Input value={form.endereco} onChange={set("endereco")} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Bairro" hint={regras.bairros_regiao?.length ? `Região: ${regras.bairros_regiao.join(", ")}` : undefined}>
                <Input value={form.bairro} onChange={set("bairro")} list="selecao-bairros" />
                <datalist id="selecao-bairros">{(regras.bairros_regiao || []).map((b) => <option key={b} value={b} />)}</datalist>
              </Field>
              <Field label="Município">
                <Input value={form.municipio} onChange={set("municipio")} />
              </Field>
            </div>
          </div>
        )}

        {etapa === 1 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Curso pretendido" required error={erro("curso_id")}>
              <Select value={form.curso_id} onChange={set("curso_id")} placeholder="Selecione" options={estrutura.cursos.map((c) => ({ value: c.id, label: c.nome }))} />
            </Field>
            <Field label="Data de recebimento da documentação" required error={erro("data_recebimento_documentacao")}>
              <Input type="date" value={form.data_recebimento_documentacao} onChange={set("data_recebimento_documentacao")} max={hoje()} />
            </Field>
            <Field label="Escola de origem">
              <Input value={form.escola_origem} onChange={set("escola_origem")} list="selecao-escolas" />
              <datalist id="selecao-escolas">
                {[...new Set(candidatos.map((c) => c.escola_origem).filter(Boolean))].sort().map((e) => <option key={e} value={e} />)}
              </datalist>
            </Field>
            <Field group label="Rede de origem" required error={erro("rede_origem")} hint="Rede em que cursou o 8º e o 9º ano (itens 3.6 a 3.8).">
              <div className="grid grid-cols-2 gap-2">
                {[{ v: "publica", l: "Pública" }, { v: "privada", l: "Privada" }].map((o) => (
                  <button key={o.v} type="button" onClick={() => set("rede_origem")(o.v)} className={`h-11 rounded-xl border text-sm font-semibold transition ${form.rede_origem === o.v ? "border-green-600 bg-green-700 text-white" : "border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"}`}>{o.l}</button>
                ))}
              </div>
            </Field>
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700 sm:col-span-2">
              <label className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-200">
                <input type="checkbox" className="h-5 w-5 accent-green-600" checked={form.reside_regiao} onChange={set("reside_regiao")} />
                Comprova residência na região da escola {regras.bairros_regiao?.length ? `(${regras.bairros_regiao.join(", ")})` : ""}
              </label>
              <label className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-200">
                <input type="checkbox" className="h-5 w-5 accent-green-600" checked={form.pcd} onChange={set("pcd")} />
                Pessoa com deficiência (item 3.2.1)
              </label>
              {form.pcd && (
                <Field label="Tipo de deficiência" required error={erro("pcd_tipo")}>
                  <Select value={form.pcd_tipo} onChange={set("pcd_tipo")} placeholder="Selecione" options={TIPOS_PCD.map((t) => ({ value: t, label: t }))} />
                </Field>
              )}
              <label className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-200">
                <input type="checkbox" className="h-5 w-5 accent-green-600" checked={form.cursando_9_ano} onChange={set("cursando_9_ano")} />
                Ainda cursando o 9º ano (notas até o último bimestre)
              </label>
            </div>
            <Field group label="Modalidade de concorrência" required error={erro("modalidade_codigo")} className="sm:col-span-2" hint={!form.rede_origem ? "Informe a rede de origem para ver as modalidades." : "Só aparecem as modalidades compatíveis com a rede, residência e PCD informados."}>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {compativeis.map((m) => (
                  <button key={m.codigo} type="button" onClick={() => set("modalidade_codigo")(m.codigo)} className={`flex flex-col items-start rounded-xl border p-3 text-left text-sm transition ${form.modalidade_codigo === m.codigo ? "border-green-600 bg-green-50 ring-2 ring-green-600/20 dark:bg-green-950/40" : "border-slate-200 hover:border-green-400 dark:border-slate-700"}`}>
                    <span className="font-semibold text-slate-900 dark:text-white">{m.nome}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{m.tipo === "cota" ? "Cota — se não for selecionado, disputa a ampla" : "Ampla concorrência"}</span>
                  </button>
                ))}
              </div>
            </Field>
          </div>
        )}

        {etapa === 2 && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/60">
              <span className="text-slate-600 dark:text-slate-300">Notas lançadas: <strong>{calc.quantidade}/{calc.totalEsperado}</strong></span>
              <span className="text-slate-600 dark:text-slate-300">Média geral: <strong className="text-lg text-green-700 dark:text-green-400">{formatarMedia(calc.media, regras.casas_decimais_exibicao)}</strong></span>
            </div>
            {tentouAvancar && errosEtapa.notas && <p className="text-sm text-red-600">{errosEtapa.notas}</p>}
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
              <table className="w-full min-w-[460px] text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-2 text-left">Componente</th>
                    {regras.anos.map((a) => <th key={a} className="w-20 px-1 py-2 text-center">{a}º ano</th>)}
                    <th className="w-16 px-2 py-2 text-right">Média</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPONENTES.filter((c) => regras.componentes.includes(c.codigo)).map((comp) => (
                    <tr key={comp.codigo} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200">{comp.nome}</td>
                      {(regras.anos || ANOS).map((ano) => {
                        const v = form.notas?.[comp.codigo]?.[String(ano)] ?? "";
                        const invalida = !notaValida(v);
                        return (
                          <td key={ano} className="px-1 py-1">
                            <input
                              inputMode="decimal"
                              aria-label={`${comp.nome} ${ano}º ano`}
                              value={v === null ? "" : String(v).replace(".", ",")}
                              onChange={(e) => setNota(comp.codigo, ano, e.target.value)}
                              placeholder="—"
                              className={`h-10 w-full rounded-lg border bg-white text-center tabular-nums outline-none focus:ring-2 dark:bg-slate-950 dark:text-white ${invalida ? "border-red-400 focus:ring-red-500/30" : "border-slate-300 focus:border-green-600 focus:ring-green-600/20 dark:border-slate-700"}`}
                            />
                          </td>
                        );
                      })}
                      <td className="px-2 text-right tabular-nums text-slate-500">{formatarMedia(calc.porComponente[comp.codigo]?.media, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Deixe em branco o ano sem nota no histórico: a média usa apenas as notas lançadas (item 7.3). Conversões do item 5.1 d: Redação e Literatura → Língua Portuguesa; Física, Química e Biologia → Ciências; Geometria → Matemática.
            </p>
          </div>
        )}

        {etapa === 3 && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700 sm:grid-cols-2">
              <p><span className="text-slate-500">Nome:</span> <strong>{form.nome}</strong></p>
              <p><span className="text-slate-500">Curso:</span> <strong>{estrutura.cursos.find((c) => c.id === form.curso_id)?.nome}</strong></p>
              <p><span className="text-slate-500">Modalidade:</span> <strong>{estrutura.modalidades.find((m) => m.codigo === form.modalidade_codigo)?.nome}</strong></p>
              <p><span className="text-slate-500">Média:</span> <strong>{formatarMedia(calc.media, regras.casas_decimais_exibicao)}</strong> ({calc.quantidade} notas)</p>
            </div>
            {!editando && (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Documentos entregues agora</p>
                {tiposDoc.map((t) => (
                  <label key={t.id} className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
                    <input type="checkbox" className="mt-0.5 h-5 w-5 accent-green-600" checked={Boolean(docsIniciais[t.id])} onChange={(e) => setDocsIniciais((d) => ({ ...d, [t.id]: e.target.checked }))} />
                    <span>
                      <span className="font-medium text-slate-800 dark:text-slate-100">{t.nome}</span>
                      {!t.obrigatorio && <Badge className="ml-2">opcional</Badge>}
                      {t.descricao && <span className="block text-xs text-slate-500">{t.descricao}</span>}
                    </span>
                  </label>
                ))}
                <p className="text-xs text-slate-500">Os não marcados ficam como pendentes. Registrar documentos não defere a inscrição: o deferimento é feito depois, pela comissão.</p>
              </div>
            )}
            <Field label="Observações">
              <Textarea value={form.observacoes || ""} onChange={set("observacoes")} />
            </Field>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <Btn variant="ghost" onClick={etapa === 0 ? onClose : () => setEtapa((s) => s - 1)} disabled={saving}>
            {etapa === 0 ? "Cancelar" : <><FaArrowLeft /> Voltar</>}
          </Btn>
          <div className="flex gap-2">
            {editando && etapa < ETAPAS.length - 1 && (
              <Btn variant="secondary" onClick={() => { setTentouAvancar(true); if (!Object.keys(errosEtapa).length) void salvar(); }} disabled={saving}>Salvar</Btn>
            )}
            {etapa < ETAPAS.length - 1 ? (
              <Btn onClick={avancar}>Próximo <FaArrowRight /></Btn>
            ) : (
              <Btn onClick={salvar} disabled={saving || bloqueioDuplicado}>{saving ? "Salvando..." : editando ? "Salvar alterações" : "Cadastrar inscrição"}</Btn>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
