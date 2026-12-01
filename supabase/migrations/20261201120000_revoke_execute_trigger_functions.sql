-- Funções de gatilho (SECURITY DEFINER) não devem ser chamadas pela API REST.
-- Gatilhos continuam disparando normalmente: o Postgres não verifica EXECUTE
-- de quem dispara o gatilho, apenas na criação dele.
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.atualizar_status_aluno()',
    'public.bloquear_notificacao_legacy_suspensao()',
    'public.criar_notificacao_pdt_ocorrencia()',
    'public.enforce_status_aluno_progressao()',
    'public.handle_usuario_delete_horarios()',
    'public.validate_ocorrencia_school_integrity()'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
