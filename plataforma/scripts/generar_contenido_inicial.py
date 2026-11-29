#!/usr/bin/env python3
"""Genera migraciones/012_contenido_inicial.sql.

Todo el contenido es PROVISIONAL (borrador de ejemplo): queda marcado como tal en la base de datos y
en la app hasta que el Dr. Adam lo revise o lo sustituya desde el panel. No contiene afirmaciones
médicas ni diagnósticos. Se puede volver a ejecutar sin duplicar (usa identificadores fijos y
`on conflict do nothing`, así que NUNCA pisa lo que ya se haya editado en el panel).

Uso: python3 plataforma/scripts/generar_contenido_inicial.py > migraciones/012_contenido_inicial.sql
"""
import hashlib, json, uuid, datetime

def uid(clave: str) -> str:
    return str(uuid.UUID(hashlib.md5(clave.encode()).hexdigest()))

def lit(v) -> str:
    if v is None: return "null"
    if isinstance(v, bool): return "true" if v else "false"
    if isinstance(v, (int, float)): return str(v)
    if isinstance(v, (list, dict)): return "'" + json.dumps(v, ensure_ascii=False).replace("'", "''") + "'::jsonb"
    return "'" + str(v).replace("'", "''") + "'"

def arr(xs) -> str:
    return "array[" + ",".join(lit(x) for x in xs) + "]::text[]" if xs else "'{}'::text[]"

out = ["-- 012 (2026-11-29): contenido INICIAL PROVISIONAL generado por plataforma/scripts/generar_contenido_inicial.py",
       "-- Todo queda marcado provisional=true hasta que el Dr. Adam lo revise. No pisa ediciones (on conflict do nothing).",
       "begin;"]

# ---------------------------------------------------------------- contenidos
C = []
def contenido(clave, tipo, seccion, categoria, titulo, resumen, minutos, etiquetas, acceso, cuerpo, media=None, orden=0):
    C.append(dict(id=uid("c:" + clave), tipo=tipo, seccion=seccion, categoria=categoria, titulo=titulo, resumen=resumen,
                  duracion_min=minutos, etiquetas=etiquetas, acceso=acceso, cuerpo=cuerpo, media=media, orden=orden))
    return uid("c:" + clave)

# Respira
R46 = contenido("resp-4-6", "respiracion", "respira", "Respiración consciente", "Respiración 4-6 para bajar el ritmo",
    "Inhala en 4 tiempos y exhala en 6. Una exhalación más larga ayuda a muchas personas a sentirse más tranquilas.", 3,
    ["manana", "tarde", "necesito:dejar-de-pensar", "necesito:descansar", "estres"], "gratis",
    {"patron": {"inhala": 4, "sostiene": 0, "exhala": 6, "pausa": 0}, "ciclos": 12,
     "texto": "Siéntate o recuéstate. Afloja la mandíbula y los hombros. Sigue el círculo: crece cuando inhalas y se hace pequeño cuando exhalas. Si en algún momento te mareas, vuelve a respirar a tu ritmo."})
RCUAD = contenido("resp-cuadrada", "respiracion", "respira", "Concentración", "Respiración cuadrada",
    "Cuatro tiempos para inhalar, sostener, exhalar y pausar. Útil antes de algo que te exige atención.", 4,
    ["manana", "concentracion", "necesito:claridad"], "gratis",
    {"patron": {"inhala": 4, "sostiene": 4, "exhala": 4, "pausa": 4}, "ciclos": 8,
     "texto": "Si sostener el aire te incomoda, acorta los tiempos a 3. No se trata de hacerlo perfecto, sino de volver a ti."})
contenido("resp-suspiro", "respiracion", "respira", "Momentos de estrés", "Suspiro largo para soltar",
    "Dos inhalaciones cortas por la nariz y una exhalación larga por la boca. Un minuto para soltar tensión.", 2,
    ["estres", "tarde", "necesito:llorar", "necesito:dejar-de-pensar"], "plus",
    {"patron": {"inhala": 3, "sostiene": 1, "exhala": 7, "pausa": 1}, "ciclos": 6,
     "texto": "Inhala, toma un poquito más de aire, y suelta despacio por la boca como si suspiraras."})
MMANANA = contenido("med-manana", "meditacion", "respira", "Meditación de la mañana", "Intención para empezar el día",
    "Un momento breve para elegir cómo quieres estar contigo hoy.", 5, ["manana", "necesito:conectar", "autoconocimiento"], "gratis",
    {"texto": "Siéntate cómoda. Lleva una mano al pecho.\n\nRespira tres veces, sin prisa.\n\nPregúntate: ¿cómo llego hoy? No lo cambies, solo obsérvalo.\n\nAhora elige una palabra para tu día: calma, paciencia, ternura, firmeza… la que necesites.\n\nRepítela en silencio tres veces. Esa es tu intención. Puedes volver a ella cuando lo necesites.",
     "audio_pendiente": True})
MGRAT = contenido("med-gratitud", "meditacion", "respira", "Gratitud", "Tres cosas que hoy sí estuvieron",
    "Una práctica de cierre del día para mirar también lo que te sostuvo.", 5, ["noche", "gratitud", "necesito:motivacion"], "gratis",
    {"texto": "Antes de dormir, recuerda tres cosas de hoy que agradeces. Pueden ser muy pequeñas: un café caliente, un mensaje, un momento de silencio.\n\nPor cada una, quédate unos segundos con la sensación en el cuerpo.\n\nTermina diciéndote: hoy también hice lo que pude.", "audio_pendiente": True})
