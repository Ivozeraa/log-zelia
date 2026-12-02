import { useEffect, useMemo, useState } from "react";
import { FaEdit } from "react-icons/fa";

import { useAuth } from "../hooks/useAuth";
import { notify } from "../utils/notify";
import { Button } from "../components/ui/Button";
import { CustomSelect } from "../components/ui/CustomSelect";
import { Modal } from "../components/ui/Modal";
import { Pagination } from "../components/ui/Pagination";
import { CampoBusca, ChipFiltro, Selo, Vazio } from "../components/ui/Area";
import { CabecalhoAdmin } from "../components/admin/CabecalhoAdmin";
import { PAPEIS, PAPEL_PROFESSOR, papel } from "../components/gestao/papeis";
import { BOTAO_CONTORNO, textoBusca } from "../components/gestao/regras";
import { atualizarUsuarioPlataforma, carregarUsuariosPlataforma } from "../services/adminService";

const POR_PAGINA = 15;
const SEM_ESCOLA = "__global";

/** Janela de edição: função, escola e PDT. */
function EditarUsuario({ usuario, escolas, salvando, onFechar, onSalvar }) {
  const [form, setForm] = useState({ role_id: String(usuario.role_id), escola_id: usuario.escola_id || "", pdt: Boolean(usuario.pdt) });
  const [erro, setErro] = useState("");
  const admin = Number(form.role_id) === 1;
  const professor = Number(form.role_id) === PAPEL_PROFESSOR;
  const alterar = (campo, valor) => { setErro(""); setForm((f) => ({ ...f, [campo]: valor })); };

  const enviar = (e) => {
    e.preventDefault();
    if (!admin && !form.escola_id) { setErro("Escolha a escola: só o Super Admin fica sem escola."); return; }
    onSalvar(form);
  };

  return (
    <Modal isOpen onClose={() => !salvando && onFechar()} title="Editar usuário">
      <form onSubmit={enviar} className="flex flex-col gap-5" noValidate>
        <div className="rounded-2xl bg-slate-50 px-4 py-3 dark:bg-slate-900">
          <p className="font-semibold text-slate-900 dark:text-white">{usuario.nome}</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">{usuario.email || "Sem e-mail"}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <CustomSelect label="Função" value={form.role_id} onChange={(v) => alterar("role_id", v)} options={PAPEIS.map((p) => ({ value: String(p.id), label: p.rotulo }))} />
          <CustomSelect
            label="Escola"
            value={admin ? "" : form.escola_id}
            onChange={(v) => alterar("escola_id", v)}
            disabled={admin}
            placeholder={admin ? "Acesso a todas as escolas" : "Escolha a escola"}
            showSearch
            options={escolas.map((e) => ({ value: e.id, label: `${e.nome}${e.ativo === false ? " (inativa)" : ""}` }))}
          />
        </div>
        {admin && <p className="rounded-xl bg-violet-50 px-3 py-2 text-sm text-violet-800 dark:bg-violet-950/40 dark:text-violet-200">Super Admin acessa a Administração e todas as escolas.</p>}
        {professor && (
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-green-700" checked={form.pdt} onChange={(e) => alterar("pdt", e.target.checked)} />
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Professor Diretor de Turma (PDT)</span>
          </label>
        )}
        {erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{erro}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
          <Button type="button" variant="secondary" onClick={onFechar} disabled={salvando}>Cancelar</Button>
          <Button type="submit" disabled={salvando}>{salvando ? "Salvando..." : "Salvar alterações"}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Aba "Usuários" da Administração: todas as contas da plataforma. */
export const AdminUsuarios = () => {
  const { user } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [escolas, setEscolas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [filtroPapel, setFiltroPapel] = useState("");
  const [filtroEscola, setFiltroEscola] = useState("");
  const [pagina, setPagina] = useState(1);
  const [editando, setEditando] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;
    carregarUsuariosPlataforma()
      .then((dados) => { if (ativo) { setUsuarios(dados.usuarios); setEscolas(dados.escolas); } })
      .catch((e) => { console.error(e); notify.error("Não foi possível carregar os usuários."); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, []);

  const nomeEscola = useMemo(() => {
    const mapa = new Map(escolas.map((e) => [e.id, e.nome]));
    return (id) => (id ? mapa.get(id) || "Escola removida" : "Todas (global)");
  }, [escolas]);

  const daEscola = useMemo(
    () => usuarios.filter((u) => !filtroEscola || (filtroEscola === SEM_ESCOLA ? !u.escola_id : u.escola_id === filtroEscola)),
    [usuarios, filtroEscola],
  );
  const chips = [
    { chave: "", rotulo: "Todos", total: daEscola.length },
    ...PAPEIS.map((p) => ({ chave: String(p.id), rotulo: p.plural, total: daEscola.filter((u) => Number(u.role_id) === p.id).length })),
  ];

  const filtrados = useMemo(() => {
    const termo = textoBusca(busca);
    return daEscola.filter((u) => (!filtroPapel || Number(u.role_id) === Number(filtroPapel))
      && (!termo || textoBusca(u.nome).includes(termo) || textoBusca(u.email).includes(termo)));
  }, [daEscola, busca, filtroPapel]);

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const visiveis = filtrados.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);
  const filtrando = Boolean(busca || filtroPapel || filtroEscola);
  const mudar = (setter) => (valor) => { setter(valor); setPagina(1); };

  const salvar = async (form) => {
    setSalvando(true);
    try {
      const alterado = await atualizarUsuarioPlataforma(editando, form);
      setUsuarios((lista) => lista.map((u) => (u.id === editando.id ? { ...u, ...alterado } : u)));
      notify.success("Usuário atualizado.");
      setEditando(null);
    } catch (e) {
      console.error(e);
      notify.error(e.message || "Não foi possível salvar o usuário.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-6 text-slate-900 dark:text-white">
      <CabecalhoAdmin subtitulo="Todas as contas da plataforma: função e escola de cada pessoa." />

      <section className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_18rem]">
          <CampoBusca valor={busca} onChange={mudar(setBusca)} placeholder="Buscar por nome ou e-mail" />
          <CustomSelect value={filtroEscola} onChange={mudar(setFiltroEscola)} placeholder="Todas as escolas" showSearch options={[{ value: "", label: "Todas as escolas" }, { value: SEM_ESCOLA, label: "Sem escola (global)" }, ...escolas.map((e) => ({ value: e.id, label: e.nome }))]} />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por função">
          {chips.map((c) => <ChipFiltro key={c.chave || "todos"} ativo={filtroPapel === c.chave} rotulo={c.rotulo} total={c.total} onClick={() => mudar(setFiltroPapel)(filtroPapel === c.chave ? "" : c.chave)} />)}
        </div>
      </section>

      {carregando ? (
        <div className="rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500 dark:border-slate-800">Carregando usuários...</div>
      ) : !filtrados.length ? (
        <Vazio titulo="Ninguém encontrado com esses filtros" texto="Confira a busca ou limpe os filtros." acao={filtrando && <Button variant="secondary" className={BOTAO_CONTORNO} onClick={() => { setBusca(""); setFiltroPapel(""); setFiltroEscola(""); }}>Limpar filtros</Button>} />
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <table className="min-w-full! text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Pessoa</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Função</th>
                <th className="hidden px-4 py-3 font-semibold md:table-cell">Escola</th>
                <th className="px-4 py-3 text-right font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visiveis.map((u) => {
                const p = papel(u.role_id);
                const proprio = u.id === user?.id;
                return (
                  <tr key={u.id} className="transition hover:bg-slate-50 dark:hover:bg-slate-900/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{u.nome}{proprio && <span className="ml-2 text-xs font-normal text-slate-400">(você)</span>}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{u.email || "Sem e-mail"}<span className="md:hidden"> · {nomeEscola(u.escola_id)}</span></p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5 sm:hidden"><Selo tom={p.tom}>{p.rotulo}</Selo>{u.pdt && Number(u.role_id) === PAPEL_PROFESSOR && <Selo tom="verde">PDT</Selo>}</div>
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell"><div className="flex flex-wrap gap-1.5"><Selo tom={p.tom}>{p.rotulo}</Selo>{u.pdt && Number(u.role_id) === PAPEL_PROFESSOR && <Selo tom="verde">PDT</Selo>}</div></td>
                    <td className="hidden px-4 py-3 text-slate-600 dark:text-slate-300 md:table-cell">{nomeEscola(u.escola_id)}</td>
                    <td className="px-4 py-3 text-right">
                      {proprio
                        ? <span className="text-xs text-slate-400" title="Para não perder o próprio acesso, peça a outro Super Admin.">—</span>
                        : <Button size="sm" variant="ghost" onClick={() => setEditando(u)} aria-label={`Editar ${u.nome}`}><FaEdit /> <span className="hidden sm:inline">Editar</span></Button>}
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
          <p className="text-sm text-slate-500 dark:text-slate-400">{filtrados.length === usuarios.length ? `${usuarios.length} conta(s)` : `${filtrados.length} de ${usuarios.length} conta(s)`}</p>
          <Pagination currentPage={paginaAtual} totalPages={totalPaginas} onPageChange={setPagina} />
        </div>
      )}

      {editando && <EditarUsuario key={editando.id} usuario={editando} escolas={escolas} salvando={salvando} onFechar={() => setEditando(null)} onSalvar={salvar} />}
    </div>
  );
};
