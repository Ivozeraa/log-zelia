import { describe, it, expect, vi } from "vitest";
vi.mock("../../supabase", () => ({ supabase: {} }));
import { normalizarSnapshot } from "../../../services/selecaoService";
import { clarearFundo, areaVisivel } from "../assinaturaImagem";

describe("versão salva", () => {
  it("volta com resumo e regras dentro do resultado (como a prévia)", () => {
    const s = normalizarSnapshot({ id: "v1", versao: 1, resumo: { concorrentes: 10, aprovados: 4 }, regras: { x: 1 }, motor_versao: "m", gerada_em: "2026-12-01", resultado: { cursos: [{ curso_id: "c" }], candidatos: {}, empates: [] } });
    expect(s.resultado.resumo.concorrentes).toBe(10);
    expect(s.resultado.regras).toEqual({ x: 1 });
    expect(s.resultado.cursos).toHaveLength(1);
  });
  it("versão incompleta não quebra a tela", () => {
    const s = normalizarSnapshot({ id: "v0", resumo: null, resultado: {} });
    expect(s.resultado).toMatchObject({ cursos: [], candidatos: {}, empates: [], resumo: {} });
  });
});

describe("imagem da assinatura", () => {
  it("fundo claro vira transparente, traço escuro fica", () => {
    const px = new Uint8ClampedArray([250, 250, 250, 255, 20, 20, 60, 255, 200, 200, 200, 255]);
    clarearFundo(px);
    expect(px[3]).toBe(0);
    expect(px[7]).toBe(255);
    expect(px[11]).toBeGreaterThan(0);
    expect(px[11]).toBeLessThan(255);
  });
  it("recorta as margens vazias (com folga) e detecta imagem sem traço", () => {
    const w = 40, h = 20, px = new Uint8ClampedArray(w * h * 4);
    const pinta = (x, y) => { px[(y * w + x) * 4 + 3] = 255; };
    pinta(10, 5); pinta(30, 12);
    expect(areaVisivel(px, w, h)).toEqual({ x: 4, y: 0, largura: 33, altura: 19 });
    expect(areaVisivel(new Uint8ClampedArray(w * h * 4), w, h)).toBeNull();
  });
});
