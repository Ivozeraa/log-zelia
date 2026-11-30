-- Módulo: Seleção de Estudantes para a EP (Escola Profissional).
--
-- Estrutura:
--   selecao_processos            raiz de contexto (escola_id), um por edital/ano
--   selecao_cursos               cursos participantes do processo
--   selecao_modalidades          modalidades/cotas configuráveis por processo
--   selecao_vagas                vagas por curso × modalidade
--   selecao_documentos_tipos     documentos exigidos no processo
--   selecao_candidatos           candidatos cadastrados progressivamente
--   selecao_candidato_documentos situação de cada documento do candidato
--   selecao_historico            trilha de alterações relevantes (via triggers)
--   selecao_classificacoes       snapshots imutáveis de classificação (auditáveis)
--
-- Segurança: isolamento por escola_id (RLS), escrita apenas para
-- Diretor (2) e Coordenador (3) da própria escola ou Super Admin global.
-- Nenhuma tabela é acessível ao papel anon. Nenhum arquivo de documento é armazenado.

begin;

-- ---------------------------------------------------------------------------
-- Funções auxiliares
-- ---------------------------------------------------------------------------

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
        and (select private.current_user_role_id()) in (2, 3)
      );
$$;

create or replace function private.selecao_pode_escrever(p_escola_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.selecao_pode_ler(p_escola_id);
$$;

revoke all on function private.selecao_pode_ler(uuid) from public, anon;
revoke all on function private.selecao_pode_escrever(uuid) from public, anon;
grant execute on function private.selecao_pode_ler(uuid) to authenticated;
grant execute on function private.selecao_pode_escrever(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table if not exists public.selecao_processos (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  nome text not null,
  ano_letivo integer not null check (ano_letivo between 2000 and 2100),
  edital_numero text,
  descricao text,
  status text not null default 'rascunho' check (status in (
    'rascunho', 'inscricoes_abertas', 'em_analise', 'classificacao',
    'resultado_preliminar', 'recursos', 'resultado_final', 'encerrado'
  )),
  inscricao_inicio date,
  inscricao_fim date,
  data_referencia_idade date,
  -- Regras do edital. Ex.: {"casas_decimais_exibicao":4,
  --   "componentes":["LP","ARTE",...], "anos":[6,7,8,9],
  --   "desempate":["idade","LP","MAT"], "bairros_regiao":["Eucaliptos","Casa Própria"]}
  regras jsonb not null default '{}'::jsonb,
  created_by uuid references public.usuarios(id) on delete set null,
  updated_by uuid references public.usuarios(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint selecao_processos_periodo_check check (
    inscricao_inicio is null or inscricao_fim is null or inscricao_fim >= inscricao_inicio
  ),
  constraint selecao_processos_escola_nome_unique unique (escola_id, nome),
  constraint selecao_processos_id_escola_unique unique (id, escola_id)
);

create table if not exists public.selecao_cursos (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null,
  escola_id uuid not null,
  nome text not null,
  ordem integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint selecao_cursos_processo_fk foreign key (processo_id, escola_id)
    references public.selecao_processos(id, escola_id) on delete cascade,
  constraint selecao_cursos_nome_unique unique (processo_id, nome),
  constraint selecao_cursos_id_processo_unique unique (id, processo_id)
);

create table if not exists public.selecao_modalidades (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null,
  escola_id uuid not null,
  codigo text not null check (codigo ~ '^[A-Z0-9_]{2,40}$'),
  nome text not null,
  -- 'cota': vagas reservadas; 'ampla': ampla concorrência de uma rede.
  tipo text not null check (tipo in ('cota', 'ampla')),
  -- Rede exigida do candidato. Nulo = qualquer rede (ex.: PCD).
  rede text check (rede in ('publica', 'privada')),
  -- Para onde vão as vagas não preenchidas desta modalidade.
  remanejar_sobra_para text,
  -- Cotista não selecionado na cota passa a disputar esta ampla.
  -- Nulo = ampla da rede de origem do candidato.
  concorrer_ampla_em text,
  -- Ordem de preenchimento: cotas antes das amplas, doadores antes dos receptores.
  ordem_preenchimento integer not null default 0,
  exige_documento_pcd boolean not null default false,
  exige_residencia_regiao boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint selecao_modalidades_processo_fk foreign key (processo_id, escola_id)
    references public.selecao_processos(id, escola_id) on delete cascade,
  constraint selecao_modalidades_codigo_unique unique (processo_id, codigo),
  constraint selecao_modalidades_ampla_rede_check check (tipo <> 'ampla' or rede is not null),
  constraint selecao_modalidades_remanejamento_check check (remanejar_sobra_para is null or remanejar_sobra_para <> codigo)
);

create table if not exists public.selecao_vagas (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null,
  escola_id uuid not null,
  curso_id uuid not null,
  modalidade_codigo text not null,
  quantidade integer not null default 0 check (quantidade >= 0 and quantidade <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint selecao_vagas_processo_fk foreign key (processo_id, escola_id)
    references public.selecao_processos(id, escola_id) on delete cascade,
  constraint selecao_vagas_curso_fk foreign key (curso_id, processo_id)
    references public.selecao_cursos(id, processo_id) on delete cascade,
  constraint selecao_vagas_modalidade_fk foreign key (processo_id, modalidade_codigo)
    references public.selecao_modalidades(processo_id, codigo) on update cascade on delete cascade,
  constraint selecao_vagas_unique unique (curso_id, modalidade_codigo)
);

create table if not exists public.selecao_documentos_tipos (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null,
  escola_id uuid not null,
  nome text not null,
  descricao text,
  obrigatorio boolean not null default true,
  -- Se preenchido, o documento só é exigido para candidatos destas modalidades.
  modalidades text[],
  ordem integer not null default 0,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint selecao_documentos_tipos_processo_fk foreign key (processo_id, escola_id)
    references public.selecao_processos(id, escola_id) on delete cascade,
  constraint selecao_documentos_tipos_nome_unique unique (processo_id, nome),
  constraint selecao_documentos_tipos_id_processo_unique unique (id, processo_id)
);

create table if not exists public.selecao_candidatos (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null,
  escola_id uuid not null,
  numero_inscricao integer not null,
  curso_id uuid not null,
  modalidade_codigo text not null,

  nome text not null check (length(btrim(nome)) >= 3),
  nome_normalizado text not null,
  nome_social text,
  data_nascimento date not null,
  cpf text check (cpf is null or cpf ~ '^[0-9]{11}$'),
  documento_identificacao text,
  sexo text check (sexo in ('F', 'M', 'O')),

  responsavel_nome text,
  responsavel_telefone text,
  telefone text,
  email text,
  endereco text,
  bairro text,
  municipio text,

  escola_origem text,
  rede_origem text not null check (rede_origem in ('publica', 'privada')),
  reside_regiao boolean not null default false,
  pcd boolean not null default false,
  pcd_tipo text,
  cursando_9_ano boolean not null default false,

  -- {"LP":{"6":8.5,"7":9,"8":null,"9":7.8}, "MAT":{...}, ...}
  notas jsonb not null default '{}'::jsonb,

  data_recebimento_documentacao date not null default current_date,
  situacao_inscricao text not null default 'em_analise' check (situacao_inscricao in (
    'em_analise', 'deferida', 'indeferida', 'desistente'
  )),
  motivo_situacao text,
  observacoes text,

  created_by uuid references public.usuarios(id) on delete set null,
  updated_by uuid references public.usuarios(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint selecao_candidatos_processo_fk foreign key (processo_id, escola_id)
    references public.selecao_processos(id, escola_id) on delete cascade,
  constraint selecao_candidatos_curso_fk foreign key (curso_id, processo_id)
    references public.selecao_cursos(id, processo_id) on delete restrict,
  constraint selecao_candidatos_modalidade_fk foreign key (processo_id, modalidade_codigo)
    references public.selecao_modalidades(processo_id, codigo) on update cascade on delete restrict,
  constraint selecao_candidatos_inscricao_unique unique (processo_id, numero_inscricao),
  constraint selecao_candidatos_notas_obj check (jsonb_typeof(notas) = 'object'),
  constraint selecao_candidatos_motivo_check check (
    situacao_inscricao not in ('indeferida', 'desistente') or nullif(btrim(motivo_situacao), '') is not null
  ),
  constraint selecao_candidatos_id_processo_unique unique (id, processo_id)
);

-- Um mesmo CPF não pode ser inscrito duas vezes no mesmo processo.
create unique index if not exists selecao_candidatos_cpf_unique
  on public.selecao_candidatos(processo_id, cpf)
  where cpf is not null;

-- Nome + data de nascimento iguais também são bloqueados (cadastro sem CPF).
create unique index if not exists selecao_candidatos_nome_nasc_unique
  on public.selecao_candidatos(processo_id, nome_normalizado, data_nascimento);

create table if not exists public.selecao_candidato_documentos (
  id uuid primary key default gen_random_uuid(),
  candidato_id uuid not null,
  processo_id uuid not null,
  escola_id uuid not null,
  tipo_id uuid not null,
  situacao text not null default 'pendente' check (situacao in (
    'pendente', 'entregue', 'correcao', 'dispensado'
  )),
  observacao text,
  atualizado_por uuid references public.usuarios(id) on delete set null,
  atualizado_em timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint selecao_cand_docs_candidato_fk foreign key (candidato_id, processo_id)
    references public.selecao_candidatos(id, processo_id) on delete cascade,
  constraint selecao_cand_docs_tipo_fk foreign key (tipo_id, processo_id)
    references public.selecao_documentos_tipos(id, processo_id) on delete cascade,
  constraint selecao_cand_docs_processo_fk foreign key (processo_id, escola_id)
    references public.selecao_processos(id, escola_id) on delete cascade,
  constraint selecao_cand_docs_unique unique (candidato_id, tipo_id),
  constraint selecao_cand_docs_correcao_obs check (
    situacao <> 'correcao' or nullif(btrim(observacao), '') is not null
  )
);

create table if not exists public.selecao_historico (
  id bigint generated always as identity primary key,
  escola_id uuid not null references public.escolas(id) on delete cascade,
  processo_id uuid not null references public.selecao_processos(id) on delete cascade,
  candidato_id uuid,
  entidade text not null,
  acao text not null,
  alteracoes jsonb not null default '{}'::jsonb,
  usuario_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.selecao_classificacoes (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null,
  escola_id uuid not null,
  versao integer not null,
  etapa text not null default 'previa' check (etapa in ('previa', 'preliminar', 'final')),
  motor_versao text not null,
  regras jsonb not null,
  resultado jsonb not null,
  resumo jsonb not null default '{}'::jsonb,
  observacao text,
  gerada_por uuid references public.usuarios(id) on delete set null,
  gerada_em timestamptz not null default now(),
  publicada boolean not null default false,
  publicada_por uuid references public.usuarios(id) on delete set null,
  publicada_em timestamptz,
  constraint selecao_classificacoes_processo_fk foreign key (processo_id, escola_id)
    references public.selecao_processos(id, escola_id) on delete cascade,
  constraint selecao_classificacoes_versao_unique unique (processo_id, versao),
  constraint selecao_classificacoes_publicacao_check check (
    (publicada = false and publicada_em is null)
    or (publicada = true and publicada_em is not null and publicada_por is not null and etapa in ('preliminar', 'final'))
  )
);

-- ---------------------------------------------------------------------------
-- Índices
-- ---------------------------------------------------------------------------

create index if not exists idx_selecao_processos_escola on public.selecao_processos(escola_id, ano_letivo desc);
create index if not exists idx_selecao_cursos_processo on public.selecao_cursos(processo_id, ordem);
create index if not exists idx_selecao_modalidades_processo on public.selecao_modalidades(processo_id, ordem_preenchimento);
create index if not exists idx_selecao_vagas_processo on public.selecao_vagas(processo_id);
create index if not exists idx_selecao_doc_tipos_processo on public.selecao_documentos_tipos(processo_id, ordem);
create index if not exists idx_selecao_candidatos_processo on public.selecao_candidatos(processo_id, curso_id, modalidade_codigo);
create index if not exists idx_selecao_candidatos_escola on public.selecao_candidatos(escola_id);
create index if not exists idx_selecao_cand_docs_candidato on public.selecao_candidato_documentos(candidato_id);
create index if not exists idx_selecao_cand_docs_processo on public.selecao_candidato_documentos(processo_id, situacao);
create index if not exists idx_selecao_historico_candidato on public.selecao_historico(candidato_id, created_at desc);
create index if not exists idx_selecao_historico_processo on public.selecao_historico(processo_id, created_at desc);
create index if not exists idx_selecao_classificacoes_processo on public.selecao_classificacoes(processo_id, versao desc);

-- ---------------------------------------------------------------------------
-- Triggers de integridade
-- ---------------------------------------------------------------------------

create or replace function private.selecao_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'selecao_processos', 'selecao_cursos', 'selecao_modalidades', 'selecao_vagas',
    'selecao_documentos_tipos', 'selecao_candidatos'
  ] loop
    execute format('drop trigger if exists trg_%1$s_updated_at on public.%1$I', t);
    execute format(
      'create trigger trg_%1$s_updated_at before update on public.%1$I for each row execute function private.selecao_touch_updated_at()',
      t
    );
  end loop;
end;
$$;

-- Normaliza nome/CPF, valida notas, define número de inscrição e autoria.
create or replace function private.selecao_candidatos_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  comp text;
  anos jsonb;
  ano text;
  valor jsonb;
  nota numeric;
begin
  new.nome := regexp_replace(btrim(new.nome), '\s+', ' ', 'g');
  new.nome_normalizado := lower(public.unaccent_safe(new.nome));
  new.cpf := nullif(regexp_replace(coalesce(new.cpf, ''), '[^0-9]', '', 'g'), '');
  new.nome_social := nullif(btrim(coalesce(new.nome_social, '')), '');

  for comp, anos in select key, value from jsonb_each(new.notas) loop
    if jsonb_typeof(anos) <> 'object' then
      raise exception 'Notas de % devem ser um objeto por ano', comp using errcode = '22023';
    end if;
    for ano, valor in select key, value from jsonb_each(anos) loop
      if ano not in ('6', '7', '8', '9') then
        raise exception 'Ano inválido nas notas de %: %', comp, ano using errcode = '22023';
      end if;
      if jsonb_typeof(valor) = 'null' then
        continue;
      end if;
      if jsonb_typeof(valor) <> 'number' then
        raise exception 'Nota inválida em % (%º ano)', comp, ano using errcode = '22023';
      end if;
      nota := (valor #>> '{}')::numeric;
      if nota < 0 or nota > 10 then
        raise exception 'Nota fora do intervalo 0–10 em % (%º ano)', comp, ano using errcode = '22023';
      end if;
    end loop;
  end loop;

  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('selecao_inscricao:' || new.processo_id::text));
    if new.numero_inscricao is null then
      select coalesce(max(numero_inscricao), 0) + 1
        into new.numero_inscricao
        from public.selecao_candidatos
       where processo_id = new.processo_id;
    end if;
    new.created_by := coalesce(new.created_by, auth.uid());
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.numero_inscricao := old.numero_inscricao;
    new.processo_id := old.processo_id;
    new.escola_id := old.escola_id;
  end if;
  new.updated_by := auth.uid();
  return new;
end;
$$;

-- unaccent pode não estar instalado: função segura com fallback por translate.
create or replace function public.unaccent_safe(p text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select translate(
    coalesce(p, ''),
    'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ',
    'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn'
  );
$$;

drop trigger if exists trg_selecao_candidatos_before_write on public.selecao_candidatos;
create trigger trg_selecao_candidatos_before_write
before insert or update on public.selecao_candidatos
for each row execute function private.selecao_candidatos_before_write();

-- Cria automaticamente a linha de cada documento exigido para o novo candidato.
create or replace function private.selecao_candidatos_criar_documentos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.selecao_candidato_documentos (candidato_id, processo_id, escola_id, tipo_id, situacao, atualizado_por)
  select new.id, new.processo_id, new.escola_id, t.id, 'pendente', auth.uid()
    from public.selecao_documentos_tipos t
   where t.processo_id = new.processo_id
     and t.ativo
     and (t.modalidades is null or new.modalidade_codigo = any(t.modalidades))
  on conflict (candidato_id, tipo_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_selecao_candidatos_criar_documentos on public.selecao_candidatos;
create trigger trg_selecao_candidatos_criar_documentos
after insert or update of modalidade_codigo on public.selecao_candidatos
for each row execute function private.selecao_candidatos_criar_documentos();

-- Novo tipo de documento: cria pendência para candidatos já cadastrados.
create or replace function private.selecao_doc_tipos_propagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.ativo then
    insert into public.selecao_candidato_documentos (candidato_id, processo_id, escola_id, tipo_id, situacao, atualizado_por)
    select c.id, c.processo_id, c.escola_id, new.id, 'pendente', auth.uid()
      from public.selecao_candidatos c
     where c.processo_id = new.processo_id
       and (new.modalidades is null or c.modalidade_codigo = any(new.modalidades))
    on conflict (candidato_id, tipo_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_selecao_doc_tipos_propagar on public.selecao_documentos_tipos;
create trigger trg_selecao_doc_tipos_propagar
after insert or update of ativo, modalidades on public.selecao_documentos_tipos
for each row execute function private.selecao_doc_tipos_propagar();

create or replace function private.selecao_cand_docs_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.candidato_id := old.candidato_id;
    new.tipo_id := old.tipo_id;
    new.processo_id := old.processo_id;
    new.escola_id := old.escola_id;
  end if;
  new.atualizado_por := auth.uid();
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists trg_selecao_cand_docs_before_write on public.selecao_candidato_documentos;
create trigger trg_selecao_cand_docs_before_write
before insert or update on public.selecao_candidato_documentos
for each row execute function private.selecao_cand_docs_before_write();

-- Snapshot de classificação é imutável; só a publicação pode ser registrada uma vez.
create or replace function private.selecao_classificacoes_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('selecao_classificacao:' || new.processo_id::text));
    select coalesce(max(versao), 0) + 1 into new.versao
      from public.selecao_classificacoes where processo_id = new.processo_id;
    new.gerada_por := auth.uid();
    new.gerada_em := now();
    new.publicada := false;
    new.publicada_por := null;
    new.publicada_em := null;
    return new;
  end if;

  if old.publicada then
    raise exception 'Classificação já publicada não pode ser alterada.' using errcode = '42501';
  end if;

  if new.resultado is distinct from old.resultado
     or new.regras is distinct from old.regras
     or new.resumo is distinct from old.resumo
     or new.motor_versao is distinct from old.motor_versao
     or new.processo_id is distinct from old.processo_id
     or new.escola_id is distinct from old.escola_id
     or new.versao is distinct from old.versao
     or new.gerada_em is distinct from old.gerada_em
     or new.gerada_por is distinct from old.gerada_por then
    raise exception 'O conteúdo de uma classificação gerada é imutável. Gere uma nova versão.' using errcode = '42501';
  end if;

  if new.publicada then
    if new.etapa not in ('preliminar', 'final') then
      raise exception 'Informe se a publicação é do resultado preliminar ou final.' using errcode = '22023';
    end if;
    new.publicada_por := auth.uid();
    new.publicada_em := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_selecao_classificacoes_guard on public.selecao_classificacoes;
create trigger trg_selecao_classificacoes_guard
before insert or update on public.selecao_classificacoes
for each row execute function private.selecao_classificacoes_guard();

-- Processo com resultado publicado não pode ser excluído (preserva o registro oficial).
create or replace function private.selecao_processos_guard_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.selecao_classificacoes c where c.processo_id = old.id and c.publicada) then
    raise exception 'Este processo tem resultado publicado e não pode ser excluído. Altere o status para "encerrado".'
      using errcode = '42501';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_selecao_processos_guard_delete on public.selecao_processos;
create trigger trg_selecao_processos_guard_delete
before delete on public.selecao_processos
for each row execute function private.selecao_processos_guard_delete();

-- ---------------------------------------------------------------------------
-- Histórico (auditoria) de candidatos, documentos e classificações
-- ---------------------------------------------------------------------------

create or replace function private.selecao_jsonb_diff(p_old jsonb, p_new jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(k, jsonb_build_object('de', p_old -> k, 'para', p_new -> k)), '{}'::jsonb)
    from (
      select key as k from jsonb_object_keys(coalesce(p_new, '{}'::jsonb)) as key
      union
      select key from jsonb_object_keys(coalesce(p_old, '{}'::jsonb)) as key
    ) keys
   where (p_old -> k) is distinct from (p_new -> k)
     and k not in ('updated_at', 'updated_by', 'atualizado_em', 'atualizado_por', 'nome_normalizado');
$$;

create or replace function private.selecao_registrar_historico()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_diff jsonb;
  v_candidato uuid;
  v_acao text := lower(tg_op);
begin
  if tg_table_name = 'selecao_candidatos' then
    v_candidato := (v_row ->> 'id')::uuid;
  elsif tg_table_name = 'selecao_candidato_documentos' then
    v_candidato := (v_row ->> 'candidato_id')::uuid;
  end if;

  if tg_op = 'UPDATE' then
    v_diff := private.selecao_jsonb_diff(v_old, v_new);
    if v_diff = '{}'::jsonb then
      return new;
    end if;
    if tg_table_name = 'selecao_classificacoes' and (v_new ->> 'publicada')::boolean then
      v_acao := 'publicacao';
    end if;
  elsif tg_op = 'INSERT' then
    v_diff := case
      when tg_table_name = 'selecao_classificacoes'
        then jsonb_build_object('versao', v_new -> 'versao', 'etapa', v_new -> 'etapa', 'resumo', v_new -> 'resumo')
      when tg_table_name = 'selecao_candidato_documentos'
        then jsonb_build_object('tipo_id', v_new -> 'tipo_id', 'situacao', v_new -> 'situacao')
      else jsonb_build_object(
        'numero_inscricao', v_new -> 'numero_inscricao',
        'nome', v_new -> 'nome',
        'curso_id', v_new -> 'curso_id',
        'modalidade_codigo', v_new -> 'modalidade_codigo'
      )
    end;
  elsif tg_table_name = 'selecao_classificacoes' then
    v_diff := jsonb_build_object('versao', v_old -> 'versao', 'etapa', v_old -> 'etapa', 'resumo', v_old -> 'resumo');
  else
    v_diff := jsonb_build_object('registro', v_old - 'notas');
  end if;

  -- Ao excluir um candidato, os documentos são apagados em cascata; basta o registro do candidato.
  if tg_op = 'DELETE' and tg_table_name = 'selecao_candidato_documentos' then
    return old;
  end if;

  -- Exclusão do processo inteiro (cascata): o histórico vai junto, nada a registrar.
  if not exists (select 1 from public.selecao_processos p where p.id = (v_row ->> 'processo_id')::uuid) then
    return coalesce(new, old);
  end if;

  insert into public.selecao_historico (escola_id, processo_id, candidato_id, entidade, acao, alteracoes, usuario_id)
  values (
    (v_row ->> 'escola_id')::uuid,
    (v_row ->> 'processo_id')::uuid,
    case when tg_op = 'DELETE' and tg_table_name = 'selecao_candidatos' then null else v_candidato end,
    tg_table_name,
    v_acao,
    v_diff || case when tg_op = 'DELETE' and tg_table_name = 'selecao_candidatos'
      then jsonb_build_object('candidato_excluido', v_candidato) else '{}'::jsonb end,
    auth.uid()
  );

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_selecao_candidatos_historico on public.selecao_candidatos;
create trigger trg_selecao_candidatos_historico
after insert or update or delete on public.selecao_candidatos
for each row execute function private.selecao_registrar_historico();

drop trigger if exists trg_selecao_cand_docs_historico on public.selecao_candidato_documentos;
create trigger trg_selecao_cand_docs_historico
after update on public.selecao_candidato_documentos
for each row execute function private.selecao_registrar_historico();

drop trigger if exists trg_selecao_classificacoes_historico on public.selecao_classificacoes;
create trigger trg_selecao_classificacoes_historico
after insert or update or delete on public.selecao_classificacoes
for each row execute function private.selecao_registrar_historico();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'selecao_processos', 'selecao_cursos', 'selecao_modalidades', 'selecao_vagas',
    'selecao_documentos_tipos', 'selecao_candidatos', 'selecao_candidato_documentos',
    'selecao_classificacoes'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);

    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select private.selecao_pode_ler(escola_id)))',
      t || '_select', t
    );

    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select private.selecao_pode_escrever(escola_id)))',
      t || '_insert', t
    );

    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select private.selecao_pode_escrever(escola_id))) with check ((select private.selecao_pode_escrever(escola_id)))',
      t || '_update', t
    );

    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    if t = 'selecao_classificacoes' then
      -- Snapshots publicados nunca são apagados.
      execute format(
        'create policy %I on public.%I for delete to authenticated using ((select private.selecao_pode_escrever(escola_id)) and not publicada)',
        t || '_delete', t
      );
    else
      execute format(
        'create policy %I on public.%I for delete to authenticated using ((select private.selecao_pode_escrever(escola_id)))',
        t || '_delete', t
      );
    end if;
  end loop;
