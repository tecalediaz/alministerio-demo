import type { Metadata } from "next";
import Link from "next/link";
import { ORGANISMO, ORGANISMO_LUGAR } from "@/lib/public-site";

export const metadata: Metadata = {
  title: "AlMinisterio · Gestión interna del Ministerio de Desarrollo Comunitario",
  description: `Sistema de gestión interna del ${ORGANISMO} de ${ORGANISMO_LUGAR}.`,
};

const shell = "mx-auto w-full max-w-4xl px-4 sm:px-6";
const h2 = "text-base font-semibold text-[var(--foreground)]";

const TAREAS: { titulo: string; texto: string }[] = [
  {
    titulo: "Agenda",
    texto: "Las actividades de cada área en un calendario común, para que nadie se entere tarde.",
  },
  {
    titulo: "Consultas de vecinos",
    texto: "Las preguntas que llegan por las redes oficiales, derivadas al área que sabe la respuesta.",
  },
  {
    titulo: "Difusión",
    texto: "Los mensajes con los que el Ministerio comparte sus publicaciones.",
  },
  {
    titulo: "Sitio web",
    texto: "Los trámites, programas y novedades que se publican en la página del Ministerio.",
  },
];

export default function PortadaPage() {
  return (
    <>
      <section className={`${shell} pt-8 sm:pt-12`}>
        <div className="max-w-[70ch]">
          <h1 className="text-balance text-xl font-semibold leading-snug">
            La gestión interna del Ministerio, en un solo lugar.
          </h1>
          <p className="mt-2 text-pretty text-[15px] leading-relaxed text-[var(--muted)]">
            AlMinisterio es el sistema de trabajo del {ORGANISMO} de {ORGANISMO_LUGAR}. Sus equipos lo usan
            para ordenar la agenda, la comunicación y la atención a los vecinos.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Link href="/login" className="btn btn-primary">
              Iniciar sesión
            </Link>
            <Link href="/register" className="btn btn-secondary">
              Solicitar acceso
            </Link>
          </div>
          <p className="mt-3 text-[13px] text-[var(--muted)]">
            El acceso es solo para el personal del Ministerio.
          </p>
        </div>
      </section>

      <section aria-labelledby="que-se-hace" className={`${shell} mt-10 sm:mt-12`}>
        <h2 id="que-se-hace" className={h2}>
          Qué se hace acá
        </h2>
        <dl className="mt-3 border-t border-[var(--border)]">
          {TAREAS.map((tarea) => (
            <div
              key={tarea.titulo}
              className="grid gap-0.5 border-b border-[var(--border)] py-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6"
            >
              <dt className="font-medium">{tarea.titulo}</dt>
              <dd className="max-w-[70ch] text-[var(--muted)]">{tarea.texto}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="tus-datos" className={`${shell} mt-10 sm:mt-12`}>
        <div className="card p-4 sm:p-5">
          <h2 id="tus-datos" className={h2}>
            Si le escribiste al Ministerio por las redes
          </h2>
          <p className="mt-1.5 max-w-[70ch] text-pretty leading-relaxed text-[var(--muted)]">
            Los mensajes y comentarios que dejás en las cuentas oficiales de Instagram y Facebook
            se atienden desde este sistema. Los usamos solo para responderte, los lee el equipo
            del Ministerio y podés pedir que los borremos cuando quieras.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/privacidad" className="btn btn-secondary">
              Leer la política de privacidad
            </Link>
            <Link href="/privacidad#borrar-datos" className="btn btn-secondary">
              Cómo pedir el borrado
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
