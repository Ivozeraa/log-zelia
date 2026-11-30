import { describe, expect, it } from "vitest";
import { situacaoDocumental, tiposAplicaveis, avisosParaDeferir } from "../documentos.js";
import { encontrarDuplicados, cpfValido, normalizarNome } from "../duplicidade.js";

const tipos = [
  { id: "id", nome: "Identidade", obrigatorio: true },
  { id: "res", nome: "Residência", obrigatorio: true },
  { id: "hist", nome: "Histórico", obrigatorio: true },
  { id: "laudo", nome: "Laudo PCD", obrigatorio: true, modalidades: ["PCD"] },
  { id: "foto", nome: "Foto", obrigatorio: false },
];

describe("situação documental", () => {
  it("laudo só é exigido na cota PCD", () => {
    expect(tiposAplicaveis(tipos, "AMPLA_PUB").map((t) => t.id)).not.toContain("laudo");
    expect(tiposAplicaveis(tipos, "PCD").map((t) => t.id)).toContain("laudo");
  });
  it("pendente enquanto faltar obrigatório; opcional não bloqueia", () => {
    const docs = [{ tipo_id: "id", situacao: "entregue" }, { tipo_id: "res", situacao: "entregue" }];
    expect(situacaoDocumental({ tipos, documentos: docs, modalidadeCodigo: "AMPLA_PUB" })).toMatchObject({ situacao: "pendente", pendentes: 1 });
    docs.push({ tipo_id: "hist", situacao: "dispensado" });
    expect(situacaoDocumental({ tipos, documentos: docs, modalidadeCodigo: "AMPLA_PUB" }).situacao).toBe("completa");
  });
  it("correção tem prioridade sobre pendência", () => {
    const docs = [{ tipo_id: "id", situacao: "correcao", observacao: "rasura" }];
    expect(situacaoDocumental({ tipos, documentos: docs, modalidadeCodigo: "PCD" }).situacao).toBe("correcao");
  });
  it("entregar documentos não defere a inscrição: apenas gera avisos", () => {
    const docInfo = situacaoDocumental({ tipos, documentos: [], modalidadeCodigo: "PCD" });
    const avisos = avisosParaDeferir({ candidato: { modalidade_codigo: "PCD", pcd: false }, docInfo, calc: { quantidade: 0, totalEsperado: 36 } });
    expect(avisos.join(" ")).toMatch(/pendente/);
    expect(avisos.join(" ")).toMatch(/Nenhuma nota/);
    expect(avisos.join(" ")).toMatch(/PCD/);
  });
});

describe("duplicidade", () => {
  const existentes = [
    { id: "1", nome: "Maria Clara Souza", data_nascimento: "2011-02-03", cpf: "52998224725" },
    { id: "2", nome: "João Pedro Lima", data_nascimento: "2010-09-09", cpf: null },
  ];
  it("valida CPF", () => {
    expect(cpfValido("529.982.247-25")).toBe(true);
    expect(cpfValido("111.111.111-11")).toBe(false);
    expect(cpfValido("123")).toBe(false);
  });
  it("detecta CPF repetido", () => {
    const r = encontrarDuplicados({ nome: "Outra", cpf: "529.982.247-25" }, existentes);
    expect(r[0]).toMatchObject({ motivo: "cpf", bloqueante: true });
  });
  it("detecta nome + nascimento ignorando acentos e caixa", () => {
    expect(normalizarNome("  JOÃO   pedro LIMA ")).toBe("joao pedro lima");
    const r = encontrarDuplicados({ nome: "JOAO PEDRO LIMA", data_nascimento: "2010-09-09" }, existentes);
    expect(r[0]).toMatchObject({ motivo: "nome_nascimento", bloqueante: true });
  });
  it("avisa nome parecido com mesma data, sem bloquear", () => {
    const r = encontrarDuplicados({ nome: "Maria Clara Sousa", data_nascimento: "2011-02-03" }, existentes);
    expect(r[0]).toMatchObject({ motivo: "nome_parecido", bloqueante: false });
  });
  it("não acusa o próprio registro ao editar", () => {
    expect(encontrarDuplicados({ id: "1", ...existentes[0] }, existentes)).toEqual([]);
  });
});
