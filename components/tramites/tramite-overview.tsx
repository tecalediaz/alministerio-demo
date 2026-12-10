"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import type { SiteTramiteDTO } from "@/app/actions/tramites";
import { useAreaWorkspace } from "@/components/areas/area-workspace-provider";
import { TRAMITE_FORM_FIELD_LABELS } from "@/lib/site-tramites";
import { tramiteDateTimeLabel } from "./tramite-labels";

const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

function Section({ title, children, flush = false }: { title: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className="card overflow-hidden">
      <div className="card-head">
        <h2 className="section-title">{title}</h2>
      </div>
      <div className={flush ? "" : "card-body"}>{children}</div>
    </section>
  );
}

function Rows({ rows, label }: { rows: [string, ReactNode][]; label: string }) {
  return (
    <dl aria-label={label} className="divide-y divide-[var(--border-soft)]">
      {rows.map(([title, value], index) => (
        <div key={`${index}:${title}`} className="grid gap-x-4 gap-y-0.5 px-3.5 py-2.5 sm:grid-cols-[12rem_minmax(0,1fr)]">
          <dt className="text-[13px] text-[var(--muted)]">{title}</dt>
          <dd className="min-w-0 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Ficha de lectura: todo lo configurado a la vista, sin desplegables. */
export function TramiteOverview({
  item,
  historicalOnly,
  canEdit,
}: {
  item: SiteTramiteDTO;
  historicalOnly: boolean;
  canEdit: boolean;
}) {
  const areaName = useAreaWorkspace()?.areas.find((area) => area.slug === item.areaSlug)?.name ?? item.areaSlug;
  const schedule = item.typeConfig.activitySchedule ?? [];
  const registration = item.typeConfig.registration;
  const texts = (
    [
      ["Requisitos", item.requirements],
      ["Notas", item.notes],
      ["Indicaciones", item.how],
    ] as [string, string][]
  ).filter(([, value]) => value);

  const config: [string, ReactNode][] = [
    ["Área responsable", areaName],
    ...(historicalOnly ? [] : ([["Enlace público", <span key="slug" className="break-all">/tramites/{item.slug}</span>]] as [string, ReactNode][])),
    ...(historicalOnly
      ? []
      : (
          [
            ["Quién puede acceder", item.who],
            ...(canEdit
              ? [
                  ["Correo para avisos", item.notificationEmail ?? ""],
                  ["Posición", String(item.sortOrder)],
                ]
              : []),
          ] as [string, ReactNode][]
        ).filter(([, value]) => value)),
    ...(!historicalOnly && registration
      ? ([
          [
            "Inscripción",
            <span key="registration">
              Cupo: {registration.capacity}
              {canEdit && item.registrationCount !== undefined ? ` · ${item.registrationCount} confirmadas` : ""} · Cierre manual{" "}
              {registration.closed ? "activado" : "desactivado"}
              {registration.opensAt ? (
                <>
                  <br />
                  Apertura: {tramiteDateTimeLabel(registration.opensAt)}
                </>
              ) : null}
              {registration.closesAt ? (
                <>
                  <br />
                  Cierre: {tramiteDateTimeLabel(registration.closesAt)}
                </>
              ) : null}
            </span>,
          ],
        ] as [string, ReactNode][])
      : []),
    ...(!historicalOnly && schedule.length
      ? ([
          [
            "Días y horarios",
            <div key="schedule" className="space-y-0.5">
              {schedule.map((entry, index) => (
                <p key={index}>
                  {entry.days.map((day) => DAYS[day]).join(", ")} · {entry.start}–{entry.end}
                </p>
              ))}
            </div>,
          ],
        ] as [string, ReactNode][])
      : []),
    ...(!historicalOnly && item.typeConfig.slots.length
      ? ([
          [
            "Fechas y cupos",
            <div key="slots" className="space-y-0.5">
              {item.typeConfig.slots.map((slot) => (
                <p key={slot.id}>
                  {tramiteDateTimeLabel(slot.date)} · {slot.location} · Cupo {slot.capacity}
                  {canEdit && item.bookingCounts ? ` · ${item.bookingCounts[slot.id] ?? 0} reservas` : ""}
                </p>
              ))}
            </div>,
          ],
        ] as [string, ReactNode][])
      : []),
    ...(!historicalOnly && item.typeConfig.documents.length
      ? ([
          [
            "Documentos",
            <ul key="documents" className="space-y-0.5">
              {item.typeConfig.documents.map((document, index) => (
                <li key={document.id ?? index}>
                  {document.url ? (
                    <a className="text-[var(--accent-text)] underline" href={document.url} target="_blank" rel="noopener noreferrer">
                      {document.title}
                    </a>
                  ) : (
                    document.title
                  )}
                </li>
              ))}
            </ul>,
          ],
        ] as [string, ReactNode][])
      : []),
  ];

  return (
    <div className="max-w-3xl space-y-3" aria-label="Información del trámite">
      {historicalOnly ? (
        <p className="banner banner-info">
          Resultados conservados para esta área. La configuración actual pertenece a otra área.
        </p>
      ) : null}

      {!historicalOnly && (item.imageUrl || item.summary) ? (
        <section className="card flex gap-3 p-3.5" aria-label="Presentación">
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={`Portada de ${item.title}`}
              width={72}
              height={96}
              unoptimized
              className="aspect-[3/4] w-[72px] shrink-0 self-start rounded-md object-cover"
            />
          ) : null}
          <div className="min-w-0">
            <h2 className="text-[13px] text-[var(--muted)]">Qué es</h2>
            <p className="mt-0.5 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{item.summary || "—"}</p>
          </div>
        </section>
      ) : null}

      <Section title="Configuración" flush>
        <Rows label="Configuración del trámite" rows={config} />
      </Section>

      {!historicalOnly
        ? texts.map(([title, value]) => (
            <Section key={title} title={title}>
              <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{value}</p>
            </Section>
          ))
        : null}

      {item.formFields.length > 0 ? (
        <section className="space-y-2">
          <h2 className="section-title">
            Campos del formulario <span className="count ml-1 align-middle">{item.formFields.length}</span>
          </h2>
          <div className="table-wrap">
            <table className="data-table stack-sm" aria-label="Campos configurados">
              <thead>
                <tr>
                  <th scope="col">Nombre</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Opciones</th>
                  <th scope="col">Obligatorio</th>
                </tr>
              </thead>
              <tbody>
                {item.formFields.map((field) => (
                  <tr key={field.id}>
                    <td className="break-words font-medium">{field.label}</td>
                    <td data-label="Tipo">{TRAMITE_FORM_FIELD_LABELS[field.type]}</td>
                    <td data-label="Opciones" className="break-words">
                      {field.options?.length ? field.options.map((option) => option.label).join(", ") : "—"}
                    </td>
                    <td data-label="Obligatorio">{field.required ? "Sí" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
