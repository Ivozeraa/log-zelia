import { useMemo } from "react";
import { FaExchangeAlt, FaTrash } from "react-icons/fa";
import { Badge } from "./ui";
import { COMPONENTES, formatarMedia, notaValida } from "../../utils/selecao/regras";
import { SUGESTOES_CONVERSAO, destinoSugerido } from "../../utils/selecao/conversao";

// Grade responsiva: no celular cabem os 4 anos sem rolagem lateral.
const GRADE = "grid grid-cols-[3.75rem_repeat(4,minmax(0,1fr))_2.75rem] gap-1 sm:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))_4rem] sm:gap-1.5";
const limparNota = (valor) => valor.replace(/[^0-9.,]/g, "").slice(0, 5);
const exibir = (v) => (v === null || v === undefined ? "" : String(v).replace(".", ","));

function CampoNota({ valor, onChange, label, className = "" }) {
  const invalida = !notaValida(valor);
  return (
    <input
      inputMode="decimal"
      size={1}
      aria-label={label}
      value={exibir(valor)}
      onChange={(e) => onChange(limparNota(e.target.value))}
      placeholder="—"
      className={`h-10 w-full min-w-0 rounded-lg border bg-white px-0 text-center text-sm tabular-nums outline-none focus:ring-2 dark:bg-slate-950 dark:text-white sm:text-base ${invalida ? "border-red-400 focus:ring-red-500/30" : "border-slate-300 focus:border-green-600 focus:ring-green-600/20 dark:border-slate-700"} ${className}`}
    />
  );
}

/**
 * Etapa de notas do cadastro: grade BNCC (6º ao 9º ano) e, opcionalmente,
 * disciplinas do histórico que precisam ser convertidas (Edital, item 5.1 d).
 */
