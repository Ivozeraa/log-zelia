-- Carregamento em uma chamada para Seleção e Horários.
--
-- Antes, abrir um processo seletivo fazia 9 requisições e abrir os horários 16
-- (em duas levas). Em paralelo, no plano atual do banco, cada uma chegava a 3 s.
-- Estas funções devolvem tudo num único JSON. São SECURITY INVOKER: rodam com o
-- usuário logado, então o RLS de cada tabela continua valendo como antes.

-- ---------------------------------------------------------------- Seleção

create or replace function public.selecao_carregar_processo(p_processo_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with p as (select * from public.selecao_processos where id = p_processo_id)
  select case when not exists (select 1 from p) then null else jsonb_build_object(
    'processo', (select to_jsonb(p) from p),
    'cursos', coalesce((select jsonb_agg(to_jsonb(c) order by c.ordem)
      from public.selecao_cursos c where c.processo_id = p_processo_id), '[]'::jsonb),
    'modalidades', coalesce((select jsonb_agg(to_jsonb(m) order by m.ordem_preenchimento)
      from public.selecao_modalidades m where m.processo_id = p_processo_id), '[]'::jsonb),
    'vagas', coalesce((select jsonb_agg(to_jsonb(v))
      from public.selecao_vagas v where v.processo_id = p_processo_id), '[]'::jsonb),
    'tiposDocumento', coalesce((select jsonb_agg(to_jsonb(t) order by t.ordem)
      from public.selecao_documentos_tipos t where t.processo_id = p_processo_id), '[]'::jsonb),
    'candidatos', coalesce((select jsonb_agg(to_jsonb(c) order by c.numero_inscricao)
      from public.selecao_candidatos c where c.processo_id = p_processo_id), '[]'::jsonb),
    'documentos', coalesce((select jsonb_agg(jsonb_build_object(
        'id', d.id, 'candidato_id', d.candidato_id, 'tipo_id', d.tipo_id, 'situacao', d.situacao,
        'observacao', d.observacao, 'atualizado_em', d.atualizado_em, 'atualizado_por', d.atualizado_por))
      from public.selecao_candidato_documentos d where d.processo_id = p_processo_id), '[]'::jsonb),
    'snapshots', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'versao', s.versao, 'etapa', s.etapa, 'resumo', s.resumo, 'observacao', s.observacao,
        'gerada_em', s.gerada_em, 'gerada_por', s.gerada_por, 'publicada', s.publicada,
        'publicada_em', s.publicada_em, 'publicada_por', s.publicada_por, 'motor_versao', s.motor_versao)
        order by s.versao desc)
      from public.selecao_classificacoes s where s.processo_id = p_processo_id), '[]'::jsonb),
    'escolasOrigem', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'escola_id', e.escola_id, 'nome', e.nome, 'rede', e.rede,
        'externa', e.externa, 'municipio', e.municipio, 'ativo', e.ativo) order by e.nome)
      from public.selecao_escolas_origem e where e.escola_id = (select escola_id from p)), '[]'::jsonb)
  ) end;
$$;

-- ---------------------------------------------------------------- Horários

