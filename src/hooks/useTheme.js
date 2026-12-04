import { useEffect, useState } from "react";
import { aoMudarTemaDoAparelho, applyTheme, salvarTema, temaAtual } from "../theme";

export function useTheme() {
  const [theme, setTheme] = useState(temaAtual);

  useEffect(() => { applyTheme(theme); }, [theme]);

  useEffect(() => {
    const sincronizar = () => setTheme(temaAtual());
    window.addEventListener("storage", sincronizar);
    window.addEventListener("logview-theme-change", sincronizar);
    const pararAparelho = aoMudarTemaDoAparelho(setTheme);
    return () => {
      window.removeEventListener("storage", sincronizar);
      window.removeEventListener("logview-theme-change", sincronizar);
      pararAparelho();
    };
  }, []);

  // Só grava quando a pessoa escolhe; até lá o tema segue o aparelho.
  const toggleTheme = () => {
    const novo = theme === "dark" ? "light" : "dark";
    salvarTema(novo);
    setTheme(novo);
    window.dispatchEvent(new CustomEvent("logview-theme-change", { detail: novo }));
  };

  return { theme, toggleTheme };
}
