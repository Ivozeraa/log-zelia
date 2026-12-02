-- Horários: salvar a configuração e a grade numa única transação.
--
-- Antes o navegador apagava 9 tabelas e reinseria tudo em ~20 chamadas
-- sequenciais. Além de lento, apagar horario_config_turmas levava junto a
-- grade gerada (FK em cascata) a cada "Continuar", e uma falha no meio deixava
-- a configuração pela metade. Agora o salvamento compara pelo id: só remove o
-- que saiu, atualiza o que mudou e insere o que é novo, tudo ou nada.
--
-- As funções rodam com os direitos de quem chama (security invoker), então as
-- políticas de RLS das tabelas horario_* continuam valendo.

create or replace function public.horario_salvar_configuracao(p_config jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid := coalesce(nullif(p_config->>'id', '')::uuid, gen_random_uuid());
  v_escola uuid := (p_config->>'escola_id')::uuid;
  v_semestre smallint := (p_config->>'semestre')::smallint;
  v_semestre_antigo smallint;
begin
  if v_escola is null then
    raise exception 'Selecione a escola.' using errcode = '22023';
  end if;
  if not public.horario_tem_acesso(v_escola) then
    raise exception 'Sem permissão para editar horários desta escola.' using errcode = '42501';
  end if;

  select semestre into v_semestre_antigo from public.horario_configuracoes where id = v_id;

  insert into public.horario_configuracoes (id, escola_id, nome, ano_letivo, semestre, status, created_by)
  values (v_id, v_escola, btrim(p_config->>'nome'), (p_config->>'ano_letivo')::int, v_semestre, 'rascunho', (select auth.uid()))
  on conflict (id) do update
    set nome = excluded.nome,
        escola_id = excluded.escola_id,
        ano_letivo = excluded.ano_letivo,
        semestre = excluded.semestre,
        updated_at = now();

  -- Regras de FC acompanham o semestre (o gatilho só semeia na criação).
  if v_semestre_antigo is not null and v_semestre_antigo <> v_semestre then
    delete from public.horario_grade_gerada where configuracao_id = v_id and tipo = 'fc';
    delete from public.horario_fc_regras where configuracao_id = v_id;
    insert into public.horario_fc_regras (configuracao_id, ano_serie, dia_semana, aula_numero)
    select v_id, r.ano, r.dia, r.aula
    from (values (1::smallint, 1::smallint, 6::smallint), (2, 1, 7), (3, case when v_semestre = 1 then 1 else 3 end, case when v_semestre = 1 then 8 else 6 end)) as r(ano, dia, aula);
  end if;

  -- 1. Remove o que saiu e não tem dependentes.
  delete from public.horario_professor_turma t
  where t.configuracao_id = v_id
    and t.id not in (select (x->>'id')::uuid from jsonb_array_elements(coalesce(p_config->'vinculos', '[]')) x);
  delete from public.horario_professor_folgas t
  where t.configuracao_id = v_id
    and t.id not in (select (x->>'id')::uuid from jsonb_array_elements(coalesce(p_config->'folgas', '[]')) x);
  delete from public.horario_professor_indisponibilidades t
  where t.configuracao_id = v_id
    and t.id not in (select (x->>'id')::uuid from jsonb_array_elements(coalesce(p_config->'indisponibilidades', '[]')) x);
  delete from public.horario_formacao_area t
  where t.configuracao_id = v_id
    and t.id not in (select (x->>'id')::uuid from jsonb_array_elements(coalesce(p_config->'formacao', '[]')) x);
  delete from public.horario_pdt t
  where t.configuracao_id = v_id
    and t.config_turma_id not in (select (x->>'config_turma_id')::uuid from jsonb_array_elements(coalesce(p_config->'pdt', '[]')) x);

  -- 2. Áreas (professores e disciplinas dependem delas).
  insert into public.horario_areas (id, configuracao_id, nome, base)
  select a.id, v_id, a.nome, a.base
  from jsonb_to_recordset(coalesce(p_config->'areas', '[]')) as a(id uuid, nome text, base text)
  on conflict (id) do update set nome = excluded.nome, base = excluded.base;

  -- 3. Remove professores, disciplinas e turmas que saíram.
  delete from public.horario_professores t
  where t.configuracao_id = v_id
    and t.id not in (select (x->>'id')::uuid from jsonb_array_elements(coalesce(p_config->'professores', '[]')) x);
  delete from public.horario_disciplinas t
  where t.configuracao_id = v_id
    and t.id not in (select (x->>'id')::uuid from jsonb_array_elements(coalesce(p_config->'disciplinas', '[]')) x);
  delete from public.horario_config_turmas t
  where t.configuracao_id = v_id
    and t.id not in (select (x->>'id')::uuid from jsonb_array_elements(coalesce(p_config->'turmas', '[]')) x);

  -- 4. Turmas, disciplinas e professores.
  insert into public.horario_config_turmas (id, configuracao_id, escola_id, turma_id)
  select t.id, v_id, v_escola, t.turma_id
  from jsonb_to_recordset(coalesce(p_config->'turmas', '[]')) as t(id uuid, turma_id uuid)
  on conflict (id) do nothing;

  insert into public.horario_disciplinas (id, configuracao_id, nome, area_id)
  select d.id, v_id, btrim(d.nome), d.area_id
  from jsonb_to_recordset(coalesce(p_config->'disciplinas', '[]')) as d(id uuid, nome text, area_id uuid)
  on conflict (id) do update set nome = excluded.nome, area_id = excluded.area_id;

  insert into public.horario_professores (id, configuracao_id, usuario_id, nome, origem, area_id, max_aulas_consecutivas_default, observacao)
  select p.id, v_id, p.usuario_id, btrim(p.nome), 'banco', p.area_id, coalesce(p.max_aulas_consecutivas_default, 2), nullif(p.observacao, '')
  from jsonb_to_recordset(coalesce(p_config->'professores', '[]'))
    as p(id uuid, usuario_id uuid, nome text, area_id uuid, max_aulas_consecutivas_default smallint, observacao text)
  on conflict (id) do update
    set usuario_id = excluded.usuario_id,
        nome = excluded.nome,
        area_id = excluded.area_id,
        max_aulas_consecutivas_default = excluded.max_aulas_consecutivas_default,
        observacao = excluded.observacao;

  -- 5. Áreas que saíram (já sem professores apontando para elas).
  delete from public.horario_areas t
  where t.configuracao_id = v_id
    and t.id not in (select (x->>'id')::uuid from jsonb_array_elements(coalesce(p_config->'areas', '[]')) x);

  -- 6. Vínculos, PDT e restrições.
  insert into public.horario_professor_turma (id, configuracao_id, professor_id, disciplina_id, config_turma_id, aulas_semanais, max_aulas_consecutivas)
  select v.id, v_id, v.professor_id, v.disciplina_id, v.config_turma_id, v.aulas_semanais, coalesce(v.max_aulas_consecutivas, 2)
  from jsonb_to_recordset(coalesce(p_config->'vinculos', '[]'))
    as v(id uuid, professor_id uuid, disciplina_id uuid, config_turma_id uuid, aulas_semanais smallint, max_aulas_consecutivas smallint)
  on conflict (id) do update
    set professor_id = excluded.professor_id,
        disciplina_id = excluded.disciplina_id,
        config_turma_id = excluded.config_turma_id,
        aulas_semanais = excluded.aulas_semanais,
        max_aulas_consecutivas = excluded.max_aulas_consecutivas;

  -- Se o PDT de uma turma mudou, a FC gerada com o PDT antigo deixa de valer.
  delete from public.horario_grade_gerada g
  using jsonb_to_recordset(coalesce(p_config->'pdt', '[]')) as p(config_turma_id uuid, professor_id uuid)
  where g.configuracao_id = v_id and g.tipo = 'fc'
    and g.config_turma_id = p.config_turma_id
    and g.professor_id is distinct from p.professor_id;

  insert into public.horario_pdt (configuracao_id, config_turma_id, professor_id)
  select v_id, p.config_turma_id, p.professor_id
  from jsonb_to_recordset(coalesce(p_config->'pdt', '[]')) as p(config_turma_id uuid, professor_id uuid)
  on conflict (config_turma_id) do update set professor_id = excluded.professor_id
  where public.horario_pdt.professor_id is distinct from excluded.professor_id;

  insert into public.horario_professor_folgas (id, configuracao_id, professor_id, dia_semana)
  select f.id, v_id, f.professor_id, f.dia_semana
  from jsonb_to_recordset(coalesce(p_config->'folgas', '[]')) as f(id uuid, professor_id uuid, dia_semana smallint)
  on conflict (id) do nothing;

  insert into public.horario_professor_indisponibilidades (id, configuracao_id, professor_id, dia_semana, aula_numero)
  select i.id, v_id, i.professor_id, i.dia_semana, i.aula_numero
  from jsonb_to_recordset(coalesce(p_config->'indisponibilidades', '[]')) as i(id uuid, professor_id uuid, dia_semana smallint, aula_numero smallint)
  on conflict (id) do nothing;

  insert into public.horario_formacao_area (id, configuracao_id, area_id, dia_semana, aula_numero)
  select f.id, v_id, f.area_id, f.dia_semana, f.aula_numero
  from jsonb_to_recordset(coalesce(p_config->'formacao', '[]')) as f(id uuid, area_id uuid, dia_semana smallint, aula_numero smallint)
  on conflict (id) do nothing;

  return v_id;
end;
$$;

-- Substitui a grade da configuração inteira de uma vez. p_aulas:
-- [{ turma_id, dia_semana, aula_numero, professor_id, disciplina_id, tipo }]
create or replace function public.horario_salvar_grade(p_configuracao_id uuid, p_aulas jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_total integer;
  v_sem_turma integer;
begin
  if not exists (select 1 from public.horario_configuracoes where id = p_configuracao_id) then
    raise exception 'Salve a configuração antes de gerar o horário.' using errcode = 'P0002';
  end if;

  select count(*) into v_sem_turma
  from jsonb_to_recordset(coalesce(p_aulas, '[]')) as a(turma_id uuid)
  where not exists (
    select 1 from public.horario_config_turmas ct
    where ct.configuracao_id = p_configuracao_id and ct.turma_id = a.turma_id
  );
  if v_sem_turma > 0 then
    raise exception 'Há aulas de turmas que não estão nesta configuração.' using errcode = '23503';
  end if;

  delete from public.horario_grade_gerada where configuracao_id = p_configuracao_id;

  insert into public.horario_grade_gerada (configuracao_id, config_turma_id, dia_semana, aula_numero, professor_id, disciplina_id, tipo)
  select p_configuracao_id, ct.id, a.dia_semana, a.aula_numero, a.professor_id,
         case when a.tipo = 'fc' then null else a.disciplina_id end,
         case when a.tipo = 'fc' then 'fc' else 'aula' end
  from jsonb_to_recordset(coalesce(p_aulas, '[]'))
    as a(turma_id uuid, dia_semana smallint, aula_numero smallint, professor_id uuid, disciplina_id uuid, tipo text)
  join public.horario_config_turmas ct on ct.configuracao_id = p_configuracao_id and ct.turma_id = a.turma_id;

  get diagnostics v_total = row_count;
  update public.horario_configuracoes set updated_at = now() where id = p_configuracao_id;
  return v_total;
end;
$$;

revoke all on function public.horario_salvar_configuracao(jsonb) from public, anon;
revoke all on function public.horario_salvar_grade(uuid, jsonb) from public, anon;
grant execute on function public.horario_salvar_configuracao(jsonb) to authenticated;
grant execute on function public.horario_salvar_grade(uuid, jsonb) to authenticated;
