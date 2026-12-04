import { useEffect, useMemo, useRef } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import "./site.css";
import { escolaPorSlug } from "./escolas";
import { useRpcPublica } from "./useRpcPublica";
import { slidesPadrao, urlImagem } from "./util";
import { Carrossel } from "./Carrossel";
import { useRevelar } from "./animacao";
import { AcessoRapido, Agenda, Cabecalho, Contato, Cursos, Noticias, Rodape, Selecao, SobreEscola } from "./secoes";

export function SiteEmConstrucao() {
  return (
    <main className="site-raiz flex min-h-screen flex-col items-center justify-center gap-5 bg-slate-50 p-6 text-center font-inter text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <h1 className="m-0 font-montserrat text-3xl font-black">Site em construção</h1>
      <p className="m-0 max-w-md text-slate-600 dark:text-slate-300">O site desta escola ainda não foi publicado. O portal do aluno e a área da equipe já funcionam.</p>
      <span className="flex gap-3"><Link to="/consultar-ocorrencias" className="rounded-full border border-slate-300 px-5 py-3 font-bold text-slate-900 dark:border-slate-700 dark:text-white">Portal do aluno</Link>
        <Link to="/login" className="rounded-full bg-green-700 px-5 py-3 font-bold text-white">Área da equipe</Link></span>
    </main>
  );
}

export function SiteEscola() {
  const { slug } = useParams();
  const config = escolaPorSlug(slug);
  const { dados } = useRpcPublica("site_publico", { p_escola_id: config?.escolaId }, Boolean(config));
  const base = slug ? `/escola/${slug}` : "";
  const { hash } = useLocation();
  const raiz = useRef(null);
  useRevelar(raiz, [dados]);

  // Vindo de outra página do site com #secao: rola até a seção depois de montar.
  useEffect(() => {
    if (!hash) return;
    const alvo = document.getElementById(decodeURIComponent(hash.slice(1)));
    alvo?.scrollIntoView();
  }, [hash, dados]);

  useEffect(() => { if (config) document.title = config.nome; }, [config]);

  const slides = useMemo(() => {
    if (!config) return [];
    if (dados?.destaques?.length) return dados.destaques.map((d) => ({ ...d, imagem: urlImagem(d.imagem_path) }));
    return slidesPadrao(config, dados?.selecao);
  }, [config, dados]);

  if (!config) return <SiteEmConstrucao />;

  return (
    <div ref={raiz} className="site-raiz min-h-screen bg-[#f6f8f7] font-inter text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <a href="#escola" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3 dark:focus:bg-slate-900">Pular para o conteúdo</a>
      <Cabecalho config={config} />
      <main>
        <h1 className="sr-only">{config.nome}</h1>
        <Carrossel slides={slides} />
        <AcessoRapido />
        <SobreEscola config={config} numeros={dados?.numeros} />
        <Cursos config={config} vagas={dados?.selecao?.vagas} base={base} />
        <Noticias noticias={dados?.noticias} base={base} />
        <Agenda agenda={dados?.agenda} />
        <Selecao selecao={dados?.selecao} base={base} />
        <Contato config={config} />
      </main>
      <Rodape config={config} />
    </div>
  );
}
