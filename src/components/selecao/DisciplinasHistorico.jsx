import { useState } from "react";
import { FaCheck, FaExclamationTriangle, FaLink } from "react-icons/fa";
import { Badge, Btn } from "./ui";
import { COMPONENTES } from "../../utils/selecao/regras";
import { recalcularComHistorico } from "../../utils/selecao/conversao";
import { atualizarCandidato } from "../../services/selecaoService";
import { notify } from "../../utils/notify";

const nomeComp = (codigo) => COMPONENTES.find((c) => c.codigo === codigo)?.nome || codigo;
const notaTxt = (v) => (v === null || v === undefined ? "—" : String(v).replace(".", ","));

/**
 * Disciplinas do histórico de uma inscrição já salva. As que ainda não têm
 * correspondência podem ser correlacionadas aqui (após consultar a secretaria),
 * sem reabrir o cadastro; as notas e a média são recalculadas na hora.
 */
export function DisciplinasHistorico({ candidato, anos, onChanged }) {
  const hist = candidato.notas_historico || {};
  const disciplinas = hist.disciplinas || [];
  const pendentes = disciplinas.filter((d) => !d.destino);
  const [escolhas, setEscolhas] = useState({});
  const [salvando, setSalvando] = useState(null);

  const correlacionar = async (indice) => {
    const destino = escolhas[indice];
    if (!destino) {
      notify.error("Escolha o componente correspondente.");
      return;
    }
    setSalvando(indice);
    try {
      const novoHist = { ...hist, disciplinas: disciplinas.map((d, i) => (i === indice ? { ...d, destino } : d)) };
      const { notas } = recalcularComHistorico(novoHist, anos);
      const salvo = await atualizarCandidato(candidato.id, { notas, notas_historico: novoHist });
      notify.success(`${disciplinas[indice].nome} agora conta como ${nomeComp(destino)}.`);
      onChanged?.(salvo);
    } catch (e) {
      notify.error(e.message);
    } finally {
      setSalvando(null);
    }
  };

  return (
    <div className={`flex flex-col gap-2 rounded-xl border p-3 text-xs ${pendentes.length ? "border-amber-300 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/20" : "border-green-200 bg-green-50/50 dark:border-green-900/60 dark:bg-green-950/20"}`}>
      <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
        Disciplinas do histórico (item 5.1 d)
        {pendentes.length > 0 && <Badge tone="amber"><FaExclamationTriangle /> {pendentes.length} sem correspondência</Badge>}
      </p>
      <ul className="flex flex-col gap-2">
        {disciplinas.map((d, i) => (
          <li key={`${d.nome}-${i}`} className="rounded-lg bg-white/70 p-2 dark:bg-slate-900/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-800 dark:text-slate-100">{d.nome}</span>
              {d.destino ? <Badge tone="green"><FaCheck /> conta como {nomeComp(d.destino)}</Badge> : <Badge tone="amber">não entra na média</Badge>}
            </div>
            <p className="mt-0.5 text-slate-600 dark:text-slate-300">{anos.map((a) => `${a}º ${notaTxt(d.notas?.[String(a)])}`).join(" · ")}</p>
            {!d.destino && (
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                <select
                  aria-label={`Correspondência de ${d.nome}`}
                  value={escolhas[i] || ""}
                  onChange={(e) => setEscolhas((x) => ({ ...x, [i]: e.target.value }))}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-amber-400 bg-white px-2 text-sm dark:bg-slate-950 dark:text-white"
                >
                  <option value="">Conta como… (conforme orientação da secretaria)</option>
                  {COMPONENTES.map((c) => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}
                </select>
                <Btn size="sm" onClick={() => correlacionar(i)} disabled={salvando !== null || !escolhas[i]}>
                  <FaLink /> {salvando === i ? "Salvando..." : "Correlacionar"}
                </Btn>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
