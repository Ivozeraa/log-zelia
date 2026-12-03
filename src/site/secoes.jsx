import { useState } from "react";
import { Link } from "react-router-dom";
import { FaBars, FaBolt, FaBrain, FaChevronDown, FaClock, FaDesktop, FaEnvelope, FaGraduationCap, FaMapMarkerAlt, FaPlus, FaStar, FaStore, FaTimes, FaUsers } from "react-icons/fa";
import selo from "../assets/images/logoSeducCE.png";
import { LinkSite } from "./LinkSite";
import { dataCurta, mapaEmbed, mapaRota, urlImagem } from "./util";

const CONTAINER = "mx-auto w-full max-w-[1240px] px-6";
const TITULO = "m-0 font-montserrat text-3xl font-black text-slate-900 md:text-[40px]";
const ICONES_CURSO = { loja: FaStore, raio: FaBolt, cruz: FaPlus, ia: FaBrain };
const CATEGORIAS = { aviso: ["Aviso", "bg-red-100 text-red-800"], noticia: ["Notícia", "bg-green-100 text-green-800"], evento: ["Eventos", "bg-blue-100 text-blue-800"], olimpiada: ["Olimpíada", "bg-amber-100 text-amber-800"], projeto: ["Projeto", "bg-violet-100 text-violet-800"] };
const MESES = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];

const LINKS = [["#escola", "A escola"], ["#cursos", "Cursos"], ["#noticias", "Notícias"], ["#agenda", "Agenda"], ["#selecao", "Seleção"], ["#contato", "Contato"]];

export function Cabecalho({ config, prefixo = "" }) {
  const [aberto, setAberto] = useState(false);
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className={`${CONTAINER} flex flex-wrap items-center gap-3 py-3 md:gap-6`}>
        <a href={prefixo || "#inicio"} className="flex min-w-0 items-center gap-3 text-slate-900 no-underline">
          <img src={config.brasao} alt={`Brasão da ${config.nome}`} width="48" height="48" className="h-12 w-12 object-contain" />
          <span className="leading-tight"><b className="block font-montserrat text-[15px]">{config.nomeCurto}</b><span className="text-xs text-slate-600">{config.cidade}</span></span>
        </a>
        <nav aria-label="Principal" className="hidden flex-1 justify-center gap-5 text-sm font-semibold lg:flex">
          {LINKS.map(([href, rotulo]) => <a key={href} href={`${prefixo}${href}`} className="text-slate-700 no-underline hover:text-green-700">{rotulo}</a>)}
        </nav>
        <span className="ml-auto flex gap-2 lg:ml-0">
          <Link to="/consultar-ocorrencias" className="hidden rounded-full border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-900 no-underline sm:inline-block">Portal do aluno</Link>
          <Link to="/login" className="hidden rounded-full bg-green-700 px-4 py-2.5 text-sm font-bold text-white no-underline hover:bg-green-800 sm:inline-block">Área da equipe</Link>
          <button type="button" aria-label={aberto ? "Fechar menu" : "Abrir menu"} aria-expanded={aberto} onClick={() => setAberto((a) => !a)}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-900 lg:hidden">{aberto ? <FaTimes /> : <FaBars />}</button>
        </span>
        {aberto && (
          <nav aria-label="Menu" className="flex w-full flex-col border-t border-slate-100 pt-2 lg:hidden">
            {LINKS.map(([href, rotulo]) => <a key={href} href={`${prefixo}${href}`} onClick={() => setAberto(false)} className="rounded-lg px-2 py-3 font-semibold text-slate-800 no-underline">{rotulo}</a>)}
            <Link to="/consultar-ocorrencias" className="rounded-lg px-2 py-3 font-semibold text-green-700 no-underline sm:hidden">Portal do aluno</Link>
            <Link to="/login" className="rounded-lg px-2 py-3 font-semibold text-green-700 no-underline sm:hidden">Área da equipe</Link>
          </nav>
        )}
      </div>
    </header>
  );
}

