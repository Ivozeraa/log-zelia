// Abas do Portal do aluno que buscam dados sob demanda: horário, frequência e
// avisos. Cada uma carrega ao ser aberta pela primeira vez.
import { useEffect, useState } from "react";
import { FaBullhorn, FaCalendarAlt, FaClock, FaDoorOpen, FaSignInAlt, FaSignOutAlt } from "react-icons/fa";
import { DIAS_SEMANA, HORA_DO_TEMPO, agruparFrequencia, montarGradeAluno } from "../../services/portalAluno";

const cartao = "rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6";

function useCarregar(buscar) {
  const [estado, setEstado] = useState({ carregando: true, dados: null, erro: "" });
  useEffect(() => {
    let ativo = true;
    buscar()
      .then((dados) => { if (ativo) setEstado({ carregando: false, dados, erro: "" }); })
      .catch(() => { if (ativo) setEstado({ carregando: false, dados: null, erro: "Não foi possível carregar agora. Tente novamente em instantes." }); });
    return () => { ativo = false; };
  }, [buscar]);
  return estado;
}

function Estado({ carregando, erro, vazio, icone: Icone, titulo, texto }) {
  if (carregando) return <div className={`${cartao} text-center text-sm text-slate-500`}>Carregando...</div>;
  if (erro) return <div role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{erro}</div>;
  if (vazio) {
    return (
      <div className={`${cartao} text-center`}>
        <Icone className="mx-auto text-3xl text-slate-400" aria-hidden="true" />
        <p className="mt-3 font-bold">{titulo}</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{texto}</p>
      </div>
    );
  }
  return null;
}

const diaHoje = () => { const d = new Date().getDay(); return d >= 1 && d <= 5 ? d : 1; };

