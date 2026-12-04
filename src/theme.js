export function applyTheme(theme = localStorage.getItem("theme") || "light") {
  const root = document.documentElement;
  const isDark = theme === "dark";

  root.classList.toggle("dark", isDark);
  root.style.colorScheme = isDark ? "dark" : "light";
  root.dataset.theme = isDark ? "dark" : "light";
  // Barra do navegador no celular acompanha o tema.
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isDark ? "#020617" : "#15803d");
}
