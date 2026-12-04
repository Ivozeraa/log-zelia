/** Vagas do curso na seleção atual (nome comparado sem acento/caixa). */
export const vagasDoCurso = (vagas, nome) =>
  vagas?.find((v) => v.curso.localeCompare(nome, "pt-BR", { sensitivity: "base" }) === 0)?.quantidade;