contenido("med-cuerpo", "meditacion", "respira", "Relajación corporal", "Volver al cuerpo",
    "Un recorrido lento por el cuerpo para soltar la tensión acumulada.", 12, ["noche", "relajacion", "necesito:descansar", "necesito:momento"], "plus",
    {"texto": "Recuéstate. Lleva la atención a tus pies, luego a las piernas, la cadera, el abdomen, el pecho, los hombros, los brazos, el cuello y la cara. En cada zona, nota sin juzgar y suelta un poco al exhalar.", "audio_pendiente": True})
contenido("med-amor-propio", "meditacion", "respira", "Amor propio", "Hablarte con ternura",
    "Practicar una voz interior más justa contigo.", 10, ["amor-propio", "necesito:escuchada", "necesito:conectar"], "plus",
    {"texto": "Piensa en algo que te esté pesando. Ahora imagina que se lo cuenta una amiga a quien quieres. ¿Qué le dirías? Dítelo a ti, con las mismas palabras.", "audio_pendiente": True})
contenido("med-ruptura", "meditacion", "respira", "Rupturas sentimentales", "Cuando duele soltar",
    "Un espacio para permitir el dolor sin quedarte a vivir en él.", 10, ["ruptura", "necesito:llorar", "necesito:escuchada"], "premium",
    {"texto": "Guion pendiente de grabación por el Dr. Adam.", "audio_pendiente": True})
contenido("med-autohipnosis", "meditacion", "respira", "Autohipnosis de relajación (no clínica)", "Relajación profunda guiada",
    "Una relajación guiada con imágenes. No es un tratamiento clínico.", 15, ["noche", "relajacion"], "premium",
    {"texto": "Audio pendiente de grabación por el Dr. Adam. No escuches audios de relajación profunda mientras conduces.", "audio_pendiente": True})

# Descansa
RELAX = contenido("dormir-relajacion", "audio", "descansa", "Relajación antes de dormir", "Soltar el día",
    "Una guía breve para cerrar el día y preparar el cuerpo para descansar.", 8, ["noche", "necesito:descansar", "sueno"], "gratis",
    {"texto": "Apaga las luces fuertes. Deja el teléfono lejos de la cama.\n\nInhala contando cuatro, exhala contando seis.\n\nRecorre mentalmente lo que hiciste hoy, como quien mira por una ventana, sin detenerte en nada.\n\nDile al día: ya está. Lo que falta, lo verás mañana.", "audio_pendiente": True})
contenido("sonido-lluvia", "sonido", "descansa", "Sonidos ambientales", "Lluvia suave",
    "Sonido continuo de lluvia para acompañar el descanso.", 30, ["noche", "sueno"], "plus",
    {"texto": "Archivo de audio pendiente: debe subirse con licencia de uso comercial.", "audio_pendiente": True})
HIGIENE = contenido("articulo-higiene", "articulo", "descansa", "Educación sobre el sueño", "Higiene del sueño: lo esencial",
    "Hábitos sencillos que suelen ayudar a descansar mejor.", 4, ["sueno", "educacion"], "gratis",
    {"texto": "• Intenta acostarte y levantarte a horas parecidas, también el fin de semana.\n• Reduce pantallas y luz intensa la última hora del día.\n• Evita la cafeína por la tarde si notas que te afecta.\n• Usa la cama para dormir y descansar, no para trabajar.\n• Si no te duermes en un rato largo, levántate, haz algo tranquilo con poca luz y vuelve cuando tengas sueño.\n\nSi tienes dificultades para dormir de forma persistente, ronquidos fuertes, pausas en la respiración o mucho cansancio durante el día, consulta con un profesional de la salud."})
contenido("articulo-madrugada", "articulo", "descansa", "Educación sobre el sueño", "Si te despiertas de madrugada",
    "Qué hacer cuando abres los ojos a las 3 de la mañana y la mente se enciende.", 3, ["sueno", "necesito:dejar-de-pensar"], "gratis",
    {"texto": "No mires la hora: calcular cuánto te queda suele activar más.\nRespira con exhalaciones largas.\nSi aparece una preocupación, anótala en una libreta junto a la cama y dile: mañana te atiendo.\nSi pasa un rato largo, levántate a un lugar con luz tenue y vuelve cuando aparezca el sueño."})

# Nutre (sin información nutricional: solo se añadirá cuando esté verificada)
def receta(clave, cat, titulo, resumen, minutos, porciones, ingredientes, pasos, etiquetas, alergenos, acceso="gratis"):
    return contenido(clave, "receta", "nutre", cat, titulo, resumen, minutos, etiquetas, acceso,
        {"porciones": porciones, "ingredientes": [{"cantidad": c, "nombre": n} for c, n in ingredientes], "pasos": pasos,
         "alergenos": alergenos, "nutricion": None})
AVENA = receta("rec-avena", "Desayunos", "Avena de la noche con fruta", "La preparas antes de dormir y por la mañana ya está lista.", 5, 1,
    [("1/2 taza", "avena en hojuelas"), ("1/2 taza", "leche o bebida vegetal"), ("2 cucharadas", "yogur natural"), ("1", "fruta de temporada"), ("1 cucharadita", "semillas de chía (opcional)"), ("al gusto", "canela")],
    ["Mezcla la avena, la leche, el yogur, la chía y la canela en un frasco.", "Tapa y guarda en la nevera toda la noche.", "Por la mañana, añade la fruta troceada."],
    ["desayuno", "rapida", "economica", "manana", "vegetariana"], ["gluten (según la avena)", "lácteos"])
