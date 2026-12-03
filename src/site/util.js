import { supabasePublico } from "../utils/supabase";

export const CATEGORIAS_NOTICIA = [["noticia", "Notícia"], ["aviso", "Aviso"], ["evento", "Evento"], ["olimpiada", "Olimpíada"], ["projeto", "Projeto"]];

/** Âncora (#x), rota interna (/x, nunca //x) ou https:// — a mesma regra do banco. */
export function linkValido(link) {
  return typeof link === "string" && /^(#\S*|\/|\/[^/\s]\S*|https:\/\/\S+)$/.test(link);
}

/** Divide o texto em parágrafos separados por linha(s) em branco. */
export function paragrafos(texto) {
  return String(texto || "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

/** URL pública de uma imagem do bucket site-escola. */
export function urlImagem(path) {
  if (!path) return null;
  return supabasePublico.storage.from("site-escola").getPublicUrl(path).data.publicUrl;
}

/** Slides usados quando a escola não publicou nenhum destaque. */
export function slidesPadrao(config, selecao = null) {
  const ano = selecao?.ano_letivo;
  return [
    { id: "escola", chapeu: "Escola Estadual de Educação Profissional", titulo: config.nome.replace(/^EEEP /, ""),
      texto: config.apresentacao, botao_rotulo: "Conheça a escola", botao_link: "#escola", imagem: config.fachada, tema: "verde" },
    { id: "selecao", chapeu: selecao?.inscricao_fim ? `Inscrições até ${dataCurta(selecao.inscricao_fim)}` : "Seleção de novos alunos",
      titulo: ano ? `Seleção ${ano}` : "Quer estudar aqui?",
      texto: `${config.cursos.map((c) => c.nome).join(", ").replace(/, ([^,]*)$/, " e $1")}. Veja como funciona a seleção.`,
      botao_rotulo: "Ver a seleção", botao_link: "#selecao", imagem: null, tema: "dourado" },
    { id: "portal", chapeu: "Para alunos e responsáveis", titulo: "Portal do aluno",
      texto: "Ocorrências, horário da turma, frequência e avisos com a matrícula e a senha.",
      botao_rotulo: "Entrar no portal", botao_link: "/consultar-ocorrencias", imagem: null, tema: "escuro" },
  ];
}

/** "2026-12-03" → "03/12". */
export function dataCurta(iso) {
  const [, m, d] = String(iso).slice(0, 10).split("-");
  return d && m ? `${d}/${m}` : "";
}

export const mapaEmbed = (config) => `https://www.google.com/maps?q=${encodeURIComponent(config.contato.mapa)}&output=embed`;
export const mapaRota = (config) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(config.contato.mapa)}`;
