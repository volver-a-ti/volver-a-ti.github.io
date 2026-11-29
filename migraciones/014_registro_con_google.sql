-- 014 (2026-11-29): solo hace falta al activar «Continuar con Google» (o Apple).
-- Las cuentas creadas con Google/Apple son de la app general (origen 'app'), no solicitudes del acompañamiento 1:1.
-- No borra ni cambia datos. Se puede ejecutar más de una vez.
create or replace function crear_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (id, nombre, email, telefono, origen)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'nombre', new.raw_user_meta_data->>'given_name', split_part(coalesce(new.raw_user_meta_data->>'full_name', ''), ' ', 1), ''),
          new.email,
          nullif(regexp_replace(coalesce(new.raw_user_meta_data->>'telefono',''), '[^0-9]', '', 'g'), ''),
          case when new.raw_user_meta_data->>'origen' = 'app' or coalesce(new.raw_app_meta_data->>'provider', 'email') <> 'email' then 'app' else 'acompanamiento' end)
  on conflict (id) do nothing;
  return new;
end $$;