ENSAL = receta("rec-garbanzos", "Ensaladas", "Ensalada templada de garbanzos", "Saciante, rápida y con lo que suele haber en casa.", 15, 2,
    [("1 bote (400 g)", "garbanzos cocidos"), ("1", "tomate"), ("1/2", "pepino"), ("1/4", "cebolla morada"), ("1 puñado", "hojas verdes"), ("2 cucharadas", "aceite de oliva"), ("1/2", "limón"), ("al gusto", "sal y comino")],
    ["Escurre y enjuaga los garbanzos.", "Saltéalos 3 minutos con una cucharada de aceite y comino.", "Corta las verduras y mezcla todo con el resto del aceite, el limón y la sal."],
    ["almuerzo", "economica", "rapida", "vegetariana", "garbanzos", "tomate", "pepino"], [])
receta("rec-tortilla-verduras", "Cenas", "Tortilla de verduras", "Una cena sencilla para aprovechar las verduras de la semana.", 20, 2,
    [("4", "huevos"), ("1", "calabacín"), ("1/2", "pimiento"), ("1/2", "cebolla"), ("1 cucharada", "aceite de oliva"), ("al gusto", "sal y pimienta")],
    ["Pica las verduras y cocínalas a fuego medio con el aceite hasta que estén tiernas.", "Bate los huevos con sal y pimienta y viértelos sobre las verduras.", "Cocina a fuego bajo, tapado, hasta que cuaje."],
    ["cena", "rapida", "economica", "familiar", "vegetariana", "huevo", "calabacin", "pimiento", "cebolla"], ["huevo"])
receta("rec-lentejas", "Almuerzos", "Sopa de lentejas reconfortante", "Para los días que piden algo caliente. Rinde para varios días.", 40, 4,
    [("1 taza", "lentejas"), ("1", "zanahoria"), ("1", "cebolla"), ("1 diente", "ajo"), ("1", "tomate"), ("1 cucharadita", "pimentón"), ("1 litro", "agua o caldo"), ("1 cucharada", "aceite de oliva")],
    ["Sofríe la cebolla, el ajo y la zanahoria picados.", "Añade el tomate rallado y el pimentón.", "Incorpora las lentejas y el agua; cocina unos 30 minutos hasta que estén tiernas."],
    ["almuerzo", "economica", "familiar", "vegetariana", "lentejas", "zanahoria", "cebolla", "tomate"], [], "plus")
receta("rec-batido-verde", "Batidos", "Batido verde suave", "Plátano, espinaca y avena para una merienda rápida.", 5, 1,
    [("1", "plátano"), ("1 puñado", "espinacas"), ("1 taza", "leche o bebida vegetal"), ("2 cucharadas", "avena")],
    ["Pon todo en la batidora.", "Bate hasta que quede cremoso. Si lo prefieres más frío, añade hielo."],
    ["batido", "merienda", "rapida", "vegetariana", "platano", "espinaca"], ["lácteos (según la bebida)"])
receta("rec-tostada-aguacate", "Desayunos", "Tostada de aguacate y huevo", "Un desayuno sencillo que acompaña toda la mañana.", 10, 1,
    [("1 rebanada", "pan integral"), ("1/2", "aguacate"), ("1", "huevo"), ("al gusto", "sal, limón y semillas")],
    ["Tuesta el pan.", "Machaca el aguacate con limón y sal.", "Cocina el huevo a tu gusto y colócalo encima."],
    ["desayuno", "rapida", "manana", "vegetariana", "aguacate", "huevo", "pan"], ["gluten", "huevo"])
receta("rec-bowl-arroz", "Cenas", "Bowl de arroz con verduras salteadas", "Para usar lo que queda en la nevera. Se adapta a toda la familia.", 25, 2,
    [("1 taza", "arroz cocido"), ("2 tazas", "verduras variadas"), ("1", "proteína a elección (huevo, tofu, pollo)"), ("1 cucharada", "salsa de soja"), ("1 cucharada", "aceite")],
    ["Saltea las verduras a fuego fuerte con el aceite.", "Cocina la proteína elegida.", "Sirve sobre el arroz y aliña con la salsa de soja."],
    ["cena", "familiar", "economica", "arroz", "verduras"], ["soja"], "plus")
receta("rec-yogur-fruta", "Meriendas", "Yogur con fruta y semillas", "Una merienda de dos minutos.", 2, 1,
    [("1", "yogur natural"), ("1/2 taza", "fruta troceada"), ("1 cucharada", "semillas o frutos secos")],
    ["Sirve el yogur, añade la fruta y las semillas."], ["merienda", "rapida", "economica", "yogur", "fruta"], ["lácteos", "frutos secos (opcional)"])

# Muévete
def rutina(clave, cat, titulo, resumen, minutos, nivel, equipamiento, pasos, etiquetas, acceso="gratis", advertencias=None):
    return contenido(clave, "rutina", "muevete", cat, titulo, resumen, minutos, etiquetas + ["nivel:" + nivel], acceso,
        {"nivel": nivel, "equipamiento": equipamiento, "pasos": [{"nombre": n, "segundos": s, "detalle": d} for n, s, d in pasos],
         "advertencias": advertencias or "Muévete dentro de un rango cómodo. Si sientes dolor, mareo o falta de aire, detente. Si estás embarazada, tienes una lesión o una condición de salud, consulta antes con tu profesional de la salud."})
