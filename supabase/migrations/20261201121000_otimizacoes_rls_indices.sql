-- 1) Políticas que reavaliavam auth.uid() por linha: passam a avaliar uma vez
--    por consulta. Mesma regra de acesso.
alter policy super_admin_insert_escolas on public.escolas
  with check (exists (
    select 1 from public.usuarios u
    where u.id = (select auth.uid()) and u.role_id = 1 and u.escola_id is null));

alter policy super_admin_update_escolas on public.escolas
  using (exists (
    select 1 from public.usuarios u
    where u.id = (select auth.uid()) and u.role_id = 1 and u.escola_id is null))
  with check (exists (
    select 1 from public.usuarios u
    where u.id = (select auth.uid()) and u.role_id = 1 and u.escola_id is null));

alter policy super_admin_all_logview_versoes on public.logview_versoes
  using (exists (
    select 1 from public.usuarios u
    where u.id = (select auth.uid()) and u.role_id = 1))
  with check (exists (
    select 1 from public.usuarios u
    where u.id = (select auth.uid()) and u.role_id = 1));

-- 2) Índice duplicado em feedbacks(escola_id).
drop index if exists public.feedbacks_escola_id_idx;

-- 3) Índices para chaves estrangeiras usadas em junções e exclusões em cascata.
create index if not exists idx_notificacoes_ocorrencia_id on public.notificacoes (ocorrencia_id);
create index if not exists idx_logview_escola_recursos_recurso on public.logview_escola_recursos (recurso_id);

create index if not exists idx_selecao_candidatos_processo_escola on public.selecao_candidatos (processo_id, escola_id);
create index if not exists idx_selecao_candidatos_curso_processo on public.selecao_candidatos (curso_id, processo_id);
create index if not exists idx_selecao_candidatos_processo_modalidade on public.selecao_candidatos (processo_id, modalidade_codigo);
create index if not exists idx_selecao_cand_docs_candidato_processo on public.selecao_candidato_documentos (candidato_id, processo_id);
create index if not exists idx_selecao_cand_docs_tipo_processo on public.selecao_candidato_documentos (tipo_id, processo_id);
create index if not exists idx_selecao_cand_docs_processo_escola on public.selecao_candidato_documentos (processo_id, escola_id);
create index if not exists idx_selecao_classificacoes_processo_escola on public.selecao_classificacoes (processo_id, escola_id);
create index if not exists idx_selecao_cursos_processo_escola on public.selecao_cursos (processo_id, escola_id);
create index if not exists idx_selecao_modalidades_processo_escola on public.selecao_modalidades (processo_id, escola_id);
create index if not exists idx_selecao_documentos_tipos_processo_escola on public.selecao_documentos_tipos (processo_id, escola_id);
create index if not exists idx_selecao_vagas_processo_escola on public.selecao_vagas (processo_id, escola_id);
create index if not exists idx_selecao_vagas_curso_processo on public.selecao_vagas (curso_id, processo_id);
create index if not exists idx_selecao_vagas_processo_modalidade on public.selecao_vagas (processo_id, modalidade_codigo);
