import { useEffect, useState } from "react";
import { supabasePublico } from "../utils/supabase";

/** Dados públicos da escola (números, agenda, seleção, destaques, notícias). */
export function useSitePublico(escolaId) {
  const [estado, setEstado] = useState({ dados: null, carregando: Boolean(escolaId), erro: null });

  useEffect(() => {
    if (!escolaId) return undefined;
    let ativo = true;
    supabasePublico.rpc("site_publico", { p_escola_id: escolaId })
      .then(({ data, error }) => {
        if (ativo) setEstado({ dados: error ? null : data, carregando: false, erro: error || null });
      })
      .catch((erro) => { if (ativo) setEstado({ dados: null, carregando: false, erro }); });
    return () => { ativo = false; };
  }, [escolaId]);

  return estado;
}