MOV5 = rutina("mov-5", "Movilidad", "Movilidad suave de 5 minutos", "Para despertar el cuerpo sin exigencias.", 5, "principiante", [],
    [("Círculos de hombros", 45, "Hacia atrás, lentos."), ("Giros suaves de cuello", 45, "Medio círculo, de lado a lado."), ("Gato-vaca", 60, "A cuatro apoyos, arquea y redondea la espalda."), ("Círculos de cadera", 45, "De pie, manos en la cintura."), ("Descanso", 15, ""), ("Estiramiento lateral", 60, "Brazo por encima de la cabeza, a cada lado."), ("Respira", 30, "Tres respiraciones profundas.")],
    ["manana", "movilidad", "5min"])
CAMINA = rutina("mov-caminata", "Caminatas", "Caminata consciente de 10 minutos", "Caminar prestando atención a lo que ves, oyes y sientes.", 10, "principiante", [],
    [("Camina a ritmo cómodo", 180, "Nota tus pies al apoyar."), ("Mira a tu alrededor", 180, "Busca cinco cosas que no habías notado."), ("Escucha", 120, "Tres sonidos cercanos, tres lejanos."), ("Baja el ritmo", 120, "Termina con tres respiraciones largas.")],
    ["caminar", "tarde", "10min", "necesito:dejar-de-pensar"])
rutina("mov-fuerza-15", "Fuerza", "Fuerza en casa para empezar", "Ejercicios básicos con el peso del cuerpo.", 15, "principiante", ["silla"],
    [("Sentadilla a la silla", 45, "Siéntate y levántate despacio."), ("Descanso", 20, ""), ("Flexiones en la pared", 45, "Manos a la altura del pecho."), ("Descanso", 20, ""), ("Puente de glúteos", 45, "Tumbada boca arriba."), ("Descanso", 20, ""), ("Remo con mochila", 45, "Inclínate y lleva la mochila hacia la cadera."), ("Descanso", 20, ""), ("Plancha en rodillas", 30, "Abdomen activo, respira.")] * 2,
    ["fuerza", "15min"], "plus")
ESTIR = rutina("mov-estiramientos-noche", "Estiramientos", "Estiramientos antes de dormir", "Suaves, en el suelo o en la cama.", 10, "principiante", [],
    [("Rodillas al pecho", 60, "Abraza tus rodillas y balancéate suave."), ("Torsión tumbada", 60, "Rodillas a un lado, mirada al otro. Cambia."), ("Torsión al otro lado", 60, ""), ("Postura del niño", 90, "Frente apoyada, brazos relajados."), ("Mariposa", 90, "Plantas de los pies juntas."), ("Piernas en la pared", 120, "Respira lento.")],
    ["noche", "estiramientos", "10min", "necesito:descansar"])
rutina("mov-pilates-20", "Pilates", "Pilates básico de 20 minutos", "Control, respiración y centro.", 20, "intermedio", ["esterilla"],
    [("Respiración lateral", 60, ""), ("Hundred modificado", 60, ""), ("Puente articulado", 90, ""), ("Descanso", 30, ""), ("Toque de talones", 90, ""), ("Cisne bajo", 60, ""), ("Descanso", 30, ""), ("Plancha lateral en rodilla", 90, "")] * 2,
    ["pilates", "20min"], "plus")
rutina("mov-fuerza-30", "Fuerza", "Fuerza completa de 30 minutos", "Para cuando ya tienes una base.", 30, "intermedio", ["mancuernas o botellas de agua"],
    [("Calentamiento", 180, "Movilidad general."), ("Sentadilla con peso", 60, ""), ("Remo con peso", 60, ""), ("Zancada atrás", 60, ""), ("Press de hombros", 60, ""), ("Descanso", 60, "")] * 4,
    ["fuerza", "30min"], "premium")

# Mi interior y biblioteca
contenido("int-nombrar", "articulo", "interior", "Gestión emocional", "Ponerle nombre a lo que sientes",
    "Nombrar una emoción con precisión es un primer paso para entenderla.", 4, ["educacion", "necesito:claridad"], "gratis",
    {"texto": "«Estoy mal» puede significar muchas cosas: cansada, triste, frustrada, sola, decepcionada, sobrepasada.\n\nCuando eliges la palabra más precisa, tu mente entiende mejor qué necesitas. Prueba hoy: cuando notes una emoción, busca dos o tres palabras posibles y quédate con la que más encaje."})
contenido("int-preguntas", "reflexion", "interior", "Autoconocimiento", "Preguntas para conocerte",
    "Diez preguntas para escribir sin prisa.", 10, ["necesito:conectar", "necesito:momento", "autoconocimiento"], "gratis",
    {"texto": "1. ¿Qué me hace sentir yo misma?\n2. ¿Qué he dejado de hacer que antes disfrutaba?\n3. ¿A quién le digo que sí cuando quiero decir que no?\n4. ¿Qué necesito y no me permito pedir?\n5. ¿Qué parte de mí he escondido?\n6. ¿Qué me da paz?\n7. ¿Qué me cuesta perdonarme?\n8. ¿Qué me diría la niña que fui?\n9. ¿Qué quiero que tenga sentido en mi vida?\n10. ¿Qué pequeño paso puedo dar hoy?"})
contenido("int-llorar", "reflexion", "interior", "Gestión emocional", "Permiso para llorar",
    "Llorar no es debilidad: es una forma de soltar.", 3, ["necesito:llorar", "necesito:escuchada"], "gratis",
    {"texto": "Si necesitas llorar, busca un lugar donde puedas hacerlo tranquila. No tienes que explicarte nada. Cuando pase, bebe agua, respira despacio y, si te ayuda, escribe en tu diario qué se movió en ti."})
