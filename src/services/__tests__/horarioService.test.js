import { describe, expect, it } from "vitest";
import { FC_RULES, WEEK_DAYS, generateHorario } from "../horarioService";

// Cenário parecido com o da escola: 12 turmas, ~30 professores, 12 matérias por turma.
function cenario({ folgas = [], indisponibilidades = [], formacoesArea = [], maxConsecutivas = 2 } = {}) {
  const cursos = ["Administração", "Eletrotécnica", "Enfermagem", "Informática"];
  const turmas = cursos.flatMap((curso, ci) => [1, 2, 3].map((serie) => ({ id: `t${ci}${serie}`, nome: `${serie}º ${curso}` })));
  const areas = [{ id: "a1", nome: "Exatas", base: "comum" }, { id: "a5", nome: "Técnica", base: "tecnica" }];
  const professores = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, nome: `Prof ${i}`, area_id: i < 15 ? "a1" : "a5", max_aulas_consecutivas_default: 3 }));
  const disciplinas = Array.from({ length: 12 }, (_, i) => ({ id: `d${i}`, nome: `Disc ${i}`, area_id: i < 6 ? "a1" : "a5" }));
  const vinculos = [];
  turmas.forEach((turma, ti) => {
    for (let k = 0; k < 10; k += 1) vinculos.push({ id: `v${ti}-${k}`, professor_id: `p${(ti * 3 + k) % 30}`, turma_id: turma.id, disciplina_id: `d${k}`, aulas_semana: k % 3 === 0 ? 2 : 3, max_aulas_consecutivas: maxConsecutivas });
  });
  const pdtMap = Object.fromEntries(turmas.map((turma, i) => [turma.id, `p${i}`]));
  const configuracao = { turmas: turmas.map((t) => t.id), professores, areas, disciplinas, semestre: 1 };
  return { configuracao, turmas, professores, vinculos, pdtMap, areas, disciplinas, folgas, indisponibilidades, formacoesArea, fcRules: FC_RULES[1] };
}

const chave = (a) => `${a.dia}|${a.slot}`;

describe("gerador de horários", () => {
  it("não coloca a mesma turma ou o mesmo professor em dois lugares ao mesmo tempo", () => {
    const { schedule } = generateHorario(cenario());
    expect(schedule.length).toBeGreaterThan(300);
    const turmas = new Set(); const professores = new Set();
    schedule.forEach((aula) => {
      const t = `${aula.turma_id}|${chave(aula)}`; const p = `${aula.professor_id}|${chave(aula)}`;
      expect(turmas.has(t)).toBe(false); expect(professores.has(p)).toBe(false);
      turmas.add(t); professores.add(p);
    });
  });

  it("põe a FC de cada turma no horário obrigatório da série, com o PDT", () => {
    const dados = cenario();
    const { schedule } = generateHorario(dados);
    const fcs = schedule.filter((aula) => aula.tipo === "FC");
    expect(fcs).toHaveLength(12);
    fcs.forEach((aula) => {
      const serie = aula.turma_nome.match(/(\d)º/)[1];
      expect({ dia: aula.dia, slot: aula.slot }).toEqual({ dia: FC_RULES[1][`${serie}º`].dia, slot: FC_RULES[1][`${serie}º`].slot });
      expect(aula.professor_id).toBe(dados.pdtMap[aula.turma_id]);
    });
  });

  it("respeita folgas, indisponibilidades e formação de área", () => {
    const { schedule } = generateHorario(cenario({
      folgas: [{ professor_id: "p20", dia_semana: 2 }],
      indisponibilidades: [{ professor_id: "p21", dia_semana: 1, aula_numero: 1 }],
      formacoesArea: [{ area_id: "a1", dia_semana: 4, aula_numero: 9 }],
    }));
    expect(schedule.some((a) => a.professor_id === "p20" && a.dia === WEEK_DAYS[1])).toBe(false);
    expect(schedule.some((a) => a.professor_id === "p21" && a.dia === WEEK_DAYS[0] && a.slot === 1)).toBe(false);
    const exatas = new Set(Array.from({ length: 15 }, (_, i) => `p${i}`));
    expect(schedule.some((a) => a.tipo !== "FC" && exatas.has(a.professor_id) && a.disciplina_id && Number(a.disciplina_id.slice(1)) < 6 && a.dia === WEEK_DAYS[3] && a.slot === 9)).toBe(false);
  });

  it("disciplinas de 2 aulas ficam em horários seguidos no mesmo dia", () => {
    const { schedule } = generateHorario(cenario());
    const porVinculo = new Map();
    schedule.filter((a) => a.tipo !== "FC").forEach((a) => {
      const k = `${a.turma_id}|${a.disciplina_id}`;
      porVinculo.set(k, [...(porVinculo.get(k) || []), a]);
    });
    ["d0", "d3", "d6", "d9"].forEach((disciplina) => {
      const aulas = porVinculo.get(`t01|${disciplina}`);
      expect(aulas).toHaveLength(2);
      expect(aulas[0].dia).toBe(aulas[1].dia);
      expect(Math.abs(aulas[0].slot - aulas[1].slot)).toBe(1);
    });
  });

  it("aponta o que não coube em vez de falhar em silêncio", () => {
    const dados = cenario();
    dados.vinculos.push({ id: "extra", professor_id: "p0", turma_id: "t01", disciplina_id: "d11", aulas_semana: 40, max_aulas_consecutivas: 2 });
    const { unscheduled } = generateHorario(dados);
    const item = unscheduled.find((u) => u.disciplina_id === "d11" && u.turma_id === "t01");
    expect(item.restantes).toBeGreaterThan(0);
  });

  it("gera a grade da escola inteira rápido o bastante para não travar a tela", () => {
    const dados = cenario();
    const inicio = performance.now();
    generateHorario(dados);
    expect(performance.now() - inicio).toBeLessThan(400);
  });
});
