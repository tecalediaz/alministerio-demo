# AlMinisterio — panel interno de un organismo público

Panel web con el que el equipo de comunicación de un ministerio organiza su agenda, responde consultas que llegan por redes, publica trámites y novedades en el sitio oficial y administra las cuentas de cada área.

> **Esta es una demo.** Todo lo que se ve es inventado: el organismo ("Ministerio de Desarrollo Comunitario, Provincia de Los Aromos"), las personas, los mensajes y las inscripciones. La demo no se conecta a ninguna base de datos ni a ningún servicio externo.

![Inicio del panel](docs/demo/capturas/02-inicio.png)

## Qué problema resuelve

Un ministerio tiene muchas áreas (deporte, niñez, economía social…) y cada una necesita:

- avisar sus actividades en una **agenda común**,
- contestar las **consultas que llegan por Instagram, Facebook y otras redes** con respuestas revisadas,
- publicar **trámites, inscripciones y novedades** en el sitio oficial sin depender de un programador,
- tener a mano los **accesos a sus redes**, ordenados y con permisos.

Antes eso vivía en planillas, grupos de WhatsApp y carpetas compartidas. El panel lo junta en un solo lugar, con permisos según quién sos.

## Recorrido

| | |
|---|---|
| ![Ingreso](docs/demo/capturas/01-ingreso.png) **Ingreso.** En la demo se entra con un clic eligiendo un perfil de prueba. | ![Calendario](docs/demo/capturas/03-calendario.png) **Calendario.** Agenda de todas las áreas, con filtros y carga asistida por IA (desde un texto o un listado pegado). |
| ![Mensajes](docs/demo/capturas/04-mensajes.png) **Mensajes.** Consultas de redes agrupadas por área, con número de caso, respuesta y lectura de capturas de pantalla. | ![Trámites](docs/demo/capturas/05-tramites.png) **Página web: trámites.** Lo que se publica en el sitio: inscripciones, formularios y turnos, en borrador o publicados. |
| ![Detalle de un trámite](docs/demo/capturas/06-tramite-inscripciones.png) **Detalle de un trámite.** Resultados, ficha y editor: cupo, horarios, formulario e inscripciones recibidas, exportables a CSV. | ![Destacados](docs/demo/capturas/07-destacados.png) **Destacados.** Novedades con foto para la portada del sitio. |
| ![Programa con pagos](docs/demo/capturas/08-programa-pagos.png) **Programas.** Fechas de acreditación de becas y pagos que consulta la ciudadanía. | ![Áreas](docs/demo/capturas/09-areas.png) **Áreas.** Catálogo de áreas con su contenido, sedes y preguntas frecuentes. |
| ![Cuentas](docs/demo/capturas/10-cuentas.png) **Cuentas.** Fichas de redes de cada área, protegidas con un código extra (en la demo: `demo`). | ![Usuarios](docs/demo/capturas/11-usuarios.png) **Usuarios.** Altas, roles y áreas asignadas a cada persona. |
| ![Perfil de un área](docs/demo/capturas/12-inicio-perfil-area.png) **Vista de un responsable de área.** Solo ve su área y su agenda. | ![Celular](docs/demo/capturas/13-inicio-celular.png) **En el celular.** Todo el panel funciona en pantallas chicas. |

## Perfiles

| Perfil | Qué puede hacer |
|---|---|
| Administración | Todo, incluidos usuarios y avisos por correo. |
| Redes y sistemas | Calendario, cuentas, mensajes y difusión. |
| Responsable de área | Ve el resumen de su área (publicaciones, inscripciones, solicitudes) y carga eventos en el calendario. |
| Comunicación | Consulta la agenda del equipo. |

Los permisos se validan en el servidor (middleware y acciones), no solo ocultando botones.

## Tecnología

- **Next.js 15** (App Router, Server Actions) y **React 19**
- **TypeScript**, **Tailwind CSS 4**
- **PostgreSQL** con **Drizzle ORM**
- Sesiones firmadas propias, permisos por rol y por área
- Integraciones del panel real (apagadas en la demo): IA para redactar y leer capturas, almacenamiento de imágenes compatible con S3, envío de correos y mensajería de Meta

## Cómo está armada la demo

Es el mismo código del panel con una variable de entorno, `DEMO_MODE=1`. Con ella:

- La base de datos es un **PostgreSQL en memoria** ([PGlite](https://pglite.dev)) que arranca con datos inventados y se reinicia sola cada hora.
- La **IA está simulada**: responde con reglas simples y avisa que es simulada.
- Las **imágenes** se guardan en memoria y los **correos** no se envían.
- No se puede registrar gente nueva, borrar los perfiles de prueba ni conectar redes reales.

Todo lo propio de la demo está en `lib/demo/`, `db/demo/`, `components/demo/` y `app/actions/demo.ts`. Sin `DEMO_MODE`, el panel usa PostgreSQL y los servicios configurados en `.env` (ver `.env.example`).

## Probarla en tu computadora

Requiere Node.js 20 o superior.

```bash
npm install
npm run dev:demo
```

Abrí http://localhost:3000 y elegí un perfil.

## Regenerar las capturas

Con la demo corriendo, en otra terminal:

```bash
node scripts/demo-screenshots.mjs
```

Usa el Google Chrome instalado (sin dependencias extra) y reescribe `docs/demo/capturas/`. Si la demo corre en otro puerto: `DEMO_URL=http://localhost:3211 node scripts/demo-screenshots.mjs`. Para una sola captura: `ONLY=10-cuentas node scripts/demo-screenshots.mjs`.

## Publicarla

Cualquier hosting de Node.js sirve. Variables necesarias:

| Variable | Valor |
|---|---|
| `DEMO_MODE` | `1` |
| `DATABASE_URL` | `pglite://demo` (no se usa, pero el código la exige) |
| `SESSION_SECRET` | cualquier texto de 32 caracteres o más |

No hay que cargar ninguna otra clave. Los datos viven en memoria de cada instancia del servidor: si hay varias, cada visitante puede ver una copia distinta, y todo vuelve al estado inicial al reiniciarse.
