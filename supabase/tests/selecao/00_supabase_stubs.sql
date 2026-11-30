-- Emulação mínima do ambiente Supabase/LogZélia para testar a migration do
-- módulo de Seleção em um Postgres local descartável. NÃO aplicar em produção.
create extension if not exists pgcrypto;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;

create schema if not exists auth;
create schema if not exists private;
grant usage on schema auth, private, public to anon, authenticated;

create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create table if not exists public.escolas (id uuid primary key default gen_random_uuid(), nome text not null);
create table if not exists public.roles (id smallint primary key, nome text not null);
insert into public.roles (id, nome) values (1, 'admin'), (2, 'direcao'), (3, 'coordenacao'), (4, 'professor')
on conflict (id) do nothing;
create table if not exists public.usuarios (
  id uuid primary key, nome text, role_id integer not null references public.roles(id), escola_id uuid references public.escolas(id)
);
create table if not exists public.logview_recursos (
  id uuid primary key default gen_random_uuid(), chave text unique, nome text, descricao text, ativo boolean
);
create table if not exists public.logview_escola_recursos (
  escola_id uuid references public.escolas(id), recurso_id uuid references public.logview_recursos(id),
  habilitado boolean, primary key (escola_id, recurso_id)
);

create or replace function private.current_user_role_id() returns integer
language sql stable security definer set search_path = '' as $$
  select role_id from public.usuarios where id = auth.uid()
$$;
create or replace function private.current_user_school_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select escola_id from public.usuarios where id = auth.uid()
$$;
create or replace function private.current_user_is_global_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.usuarios where id = auth.uid() and role_id = 1)
$$;
grant execute on all functions in schema private, auth to authenticated;
