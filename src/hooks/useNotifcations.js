import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { supabase } from "../utils/supabase";
import { useAuth } from "./useAuth";

export const useNotificacoes = () => {
  const { user } = useAuth();
  const [notificacoes, setNotificacoes] = useState([]);
  const [loading, setLoading] = useState(true);

  const naoLidas = notificacoes.filter((n) => !n.lida).length;

  // Carrega notificações iniciais. Notificações com usuario_id são privadas
  // e ficam visíveis somente para o destinatário (ou para o administrador global).
  const userId = user?.id;
  const userRoleId = user?.role_id;
  const userEscolaId = user?.escola_id;
  const carregar = useCallback(async () => {
    if (!userId) return;

    const query = supabase
      .from("notificacoes")
      .select("id, mensagem, lida, aluno_id, criado_em, escola_id, usuario_id")
      .order("criado_em", { ascending: false })
      .limit(30);

    if (userRoleId !== 1 && userEscolaId) {
      query.eq("escola_id", userEscolaId);
    }

    const { data } = await query;
    setNotificacoes(data || []);
    setLoading(false);
  }, [userId, userEscolaId, userRoleId]);

  const recarregar = useEffectEvent(() => { void carregar(); });
  useEffect(() => {
    recarregar();
  }, [userId, userEscolaId, userRoleId]);

  // Escuta inserções em tempo real. A RLS do banco garante que uma
  // notificação destinada a um PDT não seja entregue a outro professor.
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`notificacoes-realtime-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notificacoes",
          ...(userRoleId !== 1 && userEscolaId
            ? { filter: `escola_id=eq.${userEscolaId}` }
            : {}),
        },
        (payload) => {
          const notification = payload.new;

          // Camada extra no cliente para manter a regra de destinatário
          // mesmo caso a configuração de Realtime esteja mais permissiva.
          if (
            userRoleId !== 1 &&
            notification.usuario_id &&
            String(notification.usuario_id) !== String(userId)
          ) {
            return;
          }

          setNotificacoes((prev) => {
            if (prev.some((item) => item.id === notification.id)) return prev;
            return [notification, ...prev].slice(0, 30);
          });
        },
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [userId, userEscolaId, userRoleId]);

  // Marca uma notificação como lida
  const marcarComoLida = useCallback(async (id) => {
    await supabase.from("notificacoes").update({ lida: true }).eq("id", id);
    setNotificacoes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, lida: true } : n)),
    );
  }, []);

  // Marca todas como lidas
  const marcarTodasComoLidas = useCallback(async () => {
    if (!user) return;

    const ids = notificacoes.filter((n) => !n.lida).map((n) => n.id);
    if (ids.length === 0) return;

    await supabase.from("notificacoes").update({ lida: true }).in("id", ids);
    setNotificacoes((prev) => prev.map((n) => ({ ...n, lida: true })));
  }, [notificacoes, user]);

  return { notificacoes, naoLidas, loading, marcarComoLida, marcarTodasComoLidas };
};
