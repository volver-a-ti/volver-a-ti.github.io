# Volver a Ti · Plataforma · Arquitectura y Fase 1

Documento vivo. Fecha: 29-11-2026.

## 1. Lo que ya existía (inspección)

El repositorio `volver-a-ti/volver-a-ti.github.io` es una **app en producción** de acompañamiento 1:1 entre el Dr. Adam y sus clientas:

- `index.html`: una sola página en JavaScript sin framework, publicada en GitHub Pages. Tiene vista de clienta y panel del Dr. Adam.
- Supabase (Postgres + Auth + Storage + Edge Function `avisos` para notificaciones push), con reglas RLS en `esquema.sql` y migraciones `001`–`010`.
- Funciones: Mi ruta (temas), sesiones, recursos, prácticas, diario compartible, «Necesito hablar», seguimientos tras sesión, biblioteca, notificaciones y PIN.
- Pruebas propias: `pruebas/privacidad.sh` (RLS en un Postgres temporal) y `pruebas/recorrido.mjs`.

**Decisión:** no reconstruir ni mover la app 1:1. Ya cubre la sección 17 del encargo («Mi proceso Volver a Ti») y tiene clientas y datos reales. La plataforma nueva se construye **al lado**, en `plataforma/`, sobre **el mismo proyecto Supabase y las mismas cuentas**.

## 2. Qué se reutiliza

| Existente | Uso en la plataforma |
|---|---|
| `auth.users` + `perfiles` + trigger `crear_perfil` | Cuenta única. Se añade `perfiles.origen` (`acompanamiento` / `app`). |
| `admins` + `es_admin()` | Control total del panel. Se añade `equipo` con roles editora, moderadora y soporte. |
| `ajustes.whatsapp` | Botón «Quiero información» del acompañamiento. |
| Estado `activa` de una clienta 1:1 | Le da Premium automáticamente (ajustable en el panel). |
| App 1:1 completa | Enlazada desde Mi espacio › Mi proceso. Se entra con la misma contraseña. |
| Iconos, paleta vino/negro/marrón y tipografías (Cormorant + Montserrat) | Misma identidad, ampliada con marfil, beige y dorado. |

**Único cambio en la app 1:1** (`index.html`, una línea): el panel filtra las cuentas con `origen = 'app'`. Así, las mujeres que se registren en la app general no aparecen como «solicitudes pendientes» de acompañamiento. La línea funciona tanto antes como después de ejecutar la migración 011.

## 3. Arquitectura

```
Navegador / PWA instalable (Next.js 16, React 19, TypeScript)
  ├─ Server Components: leen con la sesión de la usuaria → RLS decide qué ve
  ├─ Client Components: escrituras directas a Supabase (RLS valida)
  ├─ proxy.ts: refresco de sesión y protección de rutas
  └─ /api (servidor):
       ├─ stripe/checkout · stripe/portal  (con la sesión de la usuaria)
       ├─ stripe/webhook  (firma verificada → service_role → suscripciones/compras)
       └─ cuenta/exportar · cuenta/eliminar
Supabase (el mismo proyecto)
  ├─ Postgres + RLS (toda la seguridad de datos vive aquí)
  ├─ Auth (correo + contraseña, confirmación, recuperación)
  └─ Storage: bucket privado «contenido» (audio/vídeo/PDF con URL firmada) y bucket público «portadas»
Stripe (web) · Apple/Google In-App Purchase: el modelo `suscripciones.proveedor` ya lo contempla (Fase 3)
```

**Por qué así:**
- Todo el control de acceso está en Postgres (RLS + `nivel_acceso()` + `puede_ver_reto()`), así que las futuras apps nativas con Expo reutilizan la misma API sin duplicar reglas.
- Lo íntimo no lo puede leer ni el administrador: es una garantía de la base de datos, no de la interfaz.
- Sin dependencias de UI de terceros: CSS propio con variables, modo claro y oscuro.

