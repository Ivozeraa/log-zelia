import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { FaUsers, FaCheckCircle, FaClock, FaExclamationTriangle, FaChair, FaUserCheck, FaGavel } from "react-icons/fa";
import { Badge, ProgressBar, Section, StatCard } from "./ui";
import { formatarData } from "../../utils/selecao/regras";
import { STATUS_PROCESSO } from "./statusProcesso";
import { temCorrelacaoPendente } from "../../utils/selecao/filtros";

const CORES = { PCD: "#7c3aed", BAIRRO_PUB: "#0284c7", BAIRRO_PRIV: "#d97706", AMPLA_PRIV: "#ea580c", AMPLA_PUB: "#15803d" };
const CORES_EXTRA = ["#0f766e", "#be123c", "#4338ca", "#a16207"];

export function PainelSelecao({ dados, irParaCandidatos }) {
  const { estrutura, candidatos, documentacao, previa } = dados;
  const { processo, cursos, modalidades, vagas } = estrutura;

  const ind = useMemo(() => {
    const docs = Object.values(documentacao);
    return {
      total: candidatos.length,
      completas: docs.filter((d) => d.situacao === "completa").length,
      pendentes: docs.filter((d) => d.situacao === "pendente").length,
      correcao: docs.filter((d) => d.situacao === "correcao").length,
      deferidas: candidatos.filter((c) => c.situacao_inscricao === "deferida").length,
      analise: candidatos.filter((c) => c.situacao_inscricao === "em_analise").length,
      vagas: vagas.reduce((s, v) => s + v.quantidade, 0),
      preenchidas: previa.resultado?.resumo?.aprovados ?? 0,
    };
  }, [candidatos, documentacao, vagas, previa]);

  const matriz = useMemo(() => cursos.map((curso) => {
    const doCurso = candidatos.filter((c) => c.curso_id === curso.id);
    const res = previa.resultado?.cursos.find((c) => c.curso_id === curso.id);
    return {
      curso,
      inscritos: doCurso.length,
      linhas: modalidades.map((m) => {
        const dessa = doCurso.filter((c) => c.modalidade_codigo === m.codigo);
        const lista = res?.modalidades.find((x) => x.codigo === m.codigo);
        return {
          m,
          inscritos: dessa.length,
          deferidos: dessa.filter((c) => c.situacao_inscricao === "deferida").length,
          vagasEdital: vagas.find((v) => v.curso_id === curso.id && v.modalidade_codigo === m.codigo)?.quantidade ?? 0,
          vagasTotal: lista?.vagas_total ?? 0,
          preenchidas: lista?.preenchidas ?? 0,
          espera: lista?.espera.length ?? 0,
        };
      }),
    };
  }), [cursos, modalidades, candidatos, vagas, previa]);

  const graficoCursos = matriz.map((linha) => ({
    curso: linha.curso.nome,
    ...Object.fromEntries(linha.linhas.map((l) => [l.m.codigo, l.inscritos])),
  }));

  const porDia = useMemo(() => {
    const mapa = {};
    for (const c of candidatos) mapa[c.data_recebimento_documentacao] = (mapa[c.data_recebimento_documentacao] || 0) + 1;
    return Object.entries(mapa).sort(([a], [b]) => a.localeCompare(b)).map(([dia, total]) => ({ dia: formatarData(dia).slice(0, 5), total }));
  }, [candidatos]);

  const status = STATUS_PROCESSO[processo.status];

  return (
    <div className="flex flex-col gap-5">
      <Section>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">Situação do processo</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Badge tone={status?.tone}>{status?.label || processo.status}</Badge>
              {processo.inscricao_inicio && <span className="text-sm text-slate-600 dark:text-slate-300">Inscrições: {formatarData(processo.inscricao_inicio)} a {formatarData(processo.inscricao_fim)}</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {dados.snapshots.find((s) => s.publicada) ? (
              <Badge tone="green"><FaGavel /> Resultado publicado (v{dados.snapshots.find((s) => s.publicada).versao})</Badge>
            ) : <Badge>Nenhum resultado publicado</Badge>}
            {previa.resultado?.resumo?.empates_no_corte > 0 && <Badge tone="red"><FaExclamationTriangle /> {previa.resultado.resumo.empates_no_corte} empate(s) no corte</Badge>}
          </div>
        </div>
        {candidatos.some(temCorrelacaoPendente) && (
          <button type="button" onClick={() => irParaCandidatos({ correlacao: "pendente" })} className="mt-3 flex w-full items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-left text-sm text-amber-800 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <span><FaExclamationTriangle className="mr-1 inline" /> {candidatos.filter(temCorrelacaoPendente).length} inscrição(ões) com disciplina do histórico aguardando correlação — essas notas ainda não entram na média.</span>
            <span className="shrink-0 font-semibold">Ver →</span>
          </button>
        )}
        {previa.erro && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{previa.erro}</p>}
      </Section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Inscrições" value={ind.total} icon={FaUsers} hint={`${ind.analise} em análise`} onClick={() => irParaCandidatos({})} />
        <StatCard label="Documentação completa" value={ind.completas} icon={FaCheckCircle} tone="green" hint={`${ind.deferidas} deferidas`} onClick={() => irParaCandidatos({ documentacao: "completa" })} />
        <StatCard label="Documentação pendente" value={ind.pendentes} icon={FaClock} tone="amber" onClick={() => irParaCandidatos({ documentacao: "pendente" })} />
        <StatCard label="Aguardando correção" value={ind.correcao} icon={FaExclamationTriangle} tone="red" onClick={() => irParaCandidatos({ documentacao: "correcao" })} />
        <StatCard label="Vagas" value={ind.vagas} icon={FaChair} hint={`${cursos.length} curso(s)`} />
        <StatCard label="Vagas preenchidas (prévia)" value={ind.preenchidas} icon={FaUserCheck} tone="blue" hint={`${Math.max(0, ind.vagas - ind.preenchidas)} disponíveis`} onClick={() => irParaCandidatos({ classificacao: "aprovado" })} />
        <StatCard label="Deferidas" value={ind.deferidas} icon={FaGavel} tone="green" onClick={() => irParaCandidatos({ inscricao: "deferida" })} />
        <StatCard label="Em análise" value={ind.analise} icon={FaClock} onClick={() => irParaCandidatos({ inscricao: "em_analise" })} />
      </div>

      <Section title="Vagas por curso e modalidade" subtitle="Preenchimento calculado em tempo real com as inscrições deferidas (prévia, não publicada).">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {matriz.map(({ curso, inscritos, linhas }) => (
            <div key={curso.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-bold text-slate-900 dark:text-white">{curso.nome}</h3>
                <span className="text-xs text-slate-500">{inscritos} inscrito(s)</span>
              </div>
              <div className="flex flex-col gap-3">
                {linhas.map((l) => (
                  <button key={l.m.codigo} type="button" onClick={() => irParaCandidatos({ curso: curso.id, modalidade: l.m.codigo })} className="flex flex-col gap-1 rounded-lg text-left hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate text-slate-700 dark:text-slate-200">{l.m.nome}</span>
                      <span className="shrink-0 tabular-nums text-slate-500">
                        <strong className="text-slate-900 dark:text-white">{l.preenchidas}</strong>/{l.vagasTotal}
                        {l.vagasTotal !== l.vagasEdital && <span className="ml-1 text-xs">(edital {l.vagasEdital})</span>}
                      </span>
                    </div>
                    <ProgressBar value={l.preenchidas} max={l.vagasTotal} tone={l.preenchidas < l.vagasTotal ? "amber" : "green"} />
                    <span className="text-[0.6875rem] text-slate-500">{l.inscritos} inscrito(s) · {l.deferidos} deferido(s) · {l.espera} na espera</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Section title="Candidatos por curso e modalidade">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={graficoCursos} margin={{ left: -20, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="curso" tick={{ fontSize: 11 }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {modalidades.map((m, i) => <Bar key={m.codigo} dataKey={m.codigo} name={m.nome} stackId="a" fill={CORES[m.codigo] || CORES_EXTRA[i % CORES_EXTRA.length]} />)}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
        <Section title="Documentações recebidas por dia">
          <div className="h-72">
            {porDia.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={porDia} margin={{ left: -20, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="dia" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="total" name="Inscrições" fill="#15803d" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="pt-20 text-center text-sm text-slate-500">Sem inscrições ainda.</p>}
          </div>
        </Section>
      </div>
    </div>
  );
}
