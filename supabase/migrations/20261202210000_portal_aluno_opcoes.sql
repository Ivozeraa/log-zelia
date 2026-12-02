-- Portal do aluno: horário da turma, frequência, avisos da escola e pedidos
-- de revisão de registros.
--
-- O aluno não usa Supabase Auth: cada função pública recebe matrícula e senha
-- e confere as credenciais no servidor (mesmo hash usado pelo portal hoje).
-- As funções devolvem somente dados do próprio aluno.

create schema if not exists private;

-- Aluno dono da matrícula/senha, ou null.
create or replace function private.aluno_por_credencial(p_matricula text, p_senha text)
returns uuid
language sql
stable
security definer
set search_path = public, extensions
as $$
  select a.id
  from public.alunos a
  where a.matricula = trim(p_matricula)
    and p_senha is not null
    and length(p_senha) <= 512
    and a.senha_hash = encode(extensions.digest(p_senha, 'sha256'), 'hex')
  limit 1;
$$;
revoke all on function private.aluno_por_credencial(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- tabelas

-- Pedidos de revisão feitos pelo aluno sobre um registro (ocorrência/suspensão).
create table if not exists public.aluno_revisoes (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  ocorrencia_id uuid not null references public.ocorrencias(id) on delete cascade,
  mensagem text not null check (char_length(btrim(mensagem)) between 10 and 1000),
  status text not null default 'pendente' check (status in ('pendente', 'aceita', 'recusada')),
  resposta text check (resposta is null or char_length(resposta) <= 1000),
  respondido_por uuid references public.usuarios(id) on delete set null,
  respondido_em timestamptz,
  created_at timestamptz not null default now(),
  constraint aluno_revisoes_resposta_ao_concluir check (status = 'pendente' or (resposta is not null and char_length(btrim(resposta)) > 0))
);
create unique index if not exists aluno_revisoes_uma_pendente_por_registro on public.aluno_revisoes (ocorrencia_id) where status = 'pendente';
create index if not exists idx_aluno_revisoes_escola_status on public.aluno_revisoes (escola_id, status, created_at desc);
create index if not exists idx_aluno_revisoes_aluno on public.aluno_revisoes (aluno_id);
create index if not exists idx_aluno_revisoes_respondido_por on public.aluno_revisoes (respondido_por);

alter table public.aluno_revisoes enable row level security;
-- A equipe gestora da escola vê e responde; o aluno só usa as funções do portal.
create policy aluno_revisoes_select on public.aluno_revisoes for select to authenticated
  using (private.can_manage_school(escola_id));
create policy aluno_revisoes_update on public.aluno_revisoes for update to authenticated
  using (private.can_manage_school(escola_id)) with check (private.can_manage_school(escola_id));

-- Quem responde e quando é preenchido pelo banco; o pedido do aluno não muda.
create or replace function private.aluno_revisoes_ao_responder()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.aluno_id <> old.aluno_id or new.ocorrencia_id <> old.ocorrencia_id or new.escola_id <> old.escola_id
     or new.mensagem <> old.mensagem or new.created_at <> old.created_at then
    raise exception 'O pedido do aluno não pode ser alterado.';
  end if;
  if new.status <> old.status or new.resposta is distinct from old.resposta then
    new.respondido_por := (select auth.uid());
    new.respondido_em := case when new.status = 'pendente' then null else now() end;
  end if;
  return new;
end;
$$;
drop trigger if exists aluno_revisoes_ao_responder on public.aluno_revisoes;
create trigger aluno_revisoes_ao_responder before update on public.aluno_revisoes
  for each row execute function private.aluno_revisoes_ao_responder();

-- Avisos da escola para o portal do aluno (gerenciados pela gestão da escola).
create table if not exists public.avisos_alunos (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 3 and 120),
  conteudo text not null check (char_length(btrim(conteudo)) between 1 and 2000),
  inicio_em date not null default current_date,
  fim_em date,
  publicado boolean not null default true,
  criado_por uuid references public.usuarios(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint avisos_alunos_periodo check (fim_em is null or fim_em >= inicio_em)
);
create index if not exists idx_avisos_alunos_escola on public.avisos_alunos (escola_id, inicio_em desc);
create index if not exists idx_avisos_alunos_criado_por on public.avisos_alunos (criado_por);

alter table public.avisos_alunos enable row level security;
create policy avisos_alunos_select on public.avisos_alunos for select to authenticated
  using (private.can_access_school(escola_id));
create policy avisos_alunos_insert on public.avisos_alunos for insert to authenticated
  with check (private.can_manage_school(escola_id));
create policy avisos_alunos_update on public.avisos_alunos for update to authenticated
  using (private.can_manage_school(escola_id)) with check (private.can_manage_school(escola_id));
create policy avisos_alunos_delete on public.avisos_alunos for delete to authenticated
  using (private.can_manage_school(escola_id));

create or replace function private.avisos_alunos_autor()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.criado_por := coalesce((select auth.uid()), new.criado_por);
  return new;
end;
$$;
drop trigger if exists avisos_alunos_autor on public.avisos_alunos;
create trigger avisos_alunos_autor before insert on public.avisos_alunos
  for each row execute function private.avisos_alunos_autor();

revoke all on function private.aluno_revisoes_ao_responder() from public, anon, authenticated;
revoke all on function private.avisos_alunos_autor() from public, anon, authenticated;

-- ---------------------------------------------------------------- funções do portal

-- Horário da turma do aluno, da configuração mais recente que inclui a turma.
create or replace function public.portal_aluno_horario(p_matricula text, p_senha text)
returns table (dia integer, aula integer, disciplina text, professor text, tipo text, configuracao text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_aluno uuid := private.aluno_por_credencial(p_matricula, p_senha);
begin
  if v_aluno is null then return; end if;
  return query
  with alvo as (
    select ct.id as config_turma_id, hc.id as configuracao_id, hc.nome
    from public.alunos a
    join public.horario_config_turmas ct on ct.turma_id = a.turma_id
    join public.horario_configuracoes hc on hc.id = ct.configuracao_id and hc.escola_id = a.escola_id
    where a.id = v_aluno
      and exists (select 1 from public.horario_grade_gerada g where g.config_turma_id = ct.id)
    order by hc.ano_letivo desc, hc.semestre desc, hc.created_at desc
    limit 1
  )
  select g.dia_semana::integer, g.aula_numero::integer,
         case when g.tipo = 'fc' then 'Formação para a Cidadania' else coalesce(d.nome, 'Disciplina') end,
         coalesce(p.nome, 'A definir'),
         g.tipo,
         alvo.nome
  from alvo
  join public.horario_grade_gerada g on g.config_turma_id = alvo.config_turma_id and g.configuracao_id = alvo.configuracao_id
  left join public.horario_disciplinas d on d.id = g.disciplina_id
  left join public.horario_professores p on p.id = g.professor_id
  order by 1, 2;
end;
$$;

-- Entradas e saídas registradas do aluno (últimos p_dias, até 120).
create or replace function public.portal_aluno_frequencia(p_matricula text, p_senha text, p_dias integer default 60)
returns table (data date, tipo text, registrado_em timestamptz, metodo text, saida_antecipada boolean, motivo text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_aluno uuid := private.aluno_por_credencial(p_matricula, p_senha);
begin
  if v_aluno is null then return; end if;
  return query
  select r.data, r.tipo, r.registrado_em, r.metodo, s.id is not null, s.motivo
  from public.registros_acesso r
  left join public.saidas_antecipadas s on s.registro_acesso_id = r.id
  where r.aluno_id = v_aluno
    and r.data >= current_date - least(greatest(coalesce(p_dias, 60), 1), 120)
  order by r.registrado_em desc
  limit 400;
end;
$$;

-- Avisos publicados e vigentes da escola do aluno.
create or replace function public.portal_aluno_avisos(p_matricula text, p_senha text)
returns table (id uuid, titulo text, conteudo text, inicio_em date, fim_em date)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_aluno uuid := private.aluno_por_credencial(p_matricula, p_senha);
begin
  if v_aluno is null then return; end if;
  return query
  select v.id, v.titulo, v.conteudo, v.inicio_em, v.fim_em
  from public.avisos_alunos v
  join public.alunos a on a.escola_id = v.escola_id and a.id = v_aluno
  where v.publicado
    and v.inicio_em <= (now() at time zone 'America/Fortaleza')::date
    and (v.fim_em is null or v.fim_em >= (now() at time zone 'America/Fortaleza')::date)
  order by v.inicio_em desc, v.created_at desc
  limit 30;
end;
$$;

-- Pedidos de revisão do próprio aluno.
create or replace function public.portal_aluno_revisoes(p_matricula text, p_senha text)
returns table (id uuid, ocorrencia_id uuid, mensagem text, status text, resposta text, created_at timestamptz, respondido_em timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_aluno uuid := private.aluno_por_credencial(p_matricula, p_senha);
begin
  if v_aluno is null then return; end if;
  return query
  select r.id, r.ocorrencia_id, r.mensagem, r.status, r.resposta, r.created_at, r.respondido_em
  from public.aluno_revisoes r
  where r.aluno_id = v_aluno
  order by r.created_at desc;
end;
$$;

-- Aluno pede revisão de um registro seu. Avisa diretores e coordenadores.
create or replace function public.portal_aluno_pedir_revisao(p_matricula text, p_senha text, p_ocorrencia_id uuid, p_mensagem text)
returns table (sucesso boolean, mensagem text)
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_aluno uuid := private.aluno_por_credencial(p_matricula, p_senha);
  v_escola uuid;
  v_nome text;
  v_texto text := btrim(coalesce(p_mensagem, ''));
begin
  if v_aluno is null then
    return query select false, 'Sessão expirada. Entre novamente no portal.'; return;
  end if;
  if char_length(v_texto) < 10 or char_length(v_texto) > 1000 then
    return query select false, 'Explique o pedido em 10 a 1000 caracteres.'; return;
  end if;
  select o.escola_id, a.nome into v_escola, v_nome
  from public.ocorrencias o join public.alunos a on a.id = o.aluno_id
  where o.id = p_ocorrencia_id and o.aluno_id = v_aluno;
  if v_escola is null then
    return query select false, 'Registro não encontrado.'; return;
  end if;
  if exists (select 1 from public.aluno_revisoes where ocorrencia_id = p_ocorrencia_id and status = 'pendente') then
    return query select false, 'Já existe um pedido em análise para este registro.'; return;
  end if;
  if (select count(*) from public.aluno_revisoes where aluno_id = v_aluno and created_at > now() - interval '1 day') >= 3 then
    return query select false, 'Limite de 3 pedidos por dia atingido. Tente amanhã ou procure a coordenação.'; return;
  end if;

  insert into public.aluno_revisoes (escola_id, aluno_id, ocorrencia_id, mensagem)
  values (v_escola, v_aluno, p_ocorrencia_id, v_texto);

  insert into public.notificacoes (escola_id, aluno_id, aluno_nome, mensagem, lida, usuario_id, ocorrencia_id, acao)
  select v_escola, v_aluno, v_nome, v_nome || ' pediu revisão de um registro.', false, u.id, p_ocorrencia_id, 'revisao_solicitada'
  from public.usuarios u
  where u.escola_id = v_escola and u.role_id in (2, 3);

  return query select true, 'Pedido enviado. A coordenação vai analisar e responder aqui no portal.';
end;
$$;

revoke all on function public.portal_aluno_horario(text, text) from public;
revoke all on function public.portal_aluno_frequencia(text, text, integer) from public;
revoke all on function public.portal_aluno_avisos(text, text) from public;
revoke all on function public.portal_aluno_revisoes(text, text) from public;
revoke all on function public.portal_aluno_pedir_revisao(text, text, uuid, text) from public;
grant execute on function public.portal_aluno_horario(text, text) to anon, authenticated;
grant execute on function public.portal_aluno_frequencia(text, text, integer) to anon, authenticated;
grant execute on function public.portal_aluno_avisos(text, text) to anon, authenticated;
grant execute on function public.portal_aluno_revisoes(text, text) to anon, authenticated;
grant execute on function public.portal_aluno_pedir_revisao(text, text, uuid, text) to anon, authenticated;