/** Horário da turma: no celular um dia por vez; no computador a semana inteira. */
export function AbaHorario({ portal }) {
  const { carregando, dados, erro } = useCarregar(portal.horario);
  const [dia, setDia] = useState(diaHoje);
  const estado = <Estado carregando={carregando} erro={erro} vazio={!dados?.length} icone={FaCalendarAlt} titulo="Horário ainda não publicado" texto="Quando a escola gerar o horário da sua turma, ele aparece aqui." />;
  if (carregando || erro || !dados?.length) return estado;

  const { grade, aulas } = montarGradeAluno(dados);
  const celula = (d, a) => grade[d]?.[a];
  const Aula = ({ item }) => (item ? (
    <div className={`rounded-xl px-3 py-2 ${item.tipo === "fc" ? "bg-yellow-100 text-yellow-900 dark:bg-yellow-900/30 dark:text-yellow-100" : "bg-slate-50 dark:bg-slate-950"}`}>
      <p className="text-sm font-semibold leading-tight">{item.disciplina}</p>
      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{item.professor}</p>
    </div>
  ) : <div className="rounded-xl border border-dashed border-slate-200 px-3 py-2 text-xs text-slate-400 dark:border-slate-700">Sem aula</div>);

  return (
    <section className={cartao} aria-label="Horário da turma">
      <p className="text-sm text-slate-500 dark:text-slate-400">{dados[0]?.configuracao}</p>
      {/* celular: escolha do dia */}
      <div className="mt-4 flex gap-1 overflow-x-auto md:hidden" role="tablist" aria-label="Dia da semana">
        {DIAS_SEMANA.map((nome, i) => (
          <button key={nome} type="button" role="tab" aria-selected={dia === i + 1} onClick={() => setDia(i + 1)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${dia === i + 1 ? "bg-green-700 text-white" : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"}`}>{nome}</button>
        ))}
      </div>
      <ol className="mt-4 space-y-2 md:hidden">
        {aulas.map((a) => (
          <li key={a} className="grid grid-cols-[4.5rem_1fr] items-center gap-3">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{a}º · {HORA_DO_TEMPO[a] || ""}</span>
            <Aula item={celula(dia, a)} />
          </li>
        ))}
      </ol>
      {/* computador: semana */}
      <div className="mt-4 hidden overflow-x-auto md:block">
        <table className="w-full min-w-full! table-fixed border-separate border-spacing-1 text-left">
          <thead>
            <tr><th className="w-24 text-xs font-semibold text-slate-500">Tempo</th>{DIAS_SEMANA.map((d) => <th key={d} className="text-xs font-semibold uppercase tracking-wide text-slate-500">{d}</th>)}</tr>
          </thead>
          <tbody>
            {aulas.map((a) => (
              <tr key={a}>
                <td className="align-middle text-xs font-semibold text-slate-500">{a}º · {HORA_DO_TEMPO[a] || ""}</td>
                {DIAS_SEMANA.map((_, i) => <td key={i} className="align-top"><Aula item={celula(i + 1, a)} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const hora = (iso) => (iso ? new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "—");
const dataLonga = (data) => {
  const [a, m, d] = String(data).split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }).format(new Date(a, m - 1, d));
};

/** Entradas e saídas dos últimos 60 dias, um cartão por dia. */
export function AbaFrequencia({ portal }) {
  const { carregando, dados, erro } = useCarregar(portal.frequencia);
  const dias = dados ? agruparFrequencia(dados) : [];
  const estado = <Estado carregando={carregando} erro={erro} vazio={!dias.length} icone={FaDoorOpen} titulo="Nenhum registro de entrada ou saída" texto="Os registros dos últimos 60 dias aparecem aqui quando a escola usa o controle de frequência." />;
  if (carregando || erro || !dias.length) return estado;
  const antecipadas = dias.filter((d) => d.saidaAntecipada).length;

  return (
    <section className="space-y-3" aria-label="Frequência">
      <div className="grid grid-cols-2 gap-3">
        <div className={cartao}><p className="text-xs font-semibold uppercase text-slate-500">Dias com registro</p><p className="mt-1 text-2xl font-black">{dias.length}</p><p className="text-xs text-slate-500">nos últimos 60 dias</p></div>
        <div className={cartao}><p className="text-xs font-semibold uppercase text-slate-500">Saídas antecipadas</p><p className="mt-1 text-2xl font-black">{antecipadas}</p></div>
      </div>
      <ul className="space-y-2">
        {dias.map((d) => (
          <li key={d.data} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <span className="flex items-center gap-2 text-sm font-semibold capitalize"><FaClock className="text-slate-400" aria-hidden="true" /> {dataLonga(d.data)}</span>
            <span className="flex flex-wrap items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1.5 text-green-700 dark:text-green-400"><FaSignInAlt aria-hidden="true" /> Entrada {hora(d.entrada)}</span>
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300"><FaSignOutAlt aria-hidden="true" /> Saída {hora(d.saida)}</span>
              {d.saidaAntecipada && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">Saída antecipada{d.motivo ? ` · ${d.motivo}` : ""}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const dataCurta = (data) => { const [a, m, d] = String(data).split("-"); return `${d}/${m}/${a}`; };

/** Avisos publicados pela escola para os alunos. */
export function AbaAvisos({ portal }) {
  const { carregando, dados, erro } = useCarregar(portal.avisos);
  const estado = <Estado carregando={carregando} erro={erro} vazio={!dados?.length} icone={FaBullhorn} titulo="Nenhum aviso no momento" texto="Os comunicados da escola para os alunos aparecem aqui." />;
  if (carregando || erro || !dados?.length) return estado;
  return (
    <section className="space-y-3" aria-label="Avisos da escola">
      {dados.map((a) => (
        <article key={a.id} className={cartao}>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{dataCurta(a.inicio_em)}{a.fim_em ? ` · até ${dataCurta(a.fim_em)}` : ""}</p>
          <h3 className="mt-1 text-lg font-bold">{a.titulo}</h3>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700 dark:text-slate-300">{a.conteudo}</p>
        </article>
      ))}
    </section>
  );
}
