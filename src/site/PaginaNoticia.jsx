import { Link, useParams } from "react-router-dom";
import { PaginaSite } from "./PaginaSite";
import { useRpcPublica } from "./useRpcPublica";
import { CATEGORIAS_NOTICIA, paragrafos, urlImagem } from "./util";

const NOMES = Object.fromEntries(CATEGORIAS_NOTICIA);

function Leitura({ config, base }) {
  const { id } = useParams();
  const { dados: n, carregando, erro } = useRpcPublica("site_noticia", { p_escola_id: config.escolaId, p_id: id });
  if (carregando) return <p className="text-slate-500 dark:text-slate-400">Carregando...</p>;
  if (!n) {
    return (
      <div className="flex flex-col items-start gap-4">
        <h1 className="m-0 font-montserrat text-3xl font-black">{erro ? "Não foi possível abrir a notícia" : "Notícia não encontrada"}</h1>
        <p className="m-0 text-slate-600 dark:text-slate-300">{erro ? "Tente de novo em instantes." : "Ela pode ter sido removida ou ainda não foi publicada."}</p>
        <Link to={`${base}/noticias`} className="font-bold text-green-700 dark:text-green-400">Ver todas as notícias</Link>
      </div>
    );
  }
  const img = urlImagem(n.imagem_path);
  return (
    <article className="mx-auto flex max-w-[760px] flex-col gap-5">
      <Link to={`${base}/noticias`} className="text-sm font-bold text-green-700 dark:text-green-400">Todas as notícias</Link>
      <p className="m-0 text-sm font-bold text-green-700 dark:text-green-400">{NOMES[n.categoria] || "Notícia"} · {new Date(n.publicado_em).toLocaleDateString("pt-BR")}{n.autor_nome ? ` · ${n.autor_nome}` : ""}</p>
      <h1 className="m-0 font-montserrat text-3xl font-black leading-tight md:text-[42px]">{n.titulo}</h1>
      {n.resumo && <p className="m-0 text-lg leading-relaxed text-slate-600 dark:text-slate-300">{n.resumo}</p>}
      {img && <img src={img} alt="" className="max-h-[480px] w-full rounded-[24px] object-cover" />}
      <div className="flex flex-col gap-4 text-[17px] leading-[1.75] text-slate-800 dark:text-slate-200">
        {paragrafos(n.corpo).map((p, i) => <p key={i} className="m-0 whitespace-pre-line">{p}</p>)}
      </div>
    </article>
  );
}

export function PaginaNoticia() {
  return <PaginaSite titulo="Notícia">{(config, base) => <Leitura config={config} base={base} />}</PaginaSite>;
}
