import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowDown, FaArrowUp, FaEdit, FaExternalLinkAlt, FaEye, FaEyeSlash, FaImage, FaNewspaper, FaPlus, FaTrash } from "react-icons/fa";

import { useAuth } from "../hooks/useAuth";
import { useSchool } from "../hooks/useSchool";
import { notify } from "../utils/notify";
import { Button } from "../components/ui/Button";
import { Selo, Vazio } from "../components/ui/Area";
import { CabecalhoGestao } from "../components/gestao/ui";
import { BOTAO_EXCLUIR } from "../components/gestao/regras";
import { ConfirmarExclusaoModal } from "../components/gestao/ConfirmarExclusaoModal";
import { ModalDestaque } from "../components/site/ModalDestaque";
import { ModalNoticia } from "../components/site/ModalNoticia";
import { CATEGORIAS_NOTICIA, urlImagem } from "../site/util";
import {
  enviarImagem, excluirDestaque, excluirNoticia, listarDestaques, listarNoticias, moverDestaque, salvarDestaque, salvarNoticia,
} from "../services/siteService";

const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const NOMES_CATEGORIA = Object.fromEntries(CATEGORIAS_NOTICIA);

function situacaoSlide(d) {
  if (!d.publicado) return ["Oculto", "cinza"];
  if (d.inicio_em && d.inicio_em > hoje()) return ["Agendado", "azul"];
  if (d.fim_em && d.fim_em < hoje()) return ["Encerrado", "cinza"];
  return ["No ar", "verde"];
}

function Miniatura({ caminho }) {
  const url = urlImagem(caminho);
  return (
    <span className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-green-50 text-green-700 dark:bg-green-950/40" aria-hidden="true">
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <FaImage />}
    </span>
  );
}

