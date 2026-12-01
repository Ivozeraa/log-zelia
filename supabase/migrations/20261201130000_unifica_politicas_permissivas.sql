-- Une políticas RLS permissivas duplicadas (mesma tabela, papel e ação).
-- O Postgres já combina políticas permissivas com OR; aqui a combinação passa
-- a ser explícita em uma única política por ação, com o mesmo resultado de
-- acesso e uma avaliação a menos por linha.
--
-- Padrão usado nas tabelas que tinham "ALL" + "SELECT":
--   SELECT  = condição do ALL  OR  condição do SELECT
--   INSERT / UPDATE / DELETE = condição do ALL (sem mudança)

-- ---------------------------------------------------------------------------
-- alunos_biometria_facial: o SELECT era idêntico ao ALL
-- ---------------------------------------------------------------------------
drop policy alunos_biometria_facial_management_write on public.alunos_biometria_facial;
create policy alunos_biometria_facial_insert on public.alunos_biometria_facial for insert to authenticated
  with check ((select private.current_user_is_global_admin()) or (escola_id = (select private.current_user_school_id()) and (select private.current_user_role_id()) = any (array[2, 3])));
create policy alunos_biometria_facial_update on public.alunos_biometria_facial for update to authenticated
  using ((select private.current_user_is_global_admin()) or (escola_id = (select private.current_user_school_id()) and (select private.current_user_role_id()) = any (array[2, 3])))
  with check ((select private.current_user_is_global_admin()) or (escola_id = (select private.current_user_school_id()) and (select private.current_user_role_id()) = any (array[2, 3])));
create policy alunos_biometria_facial_delete on public.alunos_biometria_facial for delete to authenticated
  using ((select private.current_user_is_global_admin()) or (escola_id = (select private.current_user_school_id()) and (select private.current_user_role_id()) = any (array[2, 3])));

-- ---------------------------------------------------------------------------
-- feedbacks
-- ---------------------------------------------------------------------------
-- "usuarios podem enviar feedback" (uid = usuario_id) já está contida em
-- "publico pode enviar feedback landing" (usuario_id nulo OU = uid).
drop policy "usuarios podem enviar feedback" on public.feedbacks;

drop policy "admin ve feedbacks_da_escola" on public.feedbacks;
drop policy "usuarios veem proprio feedback" on public.feedbacks;
create policy feedbacks_select on public.feedbacks for select to authenticated
  using (
    (select auth.uid()) = usuario_id
    or (private.can_access_school(escola_id) and private.can_manage_school(escola_id))
  );

-- ---------------------------------------------------------------------------
-- Horários: gestão (ALL) + leitura do professor (SELECT)
-- ---------------------------------------------------------------------------
-- horario_configuracoes
drop policy horario_configuracoes_rw on public.horario_configuracoes;
drop policy horario_configuracoes_professor_select on public.horario_configuracoes;
create policy horario_configuracoes_select on public.horario_configuracoes for select to authenticated
  using (
    horario_tem_acesso(escola_id)
    or ((select private.current_user_role_id()) = 4 and escola_id = (select private.current_user_school_id()))
  );
create policy horario_configuracoes_insert on public.horario_configuracoes for insert to authenticated
  with check (horario_tem_acesso(escola_id));
create policy horario_configuracoes_update on public.horario_configuracoes for update to authenticated
  using (horario_tem_acesso(escola_id)) with check (horario_tem_acesso(escola_id));
create policy horario_configuracoes_delete on public.horario_configuracoes for delete to authenticated
  using (horario_tem_acesso(escola_id));

-- horario_config_turmas
drop policy horario_config_turmas_rw on public.horario_config_turmas;
drop policy horario_config_turmas_professor_select on public.horario_config_turmas;
create policy horario_config_turmas_select on public.horario_config_turmas for select to authenticated
  using (
    horario_tem_acesso(escola_id)
    or ((select private.current_user_role_id()) = 4 and exists (
      select 1 from public.horario_configuracoes hc
      where hc.id = horario_config_turmas.configuracao_id
        and hc.escola_id = (select private.current_user_school_id())))
  );
create policy horario_config_turmas_insert on public.horario_config_turmas for insert to authenticated
  with check (horario_tem_acesso(escola_id));
create policy horario_config_turmas_update on public.horario_config_turmas for update to authenticated
  using (horario_tem_acesso(escola_id)) with check (horario_tem_acesso(escola_id));
create policy horario_config_turmas_delete on public.horario_config_turmas for delete to authenticated
  using (horario_tem_acesso(escola_id));

-- horario_disciplinas
drop policy horario_disciplinas_rw on public.horario_disciplinas;
drop policy horario_disciplinas_professor_select on public.horario_disciplinas;
create policy horario_disciplinas_select on public.horario_disciplinas for select to authenticated
  using (
    horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_disciplinas.configuracao_id))
    or ((select private.current_user_role_id()) = 4 and exists (
      select 1 from public.horario_configuracoes hc
      where hc.id = horario_disciplinas.configuracao_id
        and hc.escola_id = (select private.current_user_school_id())))
  );
create policy horario_disciplinas_insert on public.horario_disciplinas for insert to authenticated
  with check (horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_disciplinas.configuracao_id)));
create policy horario_disciplinas_update on public.horario_disciplinas for update to authenticated
  using (horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_disciplinas.configuracao_id)))
  with check (horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_disciplinas.configuracao_id)));
create policy horario_disciplinas_delete on public.horario_disciplinas for delete to authenticated
  using (horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_disciplinas.configuracao_id)));

