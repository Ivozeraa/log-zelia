// Busca e agrupamento das escolas de origem (Seleção EP).
import { normalizarNome } from "./duplicidade.js";

export const REDES_ESCOLA = [
  { value: "publica", label: "Pública" },
  { value: "privada", label: "Privada" },
];

/** Escolas ativas que contêm o texto digitado (sem diferenciar acentos e maiúsculas). */
export function filtrarEscolas(escolas = [], texto = "") {
  const termo = normalizarNome(texto);
  return escolas
    .filter((e) => e.ativo !== false)
    .filter((e) => !termo || normalizarNome(e.nome).includes(termo))
    .sort((a, b) => Number(a.externa) - Number(b.externa) || a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Escola com exatamente esse nome (mesma regra de normalização do banco). */
export function escolaComNome(escolas = [], nome = "") {
  const alvo = normalizarNome(nome);
  return alvo ? escolas.find((e) => normalizarNome(e.nome) === alvo) || null : null;
}

/** Linhas coladas na configuração ("Nome" ou "Nome; privada") → escolas novas, sem repetidas. */
export function interpretarListaEscolas(texto = "", existentes = []) {
  const vistos = new Set(existentes.map((e) => normalizarNome(e.nome)));
  const novas = [];
  for (const linha of String(texto).split(/\r?\n/)) {
    const [nomeBruto, redeBruta] = linha.split(/[;\t]/);
    const nome = (nomeBruto || "").replace(/\s+/g, " ").trim();
    if (nome.length < 2) continue;
    const chave = normalizarNome(nome);
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const rede = /priv/i.test(redeBruta || "") ? "privada" : "publica";
    novas.push({ nome, rede });
  }
  return novas;
}