contenido("bib-apego", "articulo", "biblioteca", "Apego", "Qué es el apego y por qué importa",
    "Una introducción a cómo aprendimos a vincularnos.", 6, ["relaciones", "apego"], "plus",
    {"texto": "Contenido pendiente del Dr. Adam Arévalo."})
contenido("bib-podcast", "podcast", "biblioteca", "Podcast Hablemos de lo Humano", "Hablemos de lo Humano · Episodio de ejemplo",
    "Espacio reservado para los episodios del podcast.", 30, ["podcast"], "gratis",
    {"texto": "Episodio pendiente de publicar."})

for c in C:
    out.append("insert into contenidos (id, tipo, seccion, categoria, titulo, resumen, duracion_min, etiquetas, acceso, provisional, publicado, orden) values ("
               + ", ".join([lit(c["id"]), lit(c["tipo"]), lit(c["seccion"]), lit(c["categoria"]), lit(c["titulo"]), lit(c["resumen"]),
                            lit(c["duracion_min"]), arr(c["etiquetas"]), lit(c["acceso"]), "true", "true", lit(c["orden"])]) + ") on conflict (id) do nothing;")
    out.append(f"insert into contenido_detalle (contenido_id, media, cuerpo) values ({lit(c['id'])}, {lit(c['media'])}, {lit(c['cuerpo'])}) on conflict do nothing;")

# ---------------------------------------------------------------- retos
def b_texto(t, x): return {"tipo": "texto", "titulo": t, "texto": x}
def b_refl(i, p): return {"tipo": "reflexion", "id": i, "pregunta": p}
def b_check(i, items): return {"tipo": "checklist", "id": i, "items": items}
def b_cont(cid, t): return {"tipo": "contenido", "contenido_id": cid, "titulo": t}
def b_preg(i, p, ops): return {"tipo": "pregunta", "id": i, "pregunta": p, "opciones": ops}

