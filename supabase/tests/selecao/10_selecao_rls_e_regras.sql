-- Testes de banco do módulo de Seleção: permissões, isolamento entre escolas,
-- duplicidade, documentos, histórico e imutabilidade das classificações.
-- Executar com scripts/test-selecao-db.sh (Postgres local descartável).
\set ON_ERROR_STOP on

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

\set QUIET on
-- Dados base (como superusuário)
insert into public.escolas (id, nome) values
  ('00000000-0000-0000-0000-0000000000a1', 'EEEP A'),
  ('00000000-0000-0000-0000-0000000000b2', 'EEEP B');
insert into public.usuarios (id, nome, role_id, escola_id) values
  ('10000000-0000-0000-0000-000000000001', 'Super', 1, null),
  ('10000000-0000-0000-0000-000000000002', 'Diretor A', 2, '00000000-0000-0000-0000-0000000000a1'),
  ('10000000-0000-0000-0000-000000000003', 'Coord A', 3, '00000000-0000-0000-0000-0000000000a1'),
  ('10000000-0000-0000-0000-000000000004', 'Professor A', 4, '00000000-0000-0000-0000-0000000000a1'),
  ('10000000-0000-0000-0000-000000000005', 'Diretor B', 2, '00000000-0000-0000-0000-0000000000b2'),
  ('10000000-0000-0000-0000-000000000006', 'Secretaria A', 5, '00000000-0000-0000-0000-0000000000a1'),
  ('10000000-0000-0000-0000-000000000007', 'Secretaria B', 5, '00000000-0000-0000-0000-0000000000b2');

-- Simula os privilégios padrão do Supabase (o RLS é que restringe).
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

select pg_temp.ok(
  (select count(*) = 1 from public.logview_recursos where chave = 'selecao_ep'),
  'recurso selecao_ep registrado no catálogo de recursos');

-- ---------- Diretor A cria processo padrão ----------
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';

create temp table ctx as
select public.selecao_criar_processo_padrao(
  '00000000-0000-0000-0000-0000000000a1', 'Seleção 2027', 2027,
  array['Comércio','Eletrotécnica','Enfermagem','Inteligência Artificial'], null, array['Eucaliptos','Casa Própria']
) as processo_id;

select pg_temp.ok((select count(*) = 4 from public.selecao_cursos), 'quatro cursos criados');
select pg_temp.ok((select sum(quantidade) = 180 from public.selecao_vagas), '180 vagas distribuídas (Anexo I)');
select pg_temp.ok((select concorrer_ampla_em = 'AMPLA_PUB' from public.selecao_modalidades where codigo = 'PCD'),
  'PCD não selecionado concorre na Ampla Pública');

-- Cadastro de candidato
insert into public.selecao_candidatos (processo_id, escola_id, curso_id, modalidade_codigo, nome, data_nascimento, cpf, rede_origem, notas)
select processo_id, '00000000-0000-0000-0000-0000000000a1',
       (select id from public.selecao_cursos where nome = 'Enfermagem'), 'AMPLA_PUB',
       '  Maria   da Silva ', '2011-03-10', '123.456.789-01', 'publica',
       '{"LP":{"6":8,"7":9,"8":8.5,"9":null},"MAT":{"6":7}}'::jsonb
from ctx;

select pg_temp.ok((select nome = 'Maria da Silva' and cpf = '12345678901' and numero_inscricao = 1 from public.selecao_candidatos),
  'nome/CPF normalizados e número de inscrição sequencial');
select pg_temp.ok((select count(*) = 3 from public.selecao_candidato_documentos),
  'documentos exigidos gerados automaticamente (laudo PCD só para a cota PCD)');

-- Duplicidades
select pg_temp.esperar_erro($q$
  insert into public.selecao_candidatos (processo_id, escola_id, curso_id, modalidade_codigo, nome, data_nascimento, cpf, rede_origem)
  select processo_id, '00000000-0000-0000-0000-0000000000a1', (select id from public.selecao_cursos limit 1), 'AMPLA_PUB',
         'Outra Pessoa', '2011-01-01', '12345678901', 'publica' from ctx $q$, 'CPF duplicado no mesmo processo');
