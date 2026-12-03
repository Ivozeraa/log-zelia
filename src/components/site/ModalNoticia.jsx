import { useState } from "react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { CATEGORIAS_NOTICIA } from "../../site/util";
import { Campo, CampoImagem, Escolha } from "./campos";

/** Cria ou edita uma notícia do site. onSalvar(dados, arquivoNovo) */
export function ModalNoticia({ inicial, autorPadrao, salvando, onFechar, onSalvar }) {
  const [form, setForm] = useState(() => ({ titulo: "", resumo: "", corpo: "", categoria: "noticia", destaque: false, publicado: true, autor_nome: autorPadrao || "", imagem_path: null, ...inicial }));
  const [arquivo, setArquivo] = useState(null);
  const [erro, setErro] = useState("");
  const alterar = (campo) => (e) => { setErro(""); setForm((f) => ({ ...f, [campo]: e.target.type === "checkbox" ? e.target.checked : e.target.value })); };

  const enviar = (e) => {
    e.preventDefault();
    if ((form.titulo || "").trim().length < 3) return setErro("Escreva um título com pelo menos 3 caracteres.");
    return onSalvar(form, arquivo);
  };

  return (
    <Modal isOpen onClose={() => !salvando && onFechar()} title={inicial?.id ? "Editar notícia" : "Nova notícia"}>
      <form onSubmit={enviar} className="flex flex-col gap-4" noValidate>
        <Campo rotulo="Título" value={form.titulo} onChange={alterar("titulo")} maxLength={140} placeholder="Ex.: Alunos participam da feira de ciências" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Escolha rotulo="Categoria" value={form.categoria} onChange={alterar("categoria")} opcoes={CATEGORIAS_NOTICIA} />
          <Campo rotulo="Assinatura (opcional)" value={form.autor_nome || ""} onChange={alterar("autor_nome")} maxLength={80} placeholder="Ex.: Coordenação" />
        </div>
        <Campo rotulo="Resumo (opcional)" multilinha linhas={2} value={form.resumo || ""} onChange={alterar("resumo")} maxLength={300} dica="Aparece na lista de notícias." />
        <Campo rotulo="Texto completo" multilinha linhas={8} value={form.corpo || ""} onChange={alterar("corpo")} maxLength={10000} dica="Deixe uma linha em branco entre os parágrafos." />
        <CampoImagem caminho={form.imagem_path} arquivo={arquivo} onArquivo={setArquivo} onRemover={() => { setArquivo(null); setForm((f) => ({ ...f, imagem_path: null })); }} />
        <div className="flex flex-wrap gap-5">
          <label className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300"><input type="checkbox" className="h-4 w-4 accent-green-700" checked={form.publicado} onChange={alterar("publicado")} /> Publicada no site</label>
          <label className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300"><input type="checkbox" className="h-4 w-4 accent-green-700" checked={form.destaque} onChange={alterar("destaque")} /> Destaque</label>
        </div>
        {erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{erro}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
          <Button type="button" variant="secondary" onClick={onFechar} disabled={salvando}>Cancelar</Button>
          <Button type="submit" disabled={salvando}>{salvando ? "Salvando..." : "Salvar notícia"}</Button>
        </div>
      </form>
    </Modal>
  );
}
