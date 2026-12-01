import { useMemo, useState } from "react";
import { FaPlus, FaTrash, FaEdit, FaSchool, FaPaste } from "react-icons/fa";
import { Badge, Btn, ConfirmDialog, Field, Input, Section, Textarea } from "./ui";
import { criarEscolaOrigem, atualizarEscolaOrigem, excluirEscolaOrigem } from "../../services/selecaoService";
import { REDES_ESCOLA, interpretarListaEscolas } from "../../utils/selecao/escolasOrigem";
import { notify } from "../../utils/notify";

function EscolhaRede({ value, onChange }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {REDES_ESCOLA.map((r) => (
        <button
          key={r.value}
          type="button"
          onClick={() => onChange(r.value)}
          className={`h-11 rounded-xl border text-sm font-semibold transition ${value === r.value ? "border-green-600 bg-green-700 text-white" : "border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"}`}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}

function LinhaEscola({ escola, usos, onEditar, onExcluir }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700">
      <FaSchool className="shrink-0 text-slate-400" />
      <span className="min-w-0 flex-1">
        <span className="font-semibold text-slate-900 dark:text-white">{escola.nome}</span>{" "}
        <Badge tone={escola.rede === "privada" ? "amber" : "green"}>{escola.rede === "privada" ? "Privada" : "Pública"}</Badge>
        {escola.municipio && <span className="ml-1 text-xs text-slate-500">· {escola.municipio}</span>}
        {usos > 0 && <span className="block text-xs text-slate-500">{usos} inscrição(ões) neste processo</span>}
      </span>
      <Btn size="sm" variant="ghost" onClick={() => onEditar(escola)} aria-label={`Editar ${escola.nome}`}><FaEdit /></Btn>
      <Btn size="sm" variant="ghost" className="text-red-600" onClick={() => onExcluir(escola)} aria-label={`Excluir ${escola.nome}`}><FaTrash /></Btn>
    </li>
  );
}

/** Configuração: escolas do município e externas criadas nas inscrições. */
export function EscolasOrigemConfig({ escolaId, escolas, candidatos, onSalva, onRemovida }) {
  const [nome, setNome] = useState("");
  const [rede, setRede] = useState("publica");
  const [colando, setColando] = useState(false);
  const [lista, setLista] = useState("");
  const [editando, setEditando] = useState(null);
  const [excluindo, setExcluindo] = useState(null);
  const [busy, setBusy] = useState(false);

  const usos = useMemo(() => {
    const mapa = {};
    for (const c of candidatos || []) if (c.escola_origem_id) mapa[c.escola_origem_id] = (mapa[c.escola_origem_id] || 0) + 1;
    return mapa;
  }, [candidatos]);
  const municipio = escolas.filter((e) => !e.externa);
  const externas = escolas.filter((e) => e.externa);
  const novasDaLista = useMemo(() => interpretarListaEscolas(lista, escolas), [lista, escolas]);

  const adicionar = async () => {
    if (nome.trim().length < 2) { notify.error("Informe o nome da escola."); return; }
    setBusy(true);
    try {
      onSalva(await criarEscolaOrigem({ escola_id: escolaId, nome, rede }));
      setNome("");
      notify.success("Escola adicionada.");
    } catch (e) {
      notify.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const adicionarLista = async () => {
    setBusy(true);
    let ok = 0;
    try {
      for (const item of novasDaLista) {
        onSalva(await criarEscolaOrigem({ escola_id: escolaId, ...item }));
        ok += 1;
      }
      notify.success(`${ok} escola(s) adicionada(s).`);
      setLista("");
      setColando(false);
    } catch (e) {
      notify.error(ok ? `${ok} adicionada(s); parou em um erro: ${e.message}` : e.message);
    } finally {
      setBusy(false);
    }
  };

  const salvarEdicao = async () => {
    if (editando.nome.trim().length < 2) { notify.error("Informe o nome da escola."); return; }
    setBusy(true);
    try {
      onSalva(await atualizarEscolaOrigem(editando.id, {
        nome: editando.nome, rede: editando.rede, externa: editando.externa, municipio: editando.externa ? editando.municipio : null,
      }));
      setEditando(null);
      notify.success("Escola atualizada.");
    } catch (e) {
      notify.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmarExclusao = async () => {
    setBusy(true);
    try {
      await excluirEscolaOrigem(excluindo.id);
      onRemovida(excluindo.id);
      setExcluindo(null);
      notify.success("Escola excluída.");
    } catch (e) {
      notify.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section
      title="Escolas de origem"
      subtitle="Escolas do município para escolher na inscrição. A rede da escola preenche a rede de origem do candidato. Valem para todos os processos."
      actions={<Btn size="sm" variant="secondary" className="whitespace-nowrap" onClick={() => setColando((v) => !v)}><FaPaste /> Colar lista</Btn>}
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_16rem_auto] md:items-end">
          <Field label="Nome da escola">
            <Input value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); adicionar(); } }} placeholder="Ex.: EEF Maria José" />
          </Field>
          <Field group label="Rede"><EscolhaRede value={rede} onChange={setRede} /></Field>
          <Btn onClick={adicionar} disabled={busy}><FaPlus /> Adicionar</Btn>
        </div>

        {colando && (
          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-slate-300 p-3 dark:border-slate-700">
            <Field label="Uma escola por linha" hint='Escolas privadas: acrescente "; privada" no fim da linha. Repetidas são ignoradas.'>
              <Textarea rows={5} value={lista} onChange={(e) => setLista(e.target.value)} placeholder={"EEF Maria José\nEEF Antônio Bezerra\nColégio São Francisco; privada"} />
            </Field>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">{novasDaLista.length} escola(s) nova(s) para adicionar</span>
              <Btn size="sm" onClick={adicionarLista} disabled={busy || !novasDaLista.length}><FaPlus /> Adicionar todas</Btn>
            </div>
          </div>
        )}

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Do município ({municipio.length})</p>
          {municipio.length ? (
            <ul className="flex flex-col gap-2">
              {municipio.map((e) => <LinhaEscola key={e.id} escola={e} usos={usos[e.id] || 0} onEditar={(x) => setEditando({ ...x, municipio: x.municipio || "" })} onExcluir={setExcluindo} />)}
            </ul>
          ) : <p className="text-sm text-slate-500">Nenhuma escola cadastrada. Adicione acima ou cole a lista.</p>}
        </div>

        {externas.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Externas, criadas nas inscrições ({externas.length})</p>
            <ul className="flex flex-col gap-2">
              {externas.map((e) => <LinhaEscola key={e.id} escola={e} usos={usos[e.id] || 0} onEditar={(x) => setEditando({ ...x, municipio: x.municipio || "" })} onExcluir={setExcluindo} />)}
            </ul>
          </div>
        )}
      </div>

      <ConfirmDialog open={Boolean(editando)} busy={busy} onClose={() => setEditando(null)} onConfirm={salvarEdicao} title="Editar escola" confirmLabel="Salvar">
        {editando && (
          <div className="flex flex-col gap-3">
            <Field label="Nome"><Input value={editando.nome} onChange={(e) => setEditando({ ...editando, nome: e.target.value })} /></Field>
            <Field group label="Rede"><EscolhaRede value={editando.rede} onChange={(v) => setEditando({ ...editando, rede: v })} /></Field>
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-green-600" checked={editando.externa} onChange={(e) => setEditando({ ...editando, externa: e.target.checked })} />
              Escola de fora do município
            </label>
            {editando.externa && <Field label="Município"><Input value={editando.municipio} onChange={(e) => setEditando({ ...editando, municipio: e.target.value })} /></Field>}
            <p className="text-xs text-slate-500">Inscrições já feitas mantêm a rede que foi registrada nelas.</p>
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog open={Boolean(excluindo)} busy={busy} onClose={() => setExcluindo(null)} onConfirm={confirmarExclusao} title="Excluir escola" confirmLabel="Excluir" tone="danger">
        {excluindo && (
          <p>
            Excluir <strong>{excluindo.nome}</strong> da lista?
            {usos[excluindo.id] ? ` As ${usos[excluindo.id]} inscrição(ões) que a usam mantêm o nome da escola, só perdem o vínculo com a lista.` : ""}
          </p>
        )}
      </ConfirmDialog>
    </Section>
  );
}