select pg_temp.esperar_erro($q$
  insert into public.selecao_candidatos (processo_id, escola_id, curso_id, modalidade_codigo, nome, data_nascimento, rede_origem)
  select processo_id, '00000000-0000-0000-0000-0000000000a1', (select id from public.selecao_cursos limit 1), 'AMPLA_PUB',
         'MARIA DA SÍLVA', '2011-03-10', 'publica' from ctx $q$, 'mesmo nome (sem acento/caixa) + nascimento');

-- Notas inválidas
select pg_temp.esperar_erro($q$ update public.selecao_candidatos set notas = '{"LP":{"6":11}}' $q$, 'nota acima de 10');
select pg_temp.esperar_erro($q$ update public.selecao_candidatos set notas = '{"LP":{"5":8}}' $q$, 'ano fora de 6º–9º');

-- Indeferimento exige motivo; correção de documento exige observação
select pg_temp.esperar_erro($q$ update public.selecao_candidatos set situacao_inscricao = 'indeferida' $q$, 'indeferir sem motivo');
select pg_temp.esperar_erro($q$ update public.selecao_candidato_documentos set situacao = 'correcao' $q$, 'correção sem observação');
update public.selecao_candidato_documentos set situacao = 'entregue'
 where tipo_id = (select id from public.selecao_documentos_tipos where nome = 'Comprovante de residência');
update public.selecao_candidatos set bairro = 'Eucaliptos';
update public.selecao_candidatos set modalidade_codigo = 'PCD', pcd = true;
select pg_temp.ok((select count(*) = 4 from public.selecao_candidato_documentos), 'mudar para PCD cria a pendência do laudo');
update public.selecao_candidatos set modalidade_codigo = 'AMPLA_PUB', pcd = false;

select pg_temp.ok((select count(*) >= 3 from public.selecao_historico where candidato_id is not null),
  'histórico registra criação, edição do candidato e mudança de documento');
select pg_temp.ok((select bool_or(alteracoes ? 'bairro' and not alteracoes ? 'nome') from public.selecao_historico where entidade = 'selecao_candidatos' and acao = 'update'),
  'histórico guarda o diff do campo alterado');
create temp table hist_antes as select count(*) as n from public.selecao_historico;
do $$ begin
  begin delete from public.selecao_historico; exception when others then null; end;
  begin update public.selecao_historico set acao = 'x'; exception when others then null; end;
end $$;
select pg_temp.ok((select count(*) from public.selecao_historico where acao <> 'x') = (select n from hist_antes),
  'histórico não pode ser apagado nem alterado pela equipe');

-- Classificação: snapshot imutável, publicação explícita e única
insert into public.selecao_classificacoes (processo_id, escola_id, versao, motor_versao, regras, resultado)
select processo_id, '00000000-0000-0000-0000-0000000000a1', 0, 'teste', '{}', '{"cursos":[]}' from ctx;
select pg_temp.ok((select versao = 1 and not publicada from public.selecao_classificacoes), 'snapshot gerado como versão 1, não publicado');
select pg_temp.esperar_erro($q$ update public.selecao_classificacoes set resultado = '{"x":1}' $q$, 'alterar resultado de snapshot');
select pg_temp.esperar_erro($q$ update public.selecao_classificacoes set publicada = true $q$, 'publicar sem definir etapa preliminar/final');
update public.selecao_classificacoes set etapa = 'preliminar', publicada = true;
select pg_temp.ok((select publicada_por = '10000000-0000-0000-0000-000000000002' from public.selecao_classificacoes),
  'publicação registra o responsável');
select pg_temp.esperar_erro($q$ update public.selecao_classificacoes set observacao = 'x' $q$, 'alterar classificação publicada');
delete from public.selecao_classificacoes where publicada; -- RLS ignora silenciosamente
select pg_temp.ok((select count(*) = 1 from public.selecao_classificacoes), 'classificação publicada continua existindo');

