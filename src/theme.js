// "tema" guarda só escolhas feitas no botão. A chave antiga "theme" era gravada em toda
// visita (sempre "light" por padrão); dela só vale "dark", que exigia clicar no botão.
const CHAVE = "tema";
const CHAVE_ANTIGA = "theme";
const consultaEscuro = () => (typeof window !== "undefined" ? window.matchMedia?.("(prefers-color-scheme: dark)") : null);

/** Tema salvo pela pessoa ("light"/"dark") ou null se ela nunca escolheu. */
export function temaSalvo() {
  try {
    const v = localStorage.getItem(CHAVE);
    if (v === "dark" || v === "light") return v;
    return localStorage.getItem(CHAVE_ANTIGA) === "dark" ? "dark" : null;
  } catch {
    return null;
  }
}

/** Sem escolha salva, segue o modo claro/escuro do aparelho. */
export function temaAtual() {
  return temaSalvo() ?? (consultaEscuro()?.matches ? "dark" : "light");
}

export function salvarTema(theme) {
  try { localStorage.setItem(CHAVE, theme); localStorage.removeItem(CHAVE_ANTIGA); } catch { /* navegação privada */ }
}

/** Avisa quando o aparelho troca de tema (só importa sem escolha salva). */
export function aoMudarTemaDoAparelho(callback) {
  const consulta = consultaEscuro();
  if (!consulta?.addEventListener) return () => {};
  const ouvir = () => { if (!temaSalvo()) callback(temaAtual()); };
  consulta.addEventListener("change", ouvir);
  return () => consulta.removeEventListener("change", ouvir);
}

export function applyTheme(theme = temaAtual()) {
  const root = document.documentElement;
  const isDark = theme === "dark";

  root.classList.toggle("dark", isDark);
  root.style.colorScheme = isDark ? "dark" : "light";
  root.dataset.theme = isDark ? "dark" : "light";
  // Barra do navegador no celular acompanha o tema.
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isDark ? "#020617" : "#15803d");
}
