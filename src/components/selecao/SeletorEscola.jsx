import { useId, useMemo, useState } from "react";
import { FaSchool, FaPlus, FaCheck, FaTimes } from "react-icons/fa";
import { Badge, Btn, Field, Input } from "./ui";
import { REDES_ESCOLA, escolaComNome, filtrarEscolas } from "../../utils/selecao/escolasOrigem";

const rotuloRede = (rede) => (rede === "privada" ? "Privada" : "Pública");

/**
 * Escolha da escola de origem na inscrição: busca nas escolas cadastradas
 * (município e externas) e, se não existir, cadastra como escola externa.
 */
export function SeletorEscola({ escolas = [], escolaId, nome, onSelecionar, onCriar }) {
  const idLista = useId();
  const [texto, setTexto] = useState(nome || "");
  const [aberto, setAberto] = useState(false);
  const [criando, setCriando] = useState(null); // { nome, rede, municipio }
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  const selecionada = escolaId ? escolas.find((e) => e.id === escolaId) || { id: escolaId, nome, rede: null } : null;
  const opcoes = useMemo(() => filtrarEscolas(escolas, texto).slice(0, 40), [escolas, texto]);
  const exata = escolaComNome(escolas, texto);

  const escolher = (escola) => {
    onSelecionar(escola);
    setTexto(escola.nome);
    setAberto(false);
    setCriando(null);
  };

  const cadastrar = async () => {
    if (criando.nome.trim().length < 2) { setErro("Informe o nome da escola."); return; }
    setSalvando(true);
    setErro("");
    try {
      const nova = await onCriar({ nome: criando.nome, rede: criando.rede, municipio: criando.municipio });
      escolher(nova);
    } catch (e) {
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  };

  if (selecionada && !aberto) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-green-600 bg-green-50 px-3 py-2 text-sm dark:bg-green-950/30">
        <FaCheck className="shrink-0 text-green-700" />
        <span className="min-w-0 flex-1">
          <span className="font-semibold text-slate-900 dark:text-white">{selecionada.nome}</span>{" "}
          {selecionada.rede && <Badge tone={selecionada.rede === "privada" ? "amber" : "green"}>{rotuloRede(selecionada.rede)}</Badge>}{" "}
          {selecionada.externa && <Badge>Externa</Badge>}
        </span>
        <Btn size="sm" variant="ghost" onClick={() => { setTexto(""); setAberto(true); onSelecionar(null); }}>Trocar</Btn>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Input
        value={texto}
        role="combobox"
        aria-expanded={aberto}
        aria-controls={idLista}
        aria-label="Buscar escola de origem"
        placeholder={escolas.length ? "Digite para buscar a escola" : "Nenhuma escola cadastrada: digite o nome"}
        onFocus={() => setAberto(true)}
        onChange={(e) => {
          setTexto(e.target.value);
          setAberto(true);
          setCriando(null);
          onSelecionar(null, e.target.value);
        }}
      />
      {aberto && (
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
          <ul id={idLista} role="listbox" className="max-h-56 overflow-y-auto">
            {opcoes.map((e) => (
              <li key={e.id} role="option" aria-selected={false}>
                <button type="button" onClick={() => escolher(e)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-green-50 dark:hover:bg-slate-800">
                  <FaSchool className="shrink-0 text-slate-400" />
                  <span className="min-w-0 flex-1 truncate">{e.nome}</span>
                  {e.externa && <Badge>Externa</Badge>}
                  <Badge tone={e.rede === "privada" ? "amber" : "green"}>{rotuloRede(e.rede)}</Badge>
                </button>
              </li>
            ))}
            {!opcoes.length && (
              <li className="px-3 py-2 text-sm text-slate-500">{texto.trim() ? "Nenhuma escola com esse nome na lista." : "Nenhuma escola cadastrada ainda."}</li>
            )}
          </ul>
          {!criando && !exata && (
            <button
              type="button"
              onClick={() => setCriando({ nome: texto.trim(), rede: "publica", municipio: "" })}
              className="flex w-full items-center gap-2 border-t border-slate-200 bg-slate-50 px-3 py-2 text-left text-sm font-semibold text-green-800 hover:bg-green-50 dark:border-slate-700 dark:bg-slate-900 dark:text-green-300"
            >
              <FaPlus /> {texto.trim() ? `Cadastrar "${texto.trim()}" como escola de fora do município` : "Cadastrar escola de fora do município"}
            </button>
          )}
        </div>
      )}

      {criando && (
        <div className="flex flex-col gap-3 rounded-xl border border-dashed border-green-600 p-3">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Nova escola externa</p>
          <Field label="Nome da escola" required>
            <Input value={criando.nome} onChange={(e) => setCriando({ ...criando, nome: e.target.value })} />
          </Field>
          <Field group label="Rede da escola" required>
            <div className="grid grid-cols-2 gap-2">
              {REDES_ESCOLA.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setCriando({ ...criando, rede: r.value })}
                  className={`h-11 rounded-xl border text-sm font-semibold transition ${criando.rede === r.value ? "border-green-600 bg-green-700 text-white" : "border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Município (opcional)">
            <Input value={criando.municipio} onChange={(e) => setCriando({ ...criando, municipio: e.target.value })} placeholder="Ex.: Barro – CE" />
          </Field>
          {erro && <p className="text-sm text-red-600">{erro}</p>}
          <div className="flex justify-end gap-2">
            <Btn size="sm" variant="ghost" onClick={() => { setCriando(null); setErro(""); }} disabled={salvando}><FaTimes /> Cancelar</Btn>
            <Btn size="sm" onClick={cadastrar} disabled={salvando}><FaPlus /> {salvando ? "Salvando..." : "Cadastrar e selecionar"}</Btn>
          </div>
        </div>
      )}
    </div>
  );
}