**Internacionalización:** `lang="es"`, fechas con `Intl` y textos de contenido en la base de datos. Pendiente para Fase 3: extraer los textos de la interfaz a catálogos y añadir `idioma` a `contenidos` y `retos`.

## 4. Esquema (migraciones 011 y 012)

`011_plataforma.sql` es **solo aditiva**: no borra ni modifica datos y se puede ejecutar más de una vez (verificado).

| Tabla | Para qué | Quién la lee |
|---|---|---|
| `perfil_bienestar` | Respuestas de bienvenida, plan inicial, consentimientos | Solo ella |
| `planes`, `suscripciones`, `compras`, `accesos_manuales`, `stripe_eventos` | Modelo comercial | Ella ve lo suyo; las escribe el webhook o el admin |
| `contenidos` (ficha) + `contenido_detalle` (cuerpo y archivo) | Descansa, Respira, Nutre, Muévete, Mi interior, Biblioteca | Ficha: con sesión. Detalle: según su nivel |
| `retos`, `reto_dias` (bloques), `ediciones` | Motor de retos ilimitados | Ficha pública; los días según acceso (el día 1 como muestra) |
| `inscripciones`, `progreso_dias` | Participación y respuestas | Solo ella |
| `habitos`, `habito_registros` | Hábitos e hidratación | Solo ella |
| `checkins`, `diario`, `sueno` | Mi interior y descanso | Solo ella (ni el admin) |
| `favoritos`, `historial` | Biblioteca personal | Solo ella |
| `mensajes_dia` | Mensaje diario del Dr. Adam | Con sesión; los edita el equipo |
| `eventos` | Analítica propia sin datos sensibles; se borra a los 13 meses | Solo agregados vía `metricas_resumen()` |
| `auditoria` | Cada cambio del equipo (por trigger) | Solo admin, no editable |
| `equipo`, `ajustes_app` | Roles y ajustes (crisis, aviso médico, Premium para 1:1) | Admin |

`012_contenido_inicial.sql` se genera con `scripts/generar_contenido_inicial.py` e incluye:
- los 15 retos;
- **Eligiéndote completo** (28 días en 4 semanas, cada día con actividad, contenido educativo, reflexión, pregunta y checklist);
- 7 días para dormir mejor completo;
- ~30 contenidos de ejemplo y 8 mensajes.

**Todo va marcado `provisional`** y se ve así en la app. Los retos restantes tienen sus días creados con un bloque «contenido pendiente», listos para editarse en el panel.

## 5. Riesgos técnicos y de privacidad

| Riesgo | Mitigación actual | Pendiente |
|---|---|---|
| Datos emocionales y de salud muy sensibles | RLS estricta probada (45 comprobaciones); el admin no puede leerlos; analítica sin contenido | Revisión legal (RGPD art. 9, leyes locales de LATAM, HIPAA no aplica salvo acuerdos con proveedores); valorar cifrado de columna con clave por usuaria para el diario |
| Afirmar cumplimiento normativo | Textos legales marcados como **borrador** | Asesoría legal por país antes de lanzar |
| Situaciones de crisis | Detección local (en el dispositivo) de señales en diario y retos → tarjeta de apoyo; líneas configurables | **Validar frases y textos con profesionales de salud mental**; cargar teléfonos verificados por país |
| Acceso de pago concedido sin pago | Solo el webhook con firma verificada escribe `suscripciones`/`compras`; idempotente; la usuaria no puede insertarlas (probado) | Configurar el portal de clientes y Smart Retries en Stripe |
| Compras dentro de apps nativas | `proveedor` admite apple/google | Fase 3: RevenueCat o validación de recibos en servidor |
| Cuentas nuevas «contaminando» el panel 1:1 | `perfiles.origen` + filtro en `index.html` | — |
| Clave service_role | Solo en el servidor (`server-only`), usada en el webhook y para eliminar la propia cuenta | Rotarla si alguna vez se expuso |
| Coste de IA (asistente Contigo) | No implementado en Fase 1 | Fase 3: límites por plan, registro de costes y memoria opcional y borrable |
| Contenido sin licencia (música, sonidos) | Avisos en el panel | Comprobar licencias antes de publicar |
| Escala (1 M usuarias) | Índices por usuaria/fecha; consultas acotadas; métricas agregadas en SQL | Al crecer: vistas materializadas para métricas, CDN para medios y particionado de `eventos` |

