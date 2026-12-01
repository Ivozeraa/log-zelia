import { useEffect, useRef, useState } from "react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { supabase } from "../../utils/supabase";
import { notify } from "../../utils/notify";
import { criarNotificacaoSuspensao } from "../../utils/ocorrenciasLista";

/**
 * Edição de uma ocorrência. O estado do formulário nasce da ocorrência
 * recebida; a tela deve montar o componente com key={ocorrencia.id}.
 */
export function ModalEditarOcorrencia({ aberto, ocorrencia, alunos, user, onFechar, onSalvo }) {
  const [editCategoria, setEditCategoria] = useState(ocorrencia?.categoria || "");
  const [editTipo, setEditTipo] = useState(ocorrencia?.tipo || "");
  const [editDescricao, setEditDescricao] = useState(ocorrencia?.descricao || "");
  const [editDataOcorrido, setEditDataOcorrido] = useState(ocorrencia?.data_ocorrido || "");
  const [editDataInicio, setEditDataInicio] = useState(ocorrencia?.data_inicio || "");
  const [editDataFim, setEditDataFim] = useState(ocorrencia?.data_fim || "");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editCategoriaOpen, setEditCategoriaOpen] = useState(false);
  const [editTipoOpen, setEditTipoOpen] = useState(false);
  const modalRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        setEditCategoriaOpen(false);
        setEditTipoOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleSaveEdit(event) {
    event.preventDefault();
    if (!ocorrencia) return;

    if (!editCategoria || !editTipo || !editDataOcorrido) {
      notify.warning("Preencha a categoria, tipo e data da ocorrência.");
      return;
    }
    if (editCategoria === "suspensao" && (!editDataInicio || !editDataFim)) {
      notify.warning("Preencha as datas de início e término para suspensão.");
      return;
    }

    setSavingEdit(true);

    const payload = {
      categoria: editCategoria,
      tipo: editTipo,
      descricao: editDescricao,
      data_ocorrido: editDataOcorrido,
      professor_nome: ocorrencia.professor_nome || user?.nome,
    };

    if (editCategoria === "suspensao") {
      payload.data_inicio = editDataInicio;
      payload.data_fim = editDataFim;
    } else {
      payload.data_inicio = null;
      payload.data_fim = null;
    }

    const { data: updatedData, error: updateError } = await supabase
      .from("ocorrencias")
      .update(payload)
      .eq("id", ocorrencia.id)
      .select();

    if (updateError || !updatedData || updatedData.length === 0) {
      notify.error("Erro ao atualizar ocorrência no banco.");
      setSavingEdit(false);
      return;
    }

    const updatedOccurrence = updatedData[0];

    if (
      editCategoria === "suspensao" &&
      ocorrencia.categoria !== "suspensao"
    ) {
      const alunoData = alunos.find((a) => a.id === ocorrencia.aluno_id);
      if (alunoData) {
        await criarNotificacaoSuspensao({
          alunoNome: alunoData.nome,
          escolaId: ocorrencia.escola_id || user.escola_id,
          alunoId: alunoData.id,
          dataInicio: editDataInicio,
          dataFim: editDataFim,
        });
      }
    }

    setSavingEdit(false);
    notify.success("Ocorrência atualizada com sucesso.");
    onSalvo(ocorrencia.id, updatedOccurrence);
  }

  return (
    <Modal
      isOpen={aberto}
      onClose={onFechar}
      title="Editar ocorrência"
    >
      <form onSubmit={handleSaveEdit} className="grid gap-4" ref={modalRef}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="relative flex flex-col gap-2">
            <label className="text-sm font-semibold text-slate-700">Tipo de advertência</label>
            <button
              type="button"
              onClick={() => { setEditCategoriaOpen((prev) => !prev); setEditTipoOpen(false); }}
              className="flex h-12 items-center justify-between rounded-xl border border-slate-300 bg-white px-3 text-left text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
            >
              <span>
                {editCategoria === "ocorrencia" ? "Ocorrência" : editCategoria === "suspensao" ? "Suspensão" : "Selecionar tipo"}
              </span>
              <span className="text-slate-500">▾</span>
            </button>
            {editCategoriaOpen && (
              <div className="absolute left-0 right-0 top-full z-40 mt-2 max-h-60 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
                <button
                  type="button"
                  onClick={() => { setEditCategoria("ocorrencia"); setEditDataInicio(""); setEditDataFim(""); setEditCategoriaOpen(false); }}
                  className="w-full px-3 py-3 text-left text-slate-900 transition hover:bg-slate-100"
                >Ocorrência</button>
                <button
                  type="button"
                  onClick={() => { setEditCategoria("suspensao"); setEditCategoriaOpen(false); }}
                  className="w-full px-3 py-3 text-left text-slate-900 transition hover:bg-slate-100"
                >Suspensão</button>
              </div>
            )}
          </div>

          <div className="relative flex flex-col gap-2">
            <label className="text-sm font-semibold text-slate-700">Tipo de situação</label>
            <button
              type="button"
              onClick={() => { setEditTipoOpen((prev) => !prev); setEditCategoriaOpen(false); }}
              className="flex h-12 items-center justify-between rounded-xl border border-slate-300 bg-white px-3 text-left text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
            >
              <span>
                {editTipo === "indisciplina" ? "Indisciplina"
                  : editTipo === "infrequencia" ? "Infrequência"
                  : editTipo === "atraso" ? "Atraso"
                  : editTipo === "desrespeito" ? "Desrespeito"
                  : editTipo === "outro" ? "Outro"
                  : "Selecionar situação"}
              </span>
              <span className="text-slate-500">▾</span>
            </button>
            {editTipoOpen && (
              <div className="absolute left-0 right-0 top-full z-40 mt-2 max-h-60 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
                {[
                  { value: "indisciplina", label: "Indisciplina" },
                  { value: "infrequencia", label: "Infrequência" },
                  { value: "atraso", label: "Atraso" },
                  { value: "desrespeito", label: "Desrespeito" },
                  { value: "outro", label: "Outro" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => { setEditTipo(opt.value); setEditTipoOpen(false); }}
                    className="w-full px-3 py-3 text-left text-slate-900 transition hover:bg-slate-100"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-slate-700">Data da ocorrência</label>
            <input
              type="date"
              value={editDataOcorrido}
              onChange={(e) => setEditDataOcorrido(e.target.value)}
              className="h-12 rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
            />
          </div>
          {editCategoria === "suspensao" && (
            <>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-slate-700">Data de início</label>
                <input
                  type="date"
                  value={editDataInicio}
                  onChange={(e) => setEditDataInicio(e.target.value)}
                  className="h-12 rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-slate-700">Data de término</label>
                <input
                  type="date"
                  value={editDataFim}
                  onChange={(e) => setEditDataFim(e.target.value)}
                  className="h-12 rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-slate-700">Descrição</label>
          <textarea
            value={editDescricao}
            onChange={(e) => setEditDescricao(e.target.value)}
            className="h-32 rounded-xl border border-slate-300 bg-white px-3 py-3 text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-200 resize-none"
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => { onFechar(); ; }}
            className="px-4 py-3"
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={savingEdit} className="px-4 py-3">
            {savingEdit ? "Salvando..." : "Salvar alterações"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
