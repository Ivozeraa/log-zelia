import { useEffect, useRef, useState } from "react";
import { FaUpload, FaTrash, FaSignature } from "react-icons/fa";
import { Btn, ConfirmDialog } from "./ui";
import { baixarAssinatura, enviarAssinatura, removerAssinatura } from "../../services/selecaoService";
import { prepararAssinatura } from "../../utils/selecao/assinaturaImagem";
import { notify } from "../../utils/notify";

/**
 * Assinatura digitalizada do(a) diretor(a), da escola (vale para todos os
 * processos). Enviar e remover valem na hora; "usar no PDF" é do modelo.
 */
export function AssinaturaDiretor({ escolaId, usar, onUsarChange }) {
  const [imagem, setImagem] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [removendo, setRemovendo] = useState(false);
  const [confirmarRemocao, setConfirmarRemocao] = useState(false);
  const entrada = useRef(null);

  useEffect(() => {
    let ativo = true;
    baixarAssinatura(escolaId)
      .then((url) => { if (ativo) setImagem(url); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [escolaId]);

  const escolher = async (evento) => {
    const arquivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!arquivo) return;
    setEnviando(true);
    try {
      const png = await prepararAssinatura(arquivo);
      await enviarAssinatura(escolaId, png);
      setImagem(await baixarAssinatura(escolaId));
      notify.success("Assinatura enviada. Ela aparece nos próximos PDFs do resultado.");
    } catch (e) {
      notify.error(e.message);
    } finally {
      setEnviando(false);
    }
  };

  const remover = async () => {
    setRemovendo(true);
    try {
      await removerAssinatura(escolaId);
      setImagem(null);
      setConfirmarRemocao(false);
      notify.success("Assinatura removida.");
    } catch (e) {
      notify.error(e.message);
    } finally {
      setRemovendo(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700 md:col-span-2">
      <div className="flex flex-col gap-1">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100"><FaSignature /> Assinatura digitalizada do(a) diretor(a)</p>
        <p className="text-xs text-slate-500">Foto ou escaneamento da assinatura em papel branco (PNG ou JPG). O fundo claro fica transparente e as margens são recortadas. Vale para todos os processos da escola e só a equipe da seleção vê.</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex h-24 w-full items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white sm:w-72 dark:border-slate-600">
          {carregando ? <span className="text-xs text-slate-400">Carregando...</span>
            : imagem ? <img src={imagem} alt="Assinatura digitalizada" className="max-h-20 max-w-[16rem] object-contain" />
            : <span className="text-xs text-slate-400">Nenhuma assinatura enviada</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={entrada} type="file" accept="image/png,image/jpeg" className="hidden" onChange={escolher} aria-label="Arquivo da assinatura" />
          <Btn size="sm" variant="secondary" onClick={() => entrada.current?.click()} disabled={enviando}><FaUpload /> {enviando ? "Enviando..." : imagem ? "Trocar imagem" : "Enviar imagem"}</Btn>
          {imagem && <Btn size="sm" variant="ghost" className="text-red-600" onClick={() => setConfirmarRemocao(true)}><FaTrash /> Remover</Btn>}
        </div>
      </div>
      {imagem && (
        <label className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-200">
          <input type="checkbox" className="h-5 w-5 accent-green-600" checked={usar !== false} onChange={(e) => onUsarChange(e.target.checked)} />
          Incluir a assinatura no PDF deste processo (salve o modelo para aplicar)
        </label>
      )}
      <ConfirmDialog open={confirmarRemocao} busy={removendo} onClose={() => setConfirmarRemocao(false)} onConfirm={remover} title="Remover assinatura" confirmLabel="Remover" tone="danger">
        <p>A assinatura digitalizada deixa de aparecer nos PDFs de todos os processos da escola. PDFs já baixados não mudam.</p>
      </ConfirmDialog>
    </div>
  );
}
