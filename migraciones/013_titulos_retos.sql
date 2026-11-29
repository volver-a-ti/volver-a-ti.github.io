-- 013 (2026-11-29): títulos de los días de un reto, visibles para todas (solo el título, nunca el contenido).
-- Sirve para que la portada de un reto muestre el viaje completo aunque aún no se tenga acceso.
-- Solo AÑADE una función. Se puede ejecutar más de una vez.
create or replace function titulos_reto(rid uuid) returns table (dia int, titulo text)
language sql stable security definer set search_path = public as $$
  select d.dia, d.titulo from reto_dias d join retos r on r.id = d.reto_id
  where d.reto_id = rid and r.publicado order by d.dia;
$$;
grant execute on function titulos_reto(uuid) to anon, authenticated;
