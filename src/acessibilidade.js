// Preferências de acessibilidade (por aparelho, como o tema). Aplicadas como
// classes/atributos no <html>, logo na abertura do site, antes da primeira pintura.

export const TAMANHOS_TEXTO = [
  { valor: "padrao", rotulo: "Padrão", escala: 1 },
  { valor: "medio", rotulo: "Médio", escala: 1.1 },
  { valor: "grande", rotulo: "Grande", escala: 1.25 },
  { valor: "muito-grande", rotulo: "Muito grande", escala: 1.4 },
];

export const PADRAO = {
  tamanhoTexto: "padrao",
  altoContraste: false,
  espacamentoTexto: false,
  sublinharLinks: false,
  focoDestacado: false,
  reduzirAnimacoes: false,
};

const CHAVE = "logzelia:acessibilidade";
export const EVENTO = "logzelia-acessibilidade";

export function lerPreferencias() {
  try {
    const salvas = JSON.parse(localStorage.getItem(CHAVE) || "{}");
    // Compatível com a opção antiga "Desativar animações".
    const animacoesAntigas = localStorage.getItem("animationsDisabled") === "true";
    const prefs = { ...PADRAO, reduzirAnimacoes: animacoesAntigas, ...salvas };
    if (!TAMANHOS_TEXTO.some((t) => t.valor === prefs.tamanhoTexto)) prefs.tamanhoTexto = PADRAO.tamanhoTexto;
    return prefs;
  } catch {
    return { ...PADRAO };
  }
}

export function aplicarAcessibilidade(prefs = lerPreferencias()) {
  const raiz = document.documentElement;
  const tamanho = TAMANHOS_TEXTO.find((t) => t.valor === prefs.tamanhoTexto) || TAMANHOS_TEXTO[0];
  // O Tailwind mede tudo em rem: mudar o tamanho da raiz amplia textos e espaços juntos.
  raiz.style.fontSize = tamanho.escala === 1 ? "" : `${tamanho.escala * 100}%`;
  raiz.dataset.tamanhoTexto = tamanho.valor;
  raiz.classList.toggle("alto-contraste", Boolean(prefs.altoContraste));
  raiz.classList.toggle("texto-espacado", Boolean(prefs.espacamentoTexto));
  raiz.classList.toggle("sublinhar-links", Boolean(prefs.sublinharLinks));
  raiz.classList.toggle("foco-destacado", Boolean(prefs.focoDestacado));
  raiz.classList.toggle("reduce-motion", Boolean(prefs.reduzirAnimacoes));
}

export function salvarPreferencias(prefs) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(prefs));
    localStorage.setItem("animationsDisabled", String(Boolean(prefs.reduzirAnimacoes)));
  } catch { /* modo privado: vale só nesta visita */ }
  aplicarAcessibilidade(prefs);
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: prefs }));
}
