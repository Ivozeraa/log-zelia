-- Site da escola: carrossel e notícias editáveis, links da Seleção e leitura pública.
-- O público (anon) nunca lê as tabelas: só as funções site_* abaixo, que devolvem
-- campos públicos.

-- Links aceitos: âncora (#x), rota interna (/x, nunca //x) ou https://.
create or replace function private.link_site_valido(p_link text)
returns boolean language sql immutable set search_path = '' as $$
  select p_link ~ '^(#[^[:space:]]*|/|/[^/[:space:]][^[:space:]]*|https://[^[:space:]]+)$';
$$;

alter table public.selecao_processos
  add column if not exists edital_url text check (edital_url is null or (length(edital_url) <= 500 and edital_url ~ '^https://[^[:space:]]+$')),
  add column if not exists resultado_crede_url text check (resultado_crede_url is null or (length(resultado_crede_url) <= 500 and resultado_crede_url ~ '^https://[^[:space:]]+$'));

create or replace function private.site_touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end; $$;

create table public.site_destaques (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  chapeu text check (chapeu is null or length(chapeu) <= 80),
  titulo text not null check (length(btrim(titulo)) between 3 and 80),
  texto text check (texto is null or length(texto) <= 220),
  botao_rotulo text check (botao_rotulo is null or length(botao_rotulo) <= 30),
  botao_link text check (botao_link is null or (length(botao_link) <= 500 and private.link_site_valido(botao_link))),
  imagem_path text check (imagem_path is null or length(imagem_path) <= 300),
  tema text not null default 'verde' check (tema in ('verde', 'dourado', 'escuro')),
  ordem integer not null default 0,
  publicado boolean not null default true,
  inicio_em date,
  fim_em date,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (fim_em is null or inicio_em is null or fim_em >= inicio_em),
  check ((botao_rotulo is null) = (botao_link is null))
);
create index idx_site_destaques_escola on public.site_destaques (escola_id, ordem);
create index idx_site_destaques_created_by on public.site_destaques (created_by);

create table public.site_noticias (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  titulo text not null check (length(btrim(titulo)) between 3 and 140),
  resumo text check (resumo is null or length(resumo) <= 300),
  corpo text check (corpo is null or length(corpo) <= 10000),
  categoria text not null default 'noticia' check (categoria in ('aviso', 'noticia', 'evento', 'olimpiada', 'projeto')),
  imagem_path text check (imagem_path is null or length(imagem_path) <= 300),
  destaque boolean not null default false,
  publicado boolean not null default true,
  publicado_em timestamptz not null default now(),
  autor_nome text check (autor_nome is null or length(autor_nome) <= 80),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_site_noticias_escola on public.site_noticias (escola_id, publicado_em desc);
create index idx_site_noticias_created_by on public.site_noticias (created_by);

create trigger site_destaques_touch before update on public.site_destaques for each row execute function private.site_touch();
create trigger site_noticias_touch before update on public.site_noticias for each row execute function private.site_touch();

alter table public.site_destaques enable row level security;
alter table public.site_noticias enable row level security;
revoke all on public.site_destaques, public.site_noticias from anon;

create policy site_destaques_gerir on public.site_destaques for all to authenticated
  using ((select private.can_manage_school(escola_id))) with check ((select private.can_manage_school(escola_id)));
create policy site_noticias_gerir on public.site_noticias for all to authenticated
  using ((select private.can_manage_school(escola_id))) with check ((select private.can_manage_school(escola_id)));

-- Imagens: leitura pública; escrita só na pasta <escola_id>/ de quem gerencia a escola.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-escola', 'site-escola', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function private.site_pasta_gerenciavel(p_nome text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((storage.foldername(p_nome))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$', false)
     and private.can_manage_school(((storage.foldername(p_nome))[1])::uuid);
$$;
revoke all on function private.site_pasta_gerenciavel(text) from public, anon;
grant execute on function private.site_pasta_gerenciavel(text) to authenticated;

create policy site_escola_inserir on storage.objects for insert to authenticated
  with check (bucket_id = 'site-escola' and private.site_pasta_gerenciavel(name));
create policy site_escola_atualizar on storage.objects for update to authenticated
  using (bucket_id = 'site-escola' and private.site_pasta_gerenciavel(name))
  with check (bucket_id = 'site-escola' and private.site_pasta_gerenciavel(name));
create policy site_escola_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'site-escola' and private.site_pasta_gerenciavel(name));

