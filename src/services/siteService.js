// Conteúdo do site da escola editado em Gestão: slides do carrossel e notícias.
import { supabase } from "../utils/supabase";
import { reduzirImagem } from "../utils/imagem";

const conferir = ({ data, error }) => {
  if (error) throw error;
  return data;
};

const CAMPOS_DESTAQUE = "id, escola_id, chapeu, titulo, texto, botao_rotulo, botao_link, imagem_path, tema, ordem, publicado, inicio_em, fim_em, created_at";
const CAMPOS_NOTICIA = "id, escola_id, titulo, resumo, corpo, categoria, imagem_path, destaque, publicado, publicado_em, autor_nome, created_at";
const limpo = (v) => (typeof v === "string" ? v.trim() || null : v ?? null);

export async function listarDestaques(escolaId) {
  return conferir(await supabase.from("site_destaques").select(CAMPOS_DESTAQUE).eq("escola_id", escolaId)
    .order("ordem").order("created_at")) || [];
}

export async function salvarDestaque(d) {
  const dados = {
    escola_id: d.escola_id, chapeu: limpo(d.chapeu), titulo: d.titulo.trim(), texto: limpo(d.texto),
    botao_rotulo: limpo(d.botao_rotulo), botao_link: limpo(d.botao_link), imagem_path: d.imagem_path || null,
    tema: d.tema || "verde", ordem: Number(d.ordem) || 0, publicado: Boolean(d.publicado),
    inicio_em: d.inicio_em || null, fim_em: d.fim_em || null,
  };
  const consulta = d.id
    ? supabase.from("site_destaques").update(dados).eq("id", d.id)
    : supabase.from("site_destaques").insert(dados);
  return conferir(await consulta.select(CAMPOS_DESTAQUE).single());
}

export async function excluirDestaque(id) {
  conferir(await supabase.from("site_destaques").delete().eq("id", id));
}

/** Grava a nova ordem de uma lista já reordenada. */
export async function moverDestaque(lista) {
  await Promise.all(lista.map((d, i) => (d.ordem === i ? null : supabase.from("site_destaques").update({ ordem: i }).eq("id", d.id).then(conferir))));
}

export async function listarNoticias(escolaId) {
  return conferir(await supabase.from("site_noticias").select(CAMPOS_NOTICIA).eq("escola_id", escolaId)
    .order("publicado_em", { ascending: false }).limit(200)) || [];
}

export async function salvarNoticia(n) {
  const dados = {
    escola_id: n.escola_id, titulo: n.titulo.trim(), resumo: limpo(n.resumo), corpo: limpo(n.corpo),
    categoria: n.categoria || "noticia", imagem_path: n.imagem_path || null, destaque: Boolean(n.destaque),
    publicado: Boolean(n.publicado), autor_nome: limpo(n.autor_nome),
    ...(n.publicado_em ? { publicado_em: n.publicado_em } : {}),
  };
  const consulta = n.id
    ? supabase.from("site_noticias").update(dados).eq("id", n.id)
    : supabase.from("site_noticias").insert(dados);
  return conferir(await consulta.select(CAMPOS_NOTICIA).single());
}

export async function excluirNoticia(id) {
  conferir(await supabase.from("site_noticias").delete().eq("id", id));
}

/** Reduz a foto e envia para site-escola/<escola>/<uuid>.webp. Devolve o caminho. */
export async function enviarImagem(escolaId, arquivo) {
  const blob = await reduzirImagem(arquivo);
  const caminho = `${escolaId}/${crypto.randomUUID()}.webp`;
  conferir(await supabase.storage.from("site-escola").upload(caminho, blob, { contentType: "image/webp", cacheControl: "31536000" }));
  return caminho;
}
