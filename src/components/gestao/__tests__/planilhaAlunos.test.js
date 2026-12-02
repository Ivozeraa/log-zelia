import { describe, expect, it } from "vitest";
import { lerPlanilhaAlunos, modeloPlanilhaAlunos } from "../../../utils/planilhaAlunos";

const turmas = [{ id: "t1", nome: "1º Informática", escola_id: "e1" }, { id: "t2", nome: "2º Enfermagem", escola_id: "e1" }];

describe("planilha de alunos", () => {
  it("lê o modelo do Excel (ponto e vírgula, BOM, acentos) usando a turma escolhida", () => {
    const texto = `${modeloPlanilhaAlunos()}João Pedro;2026002\r\n\r\n`;
    const { linhas, erros } = lerPlanilhaAlunos(texto, { turmas, turmaPadrao: "t1" });
    expect(erros).toEqual([]);
    expect(linhas).toEqual([
      { nome: "Maria Clara Souza", matricula: "2026001", turma_id: "t1", escola_id: "e1" },
      { nome: "João Pedro", matricula: "2026002", turma_id: "t1", escola_id: "e1" },
    ]);
  });

  it("aceita cabeçalhos variados e a coluna turma pelo nome", () => {
    const texto = "Nome do aluno,Matrícula,Turma\n\"Silva, Ana\",10,2º enfermagem\nBruno,11,1º Informática\n";
    const { linhas } = lerPlanilhaAlunos(texto, { turmas });
    expect(linhas.map((l) => [l.nome, l.turma_id])).toEqual([["Silva, Ana", "t2"], ["Bruno", "t1"]]);
  });

  it("continua aceitando o formato antigo com turma_id e escola_id", () => {
    const { linhas, erros } = lerPlanilhaAlunos("nome\tmatricula\tturma_id\tescola_id\nAna\t1\tt2\te1\n", { turmas });
    expect(erros).toEqual([]);
    expect(linhas[0]).toMatchObject({ turma_id: "t2", escola_id: "e1" });
  });

  it("aponta linha a linha o que não pode entrar", () => {
    const texto = "nome;matricula;turma\nAna;1;1º Informática\n;2;1º Informática\nBia;;1º Informática\nCaio;1;1º Informática\nDani;3;9º Química\nEva;99;1º Informática\n";
    const { linhas, erros } = lerPlanilhaAlunos(texto, { turmas, matriculasExistentes: new Set(["99"]) });
    expect(linhas.map((l) => l.nome)).toEqual(["Ana"]);
    expect(erros).toEqual([
      "Linha 3: falta o nome.",
      "Linha 4: falta a matrícula de Bia.",
      "Linha 5: a matrícula 1 aparece mais de uma vez no arquivo.",
      "Linha 6: turma \"9º Química\" não encontrada.",
      "Linha 7: a matrícula 99 já está cadastrada.",
    ]);
  });

  it("pede a turma quando o arquivo não informa e avisa cabeçalho errado", () => {
    expect(lerPlanilhaAlunos("nome;matricula\nAna;1", { turmas }).erros[0]).toMatch(/Escolha a turma/);
    expect(lerPlanilhaAlunos("aluno;codigo\nAna;1", { turmas, turmaPadrao: "t1" }).erros[0]).toMatch(/"nome" e "matricula"/);
    expect(lerPlanilhaAlunos("", { turmas }).erros[0]).toMatch(/vazio/);
  });
});
