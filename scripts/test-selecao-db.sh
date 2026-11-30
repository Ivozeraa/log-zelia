#!/usr/bin/env bash
# Testa a migration do módulo de Seleção em um banco Postgres LOCAL e descartável.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres ./scripts/test-selecao-db.sh
# Nunca aponte para o banco de produção: o script cria e apaga o banco "selecao_test".
set -euo pipefail
export PGOPTIONS="${PGOPTIONS:-} -c client_min_messages=warning"
cd "$(dirname "$0")/.."
DB=selecao_test
dropdb --if-exists "$DB"
createdb "$DB"
psql -v ON_ERROR_STOP=1 -q -o /dev/null -d "$DB" -f supabase/tests/selecao/00_supabase_stubs.sql
psql -v ON_ERROR_STOP=1 -q -d "$DB" -f supabase/migrations/20261130221327_create_selecao_estudantes_ep.sql
psql -v ON_ERROR_STOP=1 -q -d "$DB" -f supabase/migrations/20261130221354_add_secretaria_role.sql
psql -v ON_ERROR_STOP=1 -q -d "$DB" -f supabase/migrations/20261130224359_add_notas_historico_selecao.sql
psql -v ON_ERROR_STOP=1 -q -o /dev/null -d "$DB" -f supabase/tests/selecao/10_selecao_rls_e_regras.sql
dropdb "$DB"