create or replace function public.horario_carregar_configuracao(p_configuracao_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case when c.id is null then null else jsonb_build_object(
    'config', jsonb_build_object('id', c.id, 'nome', c.nome, 'escola_id', c.escola_id,
      'ano_letivo', c.ano_letivo, 'semestre', c.semestre),
    'turmas', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'turma_id', t.turma_id))
      from public.horario_config_turmas t where t.configuracao_id = c.id), '[]'::jsonb),
    'areas', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'nome', a.nome, 'base', a.base) order by a.nome)
      from public.horario_areas a where a.configuracao_id = c.id), '[]'::jsonb),
    'disciplinas', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'nome', d.nome, 'area_id', d.area_id) order by d.nome)
      from public.horario_disciplinas d where d.configuracao_id = c.id), '[]'::jsonb),
    'professores', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'usuario_id', p.usuario_id, 'nome', p.nome,
        'area_id', p.area_id, 'max_aulas_consecutivas_default', p.max_aulas_consecutivas_default,
        'observacao', p.observacao, 'origem', p.origem) order by p.nome)
      from public.horario_professores p where p.configuracao_id = c.id), '[]'::jsonb),
    'vinculos', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'professor_id', v.professor_id,
        'config_turma_id', v.config_turma_id, 'disciplina_id', v.disciplina_id,
        'aulas_semanais', v.aulas_semanais, 'max_aulas_consecutivas', v.max_aulas_consecutivas))
      from public.horario_professor_turma v where v.configuracao_id = c.id), '[]'::jsonb),
    'pdt', coalesce((select jsonb_agg(jsonb_build_object('config_turma_id', x.config_turma_id, 'professor_id', x.professor_id))
      from public.horario_pdt x where x.configuracao_id = c.id), '[]'::jsonb),
    'folgas', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'professor_id', f.professor_id, 'dia_semana', f.dia_semana))
      from public.horario_professor_folgas f where f.configuracao_id = c.id), '[]'::jsonb),
    'indisponibilidades', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'professor_id', i.professor_id,
        'dia_semana', i.dia_semana, 'aula_numero', i.aula_numero))
      from public.horario_professor_indisponibilidades i where i.configuracao_id = c.id), '[]'::jsonb),
    'formacao', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'area_id', f.area_id,
        'dia_semana', f.dia_semana, 'aula_numero', f.aula_numero))
      from public.horario_formacao_area f where f.configuracao_id = c.id), '[]'::jsonb),
    'grade', coalesce((select jsonb_agg(jsonb_build_object('config_turma_id', g.config_turma_id, 'dia_semana', g.dia_semana,
        'aula_numero', g.aula_numero, 'professor_id', g.professor_id, 'disciplina_id', g.disciplina_id, 'tipo', g.tipo))
      from public.horario_grade_gerada g where g.configuracao_id = c.id), '[]'::jsonb)
  ) end
  from (select 1) _
  left join public.horario_configuracoes c on c.id = p_configuracao_id;
$$;

-- Dados de apoio + a configuração mais recente (ou a pedida), numa chamada só.
-- p_escola_id nulo = administrador geral (o RLS decide o que ele enxerga).
create or replace function public.horario_carregar_inicio(p_escola_id uuid default null, p_configuracao_id uuid default null)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with configs as (
    select id, nome, escola_id, ano_letivo, semestre, status, created_at
    from public.horario_configuracoes
    where p_escola_id is null or escola_id = p_escola_id
  ),
  escolhida as (
    select coalesce(
      (select id from configs where id = p_configuracao_id),
      (select id from configs order by created_at desc limit 1)
    ) as id
  )
  select jsonb_build_object(
    'escolas', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'nome', e.nome) order by e.nome)
      from public.escolas e where p_escola_id is null or e.id = p_escola_id), '[]'::jsonb),
    'turmas', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome, 'escola_id', t.escola_id) order by t.nome)
      from public.turmas t where p_escola_id is null or t.escola_id = p_escola_id), '[]'::jsonb),
    'configuracoes', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at desc) from configs c), '[]'::jsonb),
    'usuarios', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'nome', u.nome, 'escola_id', u.escola_id,
        'role_id', u.role_id, 'pdt', u.pdt) order by u.nome)
      from public.usuarios u where u.role_id = 4 and (p_escola_id is null or u.escola_id = p_escola_id)), '[]'::jsonb),
    'catalogo', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'curso', k.curso, 'curriculo', k.curriculo,
        'serie', k.serie, 'semestre', k.semestre, 'nome', k.nome, 'categoria', k.categoria,
        'area_nome', k.area_nome, 'ordem', k.ordem) order by k.curso, k.serie, k.semestre, k.ordem)
      from public.horario_disciplinas_catalogo k where k.ativo), '[]'::jsonb),
    'configuracao', (select public.horario_carregar_configuracao(id) from escolhida where id is not null)
  );
$$;

revoke all on function public.selecao_carregar_processo(uuid) from public, anon;
revoke all on function public.horario_carregar_configuracao(uuid) from public, anon;
revoke all on function public.horario_carregar_inicio(uuid, uuid) from public, anon;
grant execute on function public.selecao_carregar_processo(uuid) to authenticated;
grant execute on function public.horario_carregar_configuracao(uuid) to authenticated;
grant execute on function public.horario_carregar_inicio(uuid, uuid) to authenticated;
