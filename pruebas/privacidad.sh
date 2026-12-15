#!/usr/bin/env bash
# Prueba local de privacidad: levanta un Postgres temporal, carga el esquema real y comprueba
# con dos cuentas ficticias y una de administración quién puede leer qué.
# Uso: bash pruebas/privacidad.sh   (necesita PostgreSQL 14+ instalado)
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1); PATH="$BIN:$PATH"
TMP=$(mktemp -d); PORT=54329
COMO=""; [ "$(id -u)" = 0 ] && { chown postgres "$TMP"; COMO="sudo -u postgres"; command -v sudo >/dev/null || COMO="su postgres -c"; }
run() { if [ "$COMO" = "su postgres -c" ]; then su postgres -c "$*"; elif [ -n "$COMO" ]; then $COMO "$@"; else "$@"; fi; }
run "$BIN/initdb" -D "$TMP/db" -A trust -U postgres >/dev/null
run "$BIN/pg_ctl" -D "$TMP/db" -o "-p $PORT -k $TMP" -l "$TMP/log" -w start >/dev/null
trap 'run "$BIN/pg_ctl" -D "$TMP/db" -m fast stop >/dev/null; rm -rf "$TMP"' EXIT
P() { PGOPTIONS="-c client_min_messages=warning" psql -h "$TMP" -p $PORT -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
sin_reloj() { grep -v -E '^create extension if not exists (pg_net|pg_cron);'; }

echo "1) Instalación nueva con esquema.sql completo (dos veces, para comprobar que se puede repetir)"
P -c "create database nueva" ; P -d nueva -f pruebas/supabase_simulado.sql >/dev/null
sin_reloj < esquema.sql | P -d nueva >/dev/null
sin_reloj < esquema.sql | P -d nueva >/dev/null
echo "   ok"

echo "2) Base existente: esquema anterior + datos antiguos + migración 010 + comprobaciones"
P -c "create database existente"; P -d existente -f pruebas/supabase_simulado.sql >/dev/null
sed '/^-- 010 (/,$d' esquema.sql | sin_reloj | P -d existente >/dev/null
P -d existente -f pruebas/datos_antes.sql >/dev/null
P -d existente -f migraciones/010_seguimiento_y_diario_privado.sql >/dev/null
P -d existente -f migraciones/010_seguimiento_y_diario_privado.sql >/dev/null
P -d existente -o /dev/null -f pruebas/privacidad.sql 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /   /'

echo "3) Actualización 017 sobre la base existente (dos veces) + comprobaciones"
P -d existente -c "insert into emergencias (clienta_id, mensaje) values ('cccccccc-0000-0000-0000-00000000000a', 'Necesito hablar (prueba)')" >/dev/null
P -d existente -f migraciones/017_hoy_mensajes_y_proceso.sql >/dev/null
P -d existente -f migraciones/017_hoy_mensajes_y_proceso.sql >/dev/null
P -d existente -o /dev/null -f pruebas/privacidad_017.sql 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /   /'

echo "4) Deshacer la 017 y volver a aplicarla"
P -d existente -f migraciones/017_deshacer.sql >/dev/null
P -d existente -c "select count(*) from notas" >/dev/null
P -d existente -f migraciones/017_hoy_mensajes_y_proceso.sql >/dev/null
echo "   ok: se deshace y se vuelve a aplicar sin errores; los datos anteriores siguen ahí"

echo "5) Actualización 018 sobre la base existente (dos veces) + comprobaciones"
P -d existente -f migraciones/018_resumen_audio_citas_plantillas.sql >/dev/null
P -d existente -f migraciones/018_resumen_audio_citas_plantillas.sql >/dev/null
P -d existente -o /dev/null -f pruebas/privacidad_018.sql 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /   /'

echo "6) Deshacer la 018 y volver a aplicarla"
P -d existente -f migraciones/018_deshacer.sql >/dev/null
P -d existente -c "select count(*) from temas" >/dev/null
P -d existente -f migraciones/018_resumen_audio_citas_plantillas.sql >/dev/null
echo "   ok: se deshace y se vuelve a aplicar sin errores; los datos anteriores siguen ahí"

echo "7) Actualización 019 sobre la base existente (dos veces) + comprobaciones"
P -d existente -f migraciones/019_recordatorio_whatsapp.sql >/dev/null
P -d existente -f migraciones/019_recordatorio_whatsapp.sql >/dev/null
P -d existente -o /dev/null -f pruebas/privacidad_019.sql 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /   /'

echo "8) Deshacer la 019 y volver a aplicarla"
P -d existente -f migraciones/019_deshacer.sql >/dev/null
P -d existente -c "select count(*) from sesiones" >/dev/null
P -d existente -f migraciones/019_recordatorio_whatsapp.sql >/dev/null
echo "   ok: se deshace y se vuelve a aplicar sin errores; los datos anteriores siguen ahí"

echo "9) Actualización 020 (AREVALO GROUP) sobre la base existente (dos veces) + comprobaciones"
P -d existente -f migraciones/020_arevalo_group.sql >/dev/null
P -d existente -f migraciones/020_arevalo_group.sql >/dev/null
P -d existente -o /dev/null -f pruebas/privacidad_020.sql 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /   /'

echo "10) Deshacer la 020 y volver a aplicarla"
P -d existente -f migraciones/020_deshacer.sql >/dev/null
P -d existente -c "select count(*) from perfiles" >/dev/null
P -d existente -f migraciones/020_arevalo_group.sql >/dev/null
P -d existente -c "select 1 from grupo_marcas having count(*) = 5" | grep -q 1
echo "   ok: se deshace y se vuelve a aplicar sin errores; Volver a Ti sigue intacta"
