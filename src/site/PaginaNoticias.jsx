import { useState } from "react";
import { Link } from "react-router-dom";
import { PaginaSite } from "./PaginaSite";
import { useRpcPublica } from "./useRpcPublica";
import { CATEGORIAS_NOTICIA, urlImagem } from "./util";

const NOMES = Object.fromEntries(CATEGORIAS_NOTICIA);
const POR_PAGINA = 12;

function Lista({ config, base }) {
  const [pagina, setPagina] = useState(1);
  const { dados, carregando, erro } = useRpcPublica("site_noticias", { p_escola_id: config.escolaId, p_pagina: pagina });
  const itens = dados?.itens || [];
  const paginas = Math.max(1, Math.ceil((dados?.total || 0) / POR_PAGINA));
  return (
    <>
      <h1 className="m-0 mb-8 font-montserrat text-3xl font-black md:text-[44px]">Avisos e notícias</h1>
      {carregando ? <p className="text-slate-500 dark:text-slate-400">Carregando...</p>
        : erro ? <p className="text-slate-600 dark:text-slate-300">Não foi possível carregar as notícias agora. Tente de novo em instantes.</p>
        : !itens.length ? <p className="text-slate-600 dark:text-slate-300">Ainda não há notícias publicadas.</p>
        : (
          <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {itens.map((n) => {
              const img = urlImagem(n.imagem_path);
              return (
                <li key={n.id}>
                  <Link to={`${base}/noticias/${n.id}`} className="site-card flex h-full flex-col overflow-hidden rounded-[22px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white no-underline">
                    <span className="h-44 bg-green-50 bg-cover bg-center" style={img ? { backgroundImage: `url(${img})` } : undefined} />
                    <span className="flex flex-col gap-2 p-5">
                      <span className="text-xs font-bold text-green-700 dark:text-green-400">{NOMES[n.categoria] || "Notícia"} · {new Date(n.publicado_em).toLocaleDateString("pt-BR")}</span>
                      <b className="font-montserrat text-lg leading-snug">{n.titulo}</b>
                      {n.resumo && <span className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{n.resumo}</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      {paginas > 1 && (
        <nav aria-label="Páginas" className="mt-8 flex items-center justify-center gap-3">
          <button type="button" disabled={pagina === 1} onClick={() => setPagina((p) => p - 1)} className="rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 font-semibold disabled:opacity-40">Anteriores</button>
          <span className="text-sm text-slate-600 dark:text-slate-300">Página {pagina} de {paginas}</span>
          <button type="button" disabled={pagina === paginas} onClick={() => setPagina((p) => p + 1)} className="rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 font-semibold disabled:opacity-40">Próximas</button>
        </nav>
      )}
    </>
  );
}

export function PaginaNoticias() {
  return <PaginaSite titulo="Notícias">{(config, base) => <Lista config={config} base={base} />}</PaginaSite>;
}
