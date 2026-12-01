import { describe, expect, it } from "vitest";
import { classificar, ConfiguracaoInvalidaError, validarConfiguracao } from "../classificacao.js";
import { MODALIDADES_PADRAO } from "../padrao.js";

const COMPS = ["LP", "ARTE", "EF", "LE", "GEO", "HIST", "CIE", "MAT", "REL"];
const notas = (v) => Object.fromEntries(COMPS.map((c) => [c, { 6: v, 7: v, 8: v, 9: v }]));
const cursos = [{ id: "ENF", nome: "Enfermagem", ordem: 1 }];
let seq = 0;
const cand = (id, modalidade, media, extra = {}) => ({
  id, nome: id, numero_inscricao: ++seq, curso_id: "ENF", modalidade_codigo: modalidade,
  rede_origem: modalidade.endsWith("PRIV") ? "privada" : "publica", situacao_inscricao: "deferida",
  data_nascimento: "2011-01-01", notas: notas(media), ...extra,
});
const vagas = (v) => Object.entries(v).map(([modalidade_codigo, quantidade]) => ({ curso_id: "ENF", modalidade_codigo, quantidade }));
const rodar = (candidatos, v = { PCD: 1, BAIRRO_PUB: 1, BAIRRO_PRIV: 1, AMPLA_PRIV: 1, AMPLA_PUB: 2 }) =>
  classificar({ cursos, modalidades: MODALIDADES_PADRAO, vagas: vagas(v), candidatos });
const lista = (r, codigo) => r.cursos[0].modalidades.find((m) => m.codigo === codigo);

describe("distribuição de vagas", () => {
  it("cotas primeiro; cotista não selecionado disputa a ampla da sua rede", () => {
    const r = rodar([
      cand("BP1", "BAIRRO_PUB", 9), cand("BP2", "BAIRRO_PUB", 8.9),
      cand("AP1", "AMPLA_PUB", 8.95), cand("AP2", "AMPLA_PUB", 7),
    ], { BAIRRO_PUB: 1, AMPLA_PUB: 2 });
    expect(lista(r, "BAIRRO_PUB").aprovados.map((e) => e.candidato_id)).toEqual(["BP1"]);
    const ampla = lista(r, "AMPLA_PUB");
    expect(ampla.aprovados.map((e) => e.candidato_id)).toEqual(["AP1", "BP2"]);
    expect(ampla.aprovados[1].origem).toBe("cotista");
    expect(ampla.espera.map((e) => e.candidato_id)).toEqual(["AP2"]);
    expect(r.candidatos.BP2.modalidade_aprovacao).toBe("AMPLA_PUB");
  });

  it("PCD não selecionado vai para a Ampla Pública mesmo vindo da rede privada", () => {
    const r = rodar([
      cand("PCD1", "PCD", 9), cand("PCD2", "PCD", 8, { rede_origem: "privada" }),
      cand("APRIV", "AMPLA_PRIV", 6),
    ], { PCD: 1, AMPLA_PRIV: 1, AMPLA_PUB: 1 });
    expect(lista(r, "AMPLA_PUB").aprovados.map((e) => e.candidato_id)).toEqual(["PCD2"]);
    expect(lista(r, "AMPLA_PRIV").aprovados.map((e) => e.candidato_id)).toEqual(["APRIV"]);
  });

  it("remaneja sobras: PCD→Ampla Pública, Bairro Privada→Ampla Privada→Ampla Pública", () => {
    const r = rodar([
      cand("A1", "AMPLA_PUB", 9), cand("A2", "AMPLA_PUB", 8), cand("A3", "AMPLA_PUB", 7),
      cand("A4", "AMPLA_PUB", 6), cand("A5", "AMPLA_PUB", 5),
    ], { PCD: 2, BAIRRO_PRIV: 1, AMPLA_PRIV: 1, AMPLA_PUB: 1 });
    const priv = lista(r, "AMPLA_PRIV");
    expect(priv.vagas_total).toBe(2);
    expect(priv.sobra_remanejada_para).toBe("AMPLA_PUB");
    const pub = lista(r, "AMPLA_PUB");
    expect(pub.vagas_total).toBe(5);
    expect(pub.vagas_recebidas).toEqual(expect.arrayContaining([
      expect.objectContaining({ de: "PCD", quantidade: 2 }),
      expect.objectContaining({ de: "AMPLA_PRIV", quantidade: 2 }),
    ]));
    expect(pub.aprovados).toHaveLength(5);
  });

  it("nunca aprova mais candidatos do que vagas e ninguém duas vezes", () => {
    const cs = Array.from({ length: 40 }, (_, i) => cand(`C${i}`, MODALIDADES_PADRAO[i % 5].codigo, 5 + (i % 50) / 10));
    const r = rodar(cs, { PCD: 2, BAIRRO_PUB: 10, BAIRRO_PRIV: 3, AMPLA_PRIV: 6, AMPLA_PUB: 24 });
    const aprovados = r.cursos[0].modalidades.flatMap((m) => m.aprovados.map((e) => e.candidato_id));
    expect(new Set(aprovados).size).toBe(aprovados.length);
    expect(aprovados.length).toBeLessThanOrEqual(45);
    for (const m of r.cursos[0].modalidades) expect(m.aprovados.length).toBeLessThanOrEqual(m.vagas_total);
  });

  it("lista de espera em todas as modalidades", () => {
    const r = rodar([cand("B1", "BAIRRO_PRIV", 9), cand("B2", "BAIRRO_PRIV", 8), cand("B3", "BAIRRO_PRIV", 7), cand("X", "AMPLA_PRIV", 9.5)],
      { BAIRRO_PRIV: 1, AMPLA_PRIV: 1, AMPLA_PUB: 0 });
    expect(lista(r, "BAIRRO_PRIV").espera.map((e) => e.candidato_id)).toEqual(["B2", "B3"]);
    expect(lista(r, "AMPLA_PRIV").espera.map((e) => e.candidato_id)).toEqual(["B2", "B3"]);
    expect(r.candidatos.B3.situacao).toBe("lista_espera");
  });
});

