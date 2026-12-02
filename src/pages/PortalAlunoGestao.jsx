import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaBullhorn, FaCheck, FaEdit, FaExternalLinkAlt, FaPlus, FaTimes, FaTrash } from "react-icons/fa";

import { useAuth } from "../hooks/useAuth";
import { useSchool } from "../hooks/useSchool";
import { notify } from "../utils/notify";
import { Button } from "../components/ui/Button";
import { FormInput } from "../components/ui/FormInput";
import { Modal } from "../components/ui/Modal";
import { ChipFiltro, Selo, Vazio } from "../components/ui/Area";
import { CabecalhoGestao } from "../components/gestao/ui";
import { BOTAO_CONTORNO, BOTAO_EXCLUIR } from "../components/gestao/regras";
import { ConfirmarExclusaoModal } from "../components/gestao/ConfirmarExclusaoModal";
import {
  escolaDoEscopo, excluirAvisoAluno, listarAvisosAlunos, listarRevisoes, responderRevisao, salvarAvisoAluno,
} from "../services/gestaoService";

const data = (valor) => {
  if (!valor) return "—";
  const [a, m, d] = String(valor).slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};
const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const STATUS = { pendente: ["Pendente", "azul"], aceita: ["Aceita", "verde"], recusada: ["Recusada", "cinza"] };

/** Cartão de um pedido de revisão, com a resposta da coordenação. */
function PedidoRevisao({ pedido, onResponder }) {
  const [resposta, setResposta] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [rotulo, tom] = STATUS[pedido.status] || STATUS.pendente;
  const o = pedido.ocorrencia || {};

  const responder = async (status) => {
    if (resposta.trim().length < 3) { notify.error("Escreva uma resposta para o aluno."); return; }
    setSalvando(true);
    try { await onResponder(pedido, status, resposta); } finally { setSalvando(false); }
  };

  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{pedido.aluno?.nome || "Aluno"}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Matrícula {pedido.aluno?.matricula || "—"} · {pedido.aluno?.turma?.nome || "Sem turma"} · pedido em {new Date(pedido.created_at).toLocaleDateString("pt-BR")}</p>
        </div>
        <Selo tom={tom}>{rotulo}</Selo>
      </div>
      <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-900">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Registro de {data(o.data_ocorrido)} · {o.categoria === "suspensao" ? "Suspensão" : "Ocorrência"}{o.professor_nome ? ` · ${o.professor_nome}` : ""}</p>
        <p className="mt-1 whitespace-pre-wrap text-slate-700 dark:text-slate-300">{o.descricao || "—"}</p>
      </div>
      <div className="mt-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-3 text-sm dark:border-blue-900 dark:bg-blue-950/30">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-800 dark:text-blue-300">O que o aluno diz</p>
        <p className="mt-1 whitespace-pre-wrap text-slate-800 dark:text-slate-200">{pedido.mensagem}</p>
      </div>
      {pedido.status === "pendente" ? (
        <div className="mt-4 flex flex-col gap-2">
          <label className="text-sm font-semibold text-slate-700 dark:text-slate-300" htmlFor={`resp-${pedido.id}`}>Resposta para o aluno</label>
          <textarea id={`resp-${pedido.id}`} value={resposta} onChange={(e) => setResposta(e.target.value)} maxLength={1000} rows={3} placeholder="Explique a decisão. O aluno vê esta resposta no portal." className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm outline-none focus:border-green-600 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link to="/app/advertencias" state={{ alunoId: pedido.aluno_id }} className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-700 hover:underline dark:text-green-400">
              <FaExternalLinkAlt className="text-xs" aria-hidden="true" /> Abrir registros do aluno
            </Link>
            <div className="flex gap-2">
              <Button variant="secondary" className={BOTAO_CONTORNO} onClick={() => responder("recusada")} disabled={salvando}><FaTimes /> Recusar</Button>
              <Button onClick={() => responder("aceita")} disabled={salvando}><FaCheck /> Aceitar</Button>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Aceitar não muda o registro sozinho: corrija ou exclua o registro em Advertências, se for o caso.</p>
        </div>
      ) : (
        <div className="mt-3 rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Resposta{pedido.respondente?.nome ? ` de ${pedido.respondente.nome}` : ""}{pedido.respondido_em ? ` · ${new Date(pedido.respondido_em).toLocaleDateString("pt-BR")}` : ""}</p>
          <p className="mt-1 whitespace-pre-wrap text-slate-700 dark:text-slate-300">{pedido.resposta}</p>
        </div>
      )}
    </article>
  );
}