ELIGIENDOTE = [
 # (titulo, actividad, educativo, reflexion, checklist, contenido opcional)
 ("Un punto de partida", "Escribe en tres líneas cómo llegas hoy a este reto: cómo está tu cuerpo, tu ánimo y tu energía.",
  "Volver a ti no significa convertirte en otra mujer. Significa reencontrarte con la mujer que has dejado de escuchar. Estos 28 días no son una carrera: son un camino de regreso.",
  "¿En qué momento sientes que dejaste de escucharte?", ["Beber un vaso de agua al despertar", "Tres respiraciones lentas", "Escribir mis tres líneas"], (R46, "Respiración 4-6")),
 ("Cómo te hablas", "Durante el día, anota dos frases que te digas a ti misma cuando algo sale mal.",
  "La voz interior se aprende. Muchas veces repetimos con nosotras lo que escuchamos de otros. Observarla sin pelearte con ella es el primer paso para cambiarla.",
  "Si una amiga se hablara como tú te hablas, ¿qué le dirías?", ["Anotar dos frases", "Reescribir una con más ternura"], None),
 ("Ponerle nombre a lo que sientes", "Tres veces hoy, detente y nombra con precisión la emoción que sientes.",
  "Nombrar la emoción con precisión ayuda a comprender qué necesitas. No es lo mismo cansada que triste, ni frustrada que decepcionada.",
  "¿Qué emoción apareció más hoy y qué crees que te estaba pidiendo?", ["Registro de la mañana", "Registro de la tarde", "Registro de la noche"], None),
 ("Tus hábitos de hoy, sin juicio", "Haz una lista de lo que haces en un día normal, desde que te levantas hasta que te acuestas.",
  "No podemos cuidar lo que no vemos. Esta lista no es para juzgarte: es un mapa para saber desde dónde partes.",
  "¿Qué hábito te sostiene y cuál te aleja de ti?", ["Escribir mi día típico", "Marcar lo que me cuida", "Marcar lo que me desgasta"], None),
 ("Lo que te da y lo que te quita energía", "Divide una hoja en dos columnas: lo que me recarga y lo que me drena.",
  "La energía no solo depende del descanso. También de las personas, los lugares, los pensamientos y las tareas que eliges o aceptas.",
  "¿Qué pequeño cambio podrías hacer esta semana para proteger tu energía?", ["Hacer mis dos columnas", "Elegir un cambio pequeño"], None),
 ("Tu intención", "Escribe una intención para estos 28 días en una sola frase, en presente.",
  "Una intención no es una meta que se cumple o se fracasa: es una dirección. Te recuerda hacia dónde quieres volver cuando te pierdas.",
  "¿Cómo quieres sentirte contigo al terminar este reto?", ["Escribir mi intención", "Leerla en voz alta"], (MMANANA, "Intención para empezar el día")),
 ("Pausa de integración", "Hoy no hay tarea nueva. Relee lo que escribiste esta semana.",
  "Integrar también es avanzar. El descanso forma parte del proceso, no es una interrupción.",
  "¿Qué descubriste de ti esta primera semana?", ["Releer mis respuestas", "Un momento solo para mí"], None),
 ("Escuchar tu hambre", "En una comida de hoy, antes de empezar, pregúntate del 1 al 5 cuánta hambre tienes. Y al terminar, cómo te sientes.",
  "Comer con atención no es comer menos ni comer perfecto. Es volver a escuchar las señales de tu cuerpo, sin culpa.",
  "¿Qué notaste al comer con más atención?", ["Pausa antes de comer", "Comer sin pantalla una vez"], None),
 ("Agua como gesto de cuidado", "Deja un vaso o botella a la vista y registra tu hidratación hoy.",
  "Beber agua es un gesto pequeño de cuidado que puedes repetir muchas veces al día. Cada vaso es un recordatorio: me estoy cuidando.",
  "¿Qué te ayuda a acordarte de cuidarte durante el día?", ["Registrar mi hidratación", "Llevar agua conmigo"], None),
 ("Moverte por gusto", "Camina 10 minutos o haz una rutina breve, eligiendo algo que disfrutes.",
  "El movimiento no tiene que ser un castigo ni una compensación. Puede ser una forma de habitar tu cuerpo con gusto.",
  "¿Qué forma de moverte te hace sentir bien?", ["Moverme 10 minutos"], (CAMINA, "Caminata consciente de 10 minutos")),
 ("Un desayuno que te cuide", "Prepara un desayuno sencillo y siéntate a tomarlo sin prisa.",
  "Empezar el día con un gesto de cuidado cambia el tono de la mañana. No tiene que ser elaborado: tiene que ser para ti.",
  "¿Cómo cambió tu mañana al darte este tiempo?", ["Preparar mi desayuno", "Comer sentada y sin prisa"], (AVENA, "Avena de la noche con fruta")),
 ("Tu ritual para dormir", "Elige tres gestos para tu última media hora del día y practícalos hoy.",
  "El cuerpo agradece las señales repetidas. Un ritual nocturno le dice: ya podemos bajar el ritmo.",
  "¿Qué te cuesta soltar al final del día?", ["Pantallas fuera 30 minutos antes", "Mi ritual de tres gestos"], (RELAX, "Soltar el día")),
 ("Respirar para bajar el ritmo", "Practica la respiración 4-6 dos veces hoy: una por la mañana y otra en un momento tenso.",
  "Cuando exhalas más largo de lo que inhalas, muchas personas sienten que el cuerpo se calma. Es una herramienta que siempre llevas contigo.",
  "¿En qué momento del día te ayudó más respirar?", ["Respiración por la mañana", "Respiración en un momento tenso"], (R46, "Respiración 4-6")),
 ("Pausa de integración", "Revisa cómo trataste a tu cuerpo esta semana.",
  "Cuidar el cuerpo no es controlarlo. Es escucharlo, darle lo que necesita y agradecerle lo que hace por ti.",
  "¿Qué gesto de cuidado quieres conservar?", ["Releer la semana", "Elegir un gesto para seguir"], None),
 ("Lo que está en tus manos", "Escribe lo que te preocupa y sepáralo en dos: lo que depende de mí y lo que no.",
  "Gran parte del estrés viene de intentar controlar lo que no depende de nosotras. Distinguirlo libera energía para lo que sí.",
  "¿Qué podrías soltar esta semana?", ["Hacer mis dos listas", "Elegir una acción concreta"], None),
 ("Pausas que te devuelven", "Programa tres pausas de 2 minutos en tu día y cúmplelas.",
  "Descansar no es perder el tiempo. Las pausas breves te ayudan a volver a ti antes de que el cansancio decida por ti.",
  "¿Cómo te sentiste después de cada pausa?", ["Pausa 1", "Pausa 2", "Pausa 3"], None),
 ("El sí y el no", "Identifica una situación en la que dijiste que sí queriendo decir que no.",
  "Poner un límite no es rechazar a alguien: es cuidar lo que eres. Un no a otros puede ser un sí a ti.",
  "¿Qué temes que pase si dices que no?", ["Identificar la situación", "Escribir cómo me gustaría responder"], None),
 ("Relaciones que te nutren", "Escribe los nombres de tres personas con quienes te sientes tú misma y escribe a una de ellas.",
  "Las relaciones influyen en cómo nos sentimos. Cultivar las que nos nutren es también una forma de autocuidado.",
  "¿Con quién puedes ser tú sin esfuerzo?", ["Mis tres personas", "Enviar un mensaje"], None),
 ("Ordenar tu semana", "Planifica la próxima semana incluyendo, primero, un tiempo solo para ti.",
  "Si tu tiempo personal no tiene lugar en la agenda, siempre lo ocupará otra cosa. Ponerlo primero es elegirte.",
  "¿Qué es lo primero que se sacrifica cuando estás ocupada?", ["Planificar mi semana", "Reservar mi tiempo personal"], None),
 ("Pedir ayuda", "Pide ayuda con algo concreto, por pequeño que sea.",
  "Pedir ayuda no te hace menos capaz. Sostenerlo todo sola tiene un coste, y no tienes que pagarlo siempre.",
  "¿Qué te cuesta pedir y por qué?", ["Pedir ayuda una vez"], None),
 ("Pausa de integración", "Revisa lo que aprendiste esta semana sobre tu equilibrio.",
  "El equilibrio no es un estado fijo. Es la capacidad de darte cuenta cuando te alejas y volver.",
  "¿Qué te ayuda a volver a tu centro?", ["Releer la semana", "Un momento solo para mí"], None),
 ("Lo que valoras de ti", "Escribe diez cualidades tuyas. Si te cuesta, pregunta a alguien que te quiere.",
  "La autoestima no es creerte perfecta: es tratarte con respeto y reconocer tu valor también en tus días difíciles.",
  "¿Qué cualidad tuya te cuesta reconocer?", ["Escribir mis diez cualidades"], None),
 ("Más allá de tus roles", "Escribe todos tus roles (madre, hija, pareja, profesional…) y luego: ¿quién soy yo sin ellos?",
  "Somos mucho más que lo que hacemos por otros. Reconocer tu identidad propia te devuelve un lugar en tu propia vida.",
  "¿Qué partes de ti no aparecen en ninguno de tus roles?", ["Escribir mis roles", "Responder quién soy yo"], None),
 ("Lo que quieres que tenga sentido", "Imagina tu vida dentro de un año, sintiéndote en paz contigo. Descríbela.",
  "El propósito no tiene que ser grande ni definitivo. Puede ser simplemente aquello que quieres que tenga sentido en tus días.",
  "¿Qué quieres que esté más presente en tu vida?", ["Escribir mi visión"], None),
 ("Hábitos que te sostienen", "Elige dos hábitos de este reto que quieras mantener y actívalos en tu seguimiento.",
  "Los hábitos sostenibles son pequeños, concretos y amables. Si un día no lo haces, no pasa nada: retomas al día siguiente.",
  "¿Qué hará más fácil sostener estos hábitos?", ["Elegir mis dos hábitos", "Activarlos en Mi espacio"], None),
 ("Carta a la mujer que eres hoy", "Escribe una carta a la mujer que eres hoy, desde la que empezó este reto.",
  "Mirar el camino recorrido te permite reconocer lo que has hecho por ti, aunque no siempre haya sido fácil.",
  "¿Qué le agradeces a la mujer que eres hoy?", ["Escribir mi carta"], None),
 ("Tu plan para seguir eligiéndote", "Escribe tres compromisos contigo para los próximos 30 días.",
  "Elegirte no termina con el reto. Es una decisión que puedes renovar cada mañana.",
  "¿Qué vas a hacer cuando te sientas lejos de ti?", ["Escribir mis tres compromisos"], None),
 ("Elegirte cada día", "Relee tu primer día y tu intención. Celebra el camino.",
  "Llegaste. No importa si hiciste todos los días o si hubo pausas: volviste una y otra vez. Eso es elegirte.",
  "¿Qué es lo más importante que te llevas de estos 28 días?", ["Releer mi primer día", "Celebrarme"], (MGRAT, "Tres cosas que hoy sí estuvieron")),
]

