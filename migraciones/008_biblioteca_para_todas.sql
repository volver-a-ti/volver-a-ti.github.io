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
'Si estás leyendo esto, ya tomaste una decisión importante: dedicarte un espacio a ti.

En mi trabajo con mujeres veo algo que se repite: muchas pasan años sosteniendo a todos y, en el camino, dejan de escucharse. Volver a ti no es convertirte en otra persona. Es reencontrarte con quien eres debajo de las exigencias, las prisas y el cuidado constante de los demás.

Este espacio está pensado para eso. Aquí no hay evaluaciones ni fechas límite. Irás encontrando temas que se abren a tu ritmo, prácticas breves para cada día y un diario donde puedes escribir con total libertad. Yo te leo y te acompaño en el proceso.

Te propongo un primer ejercicio para esta noche: antes de dormir, coloca una mano sobre tu pecho y di en voz baja: «Hoy hice lo que pude». Aunque todavía no lo creas del todo. La forma en que te hablas también se aprende.

Bienvenida. Este espacio es tuyo.

Dr. Adam Arévalo'),

('lectura', 'La culpa que no es tuya', 'Amor propio', true, 2,
'Una de las cargas que más escucho en las mujeres que acompaño es la culpa: por descansar, por decir que no, por pensar en sí mismas.

Esa culpa rara vez nace contigo. Suele venir de mensajes aprendidos muy temprano: «una buena mujer siempre está disponible», «primero los demás». Pero cuidarte no es egoísmo. Es la base desde la que puedes cuidar a otros sin vaciarte.

La próxima vez que aparezca, te invito a detenerte y preguntarte:
• ¿De quién es realmente esta voz?
• ¿Le diría esto a una persona que quiero?
• ¿Qué necesito yo en este momento?

No se trata de silenciar la culpa de un día para otro, sino de dejar de obedecerla siempre. Cada vez que te eliges sin castigarte, estás volviendo a ti.

Dr. Adam Arévalo'),

('lectura', 'Poner límites sin dejar de amar', 'Límites', true, 3,
'Un límite no es un muro. Es una puerta cuya llave tienes tú.

Muchas mujeres temen que, al poner un límite, perderán el afecto de los demás. Lo que observo una y otra vez es lo contrario: los vínculos sanos resisten un «no» y, con el tiempo, se vuelven más honestos.

Tres frases que puedes empezar a usar:
• «Ahora no puedo. Te aviso cuando pueda.»
• «Esto no me hace bien; prefiero no hacerlo.»
• «Necesito pensarlo antes de responder.»

No necesitas justificarte. Un límite expresado con serenidad es suficiente.

Empieza por algo pequeño y observa lo que sientes después. Puede ser incomodidad o alivio; ambas son parte natural del aprendizaje.

Dr. Adam Arévalo'),

('lectura', 'Respirar cuando todo pesa', 'Calma', true, 4,
'Cuando el día se vuelve pesado, la respiración es un recurso que siempre llevas contigo.

Te propongo la respiración 4-7-8:
1. Inhala por la nariz contando hasta 4.
2. Sostén el aire contando hasta 7.
3. Exhala lentamente por la boca contando hasta 8.

Repite el ciclo cuatro veces. Si sientes un ligero mareo, vuelve a tu respiración habitual y descansa.

No busques hacerlo perfecto. El objetivo es concederte un minuto en el que no tienes que resolver nada.

Puedes practicarla al despertar, antes de una conversación difícil o al final del día. Con la práctica, tu cuerpo aprende a encontrar la calma con más facilidad.

Dr. Adam Arévalo'),

('lectura', 'Una carta para ti misma', 'Ejercicios', true, 5,
'Este ejercicio es sencillo y, a la vez, profundo. Busca un momento de tranquilidad y escribe una carta que comience así:

«Querida [tu nombre]: …»

Escríbete con el respeto y la ternura con que le hablarías a alguien a quien quieres profundamente. Incluye:
• Algo que has logrado y que nadie vio.
• Algo que te ha dolido y que mereces soltar.
• Un compromiso contigo a partir de hoy.

No la corrijas. No tiene que ser perfecta, solo honesta.

Si lo deseas, guárdala en tu Diario y vuelve a leerla dentro de un mes. Notarás cuánto has avanzado.

Dr. Adam Arévalo')
) as v(tipo, titulo, categoria, publico, orden, texto)
where not exists (select 1 from materiales where titulo = 'Volver a ti empieza aquí');
-- FIN (si copiaste bien, esta es la última línea)
