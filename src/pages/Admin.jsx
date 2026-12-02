import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaBuilding, FaCheckCircle, FaCog, FaPlus, FaUserGraduate, FaUsers } from "react-icons/fa";

import { notify } from "../utils/notify";
import { Button } from "../components/ui/Button";
import { FormInput } from "../components/ui/FormInput";
import { Modal } from "../components/ui/Modal";
import { CampoBusca, ChipFiltro, Selo, Vazio } from "../components/ui/Area";
import { CabecalhoAdmin } from "../components/admin/CabecalhoAdmin";
import { BOTAO_CONTORNO, textoBusca } from "../components/gestao/regras";
import { alterarStatusEscola, carregarEscolas, criarEscola, planoDaEscola } from "../services/adminService";

function Numero({ icone: Icone, rotulo, valor, detalhe }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300" aria-hidden="true"><Icone /></span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{rotulo}</p>
        <p className="text-2xl font-bold leading-tight text-slate-900 dark:text-white">{valor}</p>
        {detalhe && <p className="truncate text-xs text-slate-500 dark:text-slate-400">{detalhe}</p>}
      </div>
    </div>
  );
}

/** Aba "Escolas" da Administração: escolas da plataforma, planos e acesso. */
export const Admin = () => {
  const [escolas, setEscolas] = useState([]);
  const [totais, setTotais] = useState({ usuarios: 0, alunos: 0 });
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [filtroPlano, setFiltroPlano] = useState("");
  const [filtroSituacao, setFiltroSituacao] = useState("");
  // { tipo: "nova" } | { tipo: "status", escola }
  const [janela, setJanela] = useState(null);
  const [nova, setNova] = useState({ nome: "", cidade: "" });
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let ativo = true;
    carregarEscolas()
      .then((dados) => { if (ativo) { setEscolas(dados.escolas); setTotais({ usuarios: dados.totalUsuarios, alunos: dados.totalAlunos }); } })
      .catch((e) => { console.error(e); notify.error("Não foi possível carregar as escolas."); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, []);

  const ativas = escolas.filter((e) => e.ativo).length;
  const planos = useMemo(() => {
    const mapa = new Map();
    escolas.forEach((e) => { const p = planoDaEscola(e); mapa.set(p.chave, { ...p, total: (mapa.get(p.chave)?.total || 0) + 1 }); });
    return [...mapa.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [escolas]);

  const filtradas = useMemo(() => {
    const termo = textoBusca(busca);
    return escolas.filter((e) => {
      if (filtroPlano && planoDaEscola(e).chave !== filtroPlano) return false;
      if (filtroSituacao === "ativas" && !e.ativo) return false;
      if (filtroSituacao === "inativas" && e.ativo) return false;
      return !termo || textoBusca(e.nome).includes(termo) || textoBusca(e.cidade).includes(termo);
    });
  }, [escolas, busca, filtroPlano, filtroSituacao]);
  const filtrando = Boolean(busca || filtroPlano || filtroSituacao);

  const cadastrar = async (evento) => {
    evento.preventDefault();
    if (!nova.nome.trim()) { notify.error("Informe o nome da escola."); return; }
    setOcupado(true);
    try {
      const criada = await criarEscola(nova);
      setEscolas((lista) => [...lista, criada].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
      setNova({ nome: "", cidade: "" });
      setJanela(null);
      notify.success("Escola cadastrada com o plano Básico. Configure os detalhes em \"Configurar\".");
    } catch (e) {
      console.error(e);
      notify.error(e.message || "Não foi possível cadastrar a escola.");
    } finally {
      setOcupado(false);
    }
  };

  const confirmarStatus = async () => {
    const { escola } = janela;
    setOcupado(true);
    try {
      await alterarStatusEscola(escola, !escola.ativo);
      setEscolas((lista) => lista.map((e) => (e.id === escola.id ? { ...e, ativo: !escola.ativo } : e)));
      notify.success(escola.ativo ? "Escola desativada." : "Escola ativada.");
      setJanela(null);
    } catch (e) {
      console.error(e);
      notify.error("Não foi possível alterar a situação da escola.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-6 text-slate-900 dark:text-white">
      <CabecalhoAdmin
        subtitulo="Escolas da plataforma, planos e acesso."
        acoes={<Button onClick={() => setJanela({ tipo: "nova" })}><FaPlus /> Nova escola</Button>}
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Resumo da plataforma">
        <Numero icone={FaBuilding} rotulo="Escolas" valor={carregando ? "—" : escolas.length} detalhe={carregando ? "" : `${ativas} ativa(s) · ${escolas.length - ativas} inativa(s)`} />
        <Numero icone={FaCheckCircle} rotulo="Com acesso liberado" valor={carregando ? "—" : ativas} />
        <Numero icone={FaUsers} rotulo="Usuários" valor={carregando ? "—" : totais.usuarios} detalhe="Contas da equipe escolar" />
        <Numero icone={FaUserGraduate} rotulo="Alunos" valor={carregando ? "—" : totais.alunos} detalhe="Em todas as escolas" />
      </section>

      <section className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:p-5">
        <CampoBusca valor={busca} onChange={setBusca} placeholder="Buscar escola ou cidade" />
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar escolas">
          <ChipFiltro ativo={!filtroSituacao} rotulo="Todas" total={escolas.length} onClick={() => setFiltroSituacao("")} />
          <ChipFiltro ativo={filtroSituacao === "ativas"} rotulo="Ativas" total={ativas} onClick={() => setFiltroSituacao(filtroSituacao === "ativas" ? "" : "ativas")} />
          <ChipFiltro ativo={filtroSituacao === "inativas"} rotulo="Inativas" total={escolas.length - ativas} onClick={() => setFiltroSituacao(filtroSituacao === "inativas" ? "" : "inativas")} />
          {planos.length > 1 && <span className="mx-1 hidden h-6 w-px bg-slate-200 dark:bg-slate-700 sm:block" aria-hidden="true" />}
          {planos.length > 1 && planos.map((p) => (
            <ChipFiltro key={p.chave} ativo={filtroPlano === p.chave} rotulo={`Plano ${p.nome}`} total={p.total} onClick={() => setFiltroPlano(filtroPlano === p.chave ? "" : p.chave)} />
          ))}
        </div>
      </section>

      {carregando ? (
        <div className="rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500 dark:border-slate-800">Carregando escolas...</div>
      ) : !filtradas.length ? (
        <Vazio
          titulo={filtrando ? "Nenhuma escola com esses filtros" : "Nenhuma escola cadastrada"}
          texto={filtrando ? "Confira a busca ou limpe os filtros." : "Cadastre a primeira escola para liberar o acesso da equipe."}
          acao={filtrando
            ? <Button variant="secondary" className={BOTAO_CONTORNO} onClick={() => { setBusca(""); setFiltroPlano(""); setFiltroSituacao(""); }}>Limpar filtros</Button>
            : <Button onClick={() => setJanela({ tipo: "nova" })}><FaPlus /> Nova escola</Button>}
        />
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
          {filtradas.map((escola) => {
            const plano = planoDaEscola(escola);
            return (
              <li key={escola.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" aria-hidden="true"><FaBuilding /></span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900 dark:text-white">{escola.nome}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{escola.cidade || "Cidade não informada"}</span>
                      <Selo tom="azul">{plano.nome}</Selo>
                      <Selo tom={escola.ativo ? "verde" : "cinza"}>{escola.ativo ? "Ativa" : "Inativa"}</Selo>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button variant="secondary" size="sm" className={`flex-1 sm:flex-none ${BOTAO_CONTORNO}`} onClick={() => setJanela({ tipo: "status", escola })}>
                    {escola.ativo ? "Desativar" : "Ativar"}
                  </Button>
                  <Link to={`/app/admin/escolas/${escola.id}`} className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg bg-green-700 px-3 text-sm font-medium text-white transition hover:bg-green-800 sm:flex-none">
                    <FaCog aria-hidden="true" /> Configurar
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {janela?.tipo === "nova" && (
        <Modal isOpen onClose={() => !ocupado && setJanela(null)} title="Nova escola">
          <form onSubmit={cadastrar} className="flex flex-col gap-4">
            <FormInput label="Nome da escola" value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} placeholder="Ex.: EEEP ..." autoFocus />
            <FormInput label="Cidade" value={nova.cidade} onChange={(e) => setNova({ ...nova, cidade: e.target.value })} placeholder="Ex.: Milagres-CE" />
            <p className="text-sm text-slate-500 dark:text-slate-400">A escola começa no plano Básico, com os recursos do plano. Depois é possível ajustar em “Configurar”.</p>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
              <Button type="button" variant="secondary" onClick={() => setJanela(null)} disabled={ocupado}>Cancelar</Button>
              <Button type="submit" disabled={ocupado}>{ocupado ? "Cadastrando..." : "Cadastrar escola"}</Button>
            </div>
          </form>
        </Modal>
      )}

      {janela?.tipo === "status" && (
        <Modal isOpen onClose={() => !ocupado && setJanela(null)} title={janela.escola.ativo ? "Desativar escola" : "Ativar escola"}>
          <div className="flex flex-col gap-4">
            <p className={`rounded-2xl border p-4 text-sm ${janela.escola.ativo ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100" : "border-green-200 bg-green-50 text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-100"}`}>
              {janela.escola.ativo
                ? <>A equipe de <strong>{janela.escola.nome}</strong> deixa de acessar o sistema até a escola ser ativada de novo. Nenhum dado é apagado.</>
                : <>A equipe de <strong>{janela.escola.nome}</strong> volta a acessar o sistema.</>}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setJanela(null)} disabled={ocupado}>Cancelar</Button>
              <Button variant={janela.escola.ativo ? "destructive" : "default"} onClick={confirmarStatus} disabled={ocupado}>
                {ocupado ? "Salvando..." : janela.escola.ativo ? "Desativar escola" : "Ativar escola"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
