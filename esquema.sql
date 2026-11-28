-- Volver a Ti · esquema de base de datos (Supabase / Postgres)
-- Regla de oro: cada clienta ve SOLO sus filas; el Dr. Adam (tabla admins) ve y edita todo.

create extension if not exists pgcrypto;

create table if not exists admins (user_id uuid primary key references auth.users on delete cascade);

create or replace function es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

-- Perfil de cada persona registrada
create table if not exists perfiles (
  id uuid primary key references auth.users on delete cascade,
  nombre text not null default '',
  email text,
  telefono text,
  estado text not null default 'pendiente' check (estado in ('pendiente','activa','pausada')),
  ultima_visita timestamptz,
  creado timestamptz not null default now()
);

create or replace function crear_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (id, nombre, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'nombre',''), new.email)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists al_registrarse on auth.users;
create trigger al_registrarse after insert on auth.users for each row execute function crear_perfil();

-- La clienta no puede cambiarse el estado a sí misma
create or replace function proteger_estado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then new.estado := old.estado; end if;
  return new;
end $$;
drop trigger if exists proteger_estado on perfiles;
create trigger proteger_estado before update on perfiles for each row execute function proteger_estado();

-- Ajustes generales (una sola fila)
create table if not exists ajustes (
  id int primary key default 1 check (id = 1),
  whatsapp text default '',
  texto_emergencia text default 'Si sientes que tu vida corre peligro, llama ahora al número de emergencias de tu país.',
  bienvenida text default 'Este es tu espacio. Aquí estoy contigo entre sesión y sesión.'
);
insert into ajustes (id) values (1) on conflict do nothing;

-- Tablas por clienta
create table if not exists temas (            -- Mi ruta: temas que se abren, sin números ni final
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  titulo text not null, descripcion text default '',
  estado text not null default 'abriendo' check (estado in ('abriendo','abierto','esperando')),
  creado timestamptz not null default now());

create table if not exists sesiones (
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  fecha timestamptz not null, lugar text default '', enlace text default '',
  estado text not null default 'programada' check (estado in ('programada','realizada','cancelada')),
  comentario text default '', tarea text default '',
  nota_clienta text default '',
  creado timestamptz not null default now());

create table if not exists recursos (           -- lo que Adam envía: audio, video, pdf, link, mensaje
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  tipo text not null check (tipo in ('audio','video','pdf','link','mensaje','alimento')),
  titulo text not null, texto text default '', url text default '', archivo text default '',
  visto boolean not null default false,
  creado timestamptz not null default now());

create table if not exists recordatorios (
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  texto text not null, fecha timestamptz,
  hecho boolean not null default false,
  creado timestamptz not null default now());

create table if not exists practicas (          -- prácticas asignadas
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  tipo text not null check (tipo in ('respiracion','meditacion','manana','tarea')),
  titulo text not null, descripcion text default '', url text default '',
  activa boolean not null default true,
  creado timestamptz not null default now());

create table if not exists registros (          -- check de práctica + cómo se sintió
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  practica_id uuid references practicas on delete cascade,
  dia date not null default current_date,
  sentir text default '', nota text default '',
  creado timestamptz not null default now(),
  unique (practica_id, dia));

create table if not exists animo (              -- seguimiento diario del ánimo
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  dia date not null default current_date,
  nivel int check (nivel between 1 and 5), palabra text default '',
  creado timestamptz not null default now(),
  unique (clienta_id, dia));

create table if not exists notas (              -- notas de la clienta (privadas o compartidas con Adam)
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  texto text not null,
  compartida boolean not null default true,
  creado timestamptz not null default now());

create table if not exists comidas (            -- alimentación opcional, registro de la clienta
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  dia date not null default current_date, texto text not null, sentir text default '',
  creado timestamptz not null default now());

create table if not exists emergencias (
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  mensaje text default '', atendida boolean not null default false,
  creado timestamptz not null default now());

create table if not exists notas_privadas (     -- SOLO Adam
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  texto text not null,
  creado timestamptz not null default now());

