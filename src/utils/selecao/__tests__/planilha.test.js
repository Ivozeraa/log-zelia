/**
 * Validação do motor contra a planilha usada pela equipe (Enfermagem 2026, anonimizada).
 * - Todas as médias precisam bater com as calculadas pela planilha.
 * - A ordem precisa bater, exceto onde a planilha desempatou pela ordem de inscrição
 *   e o edital manda desempatar pela idade (3 pares na Ampla Pública).
 */
import { describe, expect, it } from "vitest";
import fixture from "./fixtures/planilha-enf-2026.json";
import { calcularMedias, ordenarCandidatos, compararCandidatos } from "../regras.js";
import { classificar } from "../classificacao.js";
import { MODALIDADES_PADRAO, VAGAS_PADRAO } from "../padrao.js";

const candidatos = fixture.candidatos.map((c) => ({ ...c, calc: calcularMedias(c.notas) }));

describe("planilha Enfermagem 2026", () => {
  it("reproduz as 112 médias da planilha", () => {
    expect(candidatos).toHaveLength(112);
    for (const c of candidatos) {
      expect(c.calc.media, c.id).toBeCloseTo(c.media_planilha, 9);
    }
  });

  it("reproduz a ordem de cada aba, salvo desempates por idade do edital", () => {
    const divergencias = [];
    for (const [mod, ordemPlanilha] of Object.entries(fixture.ordem_planilha)) {
      const nossa = ordenarCandidatos(candidatos.filter((c) => c.modalidade_codigo === mod)).map((c) => c.id);
      expect(nossa).toHaveLength(ordemPlanilha.length);
      nossa.forEach((id, i) => {
        if (id !== ordemPlanilha[i]) {
          const a = candidatos.find((c) => c.id === id);
          const b = candidatos.find((c) => c.id === ordemPlanilha[i]);
          divergencias.push({ mod, posicao: i + 1, criterio: compararCandidatos(a, b).criterio });
        }
      });
    }
    expect(divergencias).toHaveLength(6); // 3 pares trocados
    expect(divergencias.every((d) => d.mod === "AMPLA_PUB" && d.criterio === "idade")).toBe(true);
    expect(divergencias.map((d) => d.posicao)).toEqual([8, 9, 13, 14, 38, 39]);
  });

  it("distribui as 45 vagas do Anexo I com os candidatos da planilha", () => {
    const vagas = Object.entries(VAGAS_PADRAO).map(([modalidade_codigo, quantidade]) => ({ curso_id: "ENF", modalidade_codigo, quantidade }));
    const r = classificar({
      cursos: [{ id: "ENF", nome: "Enfermagem" }],
      modalidades: MODALIDADES_PADRAO,
      vagas,
      candidatos: fixture.candidatos.map((c) => ({ ...c, curso_id: "ENF", situacao_inscricao: "deferida" })),
    });
    const curso = r.cursos[0];
    expect(curso.aprovados).toBe(45);
    const m = Object.fromEntries(curso.modalidades.map((x) => [x.codigo, x]));
    expect(m.PCD.preenchidas).toBe(1);
    expect(m.BAIRRO_PUB.preenchidas).toBe(5);
    expect(m.BAIRRO_PRIV.preenchidas).toBe(3);
    expect(m.AMPLA_PRIV.vagas_total).toBe(6);
    // 24 + 1 (PCD) + 5 (Bairro Pública)
    expect(m.AMPLA_PUB.vagas_total).toBe(30);
    expect(m.AMPLA_PUB.preenchidas).toBe(30);
  });
});