function AvisoModal({ inicial, salvando, onFechar, onSalvar }) {
  const [form, setForm] = useState(() => ({ titulo: "", conteudo: "", inicio_em: hoje(), publicado: true, ...inicial, fim_em: inicial?.fim_em || "" }));
  const [erro, setErro] = useState("");
  const alterar = (campo, valor) => { setErro(""); setForm((f) => ({ ...f, [campo]: valor })); };
  const enviar = (e) => {
    e.preventDefault();
    if (form.titulo.trim().length < 3) { setErro("Escreva um título com pelo menos 3 caracteres."); return; }
    if (!form.conteudo.trim()) { setErro("Escreva o texto do aviso."); return; }
    if (form.fim_em && form.fim_em < form.inicio_em) { setErro("O fim precisa ser depois do início."); return; }
    onSalvar(form);
  };
  return (
    <Modal isOpen onClose={() => !salvando && onFechar()} title={inicial?.id ? "Editar aviso" : "Novo aviso para os alunos"}>
      <form onSubmit={enviar} className="flex flex-col gap-4" noValidate>
        <FormInput label="Título" value={form.titulo} onChange={(e) => alterar("titulo", e.target.value)} maxLength={120} placeholder="Ex.: Reunião de pais na sexta" autoFocus />
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700 dark:text-slate-300">Texto
          <textarea value={form.conteudo} onChange={(e) => alterar("conteudo", e.target.value)} maxLength={2000} rows={5} className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-slate-900 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormInput type="date" label="Mostrar a partir de" value={form.inicio_em} onChange={(e) => alterar("inicio_em", e.target.value)} />
          <FormInput type="date" label="Até (opcional)" value={form.fim_em} onChange={(e) => alterar("fim_em", e.target.value)} />
        </div>
        <label className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300"><input type="checkbox" className="h-4 w-4 accent-green-700" checked={form.publicado} onChange={(e) => alterar("publicado", e.target.checked)} /> Publicado no portal do aluno</label>
        {erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{erro}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
          <Button type="button" variant="secondary" onClick={onFechar} disabled={salvando}>Cancelar</Button>
          <Button type="submit" disabled={salvando}>{salvando ? "Salvando..." : "Salvar aviso"}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Aba "Portal do aluno" da Gestão: pedidos de revisão e avisos para os alunos. */
export const PortalAlunoGestao = () => {
  const { user } = useAuth();
  const { school } = useSchool();
  const escolaId = escolaDoEscopo(user);
  const escolaDosAvisos = user?.escola_id || school?.id || "";

  const [pedidos, setPedidos] = useState([]);
  const [avisos, setAvisos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [filtro, setFiltro] = useState("pendente");
  const [janela, setJanela] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;
    Promise.all([listarRevisoes({ escolaId }), listarAvisosAlunos({ escolaId })])
      .then(([r, a]) => { if (ativo) { setPedidos(r); setAvisos(a); } })
      .catch((e) => { console.error(e); notify.error("Não foi possível carregar o portal do aluno."); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [escolaId]);

  const contagem = useMemo(() => ({
    pendente: pedidos.filter((p) => p.status === "pendente").length,
    respondidos: pedidos.filter((p) => p.status !== "pendente").length,
  }), [pedidos]);
  const visiveis = pedidos.filter((p) => (filtro === "pendente" ? p.status === "pendente" : p.status !== "pendente"));

  const responder = async (pedido, status, resposta) => {
    try {
      const salvo = await responderRevisao(pedido.id, { status, resposta });
      setPedidos((lista) => lista.map((p) => (p.id === pedido.id ? { ...p, ...salvo, respondente: { nome: user?.nome } } : p)));
      notify.success(status === "aceita" ? "Pedido aceito. O aluno verá a resposta no portal." : "Pedido recusado. O aluno verá a resposta no portal.");
    } catch (e) {
      console.error(e);
      notify.error("Não foi possível salvar a resposta.");
    }
  };

  const salvarAviso = async (form) => {
    if (!escolaDosAvisos && !form.escola_id) { notify.error("Selecione uma escola no topo da página."); return; }
    setSalvando(true);
    try {
      const salvo = await salvarAvisoAluno({ ...form, escola_id: form.escola_id || escolaDosAvisos });
      setAvisos((lista) => [salvo, ...lista.filter((a) => a.id !== salvo.id)].sort((a, b) => String(b.inicio_em).localeCompare(String(a.inicio_em))));
      notify.success("Aviso salvo.");
      setJanela(null);
    } catch (e) {
      console.error(e);
      notify.error("Não foi possível salvar o aviso.");
    } finally { setSalvando(false); }
  };

  const excluirAviso = async () => {
    setSalvando(true);
    try {
      await excluirAvisoAluno(janela.aviso.id);
      setAvisos((lista) => lista.filter((a) => a.id !== janela.aviso.id));
      notify.success("Aviso excluído.");
      setJanela(null);
    } catch (e) {
      console.error(e);
      notify.error("Não foi possível excluir o aviso.");
    } finally { setSalvando(false); }
  };

  const situacaoAviso = (a) => {
    if (!a.publicado) return ["Rascunho", "cinza"];
    if (a.inicio_em > hoje()) return ["Agendado", "azul"];
    if (a.fim_em && a.fim_em < hoje()) return ["Encerrado", "cinza"];
    return ["No ar", "verde"];
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-8 text-slate-900 dark:text-white">
      <CabecalhoGestao subtitulo="Pedidos de revisão dos alunos e avisos que aparecem no portal." />

      <section className="flex flex-col gap-4" aria-labelledby="titulo-revisoes">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="titulo-revisoes" className="text-lg font-bold">Pedidos de revisão</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">O aluno contesta um registro pelo portal; a resposta aparece para ele lá.</p>
          </div>
          <div className="flex gap-2">
            <ChipFiltro ativo={filtro === "pendente"} rotulo="Pendentes" total={contagem.pendente} onClick={() => setFiltro("pendente")} />
            <ChipFiltro ativo={filtro === "respondidos"} rotulo="Respondidos" total={contagem.respondidos} onClick={() => setFiltro("respondidos")} />
          </div>
        </div>
        {carregando ? (
          <div className="rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500 dark:border-slate-800">Carregando...</div>
        ) : !visiveis.length ? (
          <Vazio titulo={filtro === "pendente" ? "Nenhum pedido aguardando resposta" : "Nenhum pedido respondido ainda"} texto="Quando um aluno pedir revisão de um registro, o pedido aparece aqui e a coordenação recebe uma notificação." />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">{visiveis.map((p) => <PedidoRevisao key={p.id} pedido={p} onResponder={responder} />)}</div>
        )}
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="titulo-avisos">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="titulo-avisos" className="text-lg font-bold">Avisos para os alunos</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">Comunicados que aparecem na aba “Avisos” do portal, no período escolhido.</p>
          </div>
          <Button onClick={() => setJanela({ tipo: "aviso" })}><FaPlus /> Novo aviso</Button>
        </div>
        {!carregando && !avisos.length ? (
          <Vazio titulo="Nenhum aviso publicado" texto="Ex.: reunião de pais, prazo de documentos, atividades da semana." />
        ) : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
            {avisos.map((a) => {
              const [rotulo, tom] = situacaoAviso(a);
              return (
                <li key={a.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300" aria-hidden="true"><FaBullhorn /></span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">{a.titulo} <Selo tom={tom}>{rotulo}</Selo></p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{data(a.inicio_em)}{a.fim_em ? ` até ${data(a.fim_em)}` : " · sem data de término"}</p>
                      <p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{a.conteudo}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setJanela({ tipo: "aviso", aviso: a })} aria-label={`Editar ${a.titulo}`}><FaEdit /> Editar</Button>
                    <Button size="icon-sm" variant="ghost" className={BOTAO_EXCLUIR} onClick={() => setJanela({ tipo: "excluir", aviso: a })} aria-label={`Excluir ${a.titulo}`}><FaTrash /></Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {janela?.tipo === "aviso" && <AvisoModal key={janela.aviso?.id || "novo"} inicial={janela.aviso} salvando={salvando} onFechar={() => setJanela(null)} onSalvar={salvarAviso} />}
      {janela?.tipo === "excluir" && (
        <ConfirmarExclusaoModal aberto titulo="Excluir aviso" rotuloBotao="Excluir aviso" excluindo={salvando} onFechar={() => setJanela(null)} onConfirmar={excluirAviso}>
          <p>O aviso <strong>{janela.aviso.titulo}</strong> sai do portal dos alunos.</p>
        </ConfirmarExclusaoModal>
      )}
    </div>
  );
};