end;
$$;

-- Histórico: somente leitura para a equipe; escrita apenas pelos triggers.
alter table public.selecao_historico enable row level security;
revoke all on public.selecao_historico from anon;
revoke insert, update, delete on public.selecao_historico from authenticated;
drop policy if exists selecao_historico_select on public.selecao_historico;
create policy selecao_historico_select on public.selecao_historico
for select to authenticated
using ((select private.selecao_pode_ler(escola_id)));


-- ---------------------------------------------------------------------------
-- Processo padrão: cria a estrutura do edital (cursos, cotas, vagas, documentos)
-- ---------------------------------------------------------------------------

create or replace function public.selecao_criar_processo_padrao(
  p_escola_id uuid,
  p_nome text,
  p_ano_letivo integer,
  p_cursos text[],
  p_vagas jsonb default null,
  p_bairros text[] default array[]::text[]
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_processo uuid;
  v_curso text;
  v_curso_id uuid;
  v_ordem integer := 0;
  v_vagas jsonb := coalesce(p_vagas, '{"PCD":2,"BAIRRO_PUB":10,"BAIRRO_PRIV":3,"AMPLA_PUB":24,"AMPLA_PRIV":6}'::jsonb);
  v_mod record;
begin
  if not private.selecao_pode_escrever(p_escola_id) then
    raise exception 'Sem permissão para criar processos nesta escola.' using errcode = '42501';
  end if;

  insert into public.selecao_processos (escola_id, nome, ano_letivo, regras, created_by)
  values (
    p_escola_id, p_nome, p_ano_letivo,
    jsonb_build_object(
      'casas_decimais_exibicao', 4,
      'componentes', jsonb_build_array('LP', 'ARTE', 'EF', 'LE', 'GEO', 'HIST', 'CIE', 'MAT', 'REL'),
      'anos', jsonb_build_array(6, 7, 8, 9),
      'desempate', jsonb_build_array('idade', 'LP', 'MAT'),
      'bairros_regiao', to_jsonb(coalesce(p_bairros, array[]::text[]))
    ),
    auth.uid()
  )
  returning id into v_processo;

  insert into public.selecao_modalidades
    (processo_id, escola_id, codigo, nome, tipo, rede, remanejar_sobra_para, concorrer_ampla_em, ordem_preenchimento, exige_documento_pcd, exige_residencia_regiao)
  values
    (v_processo, p_escola_id, 'PCD',         'Pessoa com Deficiência',          'cota',  null,      'AMPLA_PUB', 'AMPLA_PUB', 10, true,  false),
    (v_processo, p_escola_id, 'BAIRRO_PUB',  'Residência na Região — Rede Pública', 'cota', 'publica', 'AMPLA_PUB', null, 20, false, true),
    (v_processo, p_escola_id, 'BAIRRO_PRIV', 'Residência na Região — Rede Privada', 'cota', 'privada', 'AMPLA_PRIV', null, 30, false, true),
    (v_processo, p_escola_id, 'AMPLA_PRIV',  'Ampla Concorrência — Rede Privada', 'ampla', 'privada', 'AMPLA_PUB', null, 40, false, false),
    (v_processo, p_escola_id, 'AMPLA_PUB',   'Ampla Concorrência — Rede Pública', 'ampla', 'publica', null, null, 50, false, false);

  foreach v_curso in array p_cursos loop
    v_ordem := v_ordem + 1;
    insert into public.selecao_cursos (processo_id, escola_id, nome, ordem)
    values (v_processo, p_escola_id, btrim(v_curso), v_ordem)
    returning id into v_curso_id;

    for v_mod in select codigo from public.selecao_modalidades where processo_id = v_processo loop
      insert into public.selecao_vagas (processo_id, escola_id, curso_id, modalidade_codigo, quantidade)
      values (v_processo, p_escola_id, v_curso_id, v_mod.codigo, coalesce((v_vagas ->> v_mod.codigo)::integer, 0));
    end loop;
  end loop;

  insert into public.selecao_documentos_tipos (processo_id, escola_id, nome, descricao, obrigatorio, modalidades, ordem)
  values
    (v_processo, p_escola_id, 'Documento de identificação', 'Certidão de nascimento, RG ou CIN do estudante (cópia).', true, null, 1),
    (v_processo, p_escola_id, 'Comprovante de residência', 'Conta de energia, água, telefone ou correspondência bancária (cópia).', true, null, 2),
    (v_processo, p_escola_id, 'Histórico escolar / declaração', 'Carimbado e assinado, com médias anuais do 6º ao 9º ano (ou até o último bimestre, se cursando o 9º).', true, null, 3),
    (v_processo, p_escola_id, 'Laudo / avaliação PCD', 'Laudo médico, avaliação biopsicossocial, PEI ou Plano de AEE.', true, array['PCD'], 4);

  return v_processo;
end;
$$;

revoke all on function public.selecao_criar_processo_padrao(uuid, text, integer, text[], jsonb, text[]) from public, anon;
grant execute on function public.selecao_criar_processo_padrao(uuid, text, integer, text[], jsonb, text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Recurso de plataforma (desabilitado por padrão em todas as escolas)
-- ---------------------------------------------------------------------------

insert into public.logview_recursos (chave, nome, descricao, ativo)
select 'selecao_ep', 'Seleção de Estudantes', 'Processo seletivo de ingresso na 1ª série da EEEP: inscrições, documentos, classificação e resultados.', true
where not exists (select 1 from public.logview_recursos where chave = 'selecao_ep');

insert into public.logview_escola_recursos (escola_id, recurso_id, habilitado)
select e.id, r.id, false
  from public.escolas e
 cross join public.logview_recursos r
 where r.chave = 'selecao_ep'
   and not exists (
     select 1 from public.logview_escola_recursos er
      where er.escola_id = e.id and er.recurso_id = r.id
   );

commit;
