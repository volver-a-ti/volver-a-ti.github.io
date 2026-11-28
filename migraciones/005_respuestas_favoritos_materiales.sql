-- Mejoras (2026-11-28): respuestas y favoritos, pregunta del día, materiales en la biblioteca,
-- y que el Dr. Adam pueda poner una contraseña nueva a una persona que la olvidó.

-- Ella puede responder a lo que recibe y guardarlo en favoritos
alter table recursos add column if not exists respuesta text;
alter table recursos add column if not exists respuesta_fecha timestamptz;
alter table recursos add column if not exists favorito boolean not null default false;
alter table practicas add column if not exists favorito boolean not null default false;

create or replace function responder_recurso(rid uuid, txt text) returns void language sql security definer set search_path = public as $$
  update recursos set respuesta = nullif(left(trim(txt), 2000), ''), respuesta_fecha = now() where id = rid and clienta_id = auth.uid(); $$;
create or replace function favorito_recurso(rid uuid, valor boolean) returns void language sql security definer set search_path = public as $$
  update recursos set favorito = valor where id = rid and clienta_id = auth.uid(); $$;
create or replace function favorito_practica(pid uuid, valor boolean) returns void language sql security definer set search_path = public as $$
  update practicas set favorito = valor where id = pid and clienta_id = auth.uid(); $$;

-- Motivación: frase o pregunta para el diario
alter table motivacion add column if not exists tipo text not null default 'frase';

-- Materiales reutilizables (audios, vídeos, PDFs, enlaces). Solo el Dr. Adam.
create table if not exists materiales (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'audio',
  titulo text not null,
  texto text default '',
  url text default '',
  archivo text default '',
  creado timestamptz not null default now());
alter table materiales enable row level security;
drop policy if exists adm on materiales;
create policy adm on materiales for all using (es_admin()) with check (es_admin());

-- Contraseña nueva puesta por el Dr. Adam (solo él puede usarla)
create or replace function admin_cambiar_pass(uid uuid, nueva text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not es_admin() then raise exception 'no permitido'; end if;
  if length(coalesce(nueva, '')) < 8 then raise exception 'minimo 8'; end if;
  if exists (select 1 from admins where user_id = uid) then raise exception 'no permitido'; end if;
  update auth.users set encrypted_password = crypt(nueva, gen_salt('bf')), updated_at = now() where id = uid;
end $$;
revoke execute on function admin_cambiar_pass(uuid, text) from anon;
