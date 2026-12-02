import { useEffect, useMemo, useState, useEffectEvent } from "react";
import {
  FaCheckCircle,
  FaCog,
  FaLayerGroup,
  FaPlus,
  FaSave,
  FaTools,
  FaToggleOn,
} from "react-icons/fa";
import { supabase } from "../utils/supabase";
import { Button } from "../components/ui/Button";
import { Modal } from "../components/ui/Modal";
import { CabecalhoAdmin } from "../components/admin/CabecalhoAdmin";
import { notify } from "../utils/notify";

export const AdminRecursos = () => {
  const [resources, setResources] = useState([]);
  const [plans, setPlans] = useState([]);
  const [planResources, setPlanResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ chave: "", nome: "", descricao: "", ativo: true });

  const load = async () => {
    const [resourcesRes, plansRes, planResourcesRes] = await Promise.all([
      supabase.from("logview_recursos").select("id, chave, nome, descricao, ativo, created_at").order("nome"),
      supabase.from("logview_planos").select("id, chave, nome, ativo").order("preco_mensal"),
      supabase.from("logview_plano_recursos").select("plano_id, recurso_id, habilitado"),
    ]);

    const error = resourcesRes.error || plansRes.error || planResourcesRes.error;
    if (error) {
      console.error(error);
      notify.error("Não foi possível carregar os recursos.");
      setLoading(false);
      return;
    }

    setResources(resourcesRes.data || []);
    setPlans(plansRes.data || []);
    setPlanResources(planResourcesRes.data || []);
    setLoading(false);
  };

  // Carrega ao abrir a tela usando sempre a versão atual da função.
  const carregarAoAbrir = useEffectEvent(() => { void load(); });
  useEffect(() => { carregarAoAbrir(); }, []);

  const planMap = useMemo(() => {
    return plans.map((plan) => ({
      ...plan,
      recursos: resources.filter((resource) =>
        planResources.some((row) => row.plano_id === plan.id && row.recurso_id === resource.id && row.habilitado)
      ),
    }));
  }, [plans, resources, planResources]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ chave: "", nome: "", descricao: "", ativo: true });
    setCreating(true);
  };

  const openEdit = (resource) => {
    setEditingId(resource.id);
    setForm({
      chave: resource.chave,
      nome: resource.nome,
      descricao: resource.descricao || "",
      ativo: resource.ativo,
    });
    setCreating(true);
  };

  const saveResource = async (event) => {
    event.preventDefault();
    const chave = form.chave.trim().toLowerCase().replace(/\s+/g, "_");
    const nome = form.nome.trim();
    const descricao = form.descricao.trim();

    if (!chave || !nome) {
      notify.error("Informe a chave e o nome do recurso.");
      return;
    }

    setSavingId(editingId || "new");
    const payload = { chave, nome, descricao: descricao || null, ativo: form.ativo };
    const result = editingId
      ? await supabase.from("logview_recursos").update(payload).eq("id", editingId)
      : await supabase.from("logview_recursos").insert(payload);

    if (result.error) {
      console.error(result.error);
      notify.error(result.error.message || "Não foi possível salvar o recurso.");
      setSavingId(null);
      return;
    }

    await supabase.from("logview_auditoria").insert({
      acao: editingId ? "alterar" : "criar",
      entidade: "recurso",
      entidade_id: editingId || null,
      detalhes: { chave, nome, descricao, ativo: form.ativo },
    });

    setCreating(false);
    setSavingId(null);
    notify.success(editingId ? "Recurso atualizado." : "Recurso criado.");
    await load();
  };

  const toggleResource = async (resource) => {
    setSavingId(resource.id);
    const { error } = await supabase
      .from("logview_recursos")
      .update({ ativo: !resource.ativo })
      .eq("id", resource.id);

    if (error) {
      console.error(error);
      notify.error("Não foi possível alterar o status do recurso.");
      setSavingId(null);
      return;
    }

    await supabase.from("logview_auditoria").insert({
      acao: "alterar",
      entidade: "recurso",
      entidade_id: resource.id,
      detalhes: { campo: "ativo", anterior: resource.ativo, novo: !resource.ativo },
    });

    setSavingId(null);
    notify.success(resource.ativo ? "Recurso desativado." : "Recurso ativado.");
    await load();
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-6 text-slate-900 dark:text-white">
      <CabecalhoAdmin
        subtitulo="Módulos da plataforma e em quais planos cada um vem habilitado."
        acoes={<Button onClick={openCreate}><FaPlus /> Novo recurso</Button>}
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center gap-3"><FaTools className="text-green-600" /><div><p className="text-sm text-slate-500 dark:text-slate-400">Recursos</p><p className="text-2xl font-bold text-slate-900 dark:text-white">{loading ? "—" : resources.length}</p></div></div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center gap-3"><FaCheckCircle className="text-green-600" /><div><p className="text-sm text-slate-500 dark:text-slate-400">Ativos</p><p className="text-2xl font-bold text-slate-900 dark:text-white">{loading ? "—" : resources.filter((r) => r.ativo).length}</p></div></div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center gap-3"><FaLayerGroup className="text-green-600" /><div><p className="text-sm text-slate-500 dark:text-slate-400">Planos</p><p className="text-2xl font-bold text-slate-900 dark:text-white">{loading ? "—" : plans.length}</p></div></div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {loading ? <div className="p-8 text-center text-sm text-slate-500">Carregando recursos...</div> : resources.map((resource) => (
            <div key={resource.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-slate-900 dark:text-white">{resource.nome}</h2>
                  <span className="rounded-full bg-slate-100 px-2 py-1 font-mono text-[0.6875rem] text-slate-500 dark:bg-slate-800 dark:text-slate-300">{resource.chave}</span>
                  <span className={resource.ativo ? "rounded-full bg-green-100 px-2 py-1 text-[0.6875rem] font-semibold text-green-700 dark:bg-green-950/40 dark:text-green-400" : "rounded-full bg-slate-100 px-2 py-1 text-[0.6875rem] font-semibold text-slate-500 dark:bg-slate-800"}>{resource.ativo ? "Ativo" : "Inativo"}</span>
                </div>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{resource.descricao || "Sem descrição."}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {planMap.map((plan) => {
                    const enabled = plan.recursos.some((item) => item.id === resource.id);
                    return <span key={plan.id} className={enabled ? "rounded-lg bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700 dark:bg-green-950/30 dark:text-green-400" : "rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-400 dark:bg-slate-800/60"}>{plan.nome}: {enabled ? "habilitado" : "não habilitado"}</span>;
                  })}
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <button type="button" onClick={() => openEdit(resource)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><FaCog /> Editar</button>
                <button type="button" disabled={savingId === resource.id} onClick={() => void toggleResource(resource)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><FaToggleOn /> {resource.ativo ? "Desativar" : "Ativar"}</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {creating && (
        <Modal isOpen onClose={() => savingId === null && setCreating(false)} title={editingId ? "Editar recurso" : "Novo recurso"}>
          <form onSubmit={saveResource} className="flex flex-col gap-4">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">Chave (identificador interno)
              <input value={form.chave} disabled={Boolean(editingId)} onChange={(e) => setForm({ ...form, chave: e.target.value })} placeholder="ex.: chamados" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-mono text-sm outline-none focus:border-green-500 disabled:bg-slate-100 dark:border-slate-600 dark:bg-slate-950 dark:text-white dark:disabled:bg-slate-800" />
              {editingId && <span className="mt-1 block text-xs text-slate-500">A chave não muda depois de criada, porque o sistema usa esse nome.</span>}
            </label>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">Nome
              <input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Nome exibido" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 outline-none focus:border-green-500 dark:border-slate-600 dark:bg-slate-950 dark:text-white" />
            </label>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">Descrição
              <textarea value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} rows={3} className="mt-1 w-full resize-none rounded-xl border border-slate-300 px-3 py-3 outline-none focus:border-green-500 dark:border-slate-600 dark:bg-slate-950 dark:text-white" />
            </label>
            <label className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-200"><input type="checkbox" className="h-4 w-4 accent-green-700" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} /> Recurso ativo</label>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
              <Button type="button" variant="secondary" onClick={() => setCreating(false)} disabled={savingId !== null}>Cancelar</Button>
              <Button type="submit" disabled={savingId !== null}><FaSave /> {savingId ? "Salvando..." : "Salvar recurso"}</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
