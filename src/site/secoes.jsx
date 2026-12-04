import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  FaArrowRight, FaBolt, FaBrain, FaBullhorn, FaCalendarAlt, FaChevronDown, FaClock, FaDesktop, FaEnvelope, FaGraduationCap,
  FaHome, FaInstagram, FaMapMarkerAlt, FaPlus, FaSchool, FaStar, FaStore, FaUsers,
} from "react-icons/fa";
import selo from "../assets/images/logoSeducCE.png";
import { PublicThemeToggle } from "../components/ui/PublicThemeToggle";
import { LinkSite } from "./LinkSite";
import { Contador } from "./Contador";
import { dataCurta, mapaEmbed, mapaRota, urlImagem } from "./util";

const CONTAINER = "mx-auto w-full max-w-[1240px] px-5 sm:px-6";
const SECAO = "py-14 sm:py-20";
const TITULO = "m-0 font-montserrat text-[28px] font-black leading-tight text-slate-900 sm:text-4xl md:text-[40px] dark:text-white";
const TEXTO = "text-slate-600 dark:text-slate-300";
const CARTAO = "border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900";
const ICONES_CURSO = { loja: FaStore, raio: FaBolt, cruz: FaPlus, ia: FaBrain };
const CATEGORIAS = {
  aviso: ["Aviso", "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300"],
  noticia: ["Notícia", "bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300"],
  evento: ["Eventos", "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"],
  olimpiada: ["Olimpíada", "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"],
  projeto: ["Projeto", "bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300"],
};
const MESES = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
const LINKS = [["#escola", "A escola", FaSchool], ["#cursos", "Cursos", FaGraduationCap], ["#noticias", "Notícias", FaBullhorn], ["#agenda", "Agenda", FaCalendarAlt], ["#selecao", "Seleção", FaStar], ["#contato", "Contato", FaEnvelope]];
const atraso = (k, passo = 80) => ({ "--atraso": `${k * passo}ms` });

function GavetaMenu({ config, prefixo, onFechar }) {
  const primeiro = useRef(null);
  useEffect(() => {
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    primeiro.current?.focus();
    const tecla = (e) => { if (e.key === "Escape") onFechar(); };
    window.addEventListener("keydown", tecla);
    return () => { document.body.style.overflow = anterior; window.removeEventListener("keydown", tecla); };
  }, [onFechar]);

  const item = "site-item flex items-center gap-3 rounded-2xl px-3 py-3.5 font-semibold text-slate-800 no-underline hover:bg-green-50 dark:text-slate-100 dark:hover:bg-slate-800";
  return (
    <div className="site-raiz fixed inset-0 z-50 lg:hidden">
      <button type="button" aria-label="Fechar menu" onClick={onFechar} className="site-veu absolute inset-0 cursor-default border-0 bg-slate-950/50 backdrop-blur-[2px]" />
      <nav id="menu-site" aria-label="Menu" className="site-gaveta absolute inset-y-0 right-0 flex w-[min(86vw,360px)] flex-col overflow-y-auto bg-white p-5 shadow-2xl dark:bg-slate-950">
        <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <img src={config.brasao} alt="" className="h-11 w-11 object-contain" />
          <span className="flex-1 leading-tight"><b className="block font-montserrat text-[15px] text-slate-900 dark:text-white">{config.nomeCurto}</b><span className="text-xs text-slate-500 dark:text-slate-400">{config.cidade}</span></span>
          <PublicThemeToggle compact />
        </div>
        <a ref={primeiro} href={prefixo || "#inicio"} onClick={onFechar} className={item} style={atraso(0, 40)}><FaHome className="text-green-700 dark:text-green-400" aria-hidden="true" /> Início</a>
        {LINKS.map(([href, rotulo, Icone], k) => (
          <a key={href} href={`${prefixo}${href}`} onClick={onFechar} className={item} style={atraso(k + 1, 40)}>
            <Icone className="text-green-700 dark:text-green-400" aria-hidden="true" /> {rotulo}
          </a>
        ))}
        <div className="mt-auto flex flex-col gap-2.5 pt-6">
          <Link to="/consultar-ocorrencias" className="site-item flex items-center justify-center gap-2 rounded-2xl border border-slate-300 px-4 py-3.5 font-bold text-slate-900 no-underline dark:border-slate-700 dark:text-white" style={atraso(8, 40)}>
            <FaGraduationCap aria-hidden="true" /> Portal do aluno
          </Link>
          <Link to="/login" className="site-item flex items-center justify-center gap-2 rounded-2xl bg-green-700 px-4 py-3.5 font-bold text-white no-underline" style={atraso(9, 40)}>
            <FaDesktop aria-hidden="true" /> Área da equipe
          </Link>
        </div>
      </nav>
    </div>
  );
}

