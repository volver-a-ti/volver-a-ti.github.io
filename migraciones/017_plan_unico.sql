-- Volver a Ti · 017: un solo plan de pago (Plus) con todo incluido.
-- Premium deja de ofrecerse y todo lo que era Premium queda incluido en Plus.
-- No borra nada: el plan Premium se desactiva y el nivel «premium» se trata igual que «plus»
-- (lo siguen teniendo administración, equipo y clientas 1:1 activas, con el mismo acceso).

-- Plus y Premium dan el mismo acceso: todo el contenido de pago
create or replace function rango_nivel(n text) returns int language sql immutable as $$
  select case when n in ('plus', 'premium') then 1 else 0 end $$;

update planes set activo = false where id = 'premium';
update planes set
  descripcion = 'Toda la experiencia de Volver a Ti, sin límites.',
  beneficios = array[
    'Todos los retos, incluido Eligiéndote completo',
    'Todas las meditaciones, audios y recetas',
    'Rutinas de ejercicio y programas especializados',
    'Encuentro en vivo mensual con el Dr. Adam',
    'Personalización de tu plan y tus hábitos'
  ]
where id = 'plus';
