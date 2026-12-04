import { useEffect } from "react";
import { useParams } from "react-router-dom";
import "./site.css";
import { escolaPorSlug } from "./escolas";
import { Cabecalho, Rodape } from "./secoes";
import { SiteEmConstrucao } from "./SiteEscola";

/** Moldura das páginas internas do site (notícias, resultado). children(config, base) */
export function PaginaSite({ titulo, children }) {
  const { slug } = useParams();
  const config = escolaPorSlug(slug);
  const base = slug ? `/escola/${slug}` : "";
  useEffect(() => { if (config) document.title = `${titulo} | ${config.nome}`; }, [config, titulo]);
  if (!config) return <SiteEmConstrucao />;
  return (
    <div className="site-raiz flex min-h-screen flex-col bg-[#f6f8f7] dark:bg-slate-950 font-inter text-slate-900 dark:text-white">
      <Cabecalho config={config} prefixo={`${base}/`} />
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-6 py-12 md:py-16">{children(config, base)}</main>
      <Rodape config={config} prefixo={`${base}/`} />
    </div>
  );
}