export function Cabecalho({ config, prefixo = "" }) {
  const [aberto, setAberto] = useState(false);
  const [rolou, setRolou] = useState(false);
  useEffect(() => {
    const aoRolar = () => setRolou(window.scrollY > 8);
    window.addEventListener("scroll", aoRolar, { passive: true });
    return () => window.removeEventListener("scroll", aoRolar);
  }, []);

  return (
    <header className={`sticky top-0 z-40 border-b bg-white/90 backdrop-blur-md transition-shadow dark:bg-slate-950/85 ${rolou ? "border-slate-200 shadow-[0_8px_30px_-18px_rgba(15,23,42,.45)] dark:border-slate-800" : "border-transparent"}`}>
      <div className={`${CONTAINER} flex items-center gap-3 py-2.5 md:gap-6 md:py-3`}>
        <a href={prefixo || "#inicio"} className="flex min-w-0 flex-1 items-center gap-2.5 text-slate-900 no-underline lg:flex-none dark:text-white">
          <img src={config.brasao} alt={`Brasão da ${config.nome}`} width="48" height="48" className="h-10 w-10 shrink-0 object-contain sm:h-12 sm:w-12" />
          <span className="min-w-0 leading-tight"><b className="block truncate font-montserrat text-[14px] sm:text-[15px]">{config.nomeCurto}</b><span className="text-xs text-slate-500 dark:text-slate-400">{config.cidade}</span></span>
        </a>
        <nav aria-label="Principal" className="hidden flex-1 justify-center gap-5 text-sm font-semibold lg:flex">
          {LINKS.map(([href, rotulo]) => (
            <a key={href} href={`${prefixo}${href}`} className="relative text-slate-700 no-underline after:absolute after:-bottom-1 after:left-0 after:h-0.5 after:w-0 after:bg-green-600 after:transition-all hover:text-green-700 hover:after:w-full dark:text-slate-300 dark:hover:text-green-400">{rotulo}</a>
          ))}
        </nav>
        <span className="flex items-center gap-2">
          <span className="hidden sm:block"><PublicThemeToggle compact /></span>
          <Link to="/consultar-ocorrencias" className="hidden rounded-full border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-900 no-underline transition hover:border-green-600 md:inline-block dark:border-slate-700 dark:text-white">Portal do aluno</Link>
          <Link to="/login" className="hidden rounded-full bg-green-700 px-4 py-2.5 text-sm font-bold text-white no-underline transition hover:bg-green-800 sm:inline-block">Área da equipe</Link>
          <button type="button" aria-label={aberto ? "Fechar menu" : "Abrir menu"} aria-expanded={aberto} aria-controls="menu-site" onClick={() => setAberto((a) => !a)}
            className="site-burger relative h-11 w-11 shrink-0 rounded-2xl border border-slate-200 bg-white text-slate-900 transition hover:border-green-600 lg:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-white">
            <span /><span /><span />
          </button>
        </span>
      </div>
      {/* Portal: o backdrop-blur do header vira o "containing block" de elementos fixed. */}
      {aberto && createPortal(<GavetaMenu config={config} prefixo={prefixo} onFechar={() => setAberto(false)} />, document.body)}
    </header>
  );
}