/** Aba "Site da escola" da Gestão: carrossel e notícias do site público. */
export const SiteEscolaGestao = () => {
  const { user } = useAuth();
  const { school } = useSchool();
  const escolaId = user?.escola_id || school?.id || "";

  const [destaques, setDestaques] = useState([]);
  const [noticias, setNoticias] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [janela, setJanela] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!escolaId) { setCarregando(false); return undefined; }
    let ativo = true;
    Promise.all([listarDestaques(escolaId), listarNoticias(escolaId)])
      .then(([d, n]) => { if (ativo) { setDestaques(d); setNoticias(n); } })
      .catch((e) => { console.error(e); notify.error("Não foi possível carregar o conteúdo do site."); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [escolaId]);

  const comFoto = async (dados, arquivo) => (arquivo ? { ...dados, imagem_path: await enviarImagem(escolaId, arquivo) } : dados);

  const salvar = async (tipo, dados, arquivo) => {
    setSalvando(true);
    try {
      const completo = await comFoto({ ...dados, escola_id: escolaId }, arquivo);
      if (tipo === "slide") {
        const salvo = await salvarDestaque(completo.id ? completo : { ...completo, ordem: destaques.length });
        setDestaques((l) => (l.some((d) => d.id === salvo.id) ? l.map((d) => (d.id === salvo.id ? salvo : d)) : [...l, salvo]));
      } else {
        const salvo = await salvarNoticia(completo);
        setNoticias((l) => [salvo, ...l.filter((n) => n.id !== salvo.id)].sort((a, b) => String(b.publicado_em).localeCompare(String(a.publicado_em))));
      }
      notify.success(tipo === "slide" ? "Slide salvo." : "Notícia salva.");
      setJanela(null);
    } catch (e) {
      console.error(e);
      notify.error(e.message?.startsWith("Escolha") || e.message?.startsWith("A foto") ? e.message : "Não foi possível salvar.");
    } finally { setSalvando(false); }
  };

  const alternarSlide = async (d) => {
    try {
      const salvo = await salvarDestaque({ ...d, publicado: !d.publicado });
      setDestaques((l) => l.map((x) => (x.id === d.id ? salvo : x)));
    } catch (e) { console.error(e); notify.error("Não foi possível alterar o slide."); }
  };

  const mover = async (indice, direcao) => {
    const lista = [...destaques];
    const alvo = indice + direcao;
    if (alvo < 0 || alvo >= lista.length) return;
    [lista[indice], lista[alvo]] = [lista[alvo], lista[indice]];
    const anterior = destaques;
    setDestaques(lista.map((d, i) => ({ ...d, ordem: i })));
    try { await moverDestaque(lista); } catch (e) { console.error(e); setDestaques(anterior); notify.error("Não foi possível mudar a ordem."); }
  };

  const excluir = async () => {
    setSalvando(true);
    try {
      if (janela.slide) { await excluirDestaque(janela.slide.id); setDestaques((l) => l.filter((d) => d.id !== janela.slide.id)); }
      else { await excluirNoticia(janela.noticia.id); setNoticias((l) => l.filter((n) => n.id !== janela.noticia.id)); }
      notify.success("Excluído.");
      setJanela(null);
    } catch (e) { console.error(e); notify.error("Não foi possível excluir."); } finally { setSalvando(false); }
  };

  if (!escolaId) return <div className="w-full"><CabecalhoGestao subtitulo="Carrossel e notícias do site da escola." /><Vazio titulo="Selecione uma escola" texto="Escolha a escola no topo da página para editar o site dela." /></div>;

  return (
    <div className="flex w-full min-w-0 flex-col gap-8 text-slate-900 dark:text-white">
      <CabecalhoGestao subtitulo="Carrossel e notícias do site público da escola."
        acoes={<Link to="/" target="_blank" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"><FaExternalLinkAlt aria-hidden="true" /> Ver o site</Link>} />

      <section className="flex flex-col gap-4" aria-labelledby="titulo-carrossel">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="titulo-carrossel" className="text-lg font-bold">Carrossel da página inicial</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">Sem slides publicados, o site mostra três slides automáticos (escola, seleção e portal).</p>
          </div>
          <Button onClick={() => setJanela({ tipo: "slide" })}><FaPlus /> Novo slide</Button>
        </div>
        {carregando ? <div className="rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500 dark:border-slate-800">Carregando...</div>
          : !destaques.length ? <Vazio titulo="Nenhum slide criado" texto="Ex.: abertura da seleção, um evento da escola, o resultado de uma olimpíada." />
          : (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
              {destaques.map((d, i) => {
                const [rotulo, tom] = situacaoSlide(d);
                return (
                  <li key={d.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Miniatura caminho={d.imagem_path} />
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-semibold">{d.titulo} <Selo tom={tom}>{rotulo}</Selo></p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">{d.chapeu || d.texto || "Sem texto"}{d.botao_link ? ` · botão para ${d.botao_link}` : ""}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-1">
                      <Button size="icon-sm" variant="ghost" onClick={() => mover(i, -1)} disabled={i === 0} aria-label={`Subir ${d.titulo}`}><FaArrowUp /></Button>
                      <Button size="icon-sm" variant="ghost" onClick={() => mover(i, 1)} disabled={i === destaques.length - 1} aria-label={`Descer ${d.titulo}`}><FaArrowDown /></Button>
                      <Button size="sm" variant="ghost" onClick={() => alternarSlide(d)} aria-label={`${d.publicado ? "Ocultar" : "Publicar"} ${d.titulo}`}>{d.publicado ? <><FaEyeSlash /> Ocultar</> : <><FaEye /> Publicar</>}</Button>
                      <Button size="sm" variant="ghost" onClick={() => setJanela({ tipo: "slide", slide: d })} aria-label={`Editar ${d.titulo}`}><FaEdit /> Editar</Button>
                      <Button size="icon-sm" variant="ghost" className={BOTAO_EXCLUIR} onClick={() => setJanela({ tipo: "excluir", slide: d })} aria-label={`Excluir ${d.titulo}`}><FaTrash /></Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="titulo-noticias">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="titulo-noticias" className="text-lg font-bold">Notícias</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">As quatro mais recentes aparecem na página inicial; todas ficam em “Ver todas”.</p>
          </div>
          <Button onClick={() => setJanela({ tipo: "noticia" })}><FaPlus /> Nova notícia</Button>
        </div>
        {!carregando && !noticias.length ? <Vazio titulo="Nenhuma notícia publicada" texto="Ex.: feira de ciências, medalhas, visitas técnicas, avisos para os pais." />
          : !carregando && (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
              {noticias.map((n) => (
                <li key={n.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {n.imagem_path ? <Miniatura caminho={n.imagem_path} /> : <span className="flex h-14 w-20 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-900" aria-hidden="true"><FaNewspaper /></span>}
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">{n.titulo} {!n.publicado && <Selo tom="cinza">Rascunho</Selo>}{n.destaque && <Selo tom="verde">Destaque</Selo>}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{NOMES_CATEGORIA[n.categoria] || "Notícia"} · {new Date(n.publicado_em).toLocaleDateString("pt-BR")}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setJanela({ tipo: "noticia", noticia: n })} aria-label={`Editar ${n.titulo}`}><FaEdit /> Editar</Button>
                    <Button size="icon-sm" variant="ghost" className={BOTAO_EXCLUIR} onClick={() => setJanela({ tipo: "excluir", noticia: n })} aria-label={`Excluir ${n.titulo}`}><FaTrash /></Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
      </section>

      {janela?.tipo === "slide" && <ModalDestaque key={janela.slide?.id || "novo"} inicial={janela.slide} salvando={salvando} onFechar={() => setJanela(null)} onSalvar={(d, f) => salvar("slide", d, f)} />}
      {janela?.tipo === "noticia" && <ModalNoticia key={janela.noticia?.id || "nova"} inicial={janela.noticia} autorPadrao="Coordenação" salvando={salvando} onFechar={() => setJanela(null)} onSalvar={(d, f) => salvar("noticia", d, f)} />}
      {janela?.tipo === "excluir" && (
        <ConfirmarExclusaoModal aberto titulo={janela.slide ? "Excluir slide" : "Excluir notícia"} rotuloBotao="Excluir" excluindo={salvando} onFechar={() => setJanela(null)} onConfirmar={excluir}>
          <p><strong>{(janela.slide || janela.noticia).titulo}</strong> sai do site da escola.</p>
        </ConfirmarExclusaoModal>
      )}
    </div>
  );
};
