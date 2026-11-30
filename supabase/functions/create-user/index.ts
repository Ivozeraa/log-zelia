import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Criação de usuários da plataforma.
// Regras (espelham src/pages/Management.jsx e src/pages/AdminEscolas.jsx):
//  - Super Admin global (role 1): cria Diretor, Coordenador, Professor ou Secretaria em qualquer escola.
//  - Diretor (2) e Coordenador (3): criam apenas perfis abaixo do seu (2 → 3,4,5; 3 → 4,5),
//    sempre na própria escola.
//  - Somente o Super Admin global cria outro Super Admin (sem escola).
//  - Qualquer outro chamador é recusado.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PERFIS_DE_ESCOLA = [2, 3, 4, 5];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) throw new Error("Configuração do Supabase incompleta.");

    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ error: "Não autenticado." }, 401);

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Valida a sessão do chamador (a chave anônima não é um usuário e é recusada aqui).
    const { data: { user: caller }, error: callerError } = await admin.auth.getUser(token);
    if (callerError || !caller) return json({ error: "Sessão inválida." }, 401);

    const { data: perfil, error: perfilError } = await admin
      .from("usuarios")
      .select("id, role_id, escola_id")
      .eq("id", caller.id)
      .maybeSingle();
    if (perfilError || !perfil) return json({ error: "Usuário sem perfil na plataforma." }, 403);

    const callerRole = Number(perfil.role_id);
    const isSuperAdmin = callerRole === 1;
    if (!isSuperAdmin && ![2, 3].includes(callerRole)) {
      return json({ error: "Você não tem permissão para criar usuários." }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const nome = String(body?.nome || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    const roleId = Number(body?.role_id);
    const criandoSuperAdmin = isSuperAdmin && roleId === 1;
    const escolaId = criandoSuperAdmin ? "" : isSuperAdmin ? String(body?.escola_id || "").trim() : String(perfil.escola_id || "");
    const pdt = roleId === 4 && Boolean(body?.pdt);

    if (!nome || !email || !password || (!criandoSuperAdmin && (!escolaId || !PERFIS_DE_ESCOLA.includes(roleId)))) {
      return json({ error: "Nome, e-mail, senha, escola e perfil são obrigatórios." }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "E-mail inválido." }, 400);
    if (password.length < 6) return json({ error: "A senha deve ter pelo menos 6 caracteres." }, 400);
    if (!isSuperAdmin && roleId <= callerRole) {
      return json({ error: "Você não pode criar um usuário com esse nível de acesso." }, 403);
    }

    if (!criandoSuperAdmin) {
      const { data: escola, error: escolaError } = await admin.from("escolas").select("id").eq("id", escolaId).maybeSingle();
      if (escolaError || !escola) return json({ error: "Escola não encontrada." }, 400);
    }

    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) return json({ error: error.message }, 400);

    const userId = data.user.id;
    const { error: insertError } = await admin.from("usuarios").insert({
      id: userId,
      nome,
      email,
      role_id: roleId,
      escola_id: escolaId || null,
      pdt,
    });

    if (insertError) {
      await admin.auth.admin.deleteUser(userId);
      return json({ error: insertError.message }, 400);
    }

    return json({
      success: true,
      user: { id: userId, nome, email, role_id: roleId, escola_id: escolaId || null, pdt, created_at: new Date().toISOString() },
    });
  } catch (err) {
    return json({ error: (err as Error)?.message || "Erro interno." }, 500);
  }
});
