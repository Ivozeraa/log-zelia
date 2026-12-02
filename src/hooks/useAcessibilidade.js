import { useEffect, useState } from "react";
import { EVENTO, PADRAO, lerPreferencias, salvarPreferencias } from "../acessibilidade";

/** Lê e altera as preferências de acessibilidade, em sincronia entre abas. */
export function useAcessibilidade() {
  const [prefs, setPrefs] = useState(lerPreferencias);

  useEffect(() => {
    const sincronizar = () => setPrefs(lerPreferencias());
    window.addEventListener("storage", sincronizar);
    window.addEventListener(EVENTO, sincronizar);
    return () => {
      window.removeEventListener("storage", sincronizar);
      window.removeEventListener(EVENTO, sincronizar);
    };
  }, []);

  const alterar = (campo, valor) => salvarPreferencias({ ...lerPreferencias(), [campo]: valor });
  const restaurar = () => salvarPreferencias({ ...PADRAO });
  const personalizado = Object.keys(PADRAO).some((campo) => prefs[campo] !== PADRAO[campo]);

  return { prefs, alterar, restaurar, personalizado };
}