DORMIR = [
 ("Mirar tu descanso", "Anota a qué hora te acostaste y te levantaste, y cómo descansaste del 1 al 5.", "Antes de cambiar algo, conviene observarlo. Registrar tu descanso unos días te ayuda a ver patrones.", "¿Qué suele quitarte el sueño?", ["Registrar mi noche"], (HIGIENE, "Higiene del sueño: lo esencial")),
 ("Una hora parecida", "Elige una hora para acostarte que puedas mantener esta semana.", "La regularidad de horarios suele ayudar al cuerpo a anticipar el descanso.", "¿Qué hora es realista para ti?", ["Elegir mi hora", "Activar recordatorio"], None),
 ("Pantallas fuera", "Deja el teléfono fuera del dormitorio o lejos de la cama esta noche.", "La luz intensa y los estímulos de la pantalla mantienen la mente activa cuando quiere descansar.", "¿Qué hiciste en lugar de mirar el teléfono?", ["Teléfono lejos de la cama"], None),
 ("Soltar el día", "Escucha la relajación «Soltar el día» antes de dormir.", "Un ritual de cierre ayuda a separar el día de la noche.", "¿Qué pensamiento te acompañó al acostarte?", ["Practicar la relajación"], (RELAX, "Soltar el día")),
 ("La libreta de la mesilla", "Escribe antes de dormir lo que te preocupa para mañana.", "Pasar las preocupaciones al papel puede ayudar a que la mente deje de repasarlas.", "¿Cómo te sentiste al escribirlo?", ["Escribir mis pendientes"], None),
 ("Estirar y respirar", "Haz los estiramientos antes de dormir.", "El cuerpo también acumula el día. Soltarlo con movimiento suave prepara el descanso.", "¿Dónde notas más tensión?", ["Estiramientos"], (ESTIR, "Estiramientos antes de dormir")),
 ("Tu rutina", "Escribe tu rutina nocturna ideal con lo que te funcionó esta semana.", "No hay una rutina perfecta: hay la que te funciona a ti.", "¿Qué vas a mantener?", ["Escribir mi rutina"], None),
]

def dias_reto(lista, sem_titulos=None):
    dias = []
    for n, (titulo, act, edu, refl, check, cont) in enumerate(lista, start=1):
        bloques = [b_texto("Actividad principal", act), b_texto("Para entender", edu)]
        if cont: bloques.append(b_cont(cont[0], cont[1]))
        bloques.append(b_refl("reflexion", refl))
        bloques.append(b_preg("animo", "¿Cómo te sentiste hoy con esta práctica?", ["Con calma", "Con resistencia", "Con emoción", "Con cansancio", "Con orgullo"]))
        bloques.append(b_check("habitos", check))
        dias.append((n, titulo, bloques))
    return dias

def dias_placeholder(n_dias):
    return [(n, f"Día {n}", [b_texto("Contenido pendiente", "Este día está pendiente de contenido oficial del Dr. Adam Arévalo. Mientras tanto, dedica unos minutos a escribir cómo estás hoy."),
                             b_refl("reflexion", "¿Qué necesitas hoy para cuidarte?"),
                             b_check("habitos", ["Beber agua", "Un momento solo para mí"])]) for n in range(1, n_dias + 1)]