-- ---------- Coordenador A: mesmo poder ----------
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000003';
select pg_temp.ok((select count(*) = 1 from public.selecao_candidatos), 'coordenador lê candidatos da escola');
update public.selecao_candidatos set observacoes = 'conferido';
select pg_temp.ok((select observacoes = 'conferido' from public.selecao_candidatos), 'coordenador edita candidatos');


-- ---------- Secretaria A: opera, mas não configura nem publica ----------
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000006';
select pg_temp.ok((select count(*) = 1 from public.selecao_candidatos), 'secretaria lê inscrições da escola');
select pg_temp.ok((select count(*) >= 1 from public.selecao_historico), 'secretaria lê o histórico');
insert into public.selecao_candidatos (processo_id, escola_id, curso_id, modalidade_codigo, nome, data_nascimento, rede_origem, notas)
select processo_id, '00000000-0000-0000-0000-0000000000a1', (select id from public.selecao_cursos where nome = 'Comércio'), 'AMPLA_PUB',
       'José Secretaria Teste', '2011-07-07', 'publica', '{"LP":{"6":7}}'::jsonb from ctx;
select pg_temp.ok((select created_by = '10000000-0000-0000-0000-000000000006' from public.selecao_candidatos where nome = 'José Secretaria Teste'),
  'secretaria cadastra inscrição (autoria registrada)');
update public.selecao_candidatos set situacao_inscricao = 'deferida' where nome = 'José Secretaria Teste';
update public.selecao_candidato_documentos set situacao = 'entregue'
 where candidato_id = (select id from public.selecao_candidatos where nome = 'José Secretaria Teste');
select pg_temp.ok((select situacao_inscricao = 'deferida' from public.selecao_candidatos where nome = 'José Secretaria Teste')
  and (select bool_and(situacao = 'entregue') from public.selecao_candidato_documentos d join public.selecao_candidatos c on c.id = d.candidato_id where c.nome = 'José Secretaria Teste'),
  'secretaria defere e confere documentos');
insert into public.selecao_classificacoes (processo_id, escola_id, versao, motor_versao, regras, resultado)
select processo_id, '00000000-0000-0000-0000-0000000000a1', 0, 'teste', '{}', '{}' from ctx;
select pg_temp.ok((select count(*) = 2 from public.selecao_classificacoes), 'secretaria salva versão da classificação');
update public.selecao_classificacoes set etapa = 'final', publicada = true where not publicada;
select pg_temp.ok((select count(*) = 1 from public.selecao_classificacoes where publicada), 'secretaria NÃO publica resultado');
delete from public.selecao_classificacoes where not publicada;
select pg_temp.ok((select count(*) = 2 from public.selecao_classificacoes), 'secretaria NÃO exclui versões');
update public.selecao_vagas set quantidade = 99;
update public.selecao_processos set nome = 'Alterado pela secretaria';
delete from public.selecao_cursos where nome = 'Inteligência Artificial';
select pg_temp.esperar_erro($q$
  insert into public.selecao_modalidades (processo_id, escola_id, codigo, nome, tipo) select processo_id, '00000000-0000-0000-0000-0000000000a1', 'NOVA', 'Nova', 'cota' from ctx $q$,
  'secretaria criar modalidade');
select pg_temp.esperar_erro($q$
  select public.selecao_criar_processo_padrao('00000000-0000-0000-0000-0000000000a1','Outro',2027,array['A']) $q$, 'secretaria criar processo');
delete from public.selecao_processos;
reset role;
select pg_temp.ok((select max(quantidade) < 99 from public.selecao_vagas) and (select nome = 'Seleção 2027' from public.selecao_processos)
  and (select count(*) = 4 from public.selecao_cursos), 'secretaria NÃO altera vagas, processo, cursos nem exclui processo');
delete from public.selecao_classificacoes where not publicada;
delete from public.selecao_candidatos where nome = 'José Secretaria Teste';
set role authenticated;

-- ---------- Secretaria B: outra escola ----------
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000007';
select pg_temp.ok((select count(*) = 0 from public.selecao_candidatos) and (select count(*) = 0 from public.selecao_processos),
  'secretaria de outra escola não enxerga nada');

