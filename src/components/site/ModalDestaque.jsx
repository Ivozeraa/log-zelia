import { useState } from "react";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { linkValido } from "../../site/util";
import { Campo, CampoImagem, Escolha } from "./campos";

const TEMAS = [["verde", "Verde"], ["dourado", "Dourado"], ["escuro", "Escuro"]];

/** Cria ou edita um slide do carrossel. onSalvar(dados, arquivoNovo) */
export function ModalDestaque({ inicial, salvando, onFechar, onSalvar }) {
  const [form, setForm] = useState(() => ({ chapeu: "", titulo: "", texto: "", botao_rotulo: "", botao_link: "", tema: "verde", publicado: true, inicio_em: "", fim_em: "", imagem_path: null, ...inicial }));
  const [arquivo, setArquivo] = useState(null);
  const [erro, setErro] = useState("");
  const alterar = (campo) => (e) => { setErro(""); setForm((f) => ({ ...f, [campo]: e.target.type === "checkbox" ? e.target.checked : e.target.value })); };

  const enviar = (e) => {
    e.preventDefault();
    const rotulo = form.botao_rotulo?.trim();
    const link = form.botao_link?.trim();
    if ((form.titulo || "").trim().length < 3) return setErro("Escreva um título com pelo menos 3 caracteres.");
    if (Boolean(rotulo) !== Boolean(link)) return setErro("Preencha o texto e o link do botão, ou deixe os dois vazios.");
    if (link && !linkValido(link)) return setErro("Link inválido. Use uma seção do site (#selecao), uma página (/login) ou um endereço https://.");
    if (form.inicio_em && form.fim_em && form.fim_em < form.inicio_em) return setErro("O fim precisa ser depois do início.");
    return onSalvar({ ...form, botao_rotulo: rotulo, botao_link: link }, arquivo);
  };

  return (
    <Modal isOpen onClose={() => !salvando && onFechar()} title={inicial?.id ? "Editar slide" : "Novo slide do carrossel"}>
      <form onSubmit={enviar} className="flex flex-col gap-4" noValidate>
        <Campo rotulo="Título" value={form.titulo} onChange={alterar("titulo")} maxLength={80} placeholder="Ex.: Seleção 2027 aberta" />
        <Campo rotulo="Linha acima do título (opcional)" value={form.chapeu || ""} onChange={alterar("chapeu")} maxLength={80} placeholder="Ex.: Inscrições até 20/12" />
        <Campo rotulo="Texto (opcional)" multilinha linhas={3} value={form.texto || ""} onChange={alterar("texto")} maxLength={220} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Texto do botão" value={form.botao_rotulo || ""} onChange={alterar("botao_rotulo")} maxLength={30} placeholder="Ex.: Ler o edital" />
          <Campo rotulo="Link do botão" value={form.botao_link || ""} onChange={alterar("botao_link")} maxLength={500} placeholder="#selecao, /login ou https://" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Escolha rotulo="Cor do slide" value={form.tema} onChange={alterar("tema")} opcoes={TEMAS} />
          <Campo rotulo="Mostrar a partir de" type="date" value={form.inicio_em || ""} onChange={alterar("inicio_em")} />
          <Campo rotulo="Até (opcional)" type="date" value={form.fim_em || ""} onChange={alterar("fim_em")} />
        </div>
        <CampoImagem caminho={form.imagem_path} arquivo={arquivo} onArquivo={setArquivo} onRemover={() => { setArquivo(null); setForm((f) => ({ ...f, imagem_path: null })); }} />
        <label className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300"><input type="checkbox" className="h-4 w-4 accent-green-700" checked={form.publicado} onChange={alterar("publicado")} /> Publicado no site</label>
        {erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{erro}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
          <Button type="button" variant="secondary" onClick={onFechar} disabled={salvando}>Cancelar</Button>
          <Button type="submit" disabled={salvando}>{salvando ? "Salvando..." : "Salvar slide"}</Button>
        </div>
      </form>
    </Modal>
  );
}
