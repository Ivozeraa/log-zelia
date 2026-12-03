import { useEffect, useMemo, useState } from "react";
import { FaPlus, FaTrash, FaSave, FaClipboardList, FaExclamationTriangle } from "react-icons/fa";
import { Badge, Btn, ConfirmDialog, Field, Input, Section, Select, Textarea } from "./ui";
import { STATUS_PROCESSO } from "./statusProcesso";
import { CURSOS_PADRAO, MODALIDADES_PADRAO, VAGAS_PADRAO } from "../../utils/selecao/padrao";
import { mergeRegras } from "../../utils/selecao/regras";
import { validarConfiguracao } from "../../utils/selecao/classificacao";
import {
  atualizarProcesso, criarProcessoPadrao, excluirCurso, excluirModalidade, excluirProcesso, excluirTipoDocumento,
  salvarCurso, salvarModalidade, salvarTipoDocumento, salvarVagas,
} from "../../services/selecaoService";
import { notify } from "../../utils/notify";
import { useSchool } from "../../hooks/useSchool";
import { configDocumento } from "../../utils/selecao/documentoConfig";
import { EscolasOrigemConfig } from "./EscolasOrigemConfig";
import { AssinaturaDiretor } from "./AssinaturaDiretor";

const listaTexto = (texto) => texto.split(/[\n,;]+/).map((t) => t.trim()).filter(Boolean);
const listaLinhas = (texto) => String(texto || "").split("\n").map((t) => t.trim()).filter(Boolean);

export function NovoProcesso({ escolaId, onCreated, onCancel }) {
  const ano = new Date().getFullYear() + 1;
  const [form, setForm] = useState({ nome: `Seleção ${ano}`, ano, cursos: CURSOS_PADRAO.join("\n"), bairros: "", vagas: { ...VAGAS_PADRAO } });
  const [busy, setBusy] = useState(false);
  const total = Object.values(form.vagas).reduce((s, n) => s + Number(n || 0), 0);
  const cursos = listaTexto(form.cursos);

  const criar = async () => {
    if (!form.nome.trim() || !cursos.length) { notify.error("Informe o nome e ao menos um curso."); return; }
    setBusy(true);
    try {
      const id = await criarProcessoPadrao({
        escolaId, nome: form.nome.trim(), anoLetivo: Number(form.ano), cursos,
        vagas: Object.fromEntries(Object.entries(form.vagas).map(([k, v]) => [k, Number(v || 0)])),
        bairros: listaTexto(form.bairros),
      });
      notify.success("Processo criado.");
      onCreated(id);
    } catch (e) { notify.error(e.message); } finally { setBusy(false); }
  };

  return (
    <Section title="Novo processo seletivo" subtitle="A estrutura segue o Anexo I do edital. Tudo pode ser ajustado depois.">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Nome do processo" required><Input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></Field>
        <Field label="Ano letivo" required><Input type="number" value={form.ano} onChange={(e) => setForm({ ...form, ano: e.target.value })} /></Field>
        <Field label="Cursos participantes" hint="Um por linha."><Textarea rows={4} value={form.cursos} onChange={(e) => setForm({ ...form, cursos: e.target.value })} /></Field>
        <Field label="Bairros da região da escola" hint="Ex.: Eucaliptos, Casa Própria (item 3.5.1)."><Textarea rows={4} value={form.bairros} onChange={(e) => setForm({ ...form, bairros: e.target.value })} /></Field>
      </div>
      <div className="mt-4">
        <p className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">Vagas por curso (cada curso recebe esta distribuição)</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {MODALIDADES_PADRAO.map((m) => (
            <Field key={m.codigo} label={m.nome}>
              <Input type="number" min={0} value={form.vagas[m.codigo]} onChange={(e) => setForm({ ...form, vagas: { ...form.vagas, [m.codigo]: e.target.value } })} />
            </Field>
          ))}
        </div>
        <p className="mt-2 text-sm text-slate-500">{total} vagas por curso · {total * cursos.length} no total</p>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        {onCancel && <Btn variant="secondary" onClick={onCancel}>Cancelar</Btn>}
        <Btn onClick={criar} disabled={busy}><FaPlus /> {busy ? "Criando..." : "Criar processo"}</Btn>
      </div>
    </Section>
  );
}