RETOS = [
 # slug, titulo, subtitulo, descripcion, dias, acceso, precio, incluido, destacado, semanas, dias
 ("eligiendote", "Eligiéndote", "28 días", "Un reto para priorizarte, fortalecer tu bienestar y volver a tu centro. Cuatro semanas: reconectar contigo, cuidar tu cuerpo, recuperar tu equilibrio y elegirte conscientemente.", 28, "plus", None, None, True,
  [{"n": 1, "titulo": "Reconectar conmigo", "descripcion": "Autoconocimiento, reconocimiento emocional, hábitos actuales e intenciones."},
   {"n": 2, "titulo": "Cuidar mi cuerpo", "descripcion": "Nutrición consciente, movimiento, hidratación y descanso."},
   {"n": 3, "titulo": "Recuperar mi equilibrio", "descripcion": "Gestión del estrés, relaciones, límites y organización personal."},
   {"n": 4, "titulo": "Elegirme conscientemente", "descripcion": "Autoestima, identidad, propósito y hábitos sostenibles."}], dias_reto(ELIGIENDOTE)),
 ("dormir-mejor", "7 días para dormir mejor", "7 días", "Pequeños cambios para preparar tu cuerpo y tu mente para el descanso.", 7, "gratis", None, None, False, [], dias_reto(DORMIR)),
 ("amor-propio", "21 días de amor propio", "21 días", "Aprender a tratarte con la misma ternura que das a otros.", 21, "plus", None, None, False, [], None),
 ("reconectar", "14 días para reconectar contigo", "14 días", "Volver a escucharte en medio del ruido.", 14, "plus", None, None, False, [], None),
 ("movimiento-consciente", "30 días de movimiento consciente", "30 días", "Moverte por gusto, no por castigo.", 30, "plus", None, None, False, [], None),
 ("desconexion-digital", "7 días de desconexión digital", "7 días", "Recuperar tu atención y tu tiempo frente a las pantallas.", 7, "gratis", None, None, False, [], None),
 ("alimentacion-consciente", "21 días de alimentación consciente", "21 días", "Comer escuchando a tu cuerpo, sin culpa ni restricciones extremas.", 21, "plus", None, None, False, [], None),
 ("organizacion-emocional", "14 días de organización emocional", "14 días", "Ordenar lo que sientes para entender lo que necesitas.", 14, "plus", None, None, False, [], None),
 ("escritura-reflexion", "30 días de escritura terapéutica y reflexión", "30 días", "Escribir para comprenderte. No sustituye un proceso terapéutico.", 30, "premium", None, None, False, [], None),
 ("autoestima", "21 días para reconstruir tu autoestima", "21 días", "Una mirada más justa hacia ti.", 21, "premium", None, None, False, [], None),
 ("limites", "7 días aprendiendo a establecer límites", "7 días", "Decir que no sin culpa, y que sí con libertad.", 7, "plus", None, None, False, [], None),
 ("transformar-habitos", "90 días para transformar tus hábitos", "90 días", "Un programa largo para construir hábitos que te sostengan.", 90, "pago", 4900, "premium", False, [], None),
 ("despues-ruptura", "14 días después de una ruptura", "14 días", "Acompañarte mientras sueltas y te reencuentras.", 14, "pago", 2900, "premium", False, [], None),
 ("tiempo-personal", "7 días para recuperar tu tiempo personal", "7 días", "Hacer espacio para ti en tu propia agenda.", 7, "gratis", None, None, False, [], None),
 ("bienestar-integral", "30 días de bienestar integral", "30 días", "Cuerpo, mente y emociones, día a día.", 30, "premium", None, None, False, [], None),
]

for orden, (slug, titulo, sub, desc, ndias, acceso, precio, incluido, destacado, semanas, dias) in enumerate(RETOS):
    rid = uid("r:" + slug)
    out.append("insert into retos (id, slug, titulo, subtitulo, descripcion, duracion_dias, semanas, modalidad, acceso, precio_cents, incluido_en, destacado, certificado, comunidad, provisional, publicado, orden) values ("
               + ", ".join([lit(rid), lit(slug), lit(titulo), lit(sub), lit(desc), lit(ndias), lit(semanas), lit("ambas"), lit(acceso), lit(precio), lit(incluido), lit(destacado), "true", "true", "true", "true", lit(orden)])
               + ") on conflict (slug) do nothing;")
    for n, t, bloques in (dias or dias_placeholder(ndias)):
        out.append(f"insert into reto_dias (reto_id, dia, titulo, bloques) select id, {n}, {lit(t)}, {lit(bloques)} from retos where slug = {lit(slug)} on conflict (reto_id, dia) do nothing;")

# ---------------------------------------------------------------- mensajes del día (provisionales)
MENSAJES = [
 "Hoy no tienes que hacerlo todo. Elige una sola cosa que te cuide y hazla con presencia.",
 "Escucharte no es egoísmo. Es la base para estar bien con los demás.",
 "Tu valor no depende de lo productiva que hayas sido hoy.",
 "Volver a ti empieza por una pregunta sencilla: ¿qué necesito ahora?",
 "Si hoy te cuesta, no estás fallando. Estás siendo humana.",
 "Elegirte también es descansar sin pedir permiso.",
 "Lo que te dices a ti misma se convierte en el lugar donde vives. Que sea un lugar amable.",
]
# Desde el día anterior a la instalación (zonas horarias por detrás de UTC) y una semana en adelante
for i, m in enumerate(MENSAJES + MENSAJES[:1]):
    out.append(f"insert into mensajes_dia (fecha, texto, provisional) values (current_date + {i - 1}, {lit(m)}, true) on conflict (fecha) do nothing;")

out.append("commit;")
out.append("-- FIN")
print("\n".join(out))
