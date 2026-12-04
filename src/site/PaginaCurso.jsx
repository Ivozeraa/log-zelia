import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { FaArrowLeft, FaArrowRight, FaBriefcase, FaCalendarAlt, FaClock, FaUsers } from "react-icons/fa";
import { escolaPorSlug } from "./escolas";
import { PaginaSite } from "./PaginaSite";
import { vagasDoCurso } from "./cursos";
import { IconeCurso } from "./IconeCurso";
import { useRpcPublica } from "./useRpcPublica";

const CARTAO = "rounded-[22px] border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900";
const TEXTO = "text-slate-600 dark:text-slate-300";

function Curso({ config, base, curso }) {
  const { dados } = useRpcPublica("site_publico", { p_escola_id: config.escolaId });
  const selecao = dados?.selecao;
  const vagas = vagasDoCurso(selecao?.vagas, curso.nome);
  const outros = config.cursos.filter((c) => c.slug !== curso.slug);
  const fatos = [
    [FaCalendarAlt, "Duração", "3 anos"],
    [FaClock, "Turno", "Tempo integral"],
    [FaBriefcase, "Estágio", "No 3º ano"],
    [FaUsers, "Vagas", vagas > 0 ? `${vagas} por ano` : "Conforme o edital"],
  ];

  return (
    <article className="flex flex-col gap-8 sm:gap-10">
      <Link to={`${base}/#cursos`} className="inline-flex items-center gap-2 self-start text-sm font-bold text-green-700 no-underline dark:text-green-400">
        <FaArrowLeft aria-hidden="true" className="text-xs" /> Todos os cursos
      </Link>

      <header className="relative overflow-hidden rounded-[26px] p-6 text-white sm:p-10" style={{ background: `linear-gradient(135deg,${curso.cor},${curso.corClara})` }}>
        <IconeCurso curso={curso} className="absolute -right-12 -bottom-14 text-[170px] opacity-10 sm:-right-8 sm:-bottom-10 sm:text-[240px]" />
        <div className="relative flex flex-col gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-2xl backdrop-blur-sm"><IconeCurso curso={curso} /></span>
          <p className="m-0 font-semibold text-white/85">Curso técnico integrado ao ensino médio</p>
          <h1 className="m-0 font-montserrat text-[32px] font-black leading-tight sm:text-5xl">{curso.nome}</h1>
          {curso.novo && <span className="self-start rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#0f172a]">Novo a partir de 2027</span>}
        </div>
      </header>

      <dl className="m-0 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {fatos.map(([I, rotulo, valor]) => (
          <div key={rotulo} className={`flex flex-col gap-1 p-4 ${CARTAO}`}>
            <dt className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400"><I aria-hidden="true" className="text-green-700 dark:text-green-400" /> {rotulo}</dt>
            <dd className="m-0 font-bold text-slate-900 dark:text-white">{valor}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="sobre-curso" className="flex max-w-3xl flex-col gap-3">
        <h2 id="sobre-curso" className="m-0 font-montserrat text-2xl font-black text-slate-900 dark:text-white">Sobre o curso</h2>
        <p className={`m-0 text-[17px] leading-relaxed ${TEXTO}`}>{curso.descricao}</p>
      </section>

      {curso.disciplinas?.length > 0 && (
        <section aria-labelledby="disciplinas" className="flex flex-col gap-4">
          <h2 id="disciplinas" className="m-0 font-montserrat text-2xl font-black text-slate-900 dark:text-white">Disciplinas técnicas</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {curso.disciplinas.map((g) => (
              <div key={g.titulo} className={`flex flex-col gap-3 p-5 ${CARTAO}`}>
                <h3 className="m-0 text-base font-extrabold text-[var(--cor)] dark:text-[var(--cor-clara)]" style={{ "--cor": curso.cor, "--cor-clara": curso.corClara }}>{g.titulo}</h3>
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {g.itens.map((d) => (
                    <li key={d} className="flex gap-2.5 text-[15px] leading-snug text-slate-700 dark:text-slate-300">
                      <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: curso.corClara }} />{d}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="estagio" className="flex max-w-3xl flex-col gap-3">
        <h2 id="estagio" className="m-0 font-montserrat text-2xl font-black text-slate-900 dark:text-white">Estágio</h2>
        <p className={`m-0 text-[17px] leading-relaxed ${TEXTO}`}>{config.estagio}</p>
      </section>

      <section aria-label="Seleção" className="flex flex-col gap-4 rounded-[26px] bg-gradient-to-br from-green-900 to-green-700 p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h2 className="m-0 font-montserrat text-2xl font-black">Quer fazer {curso.nome}?</h2>
          <p className="m-0 mt-1 text-green-100">A entrada é pela seleção de novos alunos, com as regras no edital.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {selecao?.edital_url && <a href={selecao.edital_url} target="_blank" rel="noopener noreferrer" className="rounded-full bg-amber-400 px-5 py-3 font-extrabold text-stone-900 no-underline">Ler o edital</a>}
          <Link to={`${base}/#selecao`} className="rounded-full border border-white/60 px-5 py-3 font-bold text-white no-underline">Ver a seleção</Link>
        </div>
      </section>

      <nav aria-label="Outros cursos" className="flex flex-col gap-3">
        <h2 className="m-0 text-lg font-extrabold text-slate-900 dark:text-white">Outros cursos</h2>
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-3">
          {outros.map((c) => {
            return (
              <li key={c.slug}>
                <Link to={`${base}/cursos/${c.slug}`} className={`group flex items-center gap-3 p-3 font-bold text-slate-900 no-underline transition hover:border-green-600 dark:text-white ${CARTAO}`}>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg text-white" style={{ background: `linear-gradient(135deg,${c.cor},${c.corClara})` }}><IconeCurso curso={c} /></span>
                  <span className="flex-1">{c.nome}</span>
                  <FaArrowRight aria-hidden="true" className="text-xs text-green-700 transition-transform group-hover:translate-x-1 dark:text-green-400" />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </article>
  );
}

export function PaginaCurso() {
  const { slug, curso: slugCurso } = useParams();
  const curso = escolaPorSlug(slug)?.cursos.find((c) => c.slug === slugCurso);
  useEffect(() => { window.scrollTo?.(0, 0); }, [slugCurso]);

  return (
    <PaginaSite titulo={curso?.nome || "Curso"}>
      {(config, base) => (curso ? <Curso config={config} base={base} curso={curso} /> : (
        <div className="flex flex-col items-start gap-3">
          <h1 className="m-0 font-montserrat text-3xl font-black">Curso não encontrado</h1>
          <p className="m-0 text-slate-600 dark:text-slate-300">Veja os cursos oferecidos pela escola na página inicial.</p>
          <Link to={`${base}/#cursos`} className="rounded-full bg-green-700 px-5 py-3 font-bold text-white no-underline">Ver os cursos</Link>
        </div>
      ))}
    </PaginaSite>
  );
}
