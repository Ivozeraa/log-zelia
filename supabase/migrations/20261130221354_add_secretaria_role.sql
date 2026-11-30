-- Papel "Secretaria" (role_id = 5) e permissões no módulo de Seleção de Estudantes.
--
-- Secretaria (5): opera o processo seletivo da própria escola — cadastra e edita
--   inscrições, confere documentos, defere/indefere, salva versões da classificação
--   e exporta relatórios.
-- Diretor (2) e Coordenador (3): tudo da Secretaria + configuram o processo
--   (cursos, vagas, cotas, documentos exigidos), publicam resultados e excluem processos.
-- Super Admin (1): acesso global.
--
-- Nos demais módulos a Secretaria não recebe nenhuma permissão nova: as funções
-- private.can_manage_school e public.horario_tem_acesso continuam restritas a (1,2,3).

begin;

insert into public.roles (id, nome)
values (5, 'secretaria')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Funções de permissão do módulo
-- ---------------------------------------------------------------------------

-- Ler e operar (inscrições, documentos, versões): Diretor, Coordenador e Secretaria.
create or replace function private.selecao_pode_ler(p_escola_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.current_user_is_global_admin())
      or (
        p_escola_id = (select private.current_user_school_id())
        and (select private.current_user_role_id()) in (2, 3, 5)
      );
$$;

create or replace function private.selecao_pode_operar(p_escola_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.selecao_pode_ler(p_escola_id);
$$;

-- Gerir (configuração do processo, publicação, exclusões estruturais): Diretor e Coordenador.
create or replace function private.selecao_pode_gerir(p_escola_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.current_user_is_global_admin())
      or (
        p_escola_id = (select private.current_user_school_id())
        and (select private.current_user_role_id()) in (2, 3)
      );
$$;

-- Compatibilidade: nome usado pela migration anterior passa a significar "gerir".
create or replace function private.selecao_pode_escrever(p_escola_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.selecao_pode_gerir(p_escola_id);
$$;

revoke all on function private.selecao_pode_operar(uuid) from public, anon;
revoke all on function private.selecao_pode_gerir(uuid) from public, anon;
grant execute on function private.selecao_pode_operar(uuid) to authenticated;
grant execute on function private.selecao_pode_gerir(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
  escrita text;
begin
  -- Estrutura do processo: leitura para quem opera, escrita só para quem gere.
  -- Inscrições e documentos: escrita para quem opera.
  foreach t in array array[
    'selecao_processos', 'selecao_cursos', 'selecao_modalidades', 'selecao_vagas',
    'selecao_documentos_tipos', 'selecao_candidatos', 'selecao_candidato_documentos'
  ] loop
    escrita := case when t in ('selecao_candidatos', 'selecao_candidato_documentos')
      then 'private.selecao_pode_operar' else 'private.selecao_pode_gerir' end;

    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select private.selecao_pode_ler(escola_id)))', t || '_select', t);

    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select %s(escola_id)))', t || '_insert', t, escrita);

    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select %s(escola_id))) with check ((select %s(escola_id)))', t || '_update', t, escrita, escrita);

    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select %s(escola_id)))', t || '_delete', t, escrita);
  end loop;
end;
$$;

-- Classificações: Secretaria gera versões; publicar e excluir versões é da gestão.
drop policy if exists selecao_classificacoes_select on public.selecao_classificacoes;
create policy selecao_classificacoes_select on public.selecao_classificacoes
for select to authenticated using ((select private.selecao_pode_ler(escola_id)));

drop policy if exists selecao_classificacoes_insert on public.selecao_classificacoes;
create policy selecao_classificacoes_insert on public.selecao_classificacoes
for insert to authenticated with check ((select private.selecao_pode_operar(escola_id)));

drop policy if exists selecao_classificacoes_update on public.selecao_classificacoes;
create policy selecao_classificacoes_update on public.selecao_classificacoes
for update to authenticated
using ((select private.selecao_pode_gerir(escola_id)))
with check ((select private.selecao_pode_gerir(escola_id)));

drop policy if exists selecao_classificacoes_delete on public.selecao_classificacoes;
create policy selecao_classificacoes_delete on public.selecao_classificacoes
for delete to authenticated
using ((select private.selecao_pode_gerir(escola_id)) and not publicada);

-- Histórico: leitura para quem opera (a escrita continua só pelos triggers).
drop policy if exists selecao_historico_select on public.selecao_historico;
create policy selecao_historico_select on public.selecao_historico
for select to authenticated using ((select private.selecao_pode_ler(escola_id)));

commit;
