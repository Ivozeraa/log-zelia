import { useMemo, useState } from "react";
import { Modal } from "../../ui/Modal";
import { Button } from "../../ui/Button";
import { FormInput } from "../../ui/FormInput";
import { CustomSelect } from "../../ui/CustomSelect";
import { SITUACOES, validarAluno } from "../regras";

const VAZIO = { nome: "", matricula: "", escola_id: "", turma_id: "", status: "normal", responsavel_nome: "", responsavel_whatsapp: "", whatsapp_opt_in: false };

/** Cadastro e edição de um aluno, com os dados do responsável. */
export function AlunoModal({ aberto, inicial, escolas, turmas, turmaSugerida, salvando, onFechar, onSalvar }) {
  const novo = !inicial?.id;
  const [form, setForm] = useState(() => {
    if (inicial) {
      return {
        ...VAZIO,
        ...Object.fromEntries(Object.keys(VAZIO).map((k) => [k, inicial[k] ?? VAZIO[k]])),
        escola_id: String(inicial.escola_id || ""),
        turma_id: String(inicial.turma_id || ""),
        whatsapp_opt_in: Boolean(inicial.responsavel_whatsapp_opt_in_em),
      };
    }
    const turma = turmas.find((t) => String(t.id) === String(turmaSugerida));
    return { ...VAZIO, escola_id: String(turma?.escola_id || (escolas.length === 1 ? escolas[0].id : "")), turma_id: turma ? String(turma.id) : "" };
  });
  const [erro, setErro] = useState("");
  const alterar = (campo, valor) => { setErro(""); setForm((f) => ({ ...f, [campo]: valor })); };

  const turmasDaEscola = useMemo(
    () => turmas.filter((t) => !form.escola_id || String(t.escola_id) === String(form.escola_id)).map((t) => ({ value: String(t.id), label: t.nome })),
    [turmas, form.escola_id],
  );

  const enviar = (evento) => {
    evento.preventDefault();
    const problema = validarAluno(form);
    if (problema) { setErro(problema); return; }
    onSalvar(form);
  };

  return (
    <Modal isOpen={aberto} onClose={onFechar} title={novo ? "Novo aluno" : "Editar aluno"}>
      <form onSubmit={enviar} className="flex flex-col gap-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FormInput label="Nome completo" value={form.nome} onChange={(e) => alterar("nome", e.target.value)} placeholder="Nome do aluno" autoFocus />
          </div>
          <FormInput label="Matrícula" value={form.matricula} onChange={(e) => alterar("matricula", e.target.value)} placeholder="Número de matrícula" />
          <CustomSelect label="Situação" value={form.status} onChange={(v) => alterar("status", v)} options={SITUACOES.map(({ value, label }) => ({ value, label }))} />
          {escolas.length > 1 && (
            <CustomSelect label="Escola" value={form.escola_id} onChange={(v) => { alterar("escola_id", v); alterar("turma_id", ""); }} placeholder="Escolha a escola" options={escolas.map((e) => ({ value: String(e.id), label: e.nome }))} />
          )}
          <CustomSelect label="Turma" value={form.turma_id} onChange={(v) => alterar("turma_id", v)} placeholder="Escolha a turma" emptyLabel="Nenhuma turma nesta escola" options={turmasDaEscola} showSearch />
        </div>

        <fieldset className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
          <legend className="px-1 text-sm font-semibold text-slate-800 dark:text-slate-100">Responsável (avisos por WhatsApp)</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput label="Nome do responsável" value={form.responsavel_nome} onChange={(e) => alterar("responsavel_nome", e.target.value)} />
            <FormInput label="WhatsApp com DDD" type="tel" placeholder="(88) 99999-9999" value={form.responsavel_whatsapp} onChange={(e) => setForm((f) => ({ ...f, responsavel_whatsapp: e.target.value, whatsapp_opt_in: false }))} />
          </div>
          <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm leading-5 text-slate-700 dark:text-slate-300">
            <input type="checkbox" className="mt-1 h-4 w-4 rounded accent-green-700" checked={form.whatsapp_opt_in} onChange={(e) => alterar("whatsapp_opt_in", e.target.checked)} />
            <span>O responsável autorizou receber avisos da escola neste número e tenho o registro dessa autorização.</span>
          </label>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Sem autorização nenhum aviso é enviado. Trocar o número exige nova autorização.</p>
        </fieldset>

        {erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{erro}</p>}

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
          <Button type="button" variant="secondary" onClick={onFechar} disabled={salvando}>Cancelar</Button>
          <Button type="submit" disabled={salvando}>{salvando ? "Salvando..." : novo ? "Cadastrar aluno" : "Salvar alterações"}</Button>
        </div>
      </form>
    </Modal>
  );
}
