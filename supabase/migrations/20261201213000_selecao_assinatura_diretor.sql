-- Assinatura digitalizada do(a) diretor(a) para o PDF do resultado da Seleção.
-- Bucket PRIVADO; um arquivo por escola em "<escola_id>/assinatura-diretor.png".
--   * ver: quem lê a seleção da escola (direção, coordenação, secretaria);
--   * enviar, trocar e remover: direção e coordenação.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('selecao-assinaturas', 'selecao-assinaturas', false, 1048576, array['image/png', 'image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Pasta (primeiro nível) → escola. Nome fora do padrão nunca dá acesso.
create or replace function private.selecao_escola_da_pasta(p_nome text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return (storage.foldername(p_nome))[1]::uuid;
exception when others then
  return null;
end;
$$;

grant execute on function private.selecao_escola_da_pasta(text) to authenticated;

create policy "selecao assinaturas ler" on storage.objects
  for select to authenticated
  using (bucket_id = 'selecao-assinaturas' and private.selecao_pode_ler(private.selecao_escola_da_pasta(name)));

create policy "selecao assinaturas enviar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'selecao-assinaturas' and private.selecao_pode_gerir(private.selecao_escola_da_pasta(name)));

create policy "selecao assinaturas trocar" on storage.objects
  for update to authenticated
  using (bucket_id = 'selecao-assinaturas' and private.selecao_pode_gerir(private.selecao_escola_da_pasta(name)))
  with check (bucket_id = 'selecao-assinaturas' and private.selecao_pode_gerir(private.selecao_escola_da_pasta(name)));

create policy "selecao assinaturas remover" on storage.objects
  for delete to authenticated
  using (bucket_id = 'selecao-assinaturas' and private.selecao_pode_gerir(private.selecao_escola_da_pasta(name)));