function CartaoAcesso({ to, href, Icone, titulo, texto, acao, destaque, k }) {
  const classe = `site-card site-rv flex flex-col gap-2 rounded-[20px] border p-4 no-underline shadow-[0_18px_40px_-28px_rgba(15,23,42,.5)] sm:flex-row sm:items-start sm:gap-4 sm:rounded-[22px] sm:p-5 ${destaque ? "border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/40" : CARTAO}`;
  const conteudo = (
    <>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg sm:h-12 sm:w-12 sm:rounded-2xl sm:text-xl ${destaque ? "bg-amber-400 text-stone-900" : "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400"}`}><Icone aria-hidden="true" /></span>
      <span className="flex flex-col gap-1">
        <b className="text-[15px] text-slate-900 sm:text-[17px] dark:text-white">{titulo}</b>
        <span className={`hidden text-sm leading-snug sm:block ${TEXTO}`}>{texto}</span>
        <span className={`text-[13px] font-bold sm:mt-1 sm:text-sm ${destaque ? "text-amber-800 dark:text-amber-300" : "text-green-700 dark:text-green-400"}`}>{acao} <span className="site-vai" aria-hidden="true">›</span></span>
      </span>
    </>
  );
  return to ? <Link to={to} className={classe} style={atraso(k)}>{conteudo}</Link> : <a href={href} className={classe} style={atraso(k)}>{conteudo}</a>;
}

export function AcessoRapido() {
  return (
    <section aria-label="Acesso rápido" className={`${CONTAINER} relative z-[3] -mt-14 sm:-mt-16`}>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <CartaoAcesso k={0} to="/consultar-ocorrencias" Icone={FaGraduationCap} titulo="Sou aluno" texto="Ocorrências, horário, frequência e avisos" acao="Abrir o portal" />
        <CartaoAcesso k={1} to="/consultar-ocorrencias" Icone={FaUsers} titulo="Sou responsável" texto="Acompanhe o aluno com a matrícula e a senha" acao="Acompanhar" />
        <CartaoAcesso k={2} to="/login" Icone={FaDesktop} titulo="Sou da equipe" texto="Ocorrências, horários e relatórios" acao="Entrar no LogView" />
        <CartaoAcesso k={3} href="#selecao" Icone={FaStar} titulo="Quero estudar aqui" texto="Edital, vagas e resultado" acao="Ver a seleção" destaque />
      </div>
    </section>
  );
}

export function SobreEscola({ config, numeros }) {
  const anos = new Date().getFullYear() - config.fundacao;
  const itens = numeros
    ? [[numeros.alunos, "alunos matriculados"], [numeros.turmas, "turmas em tempo integral"], [numeros.professores, "professores"], [config.cursos.length, "cursos técnicos"]]
    : [[config.cursos.length, "cursos técnicos"], [config.fundacao, "ano de fundação"]];
  return (
    <section id="escola" className={`${CONTAINER} ${SECAO} flex flex-wrap items-center gap-10 pt-16 sm:gap-14 sm:pt-24`}>
      <div className="site-rv relative min-w-0 flex-[1_1_420px]">
        <img src={config.fachadaMenor} srcSet={`${config.fachadaMenor} 900w, ${config.fachada} 1600w`} sizes="(min-width: 1024px) 560px, 100vw"
          alt={`Fachada da ${config.nome}`} loading="lazy" className="h-[240px] w-full rounded-[24px] object-cover dark:brightness-90 sm:h-[360px] md:h-[420px] md:rounded-[28px]" />
        <div className="absolute -bottom-5 right-3 rounded-[18px] bg-green-700 px-5 py-3.5 text-white shadow-xl sm:-bottom-6 sm:right-2 sm:rounded-[22px] sm:px-6 sm:py-5">
          <b className="block font-montserrat text-2xl leading-none sm:text-4xl">{anos} anos</b><span className="text-xs text-green-100 sm:text-sm">formando técnicos em {config.cidade.split(",")[0]}</span>
        </div>
      </div>
      <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-4">
        <p className="site-rv m-0 font-bold text-green-700 dark:text-green-400">Sobre a escola</p>
        <h2 className={`site-rv ${TITULO}`} style={atraso(1)}>Ensino médio e profissão no mesmo caminho.</h2>
        {config.historia.map((p, k) => <p key={p} className={`site-rv m-0 text-base leading-relaxed sm:text-[17px] ${TEXTO}`} style={atraso(k + 2)}>{p}</p>)}
        <dl className="mt-2 grid grid-cols-2 gap-3">
          {itens.map(([valor, rotulo], k) => (
            <div key={rotulo} className={`site-rv rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 ${CARTAO}`} style={atraso(k)}>
              <dd className="m-0 font-montserrat text-[26px] font-black text-green-700 sm:text-3xl dark:text-green-400"><Contador valor={valor} /></dd>
              <dt className={`text-[13px] sm:text-sm ${TEXTO}`}>{rotulo}</dt>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function Cursos({ config, vagas }) {
  const vagasDe = (nome) => vagas?.find((v) => v.curso.localeCompare(nome, "pt-BR", { sensitivity: "base" }) === 0)?.quantidade;
  return (
    <section id="cursos" className="border-y border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/40">
      <div className={`${CONTAINER} ${SECAO}`}>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8 sm:gap-4">
          <h2 className={`site-rv ${TITULO}`}>Cursos técnicos</h2>
          <p className={`site-rv m-0 max-w-md text-[15px] leading-relaxed sm:text-base ${TEXTO}`} style={atraso(1)}>Três anos em tempo integral, com aulas práticas em laboratório. {config.estagio}</p>
        </div>
        <div className="site-trilho -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {config.cursos.map((c, k) => {
            const Icone = ICONES_CURSO[c.icone] || FaGraduationCap;
            const qtd = vagasDe(c.nome);
            return (
              <article key={c.nome} className={`site-card site-rv flex w-[80vw] max-w-[340px] shrink-0 snap-start flex-col overflow-hidden rounded-3xl sm:w-auto sm:max-w-none ${CARTAO}`} style={atraso(k)}>
                <div className="flex h-24 items-end justify-between p-5 text-3xl text-white sm:h-32 sm:text-4xl" style={{ background: `linear-gradient(135deg,${c.cor},${c.corClara})` }}>
                  <Icone aria-hidden="true" />
                  {c.novo && <span className="rounded-full bg-white px-2.5 py-1 font-inter text-xs font-extrabold text-[#0f172a]">Novo</span>}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <h3 className="m-0 font-montserrat text-xl font-extrabold text-slate-900 dark:text-white">{c.nome}</h3>
                  <p className={`m-0 text-sm leading-relaxed ${TEXTO}`}>{c.descricao}</p>
                  {qtd > 0 && <span className="self-start rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800 dark:bg-green-950 dark:text-green-300">{qtd} vagas</span>}
                  {c.disciplinas?.length > 0 && (
                    <details className="group mt-auto border-t border-slate-100 pt-3 dark:border-slate-800">
                      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-green-700 dark:text-green-400 [&::-webkit-details-marker]:hidden">
                        Disciplinas técnicas <FaChevronDown aria-hidden="true" className="transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="mt-3 flex flex-col gap-3">
                        {c.disciplinas.map((g) => (
                          <div key={g.titulo}>
                            <p className="m-0 mb-1 text-xs font-bold text-slate-500 dark:text-slate-400">{g.titulo}</p>
                            <ul className="m-0 list-disc pl-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{g.itens.map((d) => <li key={d}>{d}</li>)}</ul>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        <p className={`m-0 mt-3 text-center text-xs sm:hidden ${TEXTO}`}>Arraste para ver os outros cursos</p>
      </div>
    </section>
  );
}

export function Noticias({ noticias, base }) {
  if (!noticias?.length) return null;
  const principal = noticias.find((n) => n.destaque) || noticias[0];
  const outras = noticias.filter((n) => n !== principal);
  const data = (iso) => new Date(iso).toLocaleDateString("pt-BR");
  const etiqueta = (cat) => CATEGORIAS[cat] || CATEGORIAS.noticia;
  const imagem = urlImagem(principal.imagem_path);
  return (
    <section id="noticias" aria-labelledby="noticias-t" className={`${CONTAINER} ${SECAO}`}>
      <div className="mb-6 flex items-end justify-between gap-4 sm:mb-7">
        <h2 id="noticias-t" className={`site-rv ${TITULO}`}>Avisos e notícias</h2>
        <Link to={`${base}/noticias`} className="site-rv inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-bold text-green-700 sm:text-base dark:text-green-400">Ver todas <FaArrowRight aria-hidden="true" className="text-xs" /></Link>
      </div>
      <div className="flex flex-wrap gap-4 sm:gap-5">
        <Link to={`${base}/noticias/${principal.id}`} className="site-card site-rv relative flex min-h-[300px] min-w-0 flex-[3_1_520px] items-end overflow-hidden rounded-[24px] border border-slate-200 bg-slate-300 bg-cover bg-center no-underline sm:min-h-[380px] md:min-h-[420px] md:rounded-[26px] dark:border-slate-800"
          style={{ backgroundImage: `linear-gradient(180deg,rgba(15,23,42,0) 30%,rgba(15,23,42,.9)),${imagem ? `url(${imagem})` : "repeating-linear-gradient(45deg,#cbd5e1 0 20px,#d5dde7 20px 40px)"}` }}>
          <div className="flex flex-col gap-2 p-5 text-white sm:p-7">
            <span className={`self-start rounded-full px-3 py-1 text-xs font-extrabold ${etiqueta(principal.categoria)[1]}`}>{etiqueta(principal.categoria)[0]}</span>
            <h3 className="m-0 font-montserrat text-xl font-extrabold leading-tight sm:text-2xl md:text-[28px]">{principal.titulo}</h3>
            <span className="text-sm text-slate-200">{principal.autor_nome ? `${principal.autor_nome}, ` : ""}{data(principal.publicado_em)}</span>
          </div>
        </Link>
        {outras.length > 0 && (
          <div className="flex min-w-0 flex-[2_1_340px] flex-col gap-3">
            {outras.map((n, k) => {
              const img = urlImagem(n.imagem_path);
              return (
                <Link key={n.id} to={`${base}/noticias/${n.id}`} className={`site-card site-rv flex items-center gap-3.5 rounded-[18px] p-3 text-slate-900 no-underline sm:gap-4 sm:rounded-[20px] sm:p-4 dark:text-white ${CARTAO}`} style={atraso(k + 1)}>
                  <span className="h-[72px] w-[72px] shrink-0 rounded-2xl bg-green-50 bg-cover bg-center sm:h-24 sm:w-24 dark:bg-slate-800" style={img ? { backgroundImage: `url(${img})` } : undefined} />
                  <span className="flex min-w-0 flex-col gap-1"><span className={`self-start rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${etiqueta(n.categoria)[1]}`}>{etiqueta(n.categoria)[0]}</span>
                    <b className="leading-snug">{n.titulo}</b><span className="text-[13px] text-slate-500 dark:text-slate-400">{data(n.publicado_em)}</span></span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export function Agenda({ agenda }) {
  if (!agenda?.length) return null;
  const cores = ["bg-green-700 text-white", "bg-slate-900 text-white dark:bg-slate-700", "bg-amber-500 text-stone-900", "bg-red-600 text-white"];
  return (
    <section id="agenda" aria-labelledby="agenda-t" className={`${CONTAINER} pb-14 sm:pb-20`}>
      <div className={`site-rv rounded-[24px] p-5 sm:rounded-[28px] sm:p-8 ${CARTAO}`}>
        <h2 id="agenda-t" className="m-0 mb-5 font-montserrat text-2xl font-black text-slate-900 sm:mb-6 md:text-3xl dark:text-white">Agenda da escola</h2>
        <ol className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {agenda.map((a, k) => {
            const [, m, d] = a.data.split("-");
            return (
              <li key={`${a.data}-${a.nome}`} className="site-rv flex items-center gap-4 rounded-[18px] bg-slate-50 p-3.5 sm:rounded-[20px] sm:p-4 dark:bg-slate-800/60" style={atraso(k)}>
                <span className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl font-montserrat sm:h-16 sm:w-16 ${cores[k % cores.length]}`}><b className="text-xl leading-none sm:text-[22px]">{d}</b><span className="text-[11px]">{MESES[Number(m) - 1]}</span></span>
                <b className="text-slate-900 dark:text-white">{a.nome}</b>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function etapaAtual(s) {
  if (!s) return 0;
  if (s.final_em) return 4;
  if (s.preliminar_em) return 3;
  const hoje = new Date().toISOString().slice(0, 10);
  if (s.inscricao_fim && hoje > s.inscricao_fim) return 2;
  return 1;
}

export function Selecao({ selecao, base }) {
  const titulo = selecao?.ano_letivo ? `Seleção ${selecao.ano_letivo}` : "Seleção de novos alunos";
  const atual = etapaAtual(selecao);
  const publicado = selecao?.final_em || selecao?.preliminar_em;
  const etapas = [
    ["Inscrições", selecao?.inscricao_fim ? `Até ${dataCurta(selecao.inscricao_fim)}` : "Conforme o edital"],
    ["Análise das notas", "Pela comissão da escola"],
    ["Resultado", publicado ? `Publicado em ${dataCurta(publicado)}` : "Por curso e modalidade"],
    ["Matrícula", "Lista de documentos no edital"],
  ];
  return (
    <section id="selecao" aria-labelledby="selecao-t" className="relative overflow-hidden bg-gradient-to-br from-green-900 via-green-800 to-green-700 text-white">
      <div aria-hidden="true" className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-amber-400/15 blur-2xl" />
      <div className={`${CONTAINER} ${SECAO} relative flex flex-col gap-8 sm:gap-9`}>
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-[620px]">
            {selecao?.inscricao_fim && atual === 1 && <p className="site-rv m-0 mb-2 font-bold text-amber-200">Inscrições até {dataCurta(selecao.inscricao_fim)}</p>}
            <h2 id="selecao-t" className="site-rv m-0 mb-3 font-montserrat text-[30px] font-black leading-tight sm:text-4xl md:text-[44px]" style={atraso(1)}>{titulo}</h2>
            <p className="site-rv m-0 text-base leading-relaxed text-green-100 sm:text-[17px]" style={atraso(2)}>Cada etapa é publicada aqui assim que a coordenação conclui no sistema de seleção.</p>
          </div>
          <span className="site-rv flex flex-wrap gap-3" style={atraso(3)}>
            {selecao?.edital_url && <a href={selecao.edital_url} target="_blank" rel="noopener noreferrer" className="rounded-full bg-amber-400 px-6 py-3.5 font-extrabold text-stone-900 no-underline shadow-lg transition hover:-translate-y-0.5 hover:bg-amber-300 sm:py-4">Ler o edital</a>}
            {publicado && <Link to={`${base}/selecao`} className="rounded-full border border-white/60 px-6 py-3.5 font-bold text-white no-underline transition hover:bg-white/10 sm:py-4">Ver o resultado</Link>}
          </span>
        </div>
        {selecao && (
          <ol className="m-0 grid list-none gap-0 p-0 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-4">
            {etapas.map(([nome, detalhe], k) => {
              const n = k + 1;
              const agora = n === atual;
              const feito = n < atual;
              return (
                <li key={nome} aria-current={agora ? "step" : undefined} style={atraso(k)}
                  className={`site-rv relative flex items-center gap-4 py-3 pl-1 sm:block sm:rounded-[20px] sm:p-5 ${agora ? "sm:bg-white sm:text-[#0f172a]" : "sm:border sm:border-white/25 sm:bg-white/10"}`}>
                  {k < etapas.length - 1 && <span aria-hidden="true" className="absolute left-[21px] top-[46px] h-[calc(100%-26px)] w-0.5 bg-white/25 sm:hidden" />}
                  <span className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-extrabold sm:h-8 sm:w-8 ${agora ? "bg-amber-400 text-stone-900 sm:bg-green-700 sm:text-white" : feito ? "bg-white text-green-800" : "border-[1.5px] border-white"}`}>{n}</span>
                  <span className="flex flex-col">
                    <b className="sm:mt-2.5 sm:block">{nome}</b>
                    <span className={`text-sm ${agora ? "font-semibold text-amber-200 sm:text-green-800" : "text-green-100"}`}>{agora ? "Em andamento" : detalhe}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}

export function Contato({ config }) {
  const c = config.contato;
  const itens = [
    [FaMapMarkerAlt, "Endereço", <span key="e" className={`leading-relaxed ${TEXTO}`}>{c.endereco}</span>],
    [FaEnvelope, "E-mail", <a key="m" href={`mailto:${c.email}`} className="break-all text-green-700 underline dark:text-green-400">{c.email}</a>],
    [FaClock, "Secretaria", <span key="s" className={TEXTO}>{[c.atendimento, c.telefone].filter(Boolean).join(" · ") || "Atendimento presencial na escola"}</span>],
  ];
  return (
    <section id="contato" aria-labelledby="contato-t" className={`${CONTAINER} ${SECAO}`}>
      <div className="flex flex-wrap items-stretch gap-8 sm:gap-12">
        <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-5 sm:gap-6">
          <div><p className="site-rv m-0 mb-2 font-bold text-green-700 dark:text-green-400">Contato</p><h2 id="contato-t" className={`site-rv ${TITULO} md:text-[44px]`} style={atraso(1)}>Fale com a escola.</h2></div>
          {itens.map(([Icone, rotulo, valor], k) => (
            <div key={rotulo} className="site-rv flex gap-4" style={atraso(k + 2)}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400"><Icone aria-hidden="true" /></span>
              <span><b className="mb-1 block text-slate-900 dark:text-white">{rotulo}</b>{valor}</span>
            </div>
          ))}
          {c.instagram && (
            <a href={`https://instagram.com/${c.instagram.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" className="site-rv inline-flex items-center gap-2 self-start rounded-full bg-gradient-to-r from-fuchsia-600 to-orange-500 px-5 py-3 font-bold text-white no-underline shadow-lg transition hover:-translate-y-0.5" style={atraso(5)}>
              <FaInstagram aria-hidden="true" /> Siga {c.instagram}
            </a>
          )}
        </div>
        <div className="site-rv relative min-h-[280px] min-w-0 flex-[1.3_1_460px] overflow-hidden rounded-[24px] border border-slate-200 bg-slate-100 sm:min-h-[340px] sm:rounded-[28px] dark:border-slate-800 dark:bg-slate-900">
          <iframe title="Mapa com a localização da escola" src={mapaEmbed(config)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="absolute inset-0 h-full w-full border-0 dark:[filter:invert(.9)_hue-rotate(180deg)_brightness(.95)]" />
          <a href={mapaRota(config)} target="_blank" rel="noopener noreferrer" className="absolute bottom-4 left-1/2 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-3 font-bold text-[#0f172a] no-underline shadow-lg">
            <FaMapMarkerAlt aria-hidden="true" className="text-green-700" /> Como chegar
          </a>
        </div>
      </div>
    </section>
  );
}

export function Rodape({ config, prefixo = "" }) {
  const c = config.contato;
  return (
    <footer className="bg-[#0b1f15] text-slate-300 dark:bg-black/60">
      <div className={`${CONTAINER} grid grid-cols-2 gap-x-6 gap-y-8 pt-12 pb-8 sm:flex sm:flex-wrap sm:gap-10 sm:pt-16 sm:pb-10`}>
        <div className="col-span-2 flex min-w-0 flex-col gap-3.5 sm:flex-[1.4_1_280px]">
          <span className="flex items-center gap-3"><img src={config.brasao} alt="" className="h-12 w-12 object-contain sm:h-14 sm:w-14" /><b className="font-montserrat text-base leading-snug text-white sm:text-[17px]">{config.nome}</b></span>
          <span className="text-sm leading-relaxed">{c.enderecoCurto}<br />{c.email}</span>
          <span className="flex gap-2">
            {c.instagram && <a href={`https://instagram.com/${c.instagram.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" aria-label="Instagram da escola" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"><FaInstagram aria-hidden="true" /></a>}
          </span>
        </div>
        <RodapeColuna titulo="A escola" links={[[`${prefixo}#escola`, "Sobre a escola"], [`${prefixo}#cursos`, "Cursos técnicos"], [`${prefixo}#agenda`, "Agenda"], [`${prefixo}#contato`, "Contato"]]} />
        <RodapeColuna titulo="Acessos" links={[["/consultar-ocorrencias", "Portal do aluno"], ["/login", "Área da equipe"], [`${prefixo}#selecao`, "Seleção"]]} />
        <div className="col-span-2 min-w-0 sm:flex-[1_1_200px]"><b className="mb-3 block text-white">Atendimento</b>
          <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">{c.atendimento && <li>{c.atendimento}</li>}{c.telefone && <li>{c.telefone}</li>}<li>{c.email}</li></ul></div>
      </div>
      <div className={`${CONTAINER} flex flex-wrap items-center justify-between gap-4 border-t border-[#1c3a28] pt-5 pb-8 text-[13px] text-[#8aa596]`}>
        <span>Site e sistema escolar com LogView</span>
        <img src={selo} alt="Governo do Estado do Ceará, Secretaria da Educação" className="h-[40px] rounded-[10px] bg-white px-2 py-1" />
      </div>
    </footer>
  );
}

function RodapeColuna({ titulo, links }) {
  return (
    <div className="min-w-0 sm:flex-[1_1_160px]"><b className="mb-3 block text-white">{titulo}</b>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-sm">
        {links.map(([href, rotulo]) => <li key={rotulo}><LinkSite href={href} className="text-slate-300 no-underline transition hover:text-white">{rotulo}</LinkSite></li>)}
      </ul>
    </div>
  );
}
