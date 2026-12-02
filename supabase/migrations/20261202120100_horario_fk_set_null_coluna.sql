-- As FKs compostas (professor_id, configuracao_id) e (disciplina_id,
-- configuracao_id) da grade usavam "on delete set null" nas duas colunas, o
-- que tentava anular configuracao_id (not null) e impedia remover um professor
-- ou disciplina que já tinha aulas na grade. Agora só a coluna própria é anulada.
alter table public.horario_grade_gerada
  drop constraint horario_grade_gerada_professor_id_configuracao_id_fkey,
  add constraint horario_grade_gerada_professor_id_configuracao_id_fkey
    foreign key (professor_id, configuracao_id) references public.horario_professores (id, configuracao_id)
    on delete set null (professor_id),
  drop constraint horario_grade_gerada_disciplina_id_configuracao_id_fkey,
  add constraint horario_grade_gerada_disciplina_id_configuracao_id_fkey
    foreign key (disciplina_id, configuracao_id) references public.horario_disciplinas (id, configuracao_id)
    on delete set null (disciplina_id);

alter table public.horario_disciplinas
  drop constraint horario_disciplinas_area_id_configuracao_id_fkey,
  add constraint horario_disciplinas_area_id_configuracao_id_fkey
    foreign key (area_id, configuracao_id) references public.horario_areas (id, configuracao_id)
    on delete set null (area_id);
