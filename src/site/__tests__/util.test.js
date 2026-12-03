import { describe, expect, it, vi } from "vitest";

vi.mock("../../utils/supabase", () => ({
  supabasePublico: { storage: { from: () => ({ getPublicUrl: (p) => ({ data: { publicUrl: `https://cdn/site-escola/${p}` } }) }) } },
}));

import { linkValido, paragrafos, slidesPadrao, urlImagem } from "../util";
import zelia from "../escolas/zelia";

describe("linkValido", () => {
  it.each(["#selecao", "/login", "/", "https://x.gov.br/a.pdf"])("aceita %s", (link) => {
    expect(linkValido(link)).toBe(true);
  });
  it.each(["javascript:alert(1)", "//x.com", "http://x.com", "", "https://a b", null])("recusa %s", (link) => {
    expect(linkValido(link)).toBe(false);
  });
});

describe("paragrafos", () => {
  it("divide por linha em branco e ignora vazios", () => {
    expect(paragrafos("a\n\nb\n\n\nc")).toEqual(["a", "b", "c"]);
    expect(paragrafos("linha 1\nlinha 2")).toEqual(["linha 1\nlinha 2"]);
    expect(paragrafos(null)).toEqual([]);
  });
});

describe("slidesPadrao", () => {
  it("monta escola, seleção e portal", () => {
    const slides = slidesPadrao(zelia);
    expect(slides).toHaveLength(3);
    expect(slides[0].botao_link).toBe("#escola");
    expect(slides[2].botao_link).toBe("/consultar-ocorrencias");
  });
});

describe("urlImagem", () => {
  it("monta a URL pública só quando há caminho", () => {
    expect(urlImagem("e/1.webp")).toBe("https://cdn/site-escola/e/1.webp");
    expect(urlImagem(null)).toBeNull();
  });
});