-- ---------- Professor A: sem acesso ----------
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000004';
select pg_temp.ok((select count(*) = 0 from public.selecao_candidatos), 'professor não enxerga candidatos');
select pg_temp.ok((select count(*) = 0 from public.selecao_processos), 'professor não enxerga processos');
update public.selecao_candidatos set observacoes = 'hack';
select pg_temp.esperar_erro($q$
  select public.selecao_criar_processo_padrao('00000000-0000-0000-0000-0000000000a1','X',2027,array['A']) $q$, 'professor criar processo');

-- ---------- Diretor B: isolamento entre escolas ----------
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000005';
select pg_temp.ok((select count(*) = 0 from public.selecao_candidatos), 'outra escola não enxerga candidatos');
select pg_temp.ok((select count(*) = 0 from public.selecao_historico), 'outra escola não enxerga histórico');
select pg_temp.ok((select count(*) = 0 from public.selecao_candidato_documentos), 'outra escola não enxerga documentos');
update public.selecao_candidatos set observacoes = 'invasao';
delete from public.selecao_candidatos;
select pg_temp.esperar_erro($q$
  select public.selecao_criar_processo_padrao('00000000-0000-0000-0000-0000000000a1','Invasão',2027,array['A']) $q$, 'criar processo em outra escola');
select pg_temp.esperar_erro($q$
  insert into public.selecao_candidatos (processo_id, escola_id, curso_id, modalidade_codigo, nome, data_nascimento, rede_origem)
  select processo_id, '00000000-0000-0000-0000-0000000000a1', (select id from public.selecao_cursos limit 1), 'AMPLA_PUB',
         'Invasor', '2011-01-01', 'publica' from ctx $q$, 'inserir candidato em outra escola');
select pg_temp.esperar_erro($q$
  insert into public.selecao_candidatos (processo_id, escola_id, curso_id, modalidade_codigo, nome, data_nascimento, rede_origem)
  select processo_id, '00000000-0000-0000-0000-0000000000b2', gen_random_uuid(), 'AMPLA_PUB',
         'Invasor', '2011-01-01', 'publica' from ctx $q$, 'vincular candidato da escola B a processo da escola A');

-- ---------- Anônimo ----------
reset role;
set role anon;
select pg_temp.esperar_erro($q$ select * from public.selecao_candidatos $q$, 'anônimo ler candidatos');
reset role;

-- Conferência final como superusuário: nada foi alterado pelos bloqueados
select pg_temp.ok((select observacoes = 'conferido' and count(*) over () = 1 from public.selecao_candidatos),
  'tentativas de professor e outra escola não alteraram dados');

-- ---------- Super Admin global ----------
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
select pg_temp.ok((select count(*) = 1 from public.selecao_candidatos), 'super admin global lê qualquer escola');

-- Exclusão de versão não publicada fica no histórico; exclusão do processo remove tudo em cascata
insert into public.selecao_classificacoes (processo_id, escola_id, versao, motor_versao, regras, resultado)
select processo_id, '00000000-0000-0000-0000-0000000000a1', 0, 'teste', '{}', '{}' from ctx;
delete from public.selecao_classificacoes where not publicada;
select pg_temp.ok((select count(*) >= 1 from public.selecao_historico where entidade = 'selecao_classificacoes' and acao = 'delete' and usuario_id = '10000000-0000-0000-0000-000000000001'),
  'exclusão de versão registrada no histórico');
select pg_temp.esperar_erro($q$ delete from public.selecao_processos $q$, 'excluir processo com resultado publicado');
reset role;
delete from public.selecao_classificacoes; -- superusuário: limpa snapshot publicado para permitir excluir o processo de teste
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';
delete from public.selecao_processos;
select pg_temp.ok((select count(*) = 0 from public.selecao_candidatos) and (select count(*) = 0 from public.selecao_historico),
  'excluir o processo remove candidatos, documentos e histórico');
reset role;
\echo 'TODOS OS TESTES DE BANCO DA SELEÇÃO PASSARAM'