function CartaoAcesso({ to, href, Icone, titulo, texto, acao, destaque }) {
  const classe = `site-card flex items-start gap-4 rounded-[22px] border p-5 text-slate-900 no-underline shadow-[0_18px_40px_-28px_rgba(15,23,42,.5)] ${destaque ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-white"}`;
  const conteudo = (
    <>
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl ${destaque ? "bg-amber-400 text-stone-900" : "bg-green-100 text-green-700"}`}><Icone aria-hidden="true" /></span>
      <span className="flex flex-col gap-1"><b className="text-[17px]">{titulo}</b><span className="text-sm leading-snug text-slate-600">{texto}</span>
        <span className={`mt-1 text-sm font-bold ${destaque ? "text-amber-800" : "text-green-700"}`}>{acao} <span className="site-vai" aria-hidden="true">›</span></span></span>
    </>
  );
  return to ? <Link to={to} className={classe}>{conteudo}</Link> : <a href={href} className={classe}>{conteudo}</a>;
}

export function AcessoRapido() {
  return (
    <section aria-label="Acesso rápido" className={`${CONTAINER} relative z-[3] -mt-16`}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CartaoAcesso to="/consultar-ocorrencias" Icone={FaGraduationCap} titulo="Sou aluno" texto="Ocorrências, horário, frequência e avisos" acao="Abrir o portal" />
        <CartaoAcesso to="/consultar-ocorrencias" Icone={FaUsers} titulo="Sou responsável" texto="Acompanhe o aluno com a matrícula e a senha" acao="Acompanhar" />
        <CartaoAcesso to="/login" Icone={FaDesktop} titulo="Sou da equipe" texto="Ocorrências, horários e relatórios" acao="Entrar no LogView" />
        <CartaoAcesso href="#selecao" Icone={FaStar} titulo="Quero estudar aqui" texto="Edital, vagas e resultado" acao="Ver a seleção" destaque />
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
    <section id="escola" className={`${CONTAINER} flex flex-wrap items-center gap-14 py-24`}>
      <div className="site-rv relative min-w-0 flex-[1_1_420px]">
        <img src={config.fachadaMenor} srcSet={`${config.fachadaMenor} 900w, ${config.fachada} 1600w`} sizes="(min-width: 1024px) 560px, 100vw"
          alt={`Fachada da ${config.nome}`} loading="lazy" className="h-[320px] w-full rounded-[28px] object-cover md:h-[420px]" />
        <div className="absolute -bottom-6 right-2 rounded-[22px] bg-green-700 px-6 py-5 text-white shadow-xl">
          <b className="block font-montserrat text-4xl leading-none">{anos} anos</b><span className="text-sm text-green-100">formando técnicos em {config.cidade.split(",")[0]}</span>
        </div>
      </div>
      <div className="site-rv flex min-w-0 flex-[1_1_440px] flex-col gap-4">
        <p className="m-0 font-bold text-green-700">Sobre a escola</p>
        <h2 className={TITULO}>Ensino médio e profissão no mesmo caminho.</h2>
        {config.historia.map((p) => <p key={p} className="m-0 text-[17px] leading-relaxed text-slate-600">{p}</p>)}
        <dl className="mt-2 grid grid-cols-2 gap-3">
          {itens.map(([valor, rotulo]) => (
            <div key={rotulo} className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
              <dd className="m-0 font-montserrat text-3xl font-black text-green-700">{valor}</dd><dt className="text-sm text-slate-600">{rotulo}</dt>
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
    <section id="cursos" className="border-y border-slate-200 bg-white">
      <div className={`${CONTAINER} py-20`}>
        <div className="site-rv mb-8 flex flex-wrap items-end justify-between gap-4"><h2 className={TITULO}>Cursos técnicos</h2>
          <p className="m-0 max-w-md leading-relaxed text-slate-600">Três anos em tempo integral, com aulas práticas em laboratório. {config.estagio}</p></div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {config.cursos.map((c) => {
            const Icone = ICONES_CURSO[c.icone] || FaGraduationCap;
            const qtd = vagasDe(c.nome);
            return (
              <article key={c.nome} className="site-card site-rv flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white">
                <div className="flex h-20 items-end justify-between p-5 text-3xl text-white sm:h-32 sm:text-4xl" style={{ background: `linear-gradient(135deg,${c.cor},${c.corClara})` }}>
                  <Icone aria-hidden="true" />
                  {c.novo && <span className="rounded-full bg-white px-2.5 py-1 font-inter text-xs font-extrabold text-slate-900">Novo</span>}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <h3 className="m-0 font-montserrat text-xl font-extrabold text-slate-900">{c.nome}</h3>
                  <p className="m-0 text-sm leading-relaxed text-slate-600">{c.descricao}</p>
                  {qtd > 0 && <span className="self-start rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">{qtd} vagas</span>}
                  {c.disciplinas?.length > 0 && (
                    <details className="group mt-auto border-t border-slate-100 pt-3">
                      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-green-700 [&::-webkit-details-marker]:hidden">
                        Disciplinas técnicas <FaChevronDown aria-hidden="true" className="transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="mt-3 flex flex-col gap-3">
                        {c.disciplinas.map((g) => (
                          <div key={g.titulo}>
                            <p className="m-0 mb-1 text-xs font-bold text-slate-500">{g.titulo}</p>
                            <ul className="m-0 list-disc pl-4 text-sm leading-relaxed text-slate-700">{g.itens.map((d) => <li key={d}>{d}</li>)}</ul>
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
    <section id="noticias" aria-labelledby="noticias-t" className={`${CONTAINER} pt-20 pb-12`}>
      <div className="site-rv mb-7 flex items-end justify-between gap-4"><h2 id="noticias-t" className={TITULO}>Avisos e notícias</h2><Link to={`${base}/noticias`} className="whitespace-nowrap font-bold text-green-700">Ver todas</Link></div>
      <div className="flex flex-wrap gap-5">
        <Link to={`${base}/noticias/${principal.id}`} className="site-card site-rv relative flex min-h-[380px] min-w-0 flex-[3_1_520px] items-end overflow-hidden rounded-[26px] border border-slate-200 bg-slate-300 bg-cover bg-center no-underline md:min-h-[420px]"
          style={{ backgroundImage: `linear-gradient(180deg,rgba(15,23,42,0) 35%,rgba(15,23,42,.88)),${imagem ? `url(${imagem})` : "repeating-linear-gradient(45deg,#cbd5e1 0 20px,#d5dde7 20px 40px)"}` }}>
          <div className="flex flex-col gap-2 p-7 text-white">
            <span className={`self-start rounded-full px-3 py-1 text-xs font-extrabold ${etiqueta(principal.categoria)[1]}`}>{etiqueta(principal.categoria)[0]}</span>
            <h3 className="m-0 font-montserrat text-2xl font-extrabold leading-tight md:text-[28px]">{principal.titulo}</h3>
            <span className="text-sm text-slate-200">{principal.autor_nome ? `${principal.autor_nome}, ` : ""}{data(principal.publicado_em)}</span>
          </div>
        </Link>
        {outras.length > 0 && (
          <div className="flex min-w-0 flex-[2_1_340px] flex-col gap-3.5">
            {outras.map((n) => {
              const img = urlImagem(n.imagem_path);
              return (
                <Link key={n.id} to={`${base}/noticias/${n.id}`} className="site-card site-rv flex items-center gap-4 rounded-[20px] border border-slate-200 bg-white p-4 text-slate-900 no-underline">
                  <span className="h-24 w-24 shrink-0 rounded-2xl bg-green-50 bg-cover bg-center" style={img ? { backgroundImage: `url(${img})` } : undefined} />
                  <span className="flex flex-col gap-1"><span className={`self-start rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${etiqueta(n.categoria)[1]}`}>{etiqueta(n.categoria)[0]}</span>
                    <b>{n.titulo}</b><span className="text-[13px] text-slate-500">{data(n.publicado_em)}</span></span>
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
  const cores = ["bg-green-700 text-white", "bg-slate-900 text-white", "bg-amber-500 text-stone-900", "bg-red-600 text-white"];
  return (
    <section id="agenda" aria-labelledby="agenda-t" className={`${CONTAINER} pt-6 pb-20`}>
      <div className="site-rv rounded-[28px] border border-slate-200 bg-white p-6 md:p-8">
        <h2 id="agenda-t" className="m-0 mb-6 font-montserrat text-2xl font-black text-slate-900 md:text-3xl">Agenda da escola</h2>
        <ol className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {agenda.map((a, k) => {
            const [, m, d] = a.data.split("-");
            return (
              <li key={`${a.data}-${a.nome}`} className="flex items-center gap-4 rounded-[20px] bg-slate-50 p-4">
                <span className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl font-montserrat ${cores[k % cores.length]}`}><b className="text-[22px] leading-none">{d}</b><span className="text-[11px]">{MESES[Number(m) - 1]}</span></span>
                <b className="text-slate-900">{a.nome}</b>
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
    <section id="selecao" aria-labelledby="selecao-t" className="bg-gradient-to-r from-green-900 to-green-700 text-white">
      <div className={`${CONTAINER} flex flex-col gap-9 py-20`}>
        <div className="site-rv flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-[620px]">
            {selecao?.inscricao_fim && atual === 1 && <p className="m-0 mb-2 font-bold text-amber-200">Inscrições até {dataCurta(selecao.inscricao_fim)}</p>}
            <h2 id="selecao-t" className="m-0 mb-3 font-montserrat text-3xl font-black leading-tight md:text-[44px]">{titulo}</h2>
            <p className="m-0 text-[17px] leading-relaxed text-green-100">Cada etapa é publicada aqui assim que a coordenação conclui no sistema de seleção.</p>
          </div>
          <span className="flex flex-wrap gap-3">
            {selecao?.edital_url && <a href={selecao.edital_url} target="_blank" rel="noopener noreferrer" className="rounded-full bg-amber-400 px-6 py-4 font-extrabold text-stone-900 no-underline">Ler o edital</a>}
            {publicado && <Link to={`${base}/selecao`} className="rounded-full border border-white/60 px-6 py-4 font-bold text-white no-underline">Ver o resultado</Link>}
          </span>
        </div>
        {selecao && (
          <ol className="site-rv m-0 grid list-none gap-3.5 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {etapas.map(([nome, detalhe], k) => {
              const n = k + 1;
              const agora = n === atual;
              return (
                <li key={nome} aria-current={agora ? "step" : undefined} className={`rounded-[20px] p-5 ${agora ? "bg-white text-slate-900" : "border border-white/25 bg-white/10"}`}>
                  <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full font-extrabold ${agora ? "bg-green-700 text-white" : "border-[1.5px] border-white"}`}>{n}</span>
                  <b className="mt-2.5 block">{nome}</b>
                  <span className={`text-sm ${agora ? "font-semibold text-green-800" : "text-green-100"}`}>{agora ? "Em andamento" : detalhe}</span>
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
    [FaMapMarkerAlt, "Endereço", <span key="e" className="leading-relaxed text-slate-600">{c.endereco}</span>],
    [FaEnvelope, "E-mail", <a key="m" href={`mailto:${c.email}`} className="break-all text-green-700 underline">{c.email}</a>],
    [FaClock, "Secretaria", <span key="s" className="text-slate-600">{[c.atendimento, c.telefone].filter(Boolean).join(" · ") || "Atendimento presencial na escola"}</span>],
  ];
  return (
    <section id="contato" aria-labelledby="contato-t" className={`${CONTAINER} py-24`}>
      <div className="flex flex-wrap items-stretch gap-12">
        <div className="site-rv flex min-w-0 flex-[1_1_380px] flex-col gap-6">
          <div><p className="m-0 mb-2 font-bold text-green-700">Contato</p><h2 id="contato-t" className="m-0 font-montserrat text-4xl font-black leading-tight text-slate-900 md:text-[44px]">Fale com a escola.</h2></div>
          {itens.map(([Icone, rotulo, valor]) => (
            <div key={rotulo} className="flex gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-green-100 text-green-700"><Icone aria-hidden="true" /></span>
              <span><b className="mb-1 block text-slate-900">{rotulo}</b>{valor}</span>
            </div>
          ))}
        </div>
        <div className="site-rv relative min-h-[340px] min-w-0 flex-[1.3_1_460px] overflow-hidden rounded-[28px] border border-slate-200 bg-slate-100">
          <iframe title="Mapa com a localização da escola" src={mapaEmbed(config)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="absolute inset-0 h-full w-full border-0" />
          <a href={mapaRota(config)} target="_blank" rel="noopener noreferrer" className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-slate-300 bg-white px-5 py-3 font-bold text-slate-900 no-underline shadow-lg">Como chegar</a>
        </div>
      </div>
    </section>
  );
}

export function Rodape({ config, prefixo = "" }) {
  const c = config.contato;
  return (
    <footer className="bg-[#0b1f15] text-slate-300">
      <div className={`${CONTAINER} flex flex-wrap gap-10 pt-16 pb-10`}>
        <div className="flex min-w-0 flex-[1.4_1_280px] flex-col gap-3.5">
          <span className="flex items-center gap-3"><img src={config.brasao} alt="" className="h-14 w-14 object-contain" /><b className="font-montserrat text-[17px] leading-snug text-white">{config.nome}</b></span>
          <span className="text-sm leading-relaxed">{c.enderecoCurto}<br />{c.email}</span>
        </div>
        <RodapeColuna titulo="A escola" links={[[`${prefixo}#escola`, "Sobre a escola"], [`${prefixo}#cursos`, "Cursos técnicos"], [`${prefixo}#agenda`, "Agenda"], [`${prefixo}#contato`, "Contato"]]} />
        <RodapeColuna titulo="Acessos" links={[["/consultar-ocorrencias", "Portal do aluno"], ["/login", "Área da equipe"], [`${prefixo}#selecao`, "Seleção"]]} />
        <div className="min-w-0 flex-[1_1_200px]"><b className="mb-3.5 block text-white">Fale com a escola</b>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-sm"><li>{c.email}</li>{c.telefone && <li>{c.telefone}</li>}{c.atendimento && <li>{c.atendimento}</li>}
            {c.instagram && <li><a href={`https://instagram.com/${c.instagram.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" className="text-green-300">{c.instagram}</a></li>}</ul></div>
      </div>
      <div className={`${CONTAINER} flex flex-wrap items-center justify-between gap-4 border-t border-[#1c3a28] pt-5 pb-8 text-[13px] text-[#8aa596]`}>
        <span>Site e sistema escolar com LogView</span>
        <img src={selo} alt="Governo do Estado do Ceará, Secretaria da Educação" className="h-[42px] rounded-[10px] bg-white px-2 py-1" />
      </div>
    </footer>
  );
}

function RodapeColuna({ titulo, links }) {
  return (
    <div className="min-w-0 flex-[1_1_160px]"><b className="mb-3.5 block text-white">{titulo}</b>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-sm">
        {links.map(([href, rotulo]) => <li key={rotulo}><LinkSite href={href} className="text-slate-300 no-underline hover:text-white">{rotulo}</LinkSite></li>)}
      </ul>
    </div>
  );
}
