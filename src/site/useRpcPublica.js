import { useEffect, useState } from "react";
import { supabasePublico } from "../utils/supabase";

/** Chama uma RPC pública do site; `ativa` falso não chama. */
export function useRpcPublica(nome, parametros, ativa = true) {
  const chave = `${nome}:${JSON.stringify(parametros)}`;
  const [estado, setEstado] = useState({ chave: null, dados: null, erro: null });
  useEffect(() => {
    if (!ativa) return undefined;
    let vivo = true;
    supabasePublico.rpc(nome, JSON.parse(chave.slice(nome.length + 1)))
      .then(({ data, error }) => { if (vivo) setEstado({ chave, dados: error ? null : data, erro: error || null }); })
      .catch((erro) => { if (vivo) setEstado({ chave, dados: null, erro }); });
    return () => { vivo = false; };
  }, [nome, chave, ativa]);
  // Enquanto a resposta da chave atual não chegou, está carregando (e não mostra a anterior).
  const atual = estado.chave === chave;
  return { dados: atual ? estado.dados : null, erro: atual ? estado.erro : null, carregando: ativa && !atual };
}
