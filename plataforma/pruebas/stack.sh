#!/usr/bin/env bash
# Levanta un Supabase LOCAL mínimo y real (Postgres de Supabase + GoTrue + PostgREST) con Docker,
# carga esquema.sql + migraciones y expone la API en http://localhost:54321 (mismo formato que Supabase).
# NO toca la base de datos real. Uso: bash plataforma/pruebas/stack.sh [up|down]
set -euo pipefail
cd "$(dirname "$0")/../.."
NET=vat-net; PG=vat-db; AUTH=vat-auth; REST=vat-rest
SECRET="super-secret-jwt-token-with-at-least-32-characters-long"
if [ "${1:-up}" = down ]; then docker rm -f $PG $AUTH $REST >/dev/null 2>&1 || true; docker network rm $NET >/dev/null 2>&1 || true; exit 0; fi

docker rm -f $PG $AUTH $REST >/dev/null 2>&1 || true
docker network create $NET >/dev/null 2>&1 || true
docker run -d --name $PG --network $NET -p 54322:5432 -e POSTGRES_PASSWORD=postgres -e JWT_SECRET=$SECRET supabase/postgres:15.8.1.085 >/dev/null
until docker exec $PG pg_isready -U postgres -h localhost >/dev/null 2>&1; do sleep 1; done; sleep 3
P() { docker exec -i -e PGPASSWORD=postgres -e PGOPTIONS="-c client_min_messages=warning" $PG psql -h localhost -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
P -c "alter role supabase_auth_admin with password 'postgres'; alter role authenticator with password 'postgres';"

docker run -d --name $AUTH --network $NET -p 9999:9999 \
  -e GOTRUE_API_HOST=0.0.0.0 -e PORT=9999 -e API_EXTERNAL_URL=http://localhost:54321/auth/v1 \
  -e GOTRUE_DB_DRIVER=postgres -e "GOTRUE_DB_DATABASE_URL=postgres://supabase_auth_admin:postgres@$PG:5432/postgres?search_path=auth" \
  -e GOTRUE_SITE_URL=http://localhost:3000 -e GOTRUE_URI_ALLOW_LIST="http://localhost:3000/**" \
  -e GOTRUE_JWT_SECRET=$SECRET -e GOTRUE_JWT_EXP=3600 -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated \
  -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_DISABLE_SIGNUP=false -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true \
  -e GOTRUE_MAILER_AUTOCONFIRM=true -e GOTRUE_SMTP_ADMIN_EMAIL=admin@example.com -e GOTRUE_RATE_LIMIT_EMAIL_SENT=1000 \
  supabase/gotrue:v2.180.0 >/dev/null
until docker exec -e PGPASSWORD=postgres $PG psql -h localhost -U supabase_admin -d postgres -tAc "select 1 from pg_tables where schemaname='auth' and tablename='identities'" 2>/dev/null | grep -q 1; do sleep 1; done; sleep 2

# Storage mínimo (el servicio de Storage no se levanta: solo sus tablas para probar las reglas)
P <<'SQL'
drop schema if exists storage cascade; create schema storage;
create table if not exists storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:greatest(array_length(string_to_array(name, '/'), 1) - 1, 0)] $$;
grant usage on schema storage to anon, authenticated, service_role;
grant all on storage.objects, storage.buckets to anon, authenticated, service_role;
SQL

# Esquema actual de producción (sin las extensiones del reloj) + migraciones nuevas
grep -v -E '^create extension if not exists (pg_net|pg_cron);' esquema.sql | sed -E '/cron\.(schedule|unschedule)/d' | P
P -f - < migraciones/011_plataforma.sql
P -f - < migraciones/011_plataforma.sql   # dos veces: debe poder repetirse
P -f - < migraciones/012_contenido_inicial.sql
P -f - < migraciones/012_contenido_inicial.sql
P -f - < migraciones/013_titulos_retos.sql
P -f - < migraciones/014_registro_con_google.sql
P -f - < migraciones/015_lenguaje_inclusivo.sql
P -f - < migraciones/016_metodo_y_encuentros.sql
P -f - < migraciones/016_metodo_y_encuentros.sql   # repetible
P -f - < migraciones/017_plan_unico.sql
P -f - < migraciones/017_plan_unico.sql   # repetible
P -c "grant select,insert,update,delete on all tables in schema public to anon, authenticated, service_role; grant usage, select on all sequences in schema public to authenticated, service_role; notify pgrst, 'reload schema';"

docker run -d --name $REST --network $NET -p 3001:3000 \
  -e "PGRST_DB_URI=postgres://authenticator:postgres@$PG:5432/postgres" -e PGRST_DB_SCHEMAS=public,storage \
  -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET=$SECRET -e PGRST_DB_USE_LEGACY_GUCS=false \
  postgrest/postgrest:v12.2.12 >/dev/null
echo "Stack listo: Postgres :54322 · GoTrue :9999 · PostgREST :3001 (arranca el proxy: node plataforma/pruebas/proxy.mjs)"
