-- Escolas de origem: permissões, isolamento, normalização e vínculo com o candidato.
-- Roda depois de 10_selecao_rls_e_regras.sql (reaproveita escolas e usuários).
\set ON_ERROR_STOP on
\set QUIET on

create or replace function pg_temp.esperar_erro(p_sql text, p_msg text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    raise notice 'OK (bloqueado): % -> %', p_msg, sqlerrm;
    return;
  end;
  raise exception 'FALHOU: era esperado erro em: %', p_msg;
end $$;

create or replace function pg_temp.ok(p_cond boolean, p_msg text) returns void language plpgsql as $$
begin
  if not coalesce(p_cond, false) then raise exception 'FALHOU: %', p_msg; end if;
  raise notice 'OK: %', p_msg;
end $$;

grant select, insert, update, delete on all tables in schema public to authenticated;

-- ---------- Diretor A cadastra escolas do município ----------
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';
insert into public.selecao_escolas_origem (escola_id, nome, rede) values
  ('00000000-0000-0000-0000-0000000000a1', '  EEF   Maria José  ', 'publica'),
  ('00000000-0000-0000-0000-0000000000a1', 'Colégio São Francisco', 'privada');
select pg_temp.ok((select nome = 'EEF Maria José' and nome_normalizado = 'eef maria jose' and not externa
  from public.selecao_escolas_origem where rede = 'publica'), 'nome normalizado; escola do município');
select pg_temp.esperar_erro($q$
  insert into public.selecao_escolas_origem (escola_id, nome, rede) values ('00000000-0000-0000-0000-0000000000a1', 'eef MARIA JOSÉ', 'publica') $q$,
  'escola repetida (maiúsculas/acentos)');
select pg_temp.esperar_erro($q$
  insert into public.selecao_escolas_origem (escola_id, nome, rede) values ('00000000-0000-0000-0000-0000000000a1', 'Escola X', 'estadual') $q$,
  'rede inválida');

-- ---------- Secretaria A: cria escola externa, mas não edita nem exclui ----------
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000006';
insert into public.selecao_escolas_origem (escola_id, nome, rede, externa, municipio)
values ('00000000-0000-0000-0000-0000000000a1', 'EEF de Outra Cidade', 'publica', true, ' Barro ');
select pg_temp.ok((select municipio = 'Barro' and externa from public.selecao_escolas_origem where nome = 'EEF de Outra Cidade'),
  'secretaria cria escola externa');
update public.selecao_escolas_origem set nome = 'Alterada' where nome = 'Colégio São Francisco';
delete from public.selecao_escolas_origem where nome = 'EEF Maria José';
select pg_temp.ok((select count(*) = 3 from public.selecao_escolas_origem where nome <> 'Alterada'),
  'secretaria NÃO edita nem exclui escolas');

-- ---------- Outras escolas e perfis ----------
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000005';
select pg_temp.ok((select count(*) = 0 from public.selecao_escolas_origem), 'outra escola não vê a lista');
select pg_temp.esperar_erro($q$
  insert into public.selecao_escolas_origem (escola_id, nome, rede) values ('00000000-0000-0000-0000-0000000000a1', 'Invasora', 'publica') $q$,
  'criar escola na lista de outra escola');
insert into public.selecao_escolas_origem (escola_id, nome, rede)
values ('00000000-0000-0000-0000-0000000000b2', 'Escola da B', 'publica');
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000004';
select pg_temp.ok((select count(*) = 0 from public.selecao_escolas_origem), 'professor não vê a lista');
reset role;
set role anon;
select pg_temp.esperar_erro($q$ select * from public.selecao_escolas_origem $q$, 'anônimo ler escolas');
reset role;

-- ---------- Vínculo com o candidato ----------
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';
create temp table ctx2 as
select public.selecao_criar_processo_padrao('00000000-0000-0000-0000-0000000000a1', 'Seleção Escolas', 2027, array['Enfermagem'], null, null) as processo_id;
insert into public.selecao_candidatos (processo_id, escola_id, curso_id, modalidade_codigo, nome, data_nascimento, rede_origem, escola_origem, escola_origem_id)
select processo_id, '00000000-0000-0000-0000-0000000000a1', (select id from public.selecao_cursos where processo_id = ctx2.processo_id), 'AMPLA_PRIV',
       'Aluno Vinculado', '2011-01-01', 'privada', 'Colégio São Francisco',
       (select id from public.selecao_escolas_origem where nome = 'Colégio São Francisco')
from ctx2;
select pg_temp.ok((select escola_origem_id is not null from public.selecao_candidatos where nome = 'Aluno Vinculado'), 'candidato vinculado à escola');
reset role;
select pg_temp.esperar_erro($q$
  update public.selecao_candidatos set escola_origem_id = (select id from public.selecao_escolas_origem where nome = 'Escola da B')
  where nome = 'Aluno Vinculado' $q$, 'vincular escola de outra escola (chave composta)');
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';
delete from public.selecao_escolas_origem where nome = 'Colégio São Francisco';
select pg_temp.ok((select escola_origem_id is null and escola_origem = 'Colégio São Francisco' and escola_id = '00000000-0000-0000-0000-0000000000a1'
  from public.selecao_candidatos where nome = 'Aluno Vinculado'), 'excluir a escola só limpa o vínculo; nome e escola do candidato ficam');
delete from public.selecao_processos where id = (select processo_id from ctx2);
reset role;
\echo 'TESTES DAS ESCOLAS DE ORIGEM PASSARAM'
