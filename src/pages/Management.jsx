import { useEffect, useMemo, useState } from "react";
import { FaEdit, FaFilePdf, FaPlus, FaTrash } from "react-icons/fa";

import { useAuth } from "../hooks/useAuth";
import { notify } from "../utils/notify";
import { Button } from "../components/ui/Button";
import { CustomSelect } from "../components/ui/CustomSelect";
import { Pagination } from "../components/ui/Pagination";
import { CabecalhoGestao, CampoBusca, ChipFiltro, Selo, Vazio } from "../components/gestao/ui";
import { BOTAO_CONTORNO, BOTAO_EXCLUIR, textoBusca } from "../components/gestao/regras";
import { PAPEIS, PAPEL_PROFESSOR, ehAdminGeral, papel, podeGerenciar } from "../components/gestao/papeis";
import { UsuarioModal } from "../components/gestao/equipe/UsuarioModal";
import { ConfirmarExclusaoModal } from "../components/gestao/ConfirmarExclusaoModal";
import { atualizarUsuario, carregarEquipe, criarUsuario, escolaDoEscopo, excluirUsuario } from "../services/gestaoService";

const POR_PAGINA = 12;
const dataCurta = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "—");

/** Aba "Equipe" da Gestão: usuários do sistema e suas funções. */
export const Management = () => {
  const { user } = useAuth();
  const admin = ehAdminGeral(user);

  const [usuarios, setUsuarios] = useState([]);
  const [escolas, setEscolas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const [busca, setBusca] = useState("");
  const [filtroPapel, setFiltroPapel] = useState("");
  const [filtroEscola, setFiltroEscola] = useState("");
  const [pagina, setPagina] = useState(1);

  // { tipo: "novo" | "editar" | "excluir", usuario? }
  const [janela, setJanela] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;
    carregarEquipe({ escolaId: escolaDoEscopo(user) })
      .then((dados) => { if (ativo) { setUsuarios(dados.usuarios); setEscolas(dados.escolas); } })
      .catch((e) => { console.error(e); if (ativo) setErro("Não foi possível carregar a equipe. Recarregue a página."); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [user]);

  const nomeEscola = useMemo(() => {
    const mapa = new Map(escolas.map((e) => [e.id, e.nome]));
    return (id) => mapa.get(id) || "Acesso global";
  }, [escolas]);
  const variasEscolas = escolas.length > 1;

  // Filtros rápidos por função, com contagem (Super Admin só aparece para quem é).
  const chips = useMemo(() => {
    const doEscopo = filtroEscola ? usuarios.filter((u) => u.escola_id === filtroEscola) : usuarios;
    const conta = (teste) => doEscopo.filter(teste).length;
    return [
      { chave: "", rotulo: "Todos", total: doEscopo.length },
      ...PAPEIS.filter((p) => p.id !== 1 || admin).map((p) => ({ chave: String(p.id), rotulo: p.plural, total: conta((u) => Number(u.role_id) === p.id) })),
      { chave: "pdt", rotulo: "PDT", total: conta((u) => u.pdt) },
    ];
  }, [usuarios, filtroEscola, admin]);

  const filtrados = useMemo(() => {
    const termo = textoBusca(busca);
    return usuarios.filter((u) => {
      if (filtroEscola && u.escola_id !== filtroEscola) return false;
      if (filtroPapel === "pdt" && !u.pdt) return false;
      if (filtroPapel && filtroPapel !== "pdt" && Number(u.role_id) !== Number(filtroPapel)) return false;
      return !termo || textoBusca(u.nome).includes(termo) || textoBusca(u.email).includes(termo);
    });
  }, [usuarios, busca, filtroPapel, filtroEscola]);

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const visiveis = filtrados.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);
  const filtrando = Boolean(busca || filtroPapel || filtroEscola);
  const mudarFiltro = (setter) => (valor) => { setter(valor); setPagina(1); };
  const limparFiltros = () => { setBusca(""); setFiltroPapel(""); setFiltroEscola(""); setPagina(1); };

  const salvarUsuario = async (dados) => {
    setSalvando(true);
    try {
      if (janela.tipo === "novo") {
        const criado = await criarUsuario(dados);
        setUsuarios((lista) => [...lista, criado].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
        notify.success(`${criado.nome} foi adicionado(a) à equipe.`);
      } else {
        const alterado = await atualizarUsuario(janela.usuario.id, dados);
        setUsuarios((lista) => lista.map((u) => (u.id === janela.usuario.id ? { ...u, ...alterado } : u)));
        notify.success("Dados do usuário atualizados.");
      }
      setJanela(null);
    } catch (e) {
      console.error(e);
      notify.error(e.message || "Não foi possível salvar o usuário.");
    } finally {
      setSalvando(false);
    }
  };

  const confirmarExclusao = async (senha) => {
    const alvo = janela.usuario;
    setSalvando(true);
    try {
      await excluirUsuario(alvo.id, { email: user.email, senha });
      setUsuarios((lista) => lista.filter((u) => u.id !== alvo.id));
      notify.success(`${alvo.nome} foi removido(a) da equipe.`);
      setJanela(null);
    } catch (e) {
      console.error(e);
      notify.error(e.message || "Não foi possível excluir o usuário.");
    } finally {
      setSalvando(false);
    }
  };

  const exportarPdf = async () => {
    try {
      const { gerarPdfUsuarios } = await import("../utils/pdfUsuarios");
      await gerarPdfUsuarios(filtrados.map((u) => [
        u.nome || "—", u.email || "—", papel(u.role_id).rotulo, nomeEscola(u.escola_id), u.pdt ? "Sim" : "Não", dataCurta(u.created_at),
      ]));
    } catch (e) {
      console.error(e);
      notify.error("Não foi possível gerar o PDF.");
    }
  };

  return (
    <div className="flex w-full flex-col gap-6 text-slate-900 dark:text-white">
      <CabecalhoGestao
        subtitulo="Quem acessa o sistema e o que cada pessoa pode fazer."
        acoes={(
          <>
            <Button variant="secondary" className={BOTAO_CONTORNO} onClick={exportarPdf} disabled={!filtrados.length}>
              <FaFilePdf /> Exportar PDF{filtrando ? " (filtrados)" : ""}
            </Button>
            <Button onClick={() => setJanela({ tipo: "novo" })}><FaPlus /> Novo usuário</Button>
          </>
        )}
      />

      <section className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="md:flex-1"><CampoBusca valor={busca} onChange={mudarFiltro(setBusca)} placeholder="Buscar por nome ou e-mail" /></div>
          {variasEscolas && (
            <div className="md:w-72">
              <CustomSelect value={filtroEscola} onChange={mudarFiltro(setFiltroEscola)} placeholder="Todas as escolas" options={[{ value: "", label: "Todas as escolas" }, ...escolas.map((e) => ({ value: e.id, label: e.nome }))]} />
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por função">
          {chips.map((chip) => (
            <ChipFiltro key={chip.chave || "todos"} ativo={filtroPapel === chip.chave} rotulo={chip.rotulo} total={chip.total} onClick={() => mudarFiltro(setFiltroPapel)(filtroPapel === chip.chave ? "" : chip.chave)} />
          ))}
        </div>
      </section>

      {erro && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">{erro}</div>}

      {carregando ? (
        <div className="rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500 dark:border-slate-800">Carregando equipe...</div>
      ) : !filtrados.length ? (
        <Vazio
          titulo={filtrando ? "Ninguém encontrado com esses filtros" : "Nenhum usuário cadastrado"}
          texto={filtrando ? "Confira a busca ou limpe os filtros para ver todos." : "Cadastre diretores, coordenadores, professores e secretaria para darem acesso ao sistema."}
          acao={filtrando ? <Button variant="secondary" onClick={limparFiltros}>Limpar filtros</Button> : <Button onClick={() => setJanela({ tipo: "novo" })}><FaPlus /> Novo usuário</Button>}
        />
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <table className="min-w-full! text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Pessoa</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Função</th>
                {variasEscolas && <th className="px-4 py-3 font-semibold">Escola</th>}
                <th className="hidden px-4 py-3 font-semibold md:table-cell">Desde</th>
                <th className="px-4 py-3 text-right font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visiveis.map((u) => {
                const p = papel(u.role_id);
                const gerenciavel = podeGerenciar(user, u);
                return (
                  <tr key={u.id} className="transition hover:bg-slate-50 dark:hover:bg-slate-900/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{u.nome}{u.id === user?.id && <span className="ml-2 text-xs font-normal text-slate-400">(você)</span>}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{u.email}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5 sm:hidden"><Selo tom={p.tom}>{p.rotulo}</Selo>{u.pdt && Number(u.role_id) === PAPEL_PROFESSOR && <Selo tom="verde">PDT</Selo>}</div>
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      <div className="flex flex-wrap gap-1.5">
                        <Selo tom={p.tom}>{p.rotulo}</Selo>
                        {u.pdt && Number(u.role_id) === PAPEL_PROFESSOR && <Selo tom="verde">PDT</Selo>}
                      </div>
                    </td>
                    {variasEscolas && <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{nomeEscola(u.escola_id)}</td>}
                    <td className="hidden px-4 py-3 text-slate-500 md:table-cell">{dataCurta(u.created_at)}</td>
                    <td className="px-4 py-3">
                      {gerenciavel ? (
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setJanela({ tipo: "editar", usuario: u })} aria-label={`Editar ${u.nome}`}><FaEdit /> <span className="hidden sm:inline">Editar</span></Button>
                          <Button size="icon-sm" variant="ghost" className={BOTAO_EXCLUIR} onClick={() => setJanela({ tipo: "excluir", usuario: u })} aria-label={`Excluir ${u.nome}`} title="Excluir"><FaTrash /></Button>
                        </div>
                      ) : (
                        <p className="text-right text-xs text-slate-400" title="Você só pode alterar pessoas da sua escola com função abaixo da sua.">—</p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!carregando && filtrados.length > 0 && (
        <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {filtrados.length === usuarios.length ? `${usuarios.length} pessoa(s) na equipe` : `${filtrados.length} de ${usuarios.length} pessoa(s)`}
          </p>
          <Pagination currentPage={paginaAtual} totalPages={totalPaginas} onPageChange={setPagina} />
        </div>
      )}

      {(janela?.tipo === "novo" || janela?.tipo === "editar") && (
        <UsuarioModal
          key={janela.usuario?.id || "novo"}
          aberto
          usuarioLogado={user}
          inicial={janela.usuario}
          escolas={escolas}
          salvando={salvando}
          onFechar={() => setJanela(null)}
          onSalvar={salvarUsuario}
        />
      )}

      {janela?.tipo === "excluir" && (
        <ConfirmarExclusaoModal
          aberto
          modo="senha"
          titulo="Excluir usuário"
          rotuloBotao="Excluir usuário"
          excluindo={salvando}
          onFechar={() => setJanela(null)}
          onConfirmar={confirmarExclusao}
        >
          <p><strong>{janela.usuario.nome}</strong> perderá o acesso ao sistema.</p>
        </ConfirmarExclusaoModal>
      )}
    </div>
  );
};
