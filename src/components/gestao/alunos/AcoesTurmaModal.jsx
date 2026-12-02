import { useState } from "react";
import { FaArrowRight } from "react-icons/fa";
import { Modal } from "../../ui/Modal";
import { Button } from "../../ui/Button";
import { CustomSelect } from "../../ui/CustomSelect";

const opcoes = (turmas, contagem, excluir) => turmas
  .filter((t) => String(t.id) !== String(excluir || ""))
  .map((t) => ({ value: String(t.id), label: `${t.nome} (${contagem.get(String(t.id)) || 0})` }));

/** Passa todos os alunos de uma turma para outra (ex.: virada do ano). */
export function TransferirTurmaModal({ aberto, turmas, contagem, turmaSugerida, salvando, onFechar, onConfirmar }) {
  const [origem, setOrigem] = useState(turmaSugerida || "");
  const [destino, setDestino] = useState("");
  const quantos = contagem.get(String(origem)) || 0;
  const nome = (id) => turmas.find((t) => String(t.id) === String(id))?.nome;

  return (
    <Modal isOpen={aberto} onClose={onFechar} title="Transferir turma inteira">
      <div className="flex flex-col gap-5">
        <p className="text-sm text-slate-600 dark:text-slate-300">Todos os alunos da turma de origem passam para a turma de destino. Use na virada do ano ou ao reorganizar turmas.</p>
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
          <CustomSelect label="De" value={origem} onChange={(v) => { setOrigem(v); if (v === destino) setDestino(""); }} placeholder="Turma de origem" options={opcoes(turmas, contagem)} showSearch />
          <FaArrowRight className="mx-auto mb-4 hidden text-slate-400 sm:block" aria-hidden="true" />
          <CustomSelect label="Para" value={destino} onChange={setDestino} placeholder="Turma de destino" options={opcoes(turmas, contagem, origem)} showSearch disabled={!origem} />
        </div>
        {origem && destino && (
          <p className="rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-800 dark:bg-blue-950/40 dark:text-blue-200">
            {quantos ? <><strong>{quantos}</strong> aluno(s) sairão de <strong>{nome(origem)}</strong> e irão para <strong>{nome(destino)}</strong>.</> : <>A turma <strong>{nome(origem)}</strong> não tem alunos.</>}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
          <Button type="button" variant="secondary" onClick={onFechar} disabled={salvando}>Cancelar</Button>
          <Button type="button" onClick={() => onConfirmar({ origem, destino })} disabled={!origem || !destino || !quantos || salvando}>
            {salvando ? "Transferindo..." : `Transferir ${quantos || ""} aluno(s)`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** Remove todos os alunos de uma turma, com confirmação por escrito. */
export function ExcluirTurmaModal({ aberto, turmas, contagem, turmaSugerida, salvando, onFechar, onConfirmar }) {
  const [turmaId, setTurmaId] = useState(turmaSugerida || "");
  const [palavra, setPalavra] = useState("");
  const quantos = contagem.get(String(turmaId)) || 0;
  const liberado = turmaId && quantos > 0 && palavra.trim().toUpperCase() === "EXCLUIR";

  return (
    <Modal isOpen={aberto} onClose={onFechar} title="Excluir alunos de uma turma">
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (liberado) onConfirmar(turmaId); }}>
        <CustomSelect label="Turma" value={turmaId} onChange={setTurmaId} placeholder="Escolha a turma" options={opcoes(turmas, contagem)} showSearch />
        {turmaId && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {quantos
              ? <p>Os <strong>{quantos}</strong> aluno(s) de <strong>{turmas.find((t) => String(t.id) === String(turmaId))?.nome}</strong> e as ocorrências deles serão apagados. <strong>Não há como desfazer.</strong></p>
              : <p>Essa turma não tem alunos.</p>}
          </div>
        )}
        <label className="flex flex-col gap-1 text-sm text-slate-700 dark:text-slate-300">
          <span>Digite <strong>EXCLUIR</strong> para confirmar</span>
          <input value={palavra} onChange={(e) => setPalavra(e.target.value)} autoComplete="off" className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-red-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onFechar} disabled={salvando}>Cancelar</Button>
          <Button type="submit" variant="destructive" disabled={!liberado || salvando}>{salvando ? "Excluindo..." : "Excluir alunos"}</Button>
        </div>
      </form>
    </Modal>
  );
}
