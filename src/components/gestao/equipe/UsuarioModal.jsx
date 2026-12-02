import { useState } from "react";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { Modal } from "../../ui/Modal";
import { Button } from "../../ui/Button";
import { FormInput } from "../../ui/FormInput";
import { CustomSelect } from "../../ui/CustomSelect";
import { PAPEL_PROFESSOR, ehAdminGeral, papeisAtribuiveis } from "../papeis";
import { validarUsuario } from "../regras";

const VAZIO = { nome: "", email: "", password: "", role_id: "", escola_id: "", pdt: false };
/**
 * Formulário único para criar e editar usuários da equipe. Só oferece as
 * funções que quem está logado pode atribuir; a escola só aparece para o
 * administrador geral; "PDT" só faz sentido para professores.
 */
export function UsuarioModal({ aberto, usuarioLogado, inicial, escolas, salvando, onFechar, onSalvar }) {
  const novo = !inicial?.id;
  const [form, setForm] = useState(() => (inicial ? { ...VAZIO, ...inicial, role_id: String(inicial.role_id || ""), escola_id: inicial.escola_id || "" } : VAZIO));
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState("");
  const admin = ehAdminGeral(usuarioLogado);
  const professor = Number(form.role_id) === PAPEL_PROFESSOR;
  const alterar = (campo, valor) => { setErro(""); setForm((f) => ({ ...f, [campo]: valor })); };

  const enviar = (evento) => {
    evento.preventDefault();
    const problema = validarUsuario(form, { novo });
    if (problema) { setErro(problema); return; }
    onSalvar({ ...form, pdt: professor ? form.pdt : false, escola_id: admin ? form.escola_id || null : usuarioLogado.escola_id });
  };

  return (
    <Modal isOpen={aberto} onClose={onFechar} title={novo ? "Novo usuário" : "Editar usuário"}>
      <form onSubmit={enviar} className="flex flex-col gap-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormInput label="Nome completo" value={form.nome} onChange={(e) => alterar("nome", e.target.value)} placeholder="Ex.: Maria da Silva" autoFocus />
          <FormInput type="email" label="E-mail de acesso" value={form.email} onChange={(e) => alterar("email", e.target.value)} placeholder="email@escola.ce.gov.br" />
          <CustomSelect
            label="Função"
            value={form.role_id}
            onChange={(valor) => alterar("role_id", valor)}
            placeholder="Escolha a função"
            options={papeisAtribuiveis(usuarioLogado).map((p) => ({ value: String(p.id), label: p.rotulo }))}
          />
          {admin && (
            <CustomSelect
              label="Escola"
              value={form.escola_id}
              onChange={(valor) => alterar("escola_id", valor)}
              placeholder="Sem escola (acesso global)"
              options={[{ value: "", label: "Sem escola (acesso global)" }, ...escolas.map((e) => ({ value: e.id, label: e.nome }))]}
            />
          )}
          {novo && (
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300" htmlFor="senha-inicial">Senha inicial</label>
              <div className="relative">
                <input
                  id="senha-inicial"
                  type={mostrarSenha ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => alterar("password", e.target.value)}
                  placeholder="Mínimo de 6 caracteres"
                  autoComplete="new-password"
                  className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 pr-11 text-slate-900 outline-none transition focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button type="button" onClick={() => setMostrarSenha((v) => !v)} aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                  {mostrarSenha ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Repasse essa senha à pessoa; ela poderá trocá-la depois de entrar.</p>
            </div>
          )}
        </div>

        {professor && (
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-green-700" checked={form.pdt} onChange={(e) => alterar("pdt", e.target.checked)} />
            <span>
              <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">Professor Diretor de Turma (PDT)</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">Pode ser escolhido como PDT de uma turma nos horários e recebe as aulas de Formação para a Cidadania.</span>
            </span>
          </label>
        )}

        {erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{erro}</p>}

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
          <Button type="button" variant="secondary" onClick={onFechar} disabled={salvando}>Cancelar</Button>
          <Button type="submit" disabled={salvando}>{salvando ? "Salvando..." : novo ? "Criar usuário" : "Salvar alterações"}</Button>
        </div>
      </form>
    </Modal>
  );
}
