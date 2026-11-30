import { describe, expect, it } from "vitest";
import { calcularMedias, compararCandidatos, ordenarCandidatos, parseNota, notaValida, formatarMedia } from "../regras.js";

const notasCheias = (valor) =>
  Object.fromEntries(["LP", "ARTE", "EF", "LE", "GEO", "HIST", "CIE", "MAT", "REL"].map((c) => [c, { 6: valor, 7: valor, 8: valor, 9: valor }]));

const cand = (id, notas, data_nascimento = "2011-01-01", numero_inscricao = 1) => ({
  id, nome: id, notas, data_nascimento, numero_inscricao, calc: calcularMedias(notas),
});

describe("parseNota / validação", () => {
  it("aceita vírgula, ponto e vazio", () => {
    expect(parseNota("8,5")).toBe(8.5);
    expect(parseNota("9.25")).toBe(9.25);
    expect(parseNota("")).toBeNull();
    expect(parseNota("-")).toBeNull();
    expect(parseNota(null)).toBeNull();
  });
  it("valida intervalo 0–10", () => {
    expect(notaValida(10)).toBe(true);
    expect(notaValida("10,5")).toBe(false);
    expect(notaValida(-1)).toBe(false);
  });
});

describe("cálculo de média (itens 7.1 e 7.3)", () => {
  it("média de 36 notas", () => {
    const m = calcularMedias(notasCheias(8));
    expect(m.quantidade).toBe(36);
    expect(m.media).toBe(8);
  });
  it("ignora notas ausentes e divide só pelas lançadas", () => {
    const notas = notasCheias(9);
    notas.REL = { 6: null, 7: null, 8: null, 9: null };
    notas.LP["6"] = 7;
    const m = calcularMedias(notas);
    expect(m.quantidade).toBe(32);
    expect(m.media).toBeCloseTo((31 * 9 + 7) / 32, 12);
    expect(m.faltantes).toHaveLength(4);
  });
  it("não acumula erro de ponto flutuante", () => {
    const notas = notasCheias(8.33);
    expect(calcularMedias(notas).media).toBe(8.33);
  });
  it("formata com 4 casas no padrão brasileiro", () => {
    expect(formatarMedia(9.0972222, 4)).toBe("9,0972");
  });
});

describe("critérios de desempate (item 8)", () => {
  it("maior média primeiro", () => {
    const a = cand("A", notasCheias(9));
    const b = cand("B", notasCheias(8));
    expect(compararCandidatos(a, b)).toMatchObject({ criterio: "media" });
    expect(ordenarCandidatos([b, a]).map((c) => c.id)).toEqual(["A", "B"]);
  });
  it("empate na média → mais velho", () => {
    const novo = cand("NOVO", notasCheias(9), "2011-06-01", 1);
    const velho = cand("VELHO", notasCheias(9), "2010-06-01", 2);
    const r = compararCandidatos(novo, velho);
    expect(r.criterio).toBe("idade");
    expect(r.valor).toBeGreaterThan(0);
  });
  it("mesma média e idade → Língua Portuguesa", () => {
    const n1 = notasCheias(8); n1.LP = { 6: 10, 7: 10, 8: 10, 9: 10 }; n1.ARTE = { 6: 6, 7: 6, 8: 6, 9: 6 };
    const n2 = notasCheias(8);
    const a = cand("A", n1, "2011-01-01", 2);
    const b = cand("B", n2, "2011-01-01", 1);
    expect(compararCandidatos(a, b)).toMatchObject({ criterio: "LP" });
    expect(ordenarCandidatos([b, a])[0].id).toBe("A");
  });
  it("persistindo → Matemática", () => {
    const n1 = notasCheias(8); n1.MAT = { 6: 10, 7: 10, 8: 10, 9: 10 }; n1.ARTE = { 6: 6, 7: 6, 8: 6, 9: 6 };
    const a = cand("A", n1, "2011-01-01", 2);
    const b = cand("B", notasCheias(8), "2011-01-01", 1);
    expect(compararCandidatos(a, b)).toMatchObject({ criterio: "MAT" });
  });
  it("empate total → ordem de inscrição, sinalizado", () => {
    const a = cand("A", notasCheias(8), "2011-01-01", 5);
    const b = cand("B", notasCheias(8), "2011-01-01", 3);
    expect(compararCandidatos(a, b)).toMatchObject({ criterio: "inscricao" });
    expect(ordenarCandidatos([a, b])[0].id).toBe("B");
  });
});
