-- Mejoras (2026-11-28): material de bienvenida automático, respuestas del Dr. Adam a las notas
-- compartidas, y notas de voz de ellas hacia el Dr. Adam.

alter table ajustes add column if not exists bienvenida_material uuid;

alter table notas add column if not exists respuesta text;
alter table notas add column if not exists respuesta_fecha timestamptz;
alter table notas add column if not exists audio text default '';

-- Solo el Dr. Adam responde, y solo a notas que ella decidió compartir
create or replace function responder_nota(nid uuid, txt text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'no permitido'; end if;
  update notas set respuesta = nullif(left(trim(txt), 4000), ''), respuesta_fecha = now() where id = nid and compartida;
end $$;

-- Ella puede subir sus notas de voz, solo dentro de su propia carpeta /voz
drop policy if exists r_voz on storage.objects;
create policy r_voz on storage.objects for insert
  with check (bucket_id = 'recursos' and (storage.foldername(name))[1] = auth.uid()::text and (storage.foldername(name))[2] = 'voz');
