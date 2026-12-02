import { useState } from "react";
import { FaCheckCircle, FaDownload, FaFileUpload } from "react-icons/fa";
import { Modal } from "../../ui/Modal";
import { Button } from "../../ui/Button";
import { CustomSelect } from "../../ui/CustomSelect";
import { downloadCsv } from "../../../utils/alunosArquivos";
import { lerPlanilhaAlunos, modeloPlanilhaAlunos } from "../../../utils/planilhaAlunos";

// Alguns navegadores antigos não têm File.text().
const lerTexto = (arquivo) => (typeof arquivo.text === "function"
  ? arquivo.text()
  : new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result || ""));
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsText(arquivo, "utf-8");
  }));

/**
 * Importação em 3 passos: escolher a turma, enviar a planilha (só nome e
 * matrícula) e conferir antes de gravar. Nada é salvo até "Importar".
 */
export function ImportarAlunosModal({ aberto, turmas, turmaSugerida, matriculasExistentes, importando, onFechar, onImportar }) {
  const [turmaId, setTurmaId] = useState(turmaSugerida || "");
  const [arquivo, setArquivo] = useState(null);
  const [resultado, setResultado] = useState(null);
  const turma = turmas.find((t) => String(t.id) === String(turmaId));

  const ler = (texto, turmaEscolhida) => setResultado(lerPlanilhaAlunos(texto, { turmas, turmaPadrao: turmaEscolhida, matriculasExistentes }));

  const escolherArquivo = async (evento) => {
    const file = evento.target.files?.[0];
    evento.target.value = "";
    if (!file) return;
    const texto = await lerTexto(file);
    setArquivo({ nome: file.name, texto });
    ler(texto, turmaId);
  };

  const trocarTurma = (valor) => {
    setTurmaId(valor);
    if (arquivo) ler(arquivo.texto, valor);
  };

  const prontos = resultado?.linhas || [];

  return (
    <Modal isOpen={aberto} onClose={onFechar} title="Importar alunos por planilha">
      <div className="flex flex-col gap-5">
        <ol className="flex flex-col gap-4">
          <li className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">1. Turma dos alunos</p>
            <CustomSelect value={turmaId} onChange={trocarTurma} placeholder="Escolha a turma" options={turmas.map((t) => ({ value: String(t.id), label: t.nome }))} showSearch />
            <p className="text-xs text-slate-500 dark:text-slate-400">Para várias turmas no mesmo arquivo, inclua uma coluna “turma” com o nome da turma.</p>
          </li>
          <li className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">2. Planilha</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Colunas <strong>nome</strong> e <strong>matricula</strong>. Pode salvar do Excel como “CSV (separado por ponto e vírgula)”.</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={() => downloadCsv(modeloPlanilhaAlunos(), `modelo-alunos${turma ? `-${turma.nome}` : ""}.csv`)}>
                <FaDownload /> Baixar modelo
              </Button>
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md bg-green-700 px-4 text-sm font-medium text-white transition hover:bg-green-800">
                <FaFileUpload /> {arquivo ? "Trocar arquivo" : "Escolher arquivo"}
                <input type="file" accept=".csv,.txt,text/csv" className="sr-only" onChange={escolherArquivo} aria-label="Arquivo da planilha" />
              </label>
            </div>
            {arquivo && <p className="text-xs text-slate-500 dark:text-slate-400">Arquivo: {arquivo.nome}</p>}
          </li>
          {resultado && (
            <li className="flex flex-col gap-2">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">3. Conferência</p>
              {prontos.length > 0 && (
                <div className="rounded-2xl border border-green-200 bg-green-50 p-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/30 dark:text-green-200">
                  <p className="flex items-center gap-2 font-semibold"><FaCheckCircle /> {prontos.length} aluno(s) prontos para importar</p>
                  <ul className="mt-2 max-h-32 overflow-y-auto text-xs">
                    {prontos.slice(0, 50).map((l) => <li key={l.matricula}>{l.matricula} · {l.nome}{!turma ? ` · ${turmas.find((t) => t.id === l.turma_id)?.nome || ""}` : ""}</li>)}
                    {prontos.length > 50 && <li>... e mais {prontos.length - 50}</li>}
                  </ul>
                </div>
              )}
              {resultado.erros.length > 0 && (
                <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                  <p className="font-semibold">{resultado.erros.length} problema(s) — essas linhas não serão importadas:</p>
                  <ul className="mt-1 max-h-32 list-disc overflow-y-auto pl-5 text-xs">{resultado.erros.map((e) => <li key={e}>{e}</li>)}</ul>
                </div>
              )}
            </li>
          )}
        </ol>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
          <Button type="button" variant="secondary" onClick={onFechar} disabled={importando}>Cancelar</Button>
          <Button type="button" onClick={() => onImportar(prontos)} disabled={!prontos.length || importando}>
            {importando ? "Importando..." : prontos.length ? `Importar ${prontos.length} aluno(s)` : "Importar"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
