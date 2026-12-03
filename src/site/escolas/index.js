import zelia from "./zelia";

const ESCOLAS = { [zelia.slug]: zelia };
const PADRAO = zelia.slug;

/** Configuração da escola pelo slug da rota; sem slug, a escola padrão (Zélia). */
export function escolaPorSlug(slug) {
  return ESCOLAS[slug || PADRAO] || null;
}