create table if not exists motivacion (         -- motivación diaria (para todas o para una)
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid references perfiles on delete cascade,
  dia date not null default current_date, texto text not null,
  creado timestamptz not null default now());

-- ===== Seguridad por filas =====
alter table admins enable row level security;
alter table perfiles enable row level security;
alter table ajustes enable row level security;
alter table temas enable row level security;
alter table sesiones enable row level security;
alter table recursos enable row level security;
alter table recordatorios enable row level security;
alter table practicas enable row level security;
alter table registros enable row level security;
alter table animo enable row level security;
alter table notas enable row level security;
alter table comidas enable row level security;
alter table emergencias enable row level security;
alter table notas_privadas enable row level security;
alter table motivacion enable row level security;

drop policy if exists ver_admins on admins;
create policy ver_admins on admins for select using (user_id = auth.uid());

drop policy if exists p_sel on perfiles; drop policy if exists p_upd on perfiles; drop policy if exists p_del on perfiles;
create policy p_sel on perfiles for select using (id = auth.uid() or es_admin());
create policy p_upd on perfiles for update using (id = auth.uid() or es_admin()) with check (id = auth.uid() or es_admin());
create policy p_del on perfiles for delete using (es_admin());

drop policy if exists a_sel on ajustes; drop policy if exists a_upd on ajustes;
create policy a_sel on ajustes for select using (auth.uid() is not null);
create policy a_upd on ajustes for update using (es_admin()) with check (es_admin());

-- Tablas que escribe solo Adam y la clienta solo lee (lo suyo)
do $$ declare t text; begin
  foreach t in array array['temas','sesiones','recursos','practicas','recordatorios'] loop
    execute format('drop policy if exists sel on %I', t);
    execute format('drop policy if exists adm on %I', t);
    execute format('create policy sel on %I for select using (clienta_id = auth.uid() or es_admin())', t);
    execute format('create policy adm on %I for all using (es_admin()) with check (es_admin())', t);
  end loop;
  -- Tablas que escribe la clienta (lo suyo) y Adam lee/gestiona
  foreach t in array array['registros','animo','comidas','emergencias'] loop
    execute format('drop policy if exists sel on %I', t);
    execute format('drop policy if exists ins on %I', t);
    execute format('drop policy if exists upd on %I', t);
    execute format('drop policy if exists del on %I', t);
    execute format('create policy sel on %I for select using (clienta_id = auth.uid() or es_admin())', t);
    execute format('create policy ins on %I for insert with check (clienta_id = auth.uid() or es_admin())', t);
    execute format('create policy upd on %I for update using (clienta_id = auth.uid() or es_admin()) with check (clienta_id = auth.uid() or es_admin())', t);
    execute format('create policy del on %I for delete using (clienta_id = auth.uid() or es_admin())', t);
  end loop;
end $$;

-- Notas: Adam solo ve las que ella comparte
drop policy if exists sel on notas; drop policy if exists ins on notas; drop policy if exists upd on notas; drop policy if exists del on notas;
create policy sel on notas for select using (clienta_id = auth.uid() or (es_admin() and compartida));
create policy ins on notas for insert with check (clienta_id = auth.uid());
create policy upd on notas for update using (clienta_id = auth.uid()) with check (clienta_id = auth.uid());
create policy del on notas for delete using (clienta_id = auth.uid());

drop policy if exists adm on notas_privadas;
create policy adm on notas_privadas for all using (es_admin()) with check (es_admin());

drop policy if exists sel on motivacion; drop policy if exists adm on motivacion;
create policy sel on motivacion for select using (clienta_id is null and auth.uid() is not null or clienta_id = auth.uid() or es_admin());
create policy adm on motivacion for all using (es_admin()) with check (es_admin());

-- La clienta puede marcar como visto lo que recibe y como hecho un recordatorio, y dejar nota antes de la sesión
create or replace function marcar_visto(rid uuid) returns void language sql security definer set search_path = public as $$
  update recursos set visto = true where id = rid and clienta_id = auth.uid(); $$;
