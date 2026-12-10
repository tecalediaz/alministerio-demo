import type { Metadata } from "next";
import Link from "next/link";
import { btnPrimary, btnSecondary } from "@/lib/ui/styles";
import { ORGANISMO, ORGANISMO_LUGAR } from "@/lib/public-site";

export const metadata: Metadata = {
  title: "AlMinisterio · Gestión interna del Ministerio de Desarrollo Comunitario",
  description: `Sistema de gestión interna del ${ORGANISMO} de ${ORGANISMO_LUGAR}.`,
};

const shell = "mx-auto w-full max-w-5xl px-5 sm:px-8";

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
      <section className={`${shell} relative pb-16 pt-12 sm:pt-20 lg:pb-24 lg:pt-28`}>
        <img
          src="/isotipo.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute right-4 top-6 hidden w-[26rem] opacity-[0.06] lg:block dark:lg:hidden"
        />
        <img
          src="/isotipo-dark.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute right-4 top-6 hidden w-[26rem] opacity-[0.08] dark:lg:block"
        />
        <div className="relative max-w-3xl">
          <h1 className="text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            La gestión interna del Ministerio, en un solo lugar.
          </h1>
          <p className="mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-[var(--muted)]">
            AlMinisterio es el sistema de trabajo del {ORGANISMO} de {ORGANISMO_LUGAR}. Sus equipos lo usan
            para ordenar la agenda, la comunicación y la atención a los vecinos.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/login" className={`${btnPrimary} h-11 px-6`}>
              Iniciar sesión
            </Link>
            <Link href="/register" className={`${btnSecondary} h-11 px-6`}>
              Solicitar acceso
            </Link>
          </div>
          <p className="mt-4 text-sm text-[var(--muted)]">
            El acceso es solo para el personal del Ministerio.
          </p>
        </div>
      </section>

      <section aria-labelledby="que-se-hace" className={`${shell} grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]`}>
        <h2 id="que-se-hace" className="text-2xl font-semibold tracking-tight">
          Qué se hace acá
        </h2>
        <dl className="border-t border-[var(--border)]">
          {TAREAS.map((tarea) => (
            <div
              key={tarea.titulo}
              className="grid gap-1 border-b border-[var(--border)] py-5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6"
            >
              <dt className="font-semibold">{tarea.titulo}</dt>
              <dd className="text-[var(--muted)]">{tarea.texto}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="tus-datos" className={`${shell} mt-16 lg:mt-24`}>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8 lg:grid lg:grid-cols-[minmax(0,2fr)_auto] lg:items-center lg:gap-10">
          <div className="max-w-2xl">
            <h2 id="tus-datos" className="text-2xl font-semibold tracking-tight">
              Si le escribiste al Ministerio por las redes
            </h2>
            <p className="mt-3 text-pretty leading-relaxed text-[var(--muted)]">
              Los mensajes y comentarios que dejás en las cuentas oficiales de Instagram y Facebook
              se atienden desde este sistema. Los usamos solo para responderte, los lee el equipo
              del Ministerio y podés pedir que los borremos cuando quieras.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3 lg:mt-0 lg:flex-col">
            <Link href="/privacidad" className={btnPrimary}>
              Leer la política de privacidad
            </Link>
            <Link href="/privacidad#borrar-datos" className={btnSecondary}>
              Cómo pedir el borrado
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