## 6. Prioridades de la Fase 1 (estado)

Hecho y probado: registro, bienvenida y plan inicial, Hoy (mañana/tarde/noche, ánimo, hidratación, hábitos, reto, recomendaciones, semana), motor de retos con bloques, ediciones grupales, certificado y página pública, Eligiéndote, hábitos y progreso sin castigo, Respira y Descansa (guía de respiración y diario de sueño), Nutre (filtros y «¿Qué puedo cocinar hoy?»), Muévete (temporizador), Mi interior (diario, emociones, «Lo que necesito hoy»), panel completo (métricas, retos, editor de bloques, contenidos con subida de archivos y programación, mensajes, usuarias y accesos, planes, ajustes de crisis, auditoría), suscripciones Stripe (checkout, portal, webhook), exportar y eliminar cuenta, PWA instalable, modo oscuro.

**No incluido (siguientes fases):**
- Fase 2: Comunidad (se muestra como «muy pronto», sin publicaciones ficticias), notificaciones push de la app nueva (la infraestructura existe en la app 1:1), referidos y embajadoras, planificador semanal y lista de compras, CAC y costes en el panel.
- Fase 3: asistente Contigo, apps nativas, integraciones con Apple Health y Health Connect, registro del ciclo, internacionalización.

## 7. Pruebas de aceptación

| Prueba | Qué cubre | Resultado |
|---|---|---|
| `pruebas/privacidad_plataforma.sql` | 45 comprobaciones de RLS: aislamiento entre usuarias, el admin no lee lo íntimo, niveles de acceso, compras, cuentas sin sesión, borrado en cascada | ✅ 45/45 |
| `npm test` | Plan, días de retos, constancia y detección de crisis | ✅ 8/8 |
| `pruebas/e2e.mjs` | Recorrido real en Chromium contra Postgres, GoTrue y PostgREST locales | ✅ 49/49 |
| `../pruebas/privacidad.sh` | Pruebas de la app 1:1 existente | ✅ todas pasan |

Cómo ejecutarlas:

```bash
bash plataforma/pruebas/stack.sh up      # Postgres, Auth y PostgREST de Supabase en Docker
node plataforma/pruebas/proxy.mjs &      # pasarela en :54321 (imprime las claves de prueba)
cd plataforma && npm run build && npm start &
node pruebas/e2e.mjs
```

## 8. Puesta en marcha (requiere autorización: toca producción)

1. **Copia de seguridad** de la base de datos de Supabase.
2. En el SQL Editor, ejecutar `migraciones/011_plataforma.sql` y después `012_contenido_inicial.sql`.
3. Publicar el cambio de una línea en `index.html` (puede ir antes o después del paso 2).
4. Desplegar `plataforma/` en Vercel con las variables de `.env.example`.
5. En Supabase › Auth: añadir el dominio nuevo a las URLs de redirección.
6. En Stripe (modo test primero):
   - crear los productos y precios y pegar los `price_…` en Panel › Planes;
   - crear el webhook hacia `/api/stripe/webhook` con los eventos `checkout.session.completed`, `customer.subscription.*` y `charge.refunded`;
   - activar el portal de clientes.
7. En Panel › Planes y ajustes: cargar teléfonos de ayuda verificados por país.
8. Sustituir el contenido provisional por el oficial y desmarcar «provisional».