create or replace function marcar_recordatorio(rid uuid, valor boolean) returns void language sql security definer set search_path = public as $$
  update recordatorios set hecho = valor where id = rid and clienta_id = auth.uid(); $$;
create or replace function nota_sesion(sid uuid, txt text) returns void language sql security definer set search_path = public as $$
  update sesiones set nota_clienta = txt where id = sid and clienta_id = auth.uid(); $$;
create or replace function registrar_visita() returns void language sql security definer set search_path = public as $$
  update perfiles set ultima_visita = now() where id = auth.uid(); $$;

-- ===== Archivos (audios, PDFs, vídeos cortos) =====
insert into storage.buckets (id, name, public, file_size_limit)
values ('recursos','recursos', false, 52428800) on conflict (id) do nothing;
drop policy if exists r_sel on storage.objects; drop policy if exists r_adm on storage.objects;
create policy r_sel on storage.objects for select
  using (bucket_id = 'recursos' and ((storage.foldername(name))[1] = auth.uid()::text or es_admin()));
create policy r_adm on storage.objects for all
  using (bucket_id = 'recursos' and es_admin()) with check (bucket_id = 'recursos' and es_admin());
-- Mejora 1 (2026-11-27): biblioteca de temas reutilizables. Solo el Dr. Adam la ve y la edita.
create table if not exists biblioteca (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descripcion text default '',
  enlace text default '',
  practicas jsonb not null default '[]'::jsonb,
  creado timestamptz not null default now());
alter table biblioteca enable row level security;
drop policy if exists adm on biblioteca;
create policy adm on biblioteca for all using (es_admin()) with check (es_admin());
-- Mejora (2026-11-28): cada práctica puede abrirse en un día concreto ("un día cada día").
alter table practicas add column if not exists desde date;
-- Mejoras 4 y 5 (2026-11-28): orden manual de los temas y "por qué este tema para ti".
alter table temas add column if not exists orden int;
alter table temas add column if not exists para_ti text default '';
-- Mejoras 3 y 10 (2026-11-28): un tema puede abrirse en una fecha, y formulario de bienvenida.
alter table temas add column if not exists abre date;
alter table perfiles add column if not exists bienvenida jsonb;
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
-- Biblioteca para todas (2026-11-28): materiales que el Dr. Adam marca como visibles
-- aparecen en la «Biblioteca» de cada persona desde que crea su cuenta.

alter table materiales add column if not exists publico boolean not null default false;
alter table materiales add column if not exists categoria text not null default '';
alter table materiales add column if not exists orden int not null default 0;

-- Cualquier persona con sesión iniciada puede leer los materiales públicos (solo leer)
drop policy if exists pub on materiales;
create policy pub on materiales for select using (publico and auth.uid() is not null);

-- …y abrir sus archivos (solo los de la carpeta biblioteca que estén publicados)
drop policy if exists r_bib on storage.objects;
create policy r_bib on storage.objects for select
  using (bucket_id = 'recursos' and (storage.foldername(name))[1] = 'biblioteca' and auth.uid() is not null
         and exists (select 1 from public.materiales m where m.archivo = name and m.publico));

