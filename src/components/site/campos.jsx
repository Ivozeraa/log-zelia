import { useId, useState } from "react";
import { FaImage, FaTrash } from "react-icons/fa";
import { urlImagem } from "../../site/util";

const ENTRADA = "w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-slate-900 outline-none focus:border-green-600 dark:border-slate-700 dark:bg-slate-950 dark:text-white";

/** Campo de texto com rótulo ligado (input ou textarea). */
export function Campo({ rotulo, dica, multilinha, linhas = 4, className = "", ...props }) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold text-slate-700 dark:text-slate-300">{rotulo}</label>
      {multilinha
        ? <textarea id={id} rows={linhas} className={`${ENTRADA} py-2.5`} {...props} />
        : <input id={id} className={`${ENTRADA} h-11`} {...props} />}
      {dica && <span className="text-xs text-slate-500 dark:text-slate-400">{dica}</span>}
    </div>
  );
}

export function Escolha({ rotulo, opcoes, ...props }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-slate-700 dark:text-slate-300">{rotulo}</label>
      <select id={id} className={`${ENTRADA} h-11`} {...props}>
        {opcoes.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
      </select>
    </div>
  );
}

/** Escolha de foto com prévia. `arquivo` é o File novo (ainda não enviado). */
export function CampoImagem({ caminho, arquivo, onArquivo, onRemover }) {
  const id = useId();
  const [previa, setPrevia] = useState(null);
  const url = previa || urlImagem(caminho);
  const escolher = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setPrevia(URL.createObjectURL(f));
    onArquivo(f);
  };
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Foto</span>
      <div className="flex items-center gap-3">
        <div className="flex h-20 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-900">
          {url ? <img src={url} alt="Prévia da foto" className="h-full w-full object-cover" /> : <FaImage aria-hidden="true" />}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={id} className="cursor-pointer rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200">
            {url ? "Trocar foto" : "Escolher foto"}
            <input id={id} type="file" accept="image/jpeg,image/png,image/webp" onChange={escolher} className="sr-only" />
          </label>
          {(url || arquivo) && (
            <button type="button" onClick={() => { setPrevia(null); onRemover(); }} className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600">
              <FaTrash aria-hidden="true" /> Remover foto
            </button>
          )}
        </div>
      </div>
      <span className="text-xs text-slate-500 dark:text-slate-400">A foto é reduzida automaticamente antes de ir para o site. Para slides, use 1920 × 640 com o assunto à direita.</span>
    </div>
  );
}
