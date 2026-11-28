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
