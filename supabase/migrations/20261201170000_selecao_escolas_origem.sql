-- Escolas de origem dos candidatos (Seleção EP).
-- Lista da escola, reaproveitada em todos os processos seletivos:
--   * escolas do município, cadastradas pela gestão nas configurações;
--   * escolas externas (fora do município), criadas no próprio cadastro da
--     inscrição por quem está inscrevendo.
-- A rede (pública/privada) da escola preenche a rede de origem do candidato.

create table if not exists public.selecao_escolas_origem (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  nome text not null,
  nome_normalizado text not null,
  rede text not null check (rede in ('publica', 'privada')),
  externa boolean not null default false,
  municipio text,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.usuarios(id) on delete set null,
  constraint selecao_escolas_origem_nome_ok check (length(btrim(nome)) between 2 and 160),
  constraint selecao_escolas_origem_id_escola_uk unique (id, escola_id)
);

create unique index if not exists selecao_escolas_origem_nome_uk
  on public.selecao_escolas_origem (escola_id, nome_normalizado);
create index if not exists idx_selecao_escolas_origem_created_by
  on public.selecao_escolas_origem (created_by);

create or replace function private.selecao_escolas_origem_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.nome := regexp_replace(btrim(new.nome), '\s+', ' ', 'g');
  new.nome_normalizado := lower(public.unaccent_safe(new.nome));
  new.municipio := nullif(btrim(coalesce(new.municipio, '')), '');
  return new;
end;
$$;

drop trigger if exists trg_selecao_escolas_origem_before_write on public.selecao_escolas_origem;
create trigger trg_selecao_escolas_origem_before_write
before insert or update on public.selecao_escolas_origem
for each row execute function private.selecao_escolas_origem_before_write();

alter table public.selecao_escolas_origem enable row level security;

create policy selecao_escolas_origem_select on public.selecao_escolas_origem
  for select to authenticated using (private.selecao_pode_ler(escola_id));
-- Quem inscreve (inclusive a Secretaria) pode criar escola; editar e excluir
-- fica com a gestão.
create policy selecao_escolas_origem_insert on public.selecao_escolas_origem
  for insert to authenticated with check (private.selecao_pode_operar(escola_id));
create policy selecao_escolas_origem_update on public.selecao_escolas_origem
  for update to authenticated using (private.selecao_pode_gerir(escola_id)) with check (private.selecao_pode_gerir(escola_id));
create policy selecao_escolas_origem_delete on public.selecao_escolas_origem
  for delete to authenticated using (private.selecao_pode_gerir(escola_id));

grant select, insert, update, delete on public.selecao_escolas_origem to authenticated;

-- Vínculo do candidato com a escola cadastrada (o nome continua em
-- escola_origem, para documentos e exportações). A chave composta garante que
-- a escola pertence à mesma escola do processo; ao excluir a escola, só o
-- vínculo é limpo.
alter table public.selecao_candidatos
  add column if not exists escola_origem_id uuid;

alter table public.selecao_candidatos
  drop constraint if exists selecao_candidatos_escola_origem_fk;
alter table public.selecao_candidatos
  add constraint selecao_candidatos_escola_origem_fk
  foreign key (escola_origem_id, escola_id)
  references public.selecao_escolas_origem (id, escola_id)
  on delete set null (escola_origem_id);

create index if not exists idx_selecao_candidatos_escola_origem
  on public.selecao_candidatos (escola_origem_id, escola_id);
