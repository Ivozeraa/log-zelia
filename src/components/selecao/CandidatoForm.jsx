import { useEffect, useMemo, useState } from "react";
import { FaArrowLeft, FaArrowRight, FaCheck, FaExclamationTriangle } from "react-icons/fa";
import { Modal } from "../ui/Modal";
import { Badge, Btn, Field, Input, Select, Textarea } from "./ui";
import { COMPONENTES, ANOS, calcularMedias, formatarMedia, mergeRegras, notaValida, parseNota } from "../../utils/selecao/regras";
import { cpfValido, encontrarDuplicados, MOTIVOS_DUPLICIDADE, normalizarNome, somenteDigitos } from "../../utils/selecao/duplicidade";
import { tiposAplicaveis } from "../../utils/selecao/documentos";
import { bairroNaRegiao, modalidadeSugerida, modalidadesCompativeis } from "../../utils/selecao/filtros";
import { aplicarConversao, disciplinasValidas, errosConversao } from "../../utils/selecao/conversao";
import { NotasHistorico } from "./NotasHistorico";
import { atualizarCandidato, atualizarDocumento, criarCandidato, criarEscolaOrigem, listarDocumentosDoProcesso } from "../../services/selecaoService";
import { SeletorEscola } from "./SeletorEscola";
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
  modalidade_codigo: "", escola_origem: "", escola_origem_id: null, rede_origem: "", reside_regiao: false, pcd: false, pcd_tipo: "",
  cursando_9_ano: false, notas: {}, data_recebimento_documentacao: hoje(), observacoes: "",
  usarConversao: false, disciplinas: [],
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

