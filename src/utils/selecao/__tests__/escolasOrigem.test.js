import { describe, it, expect } from "vitest";
import { filtrarEscolas, escolaComNome, interpretarListaEscolas } from "../escolasOrigem";

const escolas = [
  { id: "1", nome: "EEF Maria José", rede: "publica", externa: false, ativo: true },
  { id: "2", nome: "Colégio São Francisco", rede: "privada", externa: false, ativo: true },
  { id: "3", nome: "EEF de Barro", rede: "publica", externa: true, ativo: true },
  { id: "4", nome: "Escola Desativada", rede: "publica", externa: false, ativo: false },
];

describe("escolas de origem", () => {
  it("busca sem diferenciar acentos/maiúsculas, município antes das externas, sem inativas", () => {
    expect(filtrarEscolas(escolas, "jose").map((e) => e.id)).toEqual(["1"]);
    expect(filtrarEscolas(escolas, "SAO").map((e) => e.id)).toEqual(["2"]);
    expect(filtrarEscolas(escolas, "").map((e) => e.id)).toEqual(["2", "1", "3"]);
  });

  it("reconhece nome já cadastrado", () => {
    expect(escolaComNome(escolas, "  eef maria JOSÉ ")?.id).toBe("1");
    expect(escolaComNome(escolas, "Outra")).toBeNull();
  });

  it("interpreta lista colada: rede privada, repetidas e linhas vazias", () => {
    const novas = interpretarListaEscolas("EEF Nova\n\neef nova\nColégio Alfa; privada\nEEF Maria Jose\nX\nColégio Beta\tPrivada", escolas);
    expect(novas).toEqual([
      { nome: "EEF Nova", rede: "publica" },
      { nome: "Colégio Alfa", rede: "privada" },
      { nome: "Colégio Beta", rede: "privada" },
    ]);
  });
});
