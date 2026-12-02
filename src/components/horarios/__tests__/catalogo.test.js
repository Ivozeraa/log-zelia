import { describe, expect, it } from "vitest";
import { indexarCatalogo, materiasCompativeis } from "../catalogo";

const catalogo = [
  { id: "1", curso: "Informática", serie: 1, semestre: 1, nome: "Matemática", categoria: "Formação Geral", area_nome: "Exatas", ordem: 2 },
  { id: "2", curso: "Informática", serie: 1, semestre: 1, nome: "Lógica de Programação", categoria: "Base Técnica", area_nome: "Técnica", ordem: 1 },
  { id: "3", curso: "Informática", serie: 1, semestre: 1, nome: "Língua Portuguesa", categoria: "Formação Geral", area_nome: "Linguagens", ordem: 1 },
  { id: "4", curso: "Enfermagem", serie: 1, semestre: 1, nome: "Matemática", categoria: "Formação Geral", area_nome: "Exatas", ordem: 1 },
  { id: "5", curso: "Informática", serie: 1, semestre: 2, nome: "Física", categoria: "Formação Geral", area_nome: "Natureza", ordem: 1 },
];
const indice = indexarCatalogo(catalogo);
const inf = { id: "t1", nome: "1º Informática" };
const enf = { id: "t2", nome: "1º Enfermagem" };

describe("catálogo de matérias", () => {
  it("filtra pelo currículo da turma e pela base do professor, na ordem do catálogo", () => {
    expect(materiasCompativeis({ indice, turmas: [inf], semestre: 1, tecnico: false }).map((o) => o.label)).toEqual(["Língua Portuguesa", "Matemática"]);
    expect(materiasCompativeis({ indice, turmas: [inf], semestre: 1, tecnico: true }).map((o) => o.label)).toEqual(["Lógica de Programação"]);
  });

  it("com várias turmas, mostra só o que é comum a todas", () => {
    expect(materiasCompativeis({ indice, turmas: [inf, enf], semestre: 1, tecnico: false }).map((o) => o.label)).toEqual(["Matemática"]);
  });

  it("respeita o semestre e ignora turma sem série reconhecível", () => {
    expect(materiasCompativeis({ indice, turmas: [inf], semestre: 2, tecnico: false }).map((o) => o.label)).toEqual(["Física"]);
    expect(materiasCompativeis({ indice, turmas: [{ id: "x", nome: "Turma extra" }], semestre: 1, tecnico: false })).toEqual([]);
    expect(materiasCompativeis({ indice, turmas: [], semestre: 1, tecnico: false })).toEqual([]);
  });
});
