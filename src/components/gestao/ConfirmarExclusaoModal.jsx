import { useState } from "react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";

/**
 * Confirmação de exclusão. modo "senha": pede a senha de quem exclui;
 * modo "palavra": pede para digitar EXCLUIR.
 */
export function ConfirmarExclusaoModal({ aberto, titulo, children, modo = "palavra", rotuloBotao = "Excluir", excluindo, onFechar, onConfirmar }) {
  const [valor, setValor] = useState("");
  const liberado = modo === "senha" ? valor.length > 0 : valor.trim().toUpperCase() === "EXCLUIR";
  const fechar = () => { setValor(""); onFechar(); };

  return (
    <Modal isOpen={aberto} onClose={fechar} title={titulo}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => { e.preventDefault(); if (liberado) onConfirmar(valor); }}
      >
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {children}
          <p className="mt-2 font-semibold">Essa ação não pode ser desfeita.</p>
        </div>
        <label className="flex flex-col gap-1 text-sm text-slate-700 dark:text-slate-300">
          {modo === "senha" ? "Digite sua senha para confirmar" : <span>Digite <strong>EXCLUIR</strong> para confirmar</span>}
          <input
            type={modo === "senha" ? "password" : "text"}
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            autoComplete={modo === "senha" ? "current-password" : "off"}
            className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-red-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={fechar} disabled={excluindo}>Cancelar</Button>
          <Button type="submit" variant="destructive" disabled={!liberado || excluindo}>{excluindo ? "Excluindo..." : rotuloBotao}</Button>
        </div>
      </form>
    </Modal>
  );
}