-- Lecturas de inicio (el Dr. Adam puede editarlas o borrarlas desde su panel)
insert into materiales (tipo, titulo, categoria, publico, orden, texto)
select * from (values
('lectura', 'Volver a ti empieza aquí', 'Para empezar', true, 1,
'Si estás leyendo esto, ya diste un paso importante: elegiste dedicarte un espacio.

Volver a ti no es convertirte en otra persona. Es recordar quién eres debajo de todo lo que cargas: las prisas, las expectativas, el cuidado de los demás.

Aquí no hay exámenes ni fechas de entrega. Hay temas que se irán abriendo, prácticas pequeñas para cada día y un lugar donde puedes escribir lo que sientes sin que nadie te juzgue.

Te propongo algo sencillo para hoy: antes de dormir, pon una mano en tu pecho y dite: «Hoy también hice lo que pude». Aunque no lo creas del todo. Las palabras amables se aprenden repitiéndolas.

Bienvenida. Este espacio es tuyo.'),

('lectura', 'La culpa que no es tuya', 'Amor propio', true, 2,
'Muchas mujeres cargamos con una culpa que no nos pertenece: por descansar, por decir que no, por pensar en nosotras mismas.

Esa culpa suele venir de mensajes que aprendimos muy pronto: «una buena mujer siempre está disponible», «primero los demás». Pero cuidarte no es egoísmo. Es la base desde la que puedes cuidar a otros sin vaciarte.

Cuando aparezca la culpa, prueba a preguntarte con suavidad:
• ¿De quién es esta voz?
• ¿Le diría esto a alguien que quiero?
• ¿Qué necesito yo ahora mismo?

No tienes que callar la culpa de golpe. Basta con dejar de obedecerla siempre. Cada vez que te eliges sin castigarte, estás volviendo a ti.'),

('lectura', 'Poner límites sin dejar de amar', 'Límites', true, 3,
'Un límite no es un muro. Es una puerta con llave que tú decides cuándo abrir.

A veces creemos que si ponemos un límite vamos a perder el cariño de los demás. Pero los vínculos sanos sobreviven a un «no». De hecho, se vuelven más honestos.

Tres frases que te pueden ayudar:
• «Ahora no puedo, te aviso cuando pueda.»
• «Esto no me hace bien, prefiero no hacerlo.»
• «Necesito pensarlo antes de responder.»

No hace falta dar mil explicaciones. Un límite dicho con calma ya es suficiente.

Empieza por algo pequeño. Observa qué sientes después: quizá incomodidad, quizá alivio. Las dos cosas son normales mientras aprendes.'),

('lectura', 'Respirar cuando todo pesa', 'Calma', true, 4,
'Cuando el día se hace cuesta arriba, tu respiración es una ancla que siempre llevas contigo.

Prueba la respiración 4-7-8:
1. Inhala por la nariz contando hasta 4.
2. Sostén el aire contando hasta 7.
3. Suelta el aire por la boca, despacio, contando hasta 8.

Repítelo cuatro veces. Si te mareas un poco, vuelve a respirar normal y descansa.

No se trata de hacerlo perfecto. Se trata de regalarte un minuto en el que no tienes que resolver nada.

Puedes hacerlo en el coche, antes de una conversación difícil o al despertar. Tu cuerpo aprende a calmarse cuando le das la oportunidad.'),

('lectura', 'Una carta para ti misma', 'Ejercicios', true, 5,
'Este ejercicio es sencillo y muy poderoso. Busca un momento tranquilo y escribe una carta que empiece así:

«Querida [tu nombre]: …»

Escríbele como lo haría una amiga que te quiere de verdad. Dile:
• Algo que has logrado y que nadie vio.
• Algo que te ha dolido y que mereces soltar.
• Algo que le prometes a partir de hoy.

No la corrijas. No tiene que ser bonita. Solo honesta.

Si quieres, guárdala en tu Diario y vuelve a leerla dentro de un mes. Te sorprenderá ver cuánto has caminado.')
) as v(tipo, titulo, categoria, publico, orden, texto)
where not exists (select 1 from materiales where titulo = 'Volver a ti empieza aquí');
-- FIN (si copiaste bien, esta es la última línea)

-- 009 lecturas con la voz del Dr. Adam
create temp table _lect (titulo text, texto text);
insert into _lect values
('Volver a ti empieza aquí', 'Si estás leyendo esto, ya tomaste una decisión importante: dedicarte un espacio a ti.

En mi trabajo con mujeres veo algo que se repite: muchas pasan años sosteniendo a todos y, en el camino, dejan de escucharse. Volver a ti no es convertirte en otra persona. Es reencontrarte con quien eres debajo de las exigencias, las prisas y el cuidado constante de los demás.

Este espacio está pensado para eso. Aquí no hay evaluaciones ni fechas límite. Irás encontrando temas que se abren a tu ritmo, prácticas breves para cada día y un diario donde puedes escribir con total libertad. Yo te leo y te acompaño en el proceso.

Te propongo un primer ejercicio para esta noche: antes de dormir, coloca una mano sobre tu pecho y di en voz baja: «Hoy hice lo que pude». Aunque todavía no lo creas del todo. La forma en que te hablas también se aprende.

Bienvenida. Este espacio es tuyo.

Dr. Adam Arévalo'),
('La culpa que no es tuya', 'Una de las cargas que más escucho en las mujeres que acompaño es la culpa: por descansar, por decir que no, por pensar en sí mismas.

Esa culpa rara vez nace contigo. Suele venir de mensajes aprendidos muy temprano: «una buena mujer siempre está disponible», «primero los demás». Pero cuidarte no es egoísmo. Es la base desde la que puedes cuidar a otros sin vaciarte.

La próxima vez que aparezca, te invito a detenerte y preguntarte:
• ¿De quién es realmente esta voz?
• ¿Le diría esto a una persona que quiero?
• ¿Qué necesito yo en este momento?

No se trata de silenciar la culpa de un día para otro, sino de dejar de obedecerla siempre. Cada vez que te eliges sin castigarte, estás volviendo a ti.

Dr. Adam Arévalo'),
('Poner límites sin dejar de amar', 'Un límite no es un muro. Es una puerta cuya llave tienes tú.

Muchas mujeres temen que, al poner un límite, perderán el afecto de los demás. Lo que observo una y otra vez es lo contrario: los vínculos sanos resisten un «no» y, con el tiempo, se vuelven más honestos.

Tres frases que puedes empezar a usar:
• «Ahora no puedo. Te aviso cuando pueda.»
• «Esto no me hace bien; prefiero no hacerlo.»
• «Necesito pensarlo antes de responder.»

No necesitas justificarte. Un límite expresado con serenidad es suficiente.

Empieza por algo pequeño y observa lo que sientes después. Puede ser incomodidad o alivio; ambas son parte natural del aprendizaje.

Dr. Adam Arévalo'),
('Respirar cuando todo pesa', 'Cuando el día se vuelve pesado, la respiración es un recurso que siempre llevas contigo.

Te propongo la respiración 4-7-8:
1. Inhala por la nariz contando hasta 4.
2. Sostén el aire contando hasta 7.
3. Exhala lentamente por la boca contando hasta 8.

Repite el ciclo cuatro veces. Si sientes un ligero mareo, vuelve a tu respiración habitual y descansa.

No busques hacerlo perfecto. El objetivo es concederte un minuto en el que no tienes que resolver nada.

Puedes practicarla al despertar, antes de una conversación difícil o al final del día. Con la práctica, tu cuerpo aprende a encontrar la calma con más facilidad.

Dr. Adam Arévalo'),
('Una carta para ti misma', 'Este ejercicio es sencillo y, a la vez, profundo. Busca un momento de tranquilidad y escribe una carta que comience así:

«Querida [tu nombre]: …»

Escríbete con el respeto y la ternura con que le hablarías a alguien a quien quieres profundamente. Incluye:
• Algo que has logrado y que nadie vio.
• Algo que te ha dolido y que mereces soltar.
• Un compromiso contigo a partir de hoy.

No la corrijas. No tiene que ser perfecta, solo honesta.

Si lo deseas, guárdala en tu Diario y vuelve a leerla dentro de un mes. Notarás cuánto has avanzado.

Dr. Adam Arévalo');
update materiales m set texto = l.texto from _lect l where m.titulo = l.titulo and m.tipo = 'lectura';
update recursos r set texto = l.texto from _lect l where r.titulo = l.titulo and r.tipo = 'mensaje';
drop table _lect;
-- FIN (si copiaste bien, esta es la última línea)

-- 010 (2026-11-28): seguimiento tras cada sesión («Lo que acordamos»), diario privado por defecto,
-- audios visibles solo cuando ella los envía, y plazo de respuesta de «Necesito hablar».
-- Se puede ejecutar más de una vez sin duplicar nada. No cambia la visibilidad de las notas que ya existen.

-- Diario: a partir de ahora una nota nueva es «Solo para mí» salvo que ella elija compartirla
alter table notas alter column compartida set default false;

-- «Necesito hablar»: horario o plazo de respuesta que el Dr. Adam escribe (vacío = no se muestra ninguno)
alter table ajustes add column if not exists plazo_respuesta text default '';

-- Prácticas con duración estimada y un recurso adjunto (audio, PDF, vídeo…)
alter table practicas add column if not exists duracion text default '';
alter table practicas add column if not exists recurso_id uuid references recursos on delete set null;
-- Biblioteca: duración de cada material (p. ej. «8 min»)
alter table materiales add column if not exists duracion text default '';
-- Plantillas de tema: acuerdo y nota modelo
alter table biblioteca add column if not exists acuerdo text default '';
alter table biblioteca add column if not exists nota text default '';

-- Un registro por sesión: alimenta la tarjeta de Inicio y el historial de la Ruta
create table if not exists seguimientos (
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  tipo text not null default 'seguimiento' check (tipo in ('seguimiento','cierre')),
  sesion_id uuid references sesiones on delete set null,
  proxima_id uuid references sesiones on delete set null,
  tema text not null default '',
  acuerdo text not null default '',
  nota text not null default '',
  practica_id uuid references practicas on delete set null,
  recurso_id uuid references recursos on delete set null,
  publicado timestamptz not null default now(),
  creado timestamptz not null default now());
create unique index if not exists seguimientos_una_por_sesion on seguimientos (sesion_id) where sesion_id is not null;
create index if not exists seguimientos_clienta on seguimientos (clienta_id, publicado desc);
alter table seguimientos enable row level security;
drop policy if exists sel on seguimientos; drop policy if exists adm on seguimientos;
create policy sel on seguimientos for select using (clienta_id = auth.uid() or es_admin());
create policy adm on seguimientos for all using (es_admin()) with check (es_admin());

-- Archivos: el Dr. Adam sigue subiendo, copiando y borrando lo que envía, pero los audios
-- que ella graba (carpeta /voz) solo los puede abrir si están en una nota que ella compartió.
drop policy if exists r_sel on storage.objects; drop policy if exists r_adm on storage.objects;
drop policy if exists r_adm_ins on storage.objects; drop policy if exists r_adm_upd on storage.objects; drop policy if exists r_adm_del on storage.objects;
create policy r_sel on storage.objects for select using (bucket_id = 'recursos' and (
  (storage.foldername(objects.name))[1] = auth.uid()::text
  or (es_admin() and ((storage.foldername(objects.name))[2] is distinct from 'voz'
      or exists (select 1 from public.notas n where n.audio = objects.name and n.compartida)))));
create policy r_adm_ins on storage.objects for insert with check (bucket_id = 'recursos' and es_admin());
create policy r_adm_upd on storage.objects for update using (bucket_id = 'recursos' and es_admin()) with check (bucket_id = 'recursos' and es_admin());
create policy r_adm_del on storage.objects for delete using (bucket_id = 'recursos' and es_admin());
-- Ella puede borrar sus propios audios
drop policy if exists r_voz_del on storage.objects;
create policy r_voz_del on storage.objects for delete
  using (bucket_id = 'recursos' and (storage.foldername(objects.name))[1] = auth.uid()::text and (storage.foldername(objects.name))[2] = 'voz');

-- Al registrarse, guarda también el WhatsApp que ella escribió (aunque tenga que confirmar el correo antes)
create or replace function crear_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (id, nombre, email, telefono)
  values (new.id, coalesce(new.raw_user_meta_data->>'nombre',''), new.email,
          nullif(regexp_replace(coalesce(new.raw_user_meta_data->>'telefono',''), '[^0-9]', '', 'g'), ''))
  on conflict (id) do nothing;
  return new;
end $$;

-- Ella no puede escribirse una «respuesta del Dr. Adam» en sus propias notas
create or replace function proteger_respuesta_nota() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then new.respuesta := old.respuesta; new.respuesta_fecha := old.respuesta_fecha; end if;
  return new;
end $$;
drop trigger if exists proteger_respuesta_nota on notas;
create trigger proteger_respuesta_nota before update on notas for each row execute function proteger_respuesta_nota();

-- Eliminar a una persona desde el panel (solo el Dr. Adam; nunca una cuenta de administración).
-- Borra su cuenta y, en cascada, todo lo suyo (perfil, notas, prácticas, sesiones, envíos…).
-- Sus archivos los borra antes la app con la API de Storage.
create or replace function admin_eliminar_persona(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'no permitido'; end if;
  if uid = auth.uid() or exists (select 1 from admins where user_id = uid) then raise exception 'no se puede eliminar una cuenta de administración'; end if;
  delete from auth.users where id = uid;
end $$;
revoke execute on function admin_eliminar_persona(uuid) from anon;

-- Plantillas de inicio (el Dr. Adam puede editarlas o borrarlas en «Biblioteca»)
insert into biblioteca (titulo, descripcion, acuerdo, nota, practicas)
select v.titulo, v.descripcion, v.acuerdo, v.nota, v.practicas::jsonb from (values
('Límites',
 'Un límite no es un muro: es la forma de cuidar lo que te importa sin dejar de cuidarte a ti.',
 'Esta semana vas a decir un «no» pequeño, sin justificarte, y vas a observar qué sientes después.',
 'Te propongo este ejercicio porque en la sesión vimos cuánto te cuesta ponerte en primer lugar. Empezar por algo pequeño te permitirá comprobar que tus vínculos resisten un «no».',
 '[{"tipo":"tarea","titulo":"Un «no» pequeño","duracion":"5 min al día","descripcion":"Elige una situación sencilla en la que normalmente dirías que sí sin pensarlo. Responde con calma: «Ahora no puedo». No des explicaciones. Después, anota en tu diario qué sentiste: incomodidad, alivio o ambas."}]'),
('Ruptura',
 'Después de una ruptura no se trata de olvidar rápido, sino de darle un lugar a lo que sientes.',
 'Cada noche vas a escribir tres líneas sobre lo que sentiste ese día, sin juzgarlo.',
 'Te pido esto porque necesitas un espacio diario donde lo que sientes pueda salir sin que tengas que explicarlo a nadie.',
 '[{"tipo":"tarea","titulo":"Tres líneas antes de dormir","duracion":"5 min","descripcion":"Antes de dormir, escribe tres líneas: qué sentiste hoy, en qué momento lo notaste más y qué necesitabas en ese momento. No lo releas hasta el final de la semana."}]'),
('Culpa',
 'Mucha de la culpa que cargas no nace en ti: la aprendiste. Podemos empezar a distinguirla.',
 'Cada vez que aparezca la culpa, te detienes y te preguntas de quién es esa voz.',
 'Te propongo este ejercicio porque en la sesión apareció una culpa que no te corresponde. Ponerle nombre es el primer paso para dejar de obedecerla.',
 '[{"tipo":"tarea","titulo":"¿De quién es esta voz?","duracion":"3 min","descripcion":"Cuando sientas culpa, anota en una línea qué la provocó y responde: ¿de quién es esta voz?, ¿le diría esto a alguien que quiero?, ¿qué necesito yo ahora?"}]'),
('Autoestima',
 'La forma en que te hablas también se aprende. Vamos a entrenar una mirada más justa hacia ti.',
 'Cada día vas a anotar una cosa que hiciste bien y que nadie vio.',
 'Te propongo este ejercicio porque tiendes a ver con claridad lo que te falta y a pasar por alto lo que ya logras.',
 '[{"tipo":"tarea","titulo":"Lo que nadie vio","duracion":"3 min al día","descripcion":"Al final del día, escribe una cosa que hiciste bien, aunque te parezca pequeña. Léela en voz alta antes de cerrar el diario."}]')
) as v(titulo, descripcion, acuerdo, nota, practicas)
where not exists (select 1 from biblioteca b where b.titulo = v.titulo);
-- FIN (si copiaste bien, esta es la última línea)
