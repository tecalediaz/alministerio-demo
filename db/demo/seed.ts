/**
 * Datos del modo demo. Todo es inventado: organismo, áreas, personas, teléfonos, correos y consultas.
 * Las fechas se calculan desde el día en que arranca la demo para que siempre haya algo "hoy".
 */
import { randomUUID } from "node:crypto";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { DEMO_USERS } from "../../lib/demo/users";
import type { SiteTramiteFormField } from "../../lib/site-tramites";
import * as schema from "../schema";

export type DemoDb = NodePgDatabase<typeof schema>;

/** Hash inválido a propósito: ningún usuario de prueba entra con contraseña. */
const NO_PASSWORD = "sin-clave";
const DAY = 24 * 60 * 60 * 1000;

const uid = (n: number) => `d0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const userId = (key: (typeof DEMO_USERS)[number]["key"]) => DEMO_USERS.find((user) => user.key === key)!.id;

/** Día relativo a hoy, a una hora local (UTC-3). */
function at(dayOffset: number, hour = 9, minute = 0): Date {
  const local = new Date(Date.now() - 3 * 60 * 60 * 1000 + dayOffset * DAY);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), hour + 3, minute));
}

const AREAS = [
  {
    n: 1,
    slug: "deporte-comunitario",
    name: "Secretaría de Deporte Comunitario",
    kind: "Secretaría",
    need: "deporte",
    cover: "/demo/cover-deporte.svg",
    summary: "Escuelas deportivas barriales, apoyo a clubes y actividades recreativas abiertas.",
    address: "Av. de los Fundadores 100",
    hours: "Lunes a viernes · 08:00–13:00 y 16:00–20:00",
    faqs: [
      ["¿Las escuelas deportivas tienen costo?", "No. Todas las actividades de las escuelas barriales son gratuitas."],
      ["¿Desde qué edad se puede participar?", "Desde los 6 años. Los menores necesitan autorización de una persona adulta."],
      ["¿Un club puede pedir materiales?", "Sí, con el formulario de acompañamiento a clubes. La respuesta llega por correo."],
    ],
  },
  {
    n: 2,
    slug: "ninez-y-familia",
    name: "Subsecretaría de Niñez y Familia",
    kind: "Subsecretaría",
    need: "infancias",
    cover: "/demo/cover-infancias.svg",
    summary: "Espacios de cuidado, talleres para familias y acompañamiento a la primera infancia.",
    address: "Calle Los Ceibos 245",
    hours: "Lunes a viernes · 08:00–14:00",
    faqs: [
      ["¿Cómo se anota una familia a los talleres?", "Con el formulario de inscripción. Cada taller tiene cupo y cierra solo al completarse."],
      ["¿Los espacios de cuidado funcionan en vacaciones?", "Sí, con horario reducido de 8 a 12."],
    ],
  },
  {
    n: 3,
    slug: "economia-social",
    name: "Dirección General de Economía Social",
    kind: "Dirección general",
    need: "trabajo",
    cover: "/demo/cover-trabajo.svg",
    summary: "Ferias, capacitaciones y registro de emprendimientos locales.",
    address: "Pasaje del Mercado 18",
    hours: "Lunes a viernes · 09:00–13:00",
    faqs: [
      ["¿Quién puede pedir un puesto en la feria?", "Cualquier emprendimiento inscripto en el registro de unidades productivas."],
      ["¿El registro tiene vencimiento?", "Se renueva una vez por año con el mismo formulario."],
    ],
  },
  {
    n: 4,
    slug: "accesibilidad",
    name: "Consejo de Accesibilidad e Inclusión",
    kind: "Consejo",
    need: "discapacidad",
    cover: "/demo/cover-inclusion.svg",
    summary: "Orientación a personas con discapacidad, familias y organizaciones.",
    address: "Bv. Las Acacias 730",
    hours: "Martes y jueves · 09:00–12:00",
    faqs: [
      ["¿Hace falta turno para la orientación?", "Sí. Se pide desde el trámite de turnos y se confirma por correo."],
    ],
  },
  {
    n: 5,
    slug: "alimentacion-comunitaria",
    name: "Coordinación de Alimentación Comunitaria",
    kind: "Coordinación",
    need: "alimentacion",
    cover: "/demo/cover-alimentacion.svg",
    summary: "Huertas, cocinas comunitarias y educación alimentaria en los barrios.",
    address: "Ruta Vieja km 3",
    hours: "Lunes a viernes · 08:00–12:00",
    faqs: [
      ["¿Cómo suma su cocina una organización?", "Con el formulario de relevamiento. Un equipo visita el espacio antes de incorporarlo."],
    ],
  },
  {
    n: 6,
    slug: "atencion-sede",
    name: "Atención al vecino",
    kind: "Mesa de entrada",
    need: "territorio",
    cover: "/demo/cover-general.svg",
    summary: "Mesa de entrada del ministerio: consultas generales y programas.",
    address: "Av. de los Fundadores 100, planta baja",
    hours: "Lunes a viernes · 07:30–13:30",
    faqs: [
      ["¿Dónde consulto la fecha de un pago?", "En la ficha de cada programa se publica el calendario de acreditaciones."],
    ],
  },
] as const;

const contactFields: SiteTramiteFormField[] = [
  { id: "nombre", name: "nombre", label: "Nombre y apellido", type: "text", required: true },
  { id: "dni", name: "dni", label: "DNI", type: "dni", required: true },
  { id: "email", name: "email", label: "Correo electrónico", type: "email", required: true },
  { id: "telefono", name: "telefono", label: "Teléfono", type: "tel", required: false },
];

type DemoTramite = {
  n: number;
  area: number;
  kind: "form" | "inscripcion" | "turnos" | "documentos";
  slug: string;
  title: string;
  summary: string;
  who: string;
  how: string;
  requirements: string;
  fields: SiteTramiteFormField[];
  config: schema.SiteTramiteRow["typeConfig"];
  published: boolean;
};

const TRAMITES: DemoTramite[] = [
  {
    n: 1, area: 0, kind: "inscripcion", slug: "escuela-de-iniciacion-deportiva", title: "Escuela de iniciación deportiva",
    summary: "Clases gratuitas de iniciación para chicas y chicos de 6 a 12 años.",
    who: "Niñas y niños de 6 a 12 años con autorización de una persona adulta.",
    how: "Completá la inscripción y elegí la disciplina. El lugar queda confirmado al enviar.",
    requirements: "DNI del participante y datos de contacto de la persona responsable.",
    fields: [...contactFields, { id: "disciplina", name: "disciplina", label: "Disciplina", type: "select", required: true, options: [{ value: "voley", label: "Vóley" }, { value: "atletismo", label: "Atletismo" }, { value: "handball", label: "Handball" }] }],
    config: { slots: [], documents: [], registration: { capacity: 40, closed: false }, activitySchedule: [{ days: [2, 4], start: "17:00", end: "18:30" }] },
    published: true,
  },
  {
    n: 2, area: 0, kind: "form", slug: "acompanamiento-a-clubes", title: "Acompañamiento a clubes de barrio",
    summary: "Pedido de materiales deportivos y asesoramiento para clubes.",
    who: "Comisiones directivas de clubes con actividad regular.",
    how: "Completá el formulario. El equipo responde por correo en diez días hábiles.",
    requirements: "Nombre del club, localidad y una descripción breve del pedido.",
    fields: [...contactFields, { id: "club", name: "club", label: "Nombre del club", type: "text", required: true }, { id: "pedido", name: "pedido", label: "¿Qué necesita el club?", type: "textarea", required: true, maxLength: 800 }],
    config: { slots: [], documents: [] },
    published: true,
  },
  {
    n: 3, area: 1, kind: "inscripcion", slug: "taller-de-crianza", title: "Taller de crianza para familias",
    summary: "Cuatro encuentros sobre juego, límites y cuidado en la primera infancia.",
    who: "Familias con niñas y niños de hasta 5 años.",
    how: "Inscribite con tus datos. El cupo es limitado y se cierra al completarse.",
    requirements: "DNI de la persona adulta que participa.",
    fields: contactFields,
    config: { slots: [], documents: [], registration: { capacity: 25, closed: false }, activitySchedule: [{ days: [3], start: "10:00", end: "12:00" }] },
    published: true,
  },
  {
    n: 4, area: 2, kind: "form", slug: "registro-de-emprendimientos", title: "Registro de emprendimientos locales",
    summary: "Alta en el registro para acceder a ferias y capacitaciones.",
    who: "Emprendimientos productivos o de servicios con domicilio en la provincia.",
    how: "Completá los datos del emprendimiento. La constancia llega por correo.",
    requirements: "Rubro, localidad y antigüedad del emprendimiento.",
    fields: [...contactFields, { id: "rubro", name: "rubro", label: "Rubro", type: "radio", required: true, options: [{ value: "alimentos", label: "Alimentos" }, { value: "textil", label: "Textil" }, { value: "artesanias", label: "Artesanías" }, { value: "servicios", label: "Servicios" }] }],
    config: { slots: [], documents: [] },
    published: true,
  },
  {
    n: 5, area: 2, kind: "documentos", slug: "guia-para-ferias", title: "Guía para participar en ferias",
    summary: "Reglamento y planilla de productos para descargar.",
    who: "Emprendimientos inscriptos en el registro.",
    how: "Descargá los documentos y presentá la planilla el día de la feria.",
    requirements: "",
    fields: [],
    config: { slots: [], documents: [{ title: "Reglamento de ferias", url: "https://example.com/reglamento-ferias.pdf" }, { title: "Planilla de productos", url: "https://example.com/planilla-productos.pdf" }] },
    published: true,
  },
  {
    n: 6, area: 3, kind: "turnos", slug: "turnos-de-orientacion", title: "Turnos de orientación",
    summary: "Encuentros individuales de orientación sobre accesibilidad y apoyos.",
    who: "Personas con discapacidad, familias y organizaciones.",
    how: "Elegí una fecha disponible. Te confirmamos el turno por correo.",
    requirements: "No hace falta documentación médica para la primera consulta.",
    fields: contactFields,
    config: { slots: [{ id: uid(601), date: at(6, 9).toISOString(), location: "Bv. Las Acacias 730, oficina 2", capacity: 8 }, { id: uid(602), date: at(13, 9).toISOString(), location: "Bv. Las Acacias 730, oficina 2", capacity: 8 }], documents: [] },
    published: true,
  },
  {
    n: 7, area: 4, kind: "form", slug: "relevamiento-de-cocinas", title: "Relevamiento de cocinas comunitarias",
    summary: "Formulario para sumar una cocina al relevamiento provincial.",
    who: "Organizaciones que sostienen una cocina o merendero.",
    how: "Completá el formulario. Un equipo coordina una visita.",
    requirements: "Dirección del espacio y cantidad aproximada de raciones.",
    fields: [...contactFields, { id: "raciones", name: "raciones", label: "Raciones por día", type: "number", required: true }],
    config: { slots: [], documents: [] },
    published: false,
  },
];

const SUBMISSIONS: { tramite: number; day: number; answers: Record<string, string> }[] = [
  { tramite: 0, day: -1, answers: { nombre: "Agustín Peralta", dni: "00100201", email: "agustin.peralta@demo.example", telefono: "3625550111", disciplina: "voley" } },
  { tramite: 0, day: -2, answers: { nombre: "Camila Rojas", dni: "00100202", email: "camila.rojas@demo.example", telefono: "3625550112", disciplina: "atletismo" } },
  { tramite: 0, day: -3, answers: { nombre: "Ignacio Benítez", dni: "00100203", email: "ignacio.benitez@demo.example", telefono: "", disciplina: "handball" } },
  { tramite: 1, day: -1, answers: { nombre: "Rosa Maidana", dni: "00100204", email: "rosa.maidana@demo.example", telefono: "3625550114", club: "Club Social Los Tilos", pedido: "Necesitamos redes y pelotas de vóley para la categoría infantil." } },
  { tramite: 1, day: -5, answers: { nombre: "Héctor Villalba", dni: "00100205", email: "hector.villalba@demo.example", telefono: "3625550115", club: "Club Atlético El Progreso", pedido: "Asesoramiento para regularizar la personería del club." } },
  { tramite: 2, day: -2, answers: { nombre: "Daniela Ortiz", dni: "00100206", email: "daniela.ortiz@demo.example", telefono: "3625550116" } },
  { tramite: 3, day: 0, answers: { nombre: "Pablo Giménez", dni: "00100207", email: "pablo.gimenez@demo.example", telefono: "3625550117", rubro: "alimentos" } },
  { tramite: 3, day: -4, answers: { nombre: "Sofía Medina", dni: "00100208", email: "sofia.medina@demo.example", telefono: "3625550118", rubro: "artesanias" } },
  { tramite: 5, day: -1, answers: { nombre: "Elena Cabral", dni: "00100209", email: "elena.cabral@demo.example", telefono: "3625550119" } },
];

const ACCOUNTS: { n: number; slug: string; name: string; handle: string; area: number | null }[] = [
  { n: 1, slug: "ministerio-demo", name: "Ministerio de Desarrollo Comunitario", handle: "desarrollocomunitario.demo", area: null },
  { n: 2, slug: "deporte-comunitario", name: "Deporte Comunitario", handle: "deportecomunitario.demo", area: 0 },
  { n: 3, slug: "ninez-y-familia", name: "Niñez y Familia", handle: "ninezyfamilia.demo", area: 1 },
  { n: 4, slug: "economia-social", name: "Economía Social", handle: "economiasocial.demo", area: 2 },
];

const CASES: { account: number; platform: string; user: string; status: string; day: number; message: string; reply?: string }[] = [
  { account: 1, platform: "INSTAGRAM", user: "caro.mza", status: "new", day: 0, message: "Hola, ¿hasta qué edad se pueden anotar en la escuela de vóley?" },
  { account: 1, platform: "FACEBOOK", user: "Marcelo Duarte", status: "new", day: 0, message: "Buen día. ¿El club del barrio puede pedir pelotas para la liga infantil?" },
  { account: 1, platform: "INSTAGRAM", user: "lu_fernandez", status: "sent_to_area", day: -1, message: "¿Las clases de atletismo siguen en enero?" },
  { account: 1, platform: "INSTAGRAM", user: "nico.r88", status: "responded", day: -3, message: "¿Dónde es la inscripción a handball?", reply: "¡Hola! La inscripción es online, desde la sección Trámites del sitio. Las clases son martes y jueves a las 17." },
  { account: 2, platform: "FACEBOOK", user: "Graciela Núñez", status: "ready_to_reply", day: -1, message: "¿El taller de crianza tiene costo? Somos dos adultos.", reply: "Hola Graciela. El taller es gratuito y pueden participar los dos. Solo necesitan inscribirse una vez." },
  { account: 2, platform: "INSTAGRAM", user: "mami.de.tres", status: "new", day: 0, message: "¿Los espacios de cuidado abren en vacaciones de verano?" },
  { account: 3, platform: "INSTAGRAM", user: "tejidos.alma", status: "sent_to_area", day: -2, message: "Quiero un puesto en la próxima feria, ¿cómo hago?" },
  { account: 3, platform: "X", user: "panaderia_sol", status: "responded", day: -6, message: "¿El registro de emprendimientos se renueva?", reply: "Sí, una vez por año con el mismo formulario. Te avisamos por correo antes del vencimiento." },
  { account: 0, platform: "FACEBOOK", user: "Oscar Leiva", status: "new", day: 0, message: "¿Cuándo se acredita la Beca Deportiva de este mes?" },
  { account: 0, platform: "TIKTOK", user: "vale.ok", status: "responded", day: -4, message: "¿Dónde queda la mesa de entrada?", reply: "En Av. de los Fundadores 100, planta baja. Atendemos de lunes a viernes de 7:30 a 13:30." },
];

export async function seedDemoData(db: DemoDb): Promise<void> {
  const admin = userId("admin");
  const redes = userId("redes");

  await db.insert(schema.users).values([
    ...DEMO_USERS.map((user, index) => ({
      id: user.id,
      email: user.email,
      passwordHash: NO_PASSWORD,
      displayName: user.displayName,
      phone: `+5493625550${String(100 + index)}`,
      appRole: user.appRole,
      registrationStatus: "approved" as const,
      createdAt: at(-90 + index * 7),
    })),
    {
      id: uid(9),
      email: "julian.paz@demo.example",
      passwordHash: NO_PASSWORD,
      displayName: "Julián Paz",
      phone: "+5493625550190",
      appRole: "general" as const,
      registrationStatus: "pending" as const,
      createdAt: at(-1, 15),
    },
  ]);

  await db.insert(schema.socialAccountDocs).values(
    ACCOUNTS.map((account) => ({
      id: uid(100 + account.n),
      slug: account.slug,
      name: account.name,
      createdByUserId: redes,
      createdAt: at(-60),
      structuredDoc: {
        summary: `Cuenta oficial de ${account.name}. Ficha de ejemplo con lineamientos y accesos ficticios.`,
        email: `${account.slug}@demo.example`,
        highlights: [
          { label: "Seguidores", value: `${3 + account.n * 2}.${account.n}00`, barPercent: 35 + account.n * 12 },
          { label: "Frecuencia", value: "4 publicaciones por semana" },
        ],
        socialNetworks: [
          { platform: "INSTAGRAM", username: account.handle, password: "clave-de-ejemplo", profileUrl: `https://example.com/ig/${account.handle}` },
          { platform: "FACEBOOK", username: account.name, password: "clave-de-ejemplo", profileUrl: `https://example.com/fb/${account.slug}` },
        ],
        team: [
          { role: "Responsable", name: "Tomás Quiroga", email: "redes@demo.example", phone: "+54 9 362 555-0101" },
          { role: "Diseño", name: "Abril Coronel", email: "diseno@demo.example" },
        ],
        sections: [
          { id: "tono", title: "Tono de voz", bodyMarkdown: "Cercano y claro. Frases cortas, sin siglas internas.\n\n- Tutear\n- Un dato útil por publicación\n- Cerrar con dónde consultar" },
          { id: "horarios", title: "Horarios de publicación", bodyMarkdown: "Mañana: 9 a 11. Tarde: 18 a 20. Evitar domingos." },
        ],
        checklist: ["Imagen con texto alternativo", "Enlace al trámite", "Revisión de un segundo par de ojos"],
        hashtags: ["#DesarrolloComunitario", "#LosAromos"],
      },
    })),
  );

  await db.insert(schema.siteAreas).values(
    AREAS.map((area, index) => {
      const account = ACCOUNTS.find((item) => item.area === index);
      return {
        id: uid(200 + area.n),
        slug: area.slug,
        name: area.name,
        kind: area.kind,
        need: area.need,
        summary: area.summary,
        coverUrl: area.cover,
        accountId: account ? uid(100 + account.n) : null,
      };
    }),
  );
  await db.insert(schema.siteAreaSedes).values(
    AREAS.map((area) => ({
      areaId: uid(200 + area.n),
      name: "Sede central",
      address: `${area.address}, Ciudad de Los Aromos`,
      hours: area.hours,
      latitude: -27.45 - area.n * 0.004,
      longitude: -58.98 - area.n * 0.003,
    })),
  );
  await db.insert(schema.siteAreaContent).values(
    AREAS.map((area) => ({
      areaSlug: area.slug,
      address: area.address,
      city: "Ciudad de Los Aromos",
      hours: area.hours,
      faqs: area.faqs.map(([question, answer], index) => ({ id: uid(2000 + area.n * 10 + index), question, answer, published: true })),
    })),
  );

  await db.insert(schema.userAreaMemberships).values([
    { userId: userId("area"), areaSlug: AREAS[0].slug, canManageTramites: true, canManageContent: true },
    { userId: userId("comunicacion"), areaSlug: AREAS[0].slug },
    { userId: userId("comunicacion"), areaSlug: AREAS[1].slug },
  ]);

  const events: (typeof schema.alCalendarEvents.$inferInsert)[] = [
    { title: "Reunión de equipo de comunicación", startsAt: at(0, 9), endsAt: at(0, 10), kind: "GENERAL" },
    { areaSlug: AREAS[0].slug, title: "Apertura de la liga barrial de vóley", description: "Polideportivo del barrio Los Tilos. Cobertura de redes confirmada.", startsAt: at(0, 17), endsAt: at(0, 19) },
    { areaSlug: AREAS[1].slug, title: "Taller de crianza: primer encuentro", startsAt: at(1, 10), endsAt: at(1, 12) },
    { areaSlug: AREAS[2].slug, title: "Feria de emprendedores en la plaza central", startsAt: at(3, 9), endsAt: at(3, 14) },
    { title: "Día del Voluntariado", startsAt: at(4, 0), allDay: true, kind: "EFEMERIDE" },
    { areaSlug: AREAS[3].slug, title: "Jornada de accesibilidad en espacios públicos", startsAt: at(6, 9), endsAt: at(6, 12) },
    { areaSlug: AREAS[4].slug, title: "Capacitación en huertas comunitarias", startsAt: at(8, 9), endsAt: at(8, 11), source: "AI_ACCEPTED" },
    { title: "Cumpleaños de Abril Coronel", startsAt: at(9, 0), allDay: true, kind: "CUMPLEANOS" },
    { areaSlug: AREAS[0].slug, title: "Entrega de materiales a clubes", startsAt: at(11, 11), endsAt: at(11, 12) },
    { areaSlug: AREAS[5].slug, title: "Operativo de atención en el barrio San Roque", startsAt: at(14, 8), endsAt: at(14, 13) },
    { areaSlug: AREAS[1].slug, title: "Muestra de fin de año de los espacios de cuidado", startsAt: at(-2, 18), endsAt: at(-2, 20) },
    { areaSlug: AREAS[2].slug, title: "Capacitación en costos para emprendimientos", startsAt: at(-5, 10), endsAt: at(-5, 12) },
  ];
  await db.insert(schema.alCalendarEvents).values(events.map((event) => ({ ...event, createdByUserId: admin })));

  const destacados: { title: string; area: number | null; published: boolean }[] = [
    { title: "Más de 400 chicos empezaron las escuelas deportivas", area: 0, published: true },
    { title: "Nueva feria de emprendedores en la plaza central", area: 2, published: true },
    { title: "Abrió la inscripción al taller de crianza", area: 1, published: true },
    { title: "Jornada de accesibilidad en espacios públicos", area: 3, published: true },
    { title: "Huertas comunitarias: semillas para 30 barrios", area: 4, published: false },
    { title: "Operativo de atención en los barrios", area: null, published: true },
  ];
  await db.insert(schema.siteGestiones).values(
    destacados.map((item, index) => ({
      id: uid(300 + index),
      title: item.title,
      areaSlug: item.area === null ? null : AREAS[item.area].slug,
      imageUrl: AREAS[item.area ?? 5].cover,
      summary: "Nota de ejemplo para mostrar cómo se ve un destacado en el sitio.",
      imageAlt: `${item.title}, imagen de ejemplo`,
      published: item.published,
      publishedAt: item.published ? at(-index - 1) : null,
      sortOrder: index,
      createdAt: at(-index - 2),
    })),
  );

  await db.insert(schema.siteTramites).values(
    TRAMITES.map((tramite, index) => ({
      id: uid(400 + tramite.n),
      slug: tramite.slug,
      title: tramite.title,
      areaSlug: AREAS[tramite.area].slug,
      need: AREAS[tramite.area].need,
      imageUrl: AREAS[tramite.area].cover,
      imageAlt: `${tramite.title}, imagen de ejemplo`,
      summary: tramite.summary,
      who: tramite.who,
      how: tramite.how,
      requirements: tramite.requirements,
      notificationEmail: `${AREAS[tramite.area].slug}@demo.example`,
      formFields: tramite.fields,
      typeConfig: tramite.config,
      kind: tramite.kind,
      published: tramite.published,
      publishedAt: tramite.published ? at(-20 + index) : null,
      sortOrder: index,
      createdAt: at(-30 + index),
    })),
  );

  const programas = [
    { n: 1, title: "Beca Deportiva", summary: "Apoyo mensual para deportistas de representación provincial." },
    { n: 2, title: "Programa Emprender", summary: "Aporte para la compra de herramientas e insumos de emprendimientos." },
  ];
  await db.insert(schema.siteTramites).values(
    programas.map((programa) => ({
      id: uid(500 + programa.n),
      slug: `programa-${uid(500 + programa.n)}`,
      title: programa.title,
      areaSlug: AREAS[5].slug,
      need: AREAS[5].need,
      imageUrl: AREAS[5].cover,
      imageAlt: programa.title,
      summary: programa.summary,
      formFields: [],
      kind: "pagos" as const,
      published: true,
      publishedAt: at(-40),
      createdAt: at(-40),
    })),
  );
  await db.insert(schema.siteTramitePagos).values(
    programas.flatMap((programa) => [
      { tramiteId: uid(500 + programa.n), programa: programa.title, periodo: "Mes anterior", scheduledAt: at(-25, 8), paidAt: at(-25, 8), published: true, sortOrder: 0 },
      { tramiteId: uid(500 + programa.n), programa: programa.title, periodo: "Mes en curso", scheduledAt: at(5 + programa.n, 8), published: true, sortOrder: 1, note: "Fecha estimada. Se confirma 48 horas antes." },
    ]),
  );

  const submissions = SUBMISSIONS.map((item, index) => {
    const tramite = TRAMITES[item.tramite];
    return {
      id: uid(700 + index),
      tramiteId: uid(400 + tramite.n),
      idempotencyKey: randomUUID(),
      requestFingerprint: `demo-${index}`,
      tramiteTitle: tramite.title,
      areaSlug: AREAS[tramite.area].slug,
      fieldsSnapshot: tramite.fields,
      answers: item.answers,
      createdAt: at(item.day, 10 + (index % 6), 12),
    };
  });
  await db.insert(schema.siteTramiteSubmissions).values(submissions);
  await db.insert(schema.siteTramiteEmailJobs).values(
    submissions.map((submission, index) => ({
      submissionId: submission.id,
      recipient: `${submission.areaSlug}@demo.example`,
      status: index === 4 ? "failed" : index === 6 ? "pending" : "sent",
      attempts: index === 4 ? 3 : index === 6 ? 0 : 1,
      lastError: index === 4 ? "El servidor de correo no respondió (ejemplo)." : null,
      createdAt: submission.createdAt,
      updatedAt: submission.createdAt,
    })),
  );

  const cases = CASES.map((item, index) => ({
    id: uid(800 + index),
    accountId: uid(100 + ACCOUNTS[item.account].n),
    platform: item.platform,
    socialUsername: item.user,
    areaSlug: ACCOUNTS[item.account].slug,
    originalMessage: item.message,
    status: item.status,
    replyText: item.reply ?? null,
    createdByUserId: redes,
    createdAt: at(item.day, 8 + index, 5),
    updatedAt: at(item.day, 9 + index, 20),
  }));
  await db.insert(schema.messageCases).values(cases);
  await db.insert(schema.messageCaseEvents).values(
    cases.flatMap((item) => {
      const steps = ["created"];
      if (item.status !== "new") steps.push("sent_to_area");
      if (item.status === "ready_to_reply" || item.status === "responded") steps.push("ready_to_reply");
      if (item.status === "responded") steps.push("responded");
      return steps.map((eventType) => ({
        caseId: item.id,
        actorUserId: redes,
        eventType,
        createdAt: eventType === "created" ? item.createdAt : item.updatedAt,
      }));
    }),
  );
}