export function ConfiguracaoSelecao({ dados, onProcessoExcluido, onProcessoAtualizado }) {
  const { estrutura, candidatos } = dados;
  const { processo, cursos, modalidades, vagas, tiposDocumento } = estrutura;
  const regras = mergeRegras(processo.regras);
  const [meta, setMeta] = useState(null);
  const [matriz, setMatriz] = useState({});
  const [novoCurso, setNovoCurso] = useState("");
  const [modEdit, setModEdit] = useState(null);
  const [docEdit, setDocEdit] = useState(null);
  const [excluir, setExcluir] = useState(false);
  const [confirmNome, setConfirmNome] = useState("");
  const [busy, setBusy] = useState(false);
  const { school, schools, schoolId } = useSchool();
  const escolaNome = (schools || []).find((e) => String(e.id) === String(schoolId))?.nome || school?.nome || "";
  const [docPdf, setDocPdf] = useState(null);

  useEffect(() => {
    const c = configDocumento(processo, escolaNome);
    setDocPdf({
      ...c,
      cabecalho: (c.cabecalho || []).join("\n"),
      rodape: (c.rodape || []).join("\n"),
      assinatura_linhas: (c.assinatura_linhas || []).join("\n"),
    });
  }, [processo, escolaNome]);

  const salvarDocumento = () => run(async () => {
    const atualizado = await atualizarProcesso(processo.id, {
      regras: {
        ...regras,
        documento: {
          cabecalho: listaLinhas(docPdf.cabecalho),
          rodape: listaLinhas(docPdf.rodape),
          escola_nome_completo: docPdf.escola_nome_completo.trim(),
          diretor: docPdf.diretor.trim(),
          cidade: docPdf.cidade.trim(),
          assinatura_nome: docPdf.assinatura_nome.trim(),
          assinatura_cargo: docPdf.assinatura_cargo.trim(),
          assinatura_linhas: listaLinhas(docPdf.assinatura_linhas),
          abertura: docPdf.abertura.trim(),
          complemento: docPdf.complemento.trim(),
          casas_decimais: Math.min(8, Math.max(2, Number(docPdf.casas_decimais) || 5)),
          usar_assinatura_imagem: docPdf.usar_assinatura_imagem !== false,
        },
      },
    });
    onProcessoAtualizado?.(atualizado);
  }, "Modelo do documento salvo.");

  useEffect(() => {
    setMeta({
      nome: processo.nome, edital_numero: processo.edital_numero || "", status: processo.status,
      edital_url: processo.edital_url || "", resultado_crede_url: processo.resultado_crede_url || "",
      inscricao_inicio: processo.inscricao_inicio || "", inscricao_fim: processo.inscricao_fim || "",
      descricao: processo.descricao || "", bairros: (regras.bairros_regiao || []).join("\n"),
      casas: regras.casas_decimais_exibicao,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [processo]);

  useEffect(() => {
    setMatriz(Object.fromEntries(vagas.map((v) => [`${v.curso_id}|${v.modalidade_codigo}`, v.quantidade])));
  }, [vagas]);

  const inscritosPorCurso = useMemo(() => {
    const m = {};
    for (const c of candidatos) m[c.curso_id] = (m[c.curso_id] || 0) + 1;
    return m;
  }, [candidatos]);

  const errosConfig = useMemo(() => validarConfiguracao(modalidades), [modalidades]);
  const vagasAlteradas = vagas.some((v) => Number(matriz[`${v.curso_id}|${v.modalidade_codigo}`]) !== v.quantidade)
    || cursos.some((c) => modalidades.some((m) => !vagas.find((v) => v.curso_id === c.id && v.modalidade_codigo === m.codigo) && Number(matriz[`${c.id}|${m.codigo}`] || 0) > 0));

  const run = async (fn, ok) => {
    setBusy(true);
    try { await fn(); if (ok) notify.success(ok); await dados.reload(); } catch (e) { notify.error(e.message); } finally { setBusy(false); }
  };

  const salvarMeta = () => {
    const links = [meta.edital_url.trim(), meta.resultado_crede_url.trim()];
    if (links.some((l) => l && !/^https:\/\/\S+$/.test(l))) {
      notify.error("Use um link que comece com https:// no edital e no resultado da CREDE.");
      return;
    }
    return salvarMetaValidada(links);
  };

  const salvarMetaValidada = ([edital_url, resultado_crede_url]) => run(async () => {
    const atualizado = await atualizarProcesso(processo.id, {
      nome: meta.nome.trim(), edital_numero: meta.edital_numero.trim() || null, status: meta.status,
      edital_url: edital_url || null, resultado_crede_url: resultado_crede_url || null,
      inscricao_inicio: meta.inscricao_inicio || null, inscricao_fim: meta.inscricao_fim || null,
      descricao: meta.descricao.trim() || null,
      regras: { ...regras, bairros_regiao: listaTexto(meta.bairros), casas_decimais_exibicao: Math.min(8, Math.max(2, Number(meta.casas) || 4)) },
    });
    onProcessoAtualizado?.(atualizado);
  }, "Processo atualizado.");

  const salvarMatriz = () => run(async () => {
    const linhas = [];
    for (const c of cursos) for (const m of modalidades) {
      linhas.push({ processo_id: processo.id, escola_id: processo.escola_id, curso_id: c.id, modalidade_codigo: m.codigo, quantidade: Math.max(0, Number(matriz[`${c.id}|${m.codigo}`] || 0)) });
    }
    await salvarVagas(linhas);
  }, "Vagas salvas.");

  const adicionarCurso = () => {
    if (!novoCurso.trim()) return;
    run(async () => {
      const curso = await salvarCurso({ processo_id: processo.id, escola_id: processo.escola_id, nome: novoCurso.trim(), ordem: cursos.length + 1 });
      await salvarVagas(modalidades.map((m) => ({ processo_id: processo.id, escola_id: processo.escola_id, curso_id: curso.id, modalidade_codigo: m.codigo, quantidade: 0 })));
      setNovoCurso("");
    }, "Curso adicionado. Defina as vagas.");
  };

  const salvarMod = () => run(async () => {
    const { codigo, nome, tipo, rede, remanejar_sobra_para, concorrer_ampla_em, ordem_preenchimento, exige_documento_pcd, exige_residencia_regiao, id } = modEdit;
    await salvarModalidade({
      id, processo_id: processo.id, escola_id: processo.escola_id, codigo: codigo.trim().toUpperCase(), nome: nome.trim(), tipo,
      rede: rede || null, remanejar_sobra_para: remanejar_sobra_para || null, concorrer_ampla_em: tipo === "cota" ? concorrer_ampla_em || null : null,
      ordem_preenchimento: Number(ordem_preenchimento) || 0, exige_documento_pcd: Boolean(exige_documento_pcd), exige_residencia_regiao: Boolean(exige_residencia_regiao),
    });
    setModEdit(null);
  }, "Modalidade salva.");

  const salvarDoc = () => run(async () => {
    const { id, nome, descricao, obrigatorio, modalidades: mods, ativo, ordem } = docEdit;
    await salvarTipoDocumento({ id, processo_id: processo.id, escola_id: processo.escola_id, nome: nome.trim(), descricao: descricao?.trim() || null, obrigatorio: Boolean(obrigatorio), modalidades: mods?.length ? mods : null, ativo: ativo !== false, ordem: Number(ordem) || tiposDocumento.length + 1 });
    setDocEdit(null);
  }, "Documento salvo.");

  if (!meta) return null;
  const nomeDe = (codigo) => (codigo ? modalidades.find((x) => x.codigo === codigo)?.nome || codigo : null);
  const opcoesMod = modalidades.map((m) => ({ value: m.codigo, label: `${m.nome} (${m.codigo})` }));

  return (
    <div className="flex flex-col gap-5">
      <Section title="Dados do processo" actions={<Btn size="sm" onClick={salvarMeta} disabled={busy}><FaSave /> Salvar</Btn>}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Nome" className="md:col-span-2"><Input value={meta.nome} onChange={(e) => setMeta({ ...meta, nome: e.target.value })} /></Field>
          <Field label="Edital nº"><Input value={meta.edital_numero} onChange={(e) => setMeta({ ...meta, edital_numero: e.target.value })} placeholder="04/2026" /></Field>
          <Field label="Link do edital" className="md:col-span-2" hint='Aparece no botão "Ler o edital" do site da escola.'><Input aria-label="Link do edital" type="url" value={meta.edital_url} onChange={(e) => setMeta({ ...meta, edital_url: e.target.value })} placeholder="https://..." /></Field>
          <Field label="Link do resultado da CREDE" hint="Aparece junto da lista pública do resultado."><Input aria-label="Link do resultado da CREDE" type="url" value={meta.resultado_crede_url} onChange={(e) => setMeta({ ...meta, resultado_crede_url: e.target.value })} placeholder="https://..." /></Field>
          <Field label="Situação do processo"><Select value={meta.status} onChange={(e) => setMeta({ ...meta, status: e.target.value })} options={Object.entries(STATUS_PROCESSO).map(([v, i]) => ({ value: v, label: i.label }))} /></Field>
          <Field label="Início das inscrições"><Input type="date" value={meta.inscricao_inicio} onChange={(e) => setMeta({ ...meta, inscricao_inicio: e.target.value })} /></Field>
          <Field label="Fim das inscrições"><Input type="date" value={meta.inscricao_fim} onChange={(e) => setMeta({ ...meta, inscricao_fim: e.target.value })} /></Field>
          <Field label="Bairros da região" hint="Um por linha. Usado para sugerir a cota de residência."><Textarea value={meta.bairros} onChange={(e) => setMeta({ ...meta, bairros: e.target.value })} /></Field>
          <Field label="Casas decimais exibidas" hint="A ordenação sempre usa o valor exato."><Input type="number" min={2} max={8} value={meta.casas} onChange={(e) => setMeta({ ...meta, casas: e.target.value })} /></Field>
          <Field label="Observações"><Textarea value={meta.descricao} onChange={(e) => setMeta({ ...meta, descricao: e.target.value })} /></Field>
        </div>
        <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
          <strong>Regras aplicadas:</strong> média = soma das notas lançadas ÷ quantidade de notas (6º ao 9º ano, componentes da BNCC) · desempate: mais velho → maior média em Língua Portuguesa → maior média em Matemática · só concorrem inscrições deferidas.
        </div>
      </Section>

      <Section
        title="Cursos e vagas"
        subtitle="Quantidade de vagas do edital por curso e modalidade."
        actions={<Btn size="sm" onClick={salvarMatriz} disabled={busy || !vagasAlteradas}><FaSave /> Salvar vagas</Btn>}
      >
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2 text-left">Curso</th>
                {modalidades.map((m) => <th key={m.codigo} className="px-2 py-2 text-center" title={m.nome}>{m.codigo.replace("_", " ")}</th>)}
                <th className="px-2 py-2 text-center">Total</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {cursos.map((c) => (
                <tr key={c.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="px-3 py-1.5 font-medium">{c.nome} <span className="text-xs text-slate-400">({inscritosPorCurso[c.id] || 0} inscritos)</span></td>
                  {modalidades.map((m) => (
                    <td key={m.codigo} className="px-1 py-1">
                      <input type="number" min={0} aria-label={`Vagas ${c.nome} ${m.nome}`} value={matriz[`${c.id}|${m.codigo}`] ?? 0} onChange={(e) => setMatriz((x) => ({ ...x, [`${c.id}|${m.codigo}`]: e.target.value }))} className="h-9 w-full rounded-lg border border-slate-300 bg-white text-center tabular-nums dark:border-slate-700 dark:bg-slate-950" />
                    </td>
                  ))}
                  <td className="px-2 text-center font-semibold tabular-nums">{modalidades.reduce((s, m) => s + Number(matriz[`${c.id}|${m.codigo}`] || 0), 0)}</td>
                  <td className="px-1">
                    <button type="button" disabled={Boolean(inscritosPorCurso[c.id]) || busy} title={inscritosPorCurso[c.id] ? "Curso com inscritos não pode ser removido" : "Remover curso"} onClick={() => run(() => excluirCurso(c.id), "Curso removido.")} className="rounded-lg p-2 text-slate-400 hover:text-red-600 disabled:opacity-30"><FaTrash /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex gap-2">
          <Input value={novoCurso} onChange={(e) => setNovoCurso(e.target.value)} placeholder="Novo curso" onKeyDown={(e) => e.key === "Enter" && adicionarCurso()} />
          <Btn variant="secondary" onClick={adicionarCurso} disabled={busy}><FaPlus /> Adicionar</Btn>
        </div>
      </Section>

      <Section
        title="Modalidades e cotas"
        subtitle="Ordem de preenchimento, destino das vagas que sobrarem e para onde vai o cotista não selecionado."
        actions={<Btn size="sm" variant="secondary" onClick={() => setModEdit({ codigo: "", nome: "", tipo: "cota", rede: "", remanejar_sobra_para: "", concorrer_ampla_em: "", ordem_preenchimento: (modalidades.at(-1)?.ordem_preenchimento || 0) + 5 })}><FaPlus /> Nova modalidade</Btn>}
      >
        {errosConfig.length > 0 && (
          <div className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <p className="flex items-center gap-2 font-semibold"><FaExclamationTriangle /> Configuração inválida — a classificação não pode ser calculada:</p>
            <ul className="ml-6 list-disc">{errosConfig.map((e) => <li key={e}>{e}</li>)}</ul>
          </div>
        )}
        <ul className="flex flex-col gap-2">
          {modalidades.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => setModEdit({ ...m, rede: m.rede || "", remanejar_sobra_para: m.remanejar_sobra_para || "", concorrer_ampla_em: m.concorrer_ampla_em || "" })} className="flex w-full flex-col gap-1 rounded-xl border border-slate-200 p-3 text-left text-sm hover:border-green-500 dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-xs font-bold dark:bg-slate-800">{m.ordem_preenchimento}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{m.nome}</span>
                  <Badge tone={m.tipo === "cota" ? "violet" : "green"}>{m.tipo}</Badge>
                </span>
                <span className="text-xs text-slate-500">
                  {m.tipo === "cota" && <>não selecionado disputa: {nomeDe(m.concorrer_ampla_em) || "ampla da rede de origem"} · </>}
                  vagas que sobrarem: {nomeDe(m.remanejar_sobra_para) || "não remaneja"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title="Documentos exigidos"
        subtitle="Checklist aplicado a cada inscrição (item 5.1). Nenhum arquivo é armazenado."
        actions={<Btn size="sm" variant="secondary" onClick={() => setDocEdit({ nome: "", descricao: "", obrigatorio: true, modalidades: [], ativo: true })}><FaPlus /> Novo documento</Btn>}
      >
        <ul className="flex flex-col gap-2">
          {tiposDocumento.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => setDocEdit({ ...t, modalidades: t.modalidades || [] })} className={`flex w-full items-start gap-3 rounded-xl border border-slate-200 p-3 text-left text-sm hover:border-green-500 dark:border-slate-700 ${t.ativo ? "" : "opacity-50"}`}>
                <FaClipboardList className="mt-0.5 text-slate-400" />
                <span className="min-w-0 flex-1">
                  <span className="font-semibold text-slate-900 dark:text-white">{t.nome}</span>{" "}
                  {t.obrigatorio ? <Badge tone="amber">obrigatório</Badge> : <Badge>opcional</Badge>}{" "}
                  {t.modalidades?.length ? <Badge tone="violet">só {t.modalidades.join(", ")}</Badge> : null}{" "}
                  {!t.ativo && <Badge>inativo</Badge>}
                  {t.descricao && <span className="block text-xs text-slate-500">{t.descricao}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Section>

      <EscolasOrigemConfig
        escolaId={dados.estrutura.processo.escola_id}
        escolas={dados.escolasOrigem || []}
        candidatos={dados.candidatos}
        onSalva={dados.salvarEscolaLocal}
        onRemovida={dados.removerEscolaLocal}
      />

      {docPdf && (
        <Section
          title="Documento do resultado (PDF)"
          subtitle="Cabeçalho, texto de abertura e assinatura usados no PDF oficial do resultado."
          actions={<Btn size="sm" onClick={salvarDocumento} disabled={busy}><FaSave /> Salvar modelo</Btn>}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Linhas do cabeçalho" hint="Uma por linha, abaixo do brasão."><Textarea rows={3} value={docPdf.cabecalho} onChange={(e) => setDocPdf({ ...docPdf, cabecalho: e.target.value })} /></Field>
            <Field label="Linhas do rodapé" hint="Endereço e contato, uma por linha."><Textarea rows={3} value={docPdf.rodape} onChange={(e) => setDocPdf({ ...docPdf, rodape: e.target.value })} /></Field>
            <Field label="Nome completo da escola"><Input value={docPdf.escola_nome_completo} onChange={(e) => setDocPdf({ ...docPdf, escola_nome_completo: e.target.value })} /></Field>
            <Field label="Diretor(a) (no texto de abertura)"><Input value={docPdf.diretor} onChange={(e) => setDocPdf({ ...docPdf, diretor: e.target.value })} /></Field>
            <Field label="Texto de abertura" className="md:col-span-2" hint="Use **texto** para negrito. Campos automáticos: {escola}, {diretor}, {edital}, {resultado}, {cursos}, {ano}.">
              <Textarea rows={4} value={docPdf.abertura} onChange={(e) => setDocPdf({ ...docPdf, abertura: e.target.value })} />
            </Field>
            <Field label="Texto complementar (opcional)" className="md:col-span-2" hint="Ex.: orientação jurídica da SEDUC. Separe parágrafos com uma linha em branco; **texto** para negrito.">
              <Textarea rows={4} value={docPdf.complemento} onChange={(e) => setDocPdf({ ...docPdf, complemento: e.target.value })} />
            </Field>
            <Field label="Cidade (local e data)"><Input value={docPdf.cidade} onChange={(e) => setDocPdf({ ...docPdf, cidade: e.target.value })} placeholder="Milagres – CE" /></Field>
            <Field label="Casas decimais da média no PDF"><Input type="number" min={2} max={8} value={docPdf.casas_decimais} onChange={(e) => setDocPdf({ ...docPdf, casas_decimais: e.target.value })} /></Field>
            <Field label="Assinatura — nome"><Input value={docPdf.assinatura_nome} onChange={(e) => setDocPdf({ ...docPdf, assinatura_nome: e.target.value })} /></Field>
            <Field label="Assinatura — cargo"><Input value={docPdf.assinatura_cargo} onChange={(e) => setDocPdf({ ...docPdf, assinatura_cargo: e.target.value })} /></Field>
            <Field label="Assinatura — linhas extras" className="md:col-span-2" hint="Ex.: D.O.E nº e data, matrícula. Uma por linha."><Textarea rows={2} value={docPdf.assinatura_linhas} onChange={(e) => setDocPdf({ ...docPdf, assinatura_linhas: e.target.value })} /></Field>
            <AssinaturaDiretor
              escolaId={processo.escola_id}
              usar={docPdf.usar_assinatura_imagem}
              onUsarChange={(v) => setDocPdf({ ...docPdf, usar_assinatura_imagem: v })}
            />
          </div>
        </Section>
      )}

      <Section title="Zona de perigo">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600 dark:text-slate-300">Excluir o processo apaga inscrições, documentos, histórico e versões. Processos com resultado publicado não podem ser excluídos.</p>
          <Btn variant="danger" size="sm" onClick={() => { setConfirmNome(""); setExcluir(true); }}><FaTrash /> Excluir processo</Btn>
        </div>
      </Section>

      <ConfirmDialog open={Boolean(modEdit)} onClose={() => setModEdit(null)} onConfirm={salvarMod} busy={busy} title={modEdit?.id ? "Editar modalidade" : "Nova modalidade"} confirmLabel="Salvar">
        {modEdit && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Código" hint="Letras maiúsculas e _"><Input value={modEdit.codigo} onChange={(e) => setModEdit({ ...modEdit, codigo: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, "") })} disabled={Boolean(modEdit.id)} /></Field>
            <Field label="Nome"><Input value={modEdit.nome} onChange={(e) => setModEdit({ ...modEdit, nome: e.target.value })} /></Field>
            <Field label="Tipo"><Select value={modEdit.tipo} onChange={(e) => setModEdit({ ...modEdit, tipo: e.target.value })} options={[{ value: "cota", label: "Cota (vagas reservadas)" }, { value: "ampla", label: "Ampla concorrência" }]} /></Field>
            <Field label="Rede exigida"><Select value={modEdit.rede} onChange={(e) => setModEdit({ ...modEdit, rede: e.target.value })} placeholder="Qualquer rede" options={[{ value: "publica", label: "Pública" }, { value: "privada", label: "Privada" }]} /></Field>
            <Field label="Ordem de preenchimento" hint="Cotas antes das amplas."><Input type="number" value={modEdit.ordem_preenchimento} onChange={(e) => setModEdit({ ...modEdit, ordem_preenchimento: e.target.value })} /></Field>
            <Field label="Vagas que sobrarem vão para"><Select value={modEdit.remanejar_sobra_para} onChange={(e) => setModEdit({ ...modEdit, remanejar_sobra_para: e.target.value })} placeholder="Não remanejar" options={opcoesMod.filter((o) => o.value !== modEdit.codigo)} /></Field>
            {modEdit.tipo === "cota" && (
              <Field label="Cotista não selecionado disputa" className="sm:col-span-2"><Select value={modEdit.concorrer_ampla_em} onChange={(e) => setModEdit({ ...modEdit, concorrer_ampla_em: e.target.value })} placeholder="A ampla da rede de origem do candidato" options={modalidades.filter((m) => m.tipo === "ampla").map((m) => ({ value: m.codigo, label: m.nome }))} /></Field>
            )}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-green-600" checked={Boolean(modEdit.exige_documento_pcd)} onChange={(e) => setModEdit({ ...modEdit, exige_documento_pcd: e.target.checked })} /> Exige marcação PCD</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-green-600" checked={Boolean(modEdit.exige_residencia_regiao)} onChange={(e) => setModEdit({ ...modEdit, exige_residencia_regiao: e.target.checked })} /> Exige residência na região</label>
            {modEdit.id && (
              <Btn variant="ghost" size="sm" className="justify-self-start text-red-600" onClick={() => run(async () => { await excluirModalidade(modEdit.id); setModEdit(null); }, "Modalidade removida.")}><FaTrash /> Remover modalidade</Btn>
            )}
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog open={Boolean(docEdit)} onClose={() => setDocEdit(null)} onConfirm={salvarDoc} busy={busy} title={docEdit?.id ? "Editar documento" : "Novo documento exigido"} confirmLabel="Salvar">
        {docEdit && (
          <div className="flex flex-col gap-3">
            <Field label="Nome" required><Input value={docEdit.nome} onChange={(e) => setDocEdit({ ...docEdit, nome: e.target.value })} /></Field>
            <Field label="Descrição"><Textarea value={docEdit.descricao || ""} onChange={(e) => setDocEdit({ ...docEdit, descricao: e.target.value })} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-green-600" checked={docEdit.obrigatorio} onChange={(e) => setDocEdit({ ...docEdit, obrigatorio: e.target.checked })} /> Obrigatório</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-green-600" checked={docEdit.ativo !== false} onChange={(e) => setDocEdit({ ...docEdit, ativo: e.target.checked })} /> Ativo</label>
            <Field group label="Exigido apenas para" hint="Nenhuma marcada = todas as modalidades.">
              <div className="flex flex-wrap gap-2">
                {modalidades.map((m) => {
                  const marcado = docEdit.modalidades.includes(m.codigo);
                  return <button key={m.codigo} type="button" onClick={() => setDocEdit({ ...docEdit, modalidades: marcado ? docEdit.modalidades.filter((x) => x !== m.codigo) : [...docEdit.modalidades, m.codigo] })} className={`rounded-full border px-3 py-1 text-xs font-semibold ${marcado ? "border-green-700 bg-green-700 text-white" : "border-slate-300 text-slate-600 dark:border-slate-600 dark:text-slate-300"}`}>{m.codigo}</button>;
                })}
              </div>
            </Field>
            {docEdit.id && <Btn variant="ghost" size="sm" className="self-start text-red-600" onClick={() => run(async () => { await excluirTipoDocumento(docEdit.id); setDocEdit(null); }, "Documento removido.")}><FaTrash /> Remover (apaga a situação registrada nas inscrições)</Btn>}
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={excluir}
        onClose={() => setExcluir(false)}
        busy={busy}
        tone="danger"
        title="Excluir processo seletivo"
        confirmLabel="Excluir definitivamente"
        onConfirm={() => {
          if (confirmNome.trim() !== processo.nome) { notify.error("Digite o nome do processo exatamente para confirmar."); return; }
          setBusy(true);
          excluirProcesso(processo.id)
            .then(() => { notify.success("Processo excluído."); setExcluir(false); onProcessoExcluido?.(); })
            .catch((e) => notify.error(e.message))
            .finally(() => setBusy(false));
        }}
      >
        <p>Esta ação não pode ser desfeita. {candidatos.length} inscrição(ões) serão apagadas.</p>
        <Field label={`Digite "${processo.nome}" para confirmar`}><Input value={confirmNome} onChange={(e) => setConfirmNome(e.target.value)} /></Field>
      </ConfirmDialog>
    </div>
  );
}