-- Formato público de uma notícia (sem corpo).
create or replace function private.site_noticia_json(n public.site_noticias)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', n.id, 'titulo', n.titulo, 'resumo', n.resumo, 'categoria', n.categoria,
    'imagem_path', n.imagem_path, 'destaque', n.destaque, 'publicado_em', n.publicado_em, 'autor_nome', n.autor_nome);
$$;

create or replace function public.site_publico(p_escola_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_hoje date := (now() at time zone 'America/Fortaleza')::date;
  v_proc public.selecao_processos%rowtype;
begin
  if not exists (select 1 from public.escolas e where e.id = p_escola_id and e.ativo) then
    return null;
  end if;

  select * into v_proc from public.selecao_processos p
  where p.escola_id = p_escola_id order by p.ano_letivo desc, p.created_at desc limit 1;

  return jsonb_build_object(
    'numeros', jsonb_build_object(
      'alunos', (select count(*) from public.alunos a where a.escola_id = p_escola_id),
      'turmas', (select count(*) from public.turmas t where t.escola_id = p_escola_id),
      'professores', (select count(*) from public.usuarios u where u.escola_id = p_escola_id and u.role_id = 4)),
    'agenda', coalesce((select jsonb_agg(jsonb_build_object('data', c.data, 'tipo', c.tipo, 'nome', c.nome) order by c.data)
      from (select * from public.calendario_letivo c where c.escola_id = p_escola_id and c.data >= v_hoje order by c.data limit 6) c), '[]'::jsonb),
    'selecao', case when v_proc.id is null then null else jsonb_build_object(
      'ano_letivo', v_proc.ano_letivo, 'status', v_proc.status,
      'inscricao_inicio', v_proc.inscricao_inicio, 'inscricao_fim', v_proc.inscricao_fim,
      'edital_numero', v_proc.edital_numero, 'edital_url', v_proc.edital_url,
      'resultado_crede_url', v_proc.resultado_crede_url,
      'vagas', coalesce((select jsonb_agg(jsonb_build_object('curso', x.nome, 'quantidade', x.total) order by x.ordem)
        from (select sc.nome, sc.ordem, coalesce(sum(v.quantidade), 0) as total from public.selecao_cursos sc
              left join public.selecao_vagas v on v.curso_id = sc.id
              where sc.processo_id = v_proc.id group by sc.id, sc.nome, sc.ordem) x), '[]'::jsonb),
      'preliminar_em', (select max(k.publicada_em) from public.selecao_classificacoes k where k.processo_id = v_proc.id and k.publicada and k.etapa = 'preliminar'),
      'final_em', (select max(k.publicada_em) from public.selecao_classificacoes k where k.processo_id = v_proc.id and k.publicada and k.etapa = 'final'))
    end,
    'destaques', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'chapeu', d.chapeu, 'titulo', d.titulo, 'texto', d.texto,
        'botao_rotulo', d.botao_rotulo, 'botao_link', d.botao_link, 'imagem_path', d.imagem_path, 'tema', d.tema) order by d.ordem, d.created_at)
      from public.site_destaques d where d.escola_id = p_escola_id and d.publicado
        and (d.inicio_em is null or d.inicio_em <= v_hoje) and (d.fim_em is null or d.fim_em >= v_hoje)), '[]'::jsonb),
    'noticias', coalesce((select jsonb_agg(private.site_noticia_json(n) order by n.publicado_em desc)
      from (select * from public.site_noticias n where n.escola_id = p_escola_id and n.publicado and n.publicado_em <= now()
            order by n.publicado_em desc limit 4) n), '[]'::jsonb)
  );
