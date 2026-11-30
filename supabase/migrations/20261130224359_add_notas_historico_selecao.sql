-- Seleção de Estudantes: guarda as disciplinas do histórico usadas na conversão
-- para os componentes da BNCC (Edital, item 5.1 d). As notas finais continuam em
-- selecao_candidatos.notas; aqui fica a origem, para auditoria e reedição.
--
-- Formato: {"base": {"LP": {"6": 8, ...}, ...},
--           "disciplinas": [{"nome": "Física", "destino": "CIE", "notas": {"6": 9, "7": null, ...}}]}

alter table public.selecao_candidatos
  add column if not exists notas_historico jsonb not null default '{}'::jsonb;

alter table public.selecao_candidatos
  drop constraint if exists selecao_candidatos_notas_historico_obj;
alter table public.selecao_candidatos
  add constraint selecao_candidatos_notas_historico_obj check (jsonb_typeof(notas_historico) = 'object');