export function NotasHistorico({ regras, notas, onNota, usarConversao, onUsarConversao, disciplinas, onDisciplinas, conversao, calc }) {
  const componentes = COMPONENTES.filter((c) => regras.componentes.includes(c.codigo));
  const anos = regras.anos;
  const opcoesDestino = componentes.map((c) => ({ value: c.codigo, label: c.nome }));

  const usadas = useMemo(() => new Set((disciplinas || []).map((d) => d.nome?.trim().toLowerCase())), [disciplinas]);

  const atualizar = (i, patch) => onDisciplinas(disciplinas.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const adicionar = (nome = "", destino = "") => onDisciplinas([...(disciplinas || []), { nome, destino, notas: {} }]);
  const remover = (i) => onDisciplinas(disciplinas.filter((_, j) => j !== i));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/60">
        <span className="text-slate-600 dark:text-slate-300">Notas lançadas: <strong>{calc.quantidade}/{calc.totalEsperado}</strong></span>
        <span className="text-slate-600 dark:text-slate-300">Média geral: <strong className="text-lg text-green-700 dark:text-green-400">{formatarMedia(calc.media, regras.casas_decimais_exibicao)}</strong></span>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
        <input type="checkbox" className="mt-0.5 h-5 w-5 accent-green-600" checked={usarConversao} onChange={(e) => onUsarConversao(e.target.checked)} />
        <span>
          <span className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100"><FaExchangeAlt className="text-green-700" /> O histórico tem disciplinas diferentes da BNCC</span>
          <span className="block text-xs text-slate-500 dark:text-slate-400">Ex.: Redação, Física, Química, Biologia, Geometria. Lance cada uma e escolha em qual componente ela conta (item 5.1 d).</span>
        </span>
      </label>

      {usarConversao && (
        <div className="flex flex-col gap-3 rounded-xl border border-green-200 bg-green-50/50 p-3 dark:border-green-900/60 dark:bg-green-950/20">
          <div className="flex flex-wrap gap-1.5">
            <span className="w-full text-xs font-semibold text-slate-600 dark:text-slate-300">Adicionar disciplina do histórico:</span>
            {SUGESTOES_CONVERSAO.filter((s) => s.nome !== "Literatura" && s.nome !== "Gramática").map((s) => (
              <button
                key={s.nome}
                type="button"
                disabled={usadas.has(s.nome.toLowerCase())}
                onClick={() => adicionar(s.nome, s.destino)}
                className="rounded-full border border-green-300 bg-white px-3 py-1 text-xs font-semibold text-green-800 transition hover:bg-green-100 disabled:opacity-40 dark:border-green-800 dark:bg-slate-900 dark:text-green-300"
              >
                + {s.nome}
              </button>
            ))}
            <button type="button" onClick={() => adicionar()} className="rounded-full border border-slate-400 border-dashed bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-200">
              + Nova disciplina
            </button>
          </div>

          {(disciplinas || []).length === 0 && <p className="text-xs text-slate-500">Nenhuma disciplina adicionada.</p>}

          {(disciplinas || []).map((d, i) => (
            <div key={i} className={`flex flex-col gap-2 rounded-xl border bg-white p-2.5 dark:bg-slate-900 ${d.destino ? "border-slate-200 dark:border-slate-700" : "border-amber-300 dark:border-amber-800"}`}>
              <div className="flex gap-2">
                <input
                  aria-label={`Nome da disciplina ${i + 1}`}
                  value={d.nome}
                  list="selecao-disciplinas-historico"
                  onChange={(e) => {
                    const nome = e.target.value;
                    const sugerido = destinoSugerido(nome);
                    atualizar(i, { nome, destino: d.destino || sugerido || "" });
                  }}
                  autoFocus={!d.nome}
                  placeholder="Nome da disciplina no histórico"
                  className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm outline-none focus:border-green-600 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button type="button" onClick={() => remover(i)} aria-label={`Remover ${d.nome || "disciplina"}`} className="rounded-lg px-2 text-slate-400 hover:text-red-600"><FaTrash /></button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {anos.map((ano) => (
                  <label key={ano} className="flex flex-col items-center gap-0.5">
                    <span className="text-[0.625rem] font-semibold text-slate-500">{ano}º</span>
                    <CampoNota
                      label={`${d.nome || "Disciplina"} ${ano}º ano`}
                      valor={d.notas?.[String(ano)] ?? ""}
                      onChange={(v) => atualizar(i, { notas: { ...(d.notas || {}), [String(ano)]: v } })}
                    />
                  </label>
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span className="shrink-0">Conta como</span>
                <select
                  aria-label={`Componente de destino de ${d.nome || "disciplina"}`}
                  value={d.destino || ""}
                  onChange={(e) => atualizar(i, { destino: e.target.value })}
                  className={`h-9 min-w-0 flex-1 rounded-lg border bg-white px-2 text-sm dark:bg-slate-950 dark:text-white ${d.destino ? "border-slate-300 dark:border-slate-700" : "border-amber-400"}`}
                >
                  <option value="">Correlacionar depois</option>
                  {opcoesDestino.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </label>
              {!d.destino && (
                <p className="rounded-lg bg-amber-50 px-2 py-1.5 text-[0.6875rem] text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  Sem correspondência: a nota fica guardada, mas só entra na média depois de correlacionada. Dá para fazer isso mais tarde, no detalhe da inscrição.
                </p>
              )}
            </div>
          ))}
          <datalist id="selecao-disciplinas-historico">
            {SUGESTOES_CONVERSAO.map((s) => <option key={s.nome} value={s.nome} />)}
          </datalist>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Em cada ano, a nota do componente passa a ser a <strong>média</strong> das notas que contam para ele (a do próprio componente, se houver, e as das disciplinas convertidas), com 2 casas decimais. Os valores convertidos aparecem em verde na grade abaixo. Disciplinas sem correspondência podem ser salvas e correlacionadas depois.
          </p>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 text-sm dark:border-slate-700" role="table" aria-label="Notas por componente e ano">
        <div role="row" className={`${GRADE} bg-slate-50 py-2 text-[0.6875rem] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-300 sm:text-xs`}>
          <span role="columnheader" className="px-2 sm:px-3"><span className="sm:hidden">Comp.</span><span className="hidden sm:inline">Componente</span></span>
          {anos.map((a) => <span key={a} role="columnheader" className="text-center">{a}º<span className="hidden sm:inline"> ano</span></span>)}
          <span role="columnheader" className="pr-2 text-right">Média</span>
        </div>
        {componentes.map((comp) => (
          <div key={comp.codigo} role="row" className={`${GRADE} items-start border-t border-slate-100 py-1 dark:border-slate-800`}>
            <span role="rowheader" className="truncate px-2 pt-2.5 font-medium text-slate-700 dark:text-slate-200 sm:px-3" title={comp.nome}>
              <span className="sm:hidden">{comp.curto}</span>
              <span className="hidden sm:inline">{comp.nome}</span>
            </span>
            {anos.map((ano) => {
              const det = usarConversao ? conversao.detalhes[`${comp.codigo}-${ano}`] : null;
              return (
                <span key={ano} role="cell" className="min-w-0">
                  <CampoNota label={`${comp.nome} ${ano}º ano`} valor={notas?.[comp.codigo]?.[String(ano)] ?? ""} onChange={(v) => onNota(comp.codigo, ano, v)} />
                  {det && (
                    <span
                      className="mt-0.5 block text-center text-[0.6875rem] font-bold tabular-nums text-green-700 dark:text-green-400"
                      title={`${det.valores.map((v) => `${v.origem}: ${exibir(v.nota)}`).join(" · ")} → média ${exibir(det.resultado)}`}
                    >
                      → {exibir(det.resultado)}
                    </span>
                  )}
                </span>
              );
            })}
            <span role="cell" className="pr-2 pt-2.5 text-right text-xs tabular-nums text-slate-500 sm:text-sm">{formatarMedia(calc.porComponente[comp.codigo]?.media, 2)}</span>
          </div>
        ))}
      </div>

      {usarConversao && Object.keys(conversao.detalhes).length > 0 && (
        <div className="rounded-xl border border-slate-200 p-3 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
          <p className="mb-1 flex items-center gap-2 font-semibold"><Badge tone="green">Conversões</Badge> como cada nota foi calculada</p>
          <ul className="space-y-0.5">
            {Object.entries(conversao.detalhes).map(([chave, det]) => {
              const [comp, ano] = chave.split("-");
              return (
                <li key={chave}>
                  <strong>{COMPONENTES.find((c) => c.codigo === comp)?.nome} {ano}º:</strong>{" "}
                  {det.valores.map((v) => `${v.origem} ${exibir(v.nota)}`).join(" + ")}
                  {det.valores.length > 1 ? ` ÷ ${det.valores.length}` : ""} = <strong>{exibir(det.resultado)}</strong>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Deixe em branco o ano sem nota no histórico: a média usa apenas as notas lançadas (item 7.3).
      </p>
    </div>
  );
}