end; $$;

create or replace function public.site_noticias(p_escola_id uuid, p_pagina integer default 1)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'total', (select count(*) from public.site_noticias n where n.escola_id = p_escola_id and n.publicado and n.publicado_em <= now()),
    'itens', coalesce((select jsonb_agg(private.site_noticia_json(n) order by n.publicado_em desc)
      from (select * from public.site_noticias n where n.escola_id = p_escola_id and n.publicado and n.publicado_em <= now()
            order by n.publicado_em desc limit 12 offset (greatest(coalesce(p_pagina, 1), 1) - 1) * 12) n), '[]'::jsonb));
$$;

create or replace function public.site_noticia(p_escola_id uuid, p_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.site_noticia_json(n) || jsonb_build_object('corpo', n.corpo)
  from public.site_noticias n
  where n.id = p_id and n.escola_id = p_escola_id and n.publicado and n.publicado_em <= now();
$$;

create or replace function public.site_selecao_resultado(p_escola_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_k public.selecao_classificacoes%rowtype;
  v_proc public.selecao_processos%rowtype;
begin
  select k.* into v_k from public.selecao_classificacoes k
  join public.selecao_processos p on p.id = k.processo_id
  where k.escola_id = p_escola_id and k.publicada
  order by p.ano_letivo desc, k.publicada_em desc nulls last limit 1;
  if v_k.id is null then return null; end if;
  select * into v_proc from public.selecao_processos where id = v_k.processo_id;

  return jsonb_build_object(
    'etapa', v_k.etapa, 'publicada_em', v_k.publicada_em, 'ano_letivo', v_proc.ano_letivo,
    'resultado_crede_url', v_proc.resultado_crede_url,
    'linhas', coalesce((
      select jsonb_agg(jsonb_build_object('curso', l.curso, 'modalidade', l.modalidade, 'posicao', l.posicao,
               'nome', l.nome, 'media', l.media, 'situacao', l.situacao)
             order by l.curso, l.modalidade_ordem, l.situacao, l.posicao)
      from (
        select c->>'curso' as curso, m->>'nome' as modalidade, mo.ordinality as modalidade_ordem,
               (a->>'posicao')::int as posicao, a->>'nome' as nome, (a->>'media')::numeric as media, 'aprovado' as situacao
        from jsonb_array_elements(v_k.resultado->'cursos') c
        cross join lateral jsonb_array_elements(c->'modalidades') with ordinality mo(m, ordinality)
        cross join lateral jsonb_array_elements(coalesce(m->'aprovados', '[]'::jsonb)) a
        union all
        select c->>'curso', m->>'nome', mo.ordinality,
               (e->>'posicao_espera')::int, e->>'nome', (e->>'media')::numeric, 'lista_espera'
        from jsonb_array_elements(v_k.resultado->'cursos') c
        cross join lateral jsonb_array_elements(c->'modalidades') with ordinality mo(m, ordinality)
        cross join lateral jsonb_array_elements(coalesce(m->'espera', '[]'::jsonb)) e
      ) l), '[]'::jsonb));
end; $$;

revoke all on function public.site_publico(uuid), public.site_noticias(uuid, integer), public.site_noticia(uuid, uuid),
  public.site_selecao_resultado(uuid) from public;
grant execute on function public.site_publico(uuid), public.site_noticias(uuid, integer), public.site_noticia(uuid, uuid),
  public.site_selecao_resultado(uuid) to anon, authenticated;
revoke all on function private.site_noticia_json(public.site_noticias), private.link_site_valido(text), private.site_touch() from public, anon;
grant execute on function private.link_site_valido(text) to authenticated;