export function CandidatoForm({ open, onClose, estrutura, candidatos, candidato, onSaved, escolas = [], onEscolaCriada }) {
  const editando = Boolean(candidato?.id);
  const [etapa, setEtapa] = useState(0);
  const [form, setForm] = useState(() => vazio(estrutura));
  const [docsIniciais, setDocsIniciais] = useState({});
  const [saving, setSaving] = useState(false);
  const [tentouAvancar, setTentouAvancar] = useState(false);
  const [modalidadeManual, setModalidadeManual] = useState(false);
  const regras = mergeRegras(estrutura?.processo?.regras);

  useEffect(() => {
    if (!open) return;
    setEtapa(0);
    setTentouAvancar(false);
    setDocsIniciais({});
    setModalidadeManual(Boolean(candidato));
    if (!candidato) {
      setForm(vazio(estrutura));
    } else {
      const base = vazio(estrutura);
      const hist = candidato.notas_historico || {};
      const comConversao = Boolean(hist.base && hist.disciplinas?.length);
      setForm({
        ...base,
        ...Object.fromEntries(Object.entries(candidato).map(([k, v]) => [k, v ?? (typeof base[k] === "boolean" ? false : "")])),
        cpf: formatarCpf(candidato.cpf || ""),
        notas: comConversao ? hist.base : candidato.notas || {},
        usarConversao: comConversao,
        disciplinas: comConversao ? hist.disciplinas : [],
      });
    }
  }, [open, candidato, estrutura]);

  const set = (campo) => (e) => {
    const valor = e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e;
    setForm((f) => ({ ...f, [campo]: valor }));
  };

  // Bairro da região → sugere residência na região
  const bairrosRegiao = regras.bairros_regiao;
  useEffect(() => {
    if (editando) return;
    const naRegiao = bairroNaRegiao(form.bairro, bairrosRegiao || []);
    setForm((f) => (f.reside_regiao === naRegiao ? f : { ...f, reside_regiao: naRegiao }));
  }, [form.bairro, bairrosRegiao, editando]);

  const compativeis = useMemo(() => modalidadesCompativeis(estrutura?.modalidades || [], form), [estrutura, form]);
  const sugerida = useMemo(() => modalidadeSugerida(estrutura?.modalidades || [], form), [estrutura, form]);

  // Pré-seleciona a modalidade pelo bairro (cota de residência ou ampla da rede),
  // até que a equipe escolha outra manualmente.
  useEffect(() => {
    setForm((f) => {
      const atualCompativel = compativeis.some((m) => m.codigo === f.modalidade_codigo);
      if (modalidadeManual && atualCompativel) return f;
      const proxima = sugerida && compativeis.some((m) => m.codigo === sugerida) ? sugerida : "";
      return f.modalidade_codigo === proxima ? f : { ...f, modalidade_codigo: proxima };
    });
    if (modalidadeManual && !compativeis.some((m) => m.codigo === form.modalidade_codigo)) setModalidadeManual(false);
  }, [compativeis, sugerida, modalidadeManual, form.modalidade_codigo]);

  const duplicados = useMemo(
    () => (form.nome.length >= 5 || somenteDigitos(form.cpf).length === 11 ? encontrarDuplicados({ ...form, id: candidato?.id }, candidatos) : []),
    [form, candidatos, candidato],
  );
  const bloqueioDuplicado = duplicados.some((d) => d.bloqueante);

  const conversao = useMemo(
    () => (form.usarConversao ? aplicarConversao(form.notas, form.disciplinas, regras.anos) : { notas: form.notas, detalhes: {} }),
    [form.usarConversao, form.notas, form.disciplinas, regras.anos],
  );
  const calc = useMemo(() => calcularMedias(conversao.notas, regras), [conversao.notas, regras]);
  const errosDaConversao = useMemo(() => (form.usarConversao ? errosConversao(form.disciplinas) : []), [form.usarConversao, form.disciplinas]);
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
    if (etapa === 2 && errosDaConversao.length) e.conversao = errosDaConversao[0];
    return e;
  }, [etapa, form, bloqueioDuplicado, notasInvalidas, errosDaConversao]);

  const avancar = () => {
    setTentouAvancar(true);
    if (Object.keys(errosEtapa).length) return;
    setTentouAvancar(false);
    setEtapa((s) => Math.min(ETAPAS.length - 1, s + 1));
  };

  const setNota = (comp, ano, valor) => {
    setForm((f) => ({ ...f, notas: { ...f.notas, [comp]: { ...(f.notas?.[comp] || {}), [String(ano)]: valor } } }));
  };

  const normalizarNotas = (fonte) => {
    const out = {};
    for (const comp of regras.componentes) {
      out[comp] = {};
      for (const ano of regras.anos) out[comp][String(ano)] = parseNota(fonte?.[comp]?.[String(ano)]);
    }
    return out;
  };

  const tiposDoc = tiposAplicaveis(estrutura?.tiposDocumento, form.modalidade_codigo);

  const salvar = async () => {
    setSaving(true);
    try {
      const validas = form.usarConversao ? disciplinasValidas(form.disciplinas) : [];
      const dados = {
        ...form,
        cpf: somenteDigitos(form.cpf) || null,
        notas: normalizarNotas(conversao.notas),
        notas_historico: validas.length ? { base: normalizarNotas(form.notas), disciplinas: validas } : {},
      };
      delete dados.id;
      delete dados.usarConversao;
      delete dados.disciplinas;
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
                className={`flex w-full flex-col items-start gap-1 rounded-xl border px-2 py-2 text-left text-[0.6875rem] font-semibold transition sm:px-3 sm:text-xs ${i === etapa ? "border-green-600 bg-green-50 text-green-800 dark:bg-green-950/40 dark:text-green-300" : i < etapa ? "border-green-200 text-green-700 dark:border-green-900 dark:text-green-400" : "border-slate-200 text-slate-400 dark:border-slate-700"}`}
              >
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[0.625rem] ${i < etapa ? "bg-green-600 text-white" : i === etapa ? "bg-green-700 text-white" : "bg-slate-200 text-slate-500 dark:bg-slate-700"}`}>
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
            <Field group label="Escola de origem" className="sm:col-span-2" hint="Escolha na lista da escola. Se for de fora do município, cadastre aqui mesmo: ela fica guardada como escola externa.">
              <SeletorEscola
                escolas={escolas}
                escolaId={form.escola_origem_id}
                nome={form.escola_origem}
                onSelecionar={(escola, textoLivre) => setForm((f) => (escola
                  ? { ...f, escola_origem_id: escola.id, escola_origem: escola.nome, rede_origem: escola.rede || f.rede_origem }
                  : { ...f, escola_origem_id: null, escola_origem: textoLivre ?? "" }))}
                onCriar={async (nova) => {
                  const criada = await criarEscolaOrigem({ escola_id: estrutura.processo.escola_id, externa: true, ...nova });
                  onEscolaCriada?.(criada);
                  return criada;
                }}
              />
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
            <Field group label="Modalidade de concorrência" required error={erro("modalidade_codigo")} className="sm:col-span-2" hint={!form.rede_origem ? "Informe a rede de origem para ver as modalidades." : form.reside_regiao ? "Bairro da região: a cota de residência foi selecionada. Você pode escolher outra." : "Bairro fora da região: a ampla concorrência foi selecionada. Você pode escolher outra."}>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {compativeis.map((m) => (
                  <button key={m.codigo} type="button" onClick={() => { setModalidadeManual(m.codigo !== sugerida); set("modalidade_codigo")(m.codigo); }} className={`flex flex-col items-start rounded-xl border p-3 text-left text-sm transition ${form.modalidade_codigo === m.codigo ? "border-green-600 bg-green-50 ring-2 ring-green-600/20 dark:bg-green-950/40" : "border-slate-200 hover:border-green-400 dark:border-slate-700"}`}>
                    <span className="flex w-full items-start justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">{m.nome}</span>
                      {m.codigo === sugerida && <Badge tone="green">{form.reside_regiao ? "Pelo bairro" : "Sugerida"}</Badge>}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{m.tipo === "cota" ? "Cota — se não for selecionado, disputa a ampla" : "Ampla concorrência"}</span>
                  </button>
                ))}
              </div>
            </Field>
          </div>
        )}

        {etapa === 2 && (
          <>
            {tentouAvancar && (errosEtapa.notas || errosEtapa.conversao) && (
              <p className="text-sm text-red-600">{errosEtapa.notas || errosEtapa.conversao}</p>
            )}
            <NotasHistorico
              regras={regras}
              notas={form.notas}
              onNota={setNota}
              usarConversao={form.usarConversao}
              onUsarConversao={(v) => setForm((f) => ({ ...f, usarConversao: v }))}
              disciplinas={form.disciplinas}
              onDisciplinas={(lista) => setForm((f) => ({ ...f, disciplinas: lista }))}
              conversao={conversao}
              calc={calc}
            />
          </>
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