describe("elegibilidade", () => {
  it("só inscrições deferidas e com notas concorrem", () => {
    const r = rodar([
      cand("OK", "AMPLA_PUB", 6),
      cand("ANALISE", "AMPLA_PUB", 10, { situacao_inscricao: "em_analise" }),
      cand("INDEF", "AMPLA_PUB", 10, { situacao_inscricao: "indeferida", motivo_situacao: "rasura" }),
      cand("SEMNOTA", "AMPLA_PUB", null),
    ], { AMPLA_PUB: 5 });
    expect(lista(r, "AMPLA_PUB").aprovados.map((e) => e.candidato_id)).toEqual(["OK"]);
    expect(r.candidatos.ANALISE.situacao).toBe("nao_classificado");
    expect(r.candidatos.INDEF.motivo).toContain("rasura");
    expect(r.candidatos.SEMNOTA.motivo).toMatch(/Nenhuma nota/);
  });
});

describe("atualização e auditoria", () => {
  it("novo candidato ou correção de nota reordena a classificação", () => {
    const base = [cand("A", "AMPLA_PUB", 8), cand("B", "AMPLA_PUB", 7)];
    expect(lista(rodar(base, { AMPLA_PUB: 1 }), "AMPLA_PUB").aprovados[0].candidato_id).toBe("A");
    const novo = [...base, cand("C", "AMPLA_PUB", 9)];
    expect(lista(rodar(novo, { AMPLA_PUB: 1 }), "AMPLA_PUB").aprovados[0].candidato_id).toBe("C");
    const corrigido = base.map((c) => (c.id === "B" ? { ...c, notas: notas(9.5) } : c));
    expect(lista(rodar(corrigido, { AMPLA_PUB: 1 }), "AMPLA_PUB").aprovados[0].candidato_id).toBe("B");
  });

  it("explica a posição e o critério que separou do anterior", () => {
    const r = rodar([
      cand("NOVO", "AMPLA_PUB", 9, { data_nascimento: "2011-05-01" }),
      cand("VELHO", "AMPLA_PUB", 9, { data_nascimento: "2010-05-01" }),
    ], { AMPLA_PUB: 1 });
    const segundo = lista(r, "AMPLA_PUB").espera[0];
    expect(segundo.candidato_id).toBe("NOVO");
    expect(segundo.atras_de).toMatchObject({ nome: "VELHO", criterio: "idade" });
    expect(r.candidatos.NOVO.explicacao.join(" ")).toMatch(/mais velho/);
    expect(r.candidatos.VELHO.explicacao[0]).toMatch(/Média geral 9\.0000 = soma 324\.00 ÷ 36/);
  });

  it("sinaliza empate não resolvido no corte", () => {
    const r = rodar([cand("X", "AMPLA_PUB", 8), cand("Y", "AMPLA_PUB", 8)], { AMPLA_PUB: 1 });
    expect(r.resumo.empates_no_corte).toBe(1);
    expect(lista(r, "AMPLA_PUB").aprovados[0].empate_nao_resolvido).toBe(true);
  });

  it("é determinística", () => {
    const cs = [cand("A", "AMPLA_PUB", 8), cand("B", "BAIRRO_PUB", 9), cand("C", "PCD", 7)];
    const a = rodar(cs); const b = rodar([...cs].reverse());
    expect(a.cursos).toEqual(b.cursos);
  });
});

describe("validação da configuração", () => {
  it("recusa remanejamento para modalidade preenchida antes", () => {
    const ruim = MODALIDADES_PADRAO.map((m) => (m.codigo === "AMPLA_PUB" ? { ...m, ordem_preenchimento: 1 } : m));
    expect(validarConfiguracao(ruim).length).toBeGreaterThan(0);
    expect(() => classificar({ cursos, modalidades: ruim, vagas: [], candidatos: [] })).toThrow(ConfiguracaoInvalidaError);
  });
  it("configuração padrão do edital é válida", () => {
    expect(validarConfiguracao(MODALIDADES_PADRAO)).toEqual([]);
  });
});

describe("lista de espera do cotista", () => {
  it("bairro privada não selecionado aparece na espera do Bairro Privada E da Ampla Privada", () => {
    const r = rodar([
      cand("BPR1", "BAIRRO_PRIV", 9), cand("BPR2", "BAIRRO_PRIV", 7),
      cand("APR1", "AMPLA_PRIV", 8), cand("APR2", "AMPLA_PRIV", 6),
    ], { BAIRRO_PRIV: 1, AMPLA_PRIV: 1, AMPLA_PUB: 0 });
    const bairro = lista(r, "BAIRRO_PRIV");
    const ampla = lista(r, "AMPLA_PRIV");
    expect(bairro.aprovados.map((e) => e.candidato_id)).toEqual(["BPR1"]);
    expect(bairro.espera.map((e) => [e.candidato_id, e.posicao_espera])).toEqual([["BPR2", 1]]);
    expect(ampla.aprovados.map((e) => e.candidato_id)).toEqual(["APR1"]);
    // BPR2 (média 7) também está na espera da ampla, à frente de APR2 (média 6)
    expect(ampla.espera.map((e) => [e.candidato_id, e.posicao_espera, e.origem])).toEqual([
      ["BPR2", 1, "cotista"], ["APR2", 2, "propria"],
    ]);
    expect(r.candidatos.BPR2.situacao).toBe("lista_espera");
  });
});
