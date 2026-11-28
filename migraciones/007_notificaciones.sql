-- Notificaciones al móvil (2026-11-28).
-- Guarda en qué móviles quiere recibir avisos cada persona, y programa un recordatorio diario.

create table if not exists push_subs (
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  tz_offset int not null default 0,      -- minutos (getTimezoneOffset del móvil)
  hora int not null default 9,           -- hora local del recordatorio diario
  creado timestamptz not null default now());
alter table push_subs enable row level security;
drop policy if exists sel on push_subs; drop policy if exists ins on push_subs; drop policy if exists upd on push_subs; drop policy if exists del on push_subs;
create policy sel on push_subs for select using (clienta_id = auth.uid() or es_admin());
create policy ins on push_subs for insert with check (clienta_id = auth.uid());
create policy upd on push_subs for update using (clienta_id = auth.uid()) with check (clienta_id = auth.uid());
create policy del on push_subs for delete using (clienta_id = auth.uid());

-- Configuración privada (sin reglas de acceso: solo la función del servidor la lee)
create table if not exists push_config (
  id int primary key default 1,
  vapid_public text, vapid_private text,
  clave text not null default encode(gen_random_bytes(24), 'hex'));
insert into push_config (id) values (1) on conflict (id) do nothing;
alter table push_config enable row level security;

create table if not exists push_log (
  clienta_id uuid not null references perfiles on delete cascade,
  dia date not null, tipo text not null,
  primary key (clienta_id, dia, tipo));
alter table push_log enable row level security;

-- Reloj: cada hora llama a la función «avisos» para el recordatorio diario
create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.unschedule('volver-avisos') where exists (select 1 from cron.job where jobname = 'volver-avisos');
select cron.schedule('volver-avisos', '0 * * * *', $c$ select net.http_post(url := 'https://tjhktmepzufgkqvkrswp.supabase.co/functions/v1/avisos', headers := jsonb_build_object('Content-Type', 'application/json', 'x-clave', (select clave from public.push_config where id = 1)), body := '{"tipo":"diario"}'::jsonb) $c$);
-- FIN (si copiaste bien, esta es la última línea)
