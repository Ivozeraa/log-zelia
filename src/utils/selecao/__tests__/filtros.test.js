import { describe, expect, it } from "vitest";
import { bairroNaRegiao, filtrarCandidatos, FILTROS_VAZIOS, modalidadeSugerida, modalidadesCompativeis } from "../filtros.js";
import { MODALIDADES_PADRAO } from "../padrao.js";

const cs = [
  { id: "1", numero_inscricao: 1, nome: "Ana Júlia", curso_id: "ENF", modalidade_codigo: "AMPLA_PUB", situacao_inscricao: "deferida", cpf: "52998224725", escola_origem: "Marieta Cals" },
  { id: "2", numero_inscricao: 2, nome: "Bruno", curso_id: "IA", modalidade_codigo: "PCD", situacao_inscricao: "em_analise" },
  { id: "3", numero_inscricao: 13, nome: "Carla", curso_id: "ENF", modalidade_codigo: "BAIRRO_PUB", situacao_inscricao: "indeferida" },
];
const ctx = { documentacao: { 1: { situacao: "completa" }, 2: { situacao: "pendente" }, 3: { situacao: "correcao" } }, classificacao: { 1: { situacao: "aprovado" } } };
const f = (x) => filtrarCandidatos(cs, { ...FILTROS_VAZIOS, ...x }, ctx).map((c) => c.id);

describe("filtros de candidatos", () => {
  it("por curso, modalidade, documentação, inscrição e classificação", () => {
    expect(f({ curso: "ENF" })).toEqual(["1", "3"]);
    expect(f({ modalidade: "PCD" })).toEqual(["2"]);
    expect(f({ documentacao: "correcao" })).toEqual(["3"]);
    expect(f({ inscricao: "em_analise" })).toEqual(["2"]);
    expect(f({ classificacao: "aprovado" })).toEqual(["1"]);
    expect(f({ classificacao: "sem_classificacao" })).toEqual(["2", "3"]);
  });
  it("busca por nome sem acento, nº de inscrição, CPF e escola", () => {
    expect(f({ busca: "ana julia" })).toEqual(["1"]);
    expect(f({ busca: "13" })).toEqual(["3"]);
    expect(f({ busca: "529.982" })).toEqual(["1"]);
    expect(f({ busca: "marieta" })).toEqual(["1"]);
  });
});

describe("modalidades compatíveis no cadastro", () => {
  const cods = (form) => modalidadesCompativeis(MODALIDADES_PADRAO, form).map((m) => m.codigo);
  it("rede pública sem região nem PCD: só ampla pública", () => {
    expect(cods({ rede_origem: "publica" })).toEqual(["AMPLA_PUB"]);
  });
  it("PCD da rede privada pode concorrer na cota PCD", () => {
    expect(cods({ rede_origem: "privada", pcd: true })).toEqual(["PCD", "AMPLA_PRIV"]);
  });
  it("residente na região da rede pública", () => {
    expect(cods({ rede_origem: "publica", reside_regiao: true })).toEqual(["BAIRRO_PUB", "AMPLA_PUB"]);
  });
});

describe("modalidade sugerida pelo bairro", () => {
  const sug = (form) => modalidadeSugerida(MODALIDADES_PADRAO, form);
  it("bairro da região → cota de residência da rede", () => {
    expect(sug({ rede_origem: "publica", reside_regiao: true })).toBe("BAIRRO_PUB");
    expect(sug({ rede_origem: "privada", reside_regiao: true })).toBe("BAIRRO_PRIV");
  });
  it("fora da região → ampla da rede", () => {
    expect(sug({ rede_origem: "publica", reside_regiao: false })).toBe("AMPLA_PUB");
    expect(sug({ rede_origem: "privada" })).toBe("AMPLA_PRIV");
  });
  it("sem rede, sem sugestão", () => {
    expect(sug({ reside_regiao: true })).toBeNull();
  });
  it("compara bairro sem acento e sem caixa", () => {
    expect(bairroNaRegiao("casa propria", ["Eucaliptos", "Casa Própria"])).toBe(true);
    expect(bairroNaRegiao("  EUCALIPTOS ", ["Eucaliptos"])).toBe(true);
    expect(bairroNaRegiao("Centro", ["Eucaliptos"])).toBe(false);
  });
});