-- horario_grade_gerada
drop policy horario_grade_gerada_rw on public.horario_grade_gerada;
drop policy horario_grade_gerada_professor_select on public.horario_grade_gerada;
create policy horario_grade_gerada_select on public.horario_grade_gerada for select to authenticated
  using (
    horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_grade_gerada.configuracao_id))
    or ((select private.current_user_role_id()) = 4 and exists (
      select 1 from public.horario_professores hp
      where hp.id = horario_grade_gerada.professor_id
        and hp.usuario_id = (select auth.uid())
        and hp.configuracao_id = horario_grade_gerada.configuracao_id))
  );
create policy horario_grade_gerada_insert on public.horario_grade_gerada for insert to authenticated
  with check (horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_grade_gerada.configuracao_id)));
create policy horario_grade_gerada_update on public.horario_grade_gerada for update to authenticated
  using (horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_grade_gerada.configuracao_id)))
  with check (horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_grade_gerada.configuracao_id)));
create policy horario_grade_gerada_delete on public.horario_grade_gerada for delete to authenticated
  using (horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_grade_gerada.configuracao_id)));

-- horario_professores
drop policy horario_professores_rw on public.horario_professores;
drop policy horario_professores_professor_select on public.horario_professores;
create policy horario_professores_select on public.horario_professores for select to authenticated
  using (
    horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_professores.configuracao_id))
    or usuario_id = (select auth.uid())
  );
create policy horario_professores_insert on public.horario_professores for insert to authenticated
  with check (horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_professores.configuracao_id)));
create policy horario_professores_update on public.horario_professores for update to authenticated
  using (horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_professores.configuracao_id)))
  with check (horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_professores.configuracao_id)));
create policy horario_professores_delete on public.horario_professores for delete to authenticated
  using (horario_tem_acesso((select hc.escola_id from public.horario_configuracoes hc where hc.id = horario_professores.configuracao_id)));

-- ---------------------------------------------------------------------------
-- Recursos e configuração da escola (super admin ALL + leitura)
-- ---------------------------------------------------------------------------
-- logview_escola_config: a leitura da escola já inclui o super admin
drop policy super_admin_all_logview_escola_config on public.logview_escola_config;
create policy super_admin_insert_logview_escola_config on public.logview_escola_config for insert to authenticated
  with check (exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.role_id = 1));
create policy super_admin_update_logview_escola_config on public.logview_escola_config for update to authenticated
  using (exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.role_id = 1))
  with check (exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.role_id = 1));
create policy super_admin_delete_logview_escola_config on public.logview_escola_config for delete to authenticated
  using (exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.role_id = 1));

-- logview_escola_recursos: leitura já inclui o super admin; UPDATE une super
-- admin e a gestão da escola (somente o recurso "frequencia")
drop policy super_admin_all_logview_escola_recursos on public.logview_escola_recursos;
drop policy "school management can update frequency resource" on public.logview_escola_recursos;
create policy super_admin_insert_logview_escola_recursos on public.logview_escola_recursos for insert to authenticated
  with check (exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.role_id = 1));
create policy super_admin_delete_logview_escola_recursos on public.logview_escola_recursos for delete to authenticated
  using (exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.role_id = 1));
create policy logview_escola_recursos_update on public.logview_escola_recursos for update to authenticated
  using (
    exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.role_id = 1)
    or (escola_id = (select private.current_user_school_id())
        and (select private.current_user_role_id()) = any (array[2, 3])
        and exists (select 1 from public.logview_recursos r where r.id = logview_escola_recursos.recurso_id and r.chave = 'frequencia'))
  )
  with check (
    exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.role_id = 1)
    or (escola_id = (select private.current_user_school_id())
        and (select private.current_user_role_id()) = any (array[2, 3])
        and exists (select 1 from public.logview_recursos r where r.id = logview_escola_recursos.recurso_id and r.chave = 'frequencia'))
  );

-- logview_recursos
drop policy super_admin_all_logview_recursos on public.logview_recursos;
drop policy "authenticated users can view resource catalog" on public.logview_recursos;
create policy logview_recursos_select on public.logview_recursos for select to authenticated
  using (ativo = true or exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.role_id = 1));
create policy super_admin_insert_logview_recursos on public.logview_recursos for insert to authenticated
  with check (exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.role_id = 1));
create policy super_admin_update_logview_recursos on public.logview_recursos for update to authenticated
  using (exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.role_id = 1))
  with check (exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.role_id = 1));
create policy super_admin_delete_logview_recursos on public.logview_recursos for delete to authenticated
  using (exists (select 1 from public.usuarios u where u.id = (select auth.uid()) and u.role_id = 1));

-- ---------------------------------------------------------------------------
-- usuarios
-- ---------------------------------------------------------------------------
drop policy super_admin_select_usuarios_global on public.usuarios;
drop policy usuarios_select_same_school on public.usuarios;
create policy usuarios_select on public.usuarios for select to authenticated
  using (
    (select private.current_user_is_global_admin())
    or id = (select auth.uid())
    or private.can_access_school(escola_id)
  );

drop policy super_admin_update_usuarios_global on public.usuarios;
drop policy usuarios_update_same_school on public.usuarios;
create policy usuarios_update on public.usuarios for update to authenticated
  using (
    (select private.current_user_is_global_admin())
    or id = (select auth.uid())
    or private.can_manage_school(escola_id)
  )
  with check (
    (select private.current_user_is_global_admin())
    or id = (select auth.uid())
    or private.can_manage_school(escola_id)
  );
