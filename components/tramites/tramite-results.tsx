"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { SiteTramiteDTO } from "@/app/actions/tramites";
import { AnimatedDisclosure } from "@/components/animated-disclosure";
import { useAreaWorkspace } from "@/components/areas/area-workspace-provider";
import { PendingLabel } from "@/components/button-spinner";
import { DatePicker } from "@/components/datetime-pickers";
import { EmptyState } from "@/components/empty-state";
import { IconChevronDown, IconDownload } from "@/components/ui/icons";
import { ShortLabel } from "@/components/ui/label";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { registrationCode, registeredPersonName } from "@/lib/registration-receipt";
import type { SiteTramiteFormField } from "@/lib/site-tramites";
import { submissionAnswerLabel } from "@/lib/submission-tools";
import { tramiteDateTimeLabel, tramiteResultLabel } from "./tramite-labels";

export type TramiteResult = {
  id: string;
  areaSlug: string;
  tramiteTitle: string;
  createdAt: string;
  /** Índice en `forms`: el formulario de cada envío viaja una sola vez aunque se repita. */
  form: number;
  answers: Record<string, string>;
};

/** Rango de fechas elegido para los resultados (texto AAAA-MM-DD, vacío si no hay). */
export type ResultsRange = { desde: string; hasta: string; error?: string };

export const RESULTS_PAGE_SIZE = 50;

export function ExportCsvButton({ href, filename }: { href: string; filename: string }) {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const downloading = useRef(false);

  async function download() {
    if (downloading.current) return;
    downloading.current = true;
    setPending(true);
    try {
      const response = await fetch(href, { cache: "no-store", signal: AbortSignal.timeout(30_000) });
      if (!response.ok || !response.headers.get("content-type")?.includes("text/csv")) {
        toast.error(
          response.status === 401 || response.status === 403
            ? "Tu sesión no permite descargar este archivo. Volvé a iniciar sesión."
            : "No pudimos descargar el archivo. Probá de nuevo.",
        );
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      try {
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      toast.error("No pudimos descargar el archivo. Revisá tu conexión y probá de nuevo.");
    } finally {
      downloading.current = false;
      setPending(false);
    }
  }

  return (
    <button type="button" className="btn btn-secondary btn-sm shrink-0" disabled={pending} aria-busy={pending} onClick={download}>
      <PendingLabel
        pending={pending}
        variant="muted"
        busyLabel="Exportando…"
        idle={
          <span className="inline-flex items-center gap-1.5">
            <IconDownload size={14} />
            <ShortLabel long="Exportar CSV" short="CSV" />
          </span>
        }
      />
    </button>
  );
}

function ResultRow({
  row,
  fields,
  registration,
  selected,
  showArea,
}: {
  row: TramiteResult;
  fields: SiteTramiteFormField[];
  registration: boolean;
  selected: boolean;
  showArea: boolean;
}) {
  const name = registeredPersonName(fields, row.answers);
  const areaName = useAreaWorkspace()?.areas.find((area) => area.slug === row.areaSlug)?.name ?? row.areaSlug;
  return (
    <AnimatedDisclosure
      id={`solicitud-${row.id}`}
      defaultOpen={selected}
      indicator={false}
      className="scroll-mt-16 border-t border-[var(--border-soft)] first:border-t-0"
      triggerClassName="gap-3 px-3 py-2.5 hover:bg-[var(--muted-bg)]/50 sm:px-3.5"
      label={(open) => (
        <>
          <span className="min-w-0 flex-1">
            <span className="block break-words font-medium">{name || "Solicitud recibida"}</span>
            <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs font-normal text-[var(--muted)]">
              <span>{tramiteDateTimeLabel(row.createdAt)}</span>
              {showArea ? <span>{areaName}</span> : null}
              <span className="break-all font-mono">{registration ? registrationCode(row.id) : row.id}</span>
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-normal text-[var(--accent-text)]">
            <span className="max-sm:sr-only">{open ? "Ocultar detalle" : "Ver detalle"}</span>
            <IconChevronDown
              size={14}
              className={`transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
            />
          </span>
        </>
      )}
    >
      <dl
        aria-label="Respuestas de la solicitud"
        className="grid gap-x-6 gap-y-2.5 border-t border-[var(--border-soft)] bg-[var(--muted-bg)]/40 px-3 py-3 sm:grid-cols-2 sm:px-3.5"
      >
        {fields.map((field) => (
          <div key={field.id} className="min-w-0">
            <dt className="text-xs text-[var(--muted)]">{field.label}</dt>
            <dd className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">
              {submissionAnswerLabel(field, row.answers[field.name] ?? "") || "—"}
            </dd>
          </div>
        ))}
      </dl>
    </AnimatedDisclosure>
  );
}

/** Filtro por fecha de recepción: formulario GET, así el rango queda en la dirección. */
function RangeFilter({ action, hidden, range }: { action: string; hidden: Record<string, string>; range: ResultsRange }) {
  const active = Boolean(range.desde || range.hasta);
  const clearQuery = new URLSearchParams(hidden).toString();
  return (
    <form method="get" action={`${action}#resultados`} className="flex flex-wrap items-end gap-2 border-b border-[var(--border-soft)] px-3 py-2.5 sm:px-3.5">
      {Object.entries(hidden).map(([key, value]) => (
        <input key={key} type="hidden" name={key} value={value} />
      ))}
      <div className="min-w-0 flex-1 sm:w-40 sm:flex-none">
        <label className="field-label" htmlFor="resultados-desde">Desde</label>
        <DatePicker compact id="resultados-desde" name="desde" defaultValue={range.desde} placeholder="Sin límite" />
      </div>
      <div className="min-w-0 flex-1 sm:w-40 sm:flex-none">
        <label className="field-label" htmlFor="resultados-hasta">Hasta</label>
        <DatePicker compact id="resultados-hasta" name="hasta" defaultValue={range.hasta} placeholder="Sin límite" />
      </div>
      <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
        <button type="submit" className="btn btn-secondary">Filtrar</button>
        {active ? (
          <Link href={`${action}${clearQuery ? `?${clearQuery}` : ""}#resultados`} className="btn btn-ghost">
            <ShortLabel long="Quitar filtro" short="Quitar" />
          </Link>
        ) : null}
      </div>
      {range.error ? (
        <p role="alert" className="field-error basis-full">
          {range.error} Se muestran todas las fechas.
        </p>
      ) : null}
    </form>
  );
}

export function TramiteResults({
  item,
  results,
  forms,
  selected,
  total,
  page,
  range,
  filterAction,
  filterHidden,
  showArea,
  exportHref,
  pageHref,
}: {
  item: SiteTramiteDTO;
  results: TramiteResult[];
  forms: SiteTramiteFormField[][];
  selected: TramiteResult | null;
  total: number;
  page: number;
  range: ResultsRange;
  filterAction: string;
  filterHidden: Record<string, string>;
  showArea: boolean;
  exportHref: string;
  pageHref: (page: number) => string;
}) {
  const filtered = Boolean(range.desde || range.hasta);
  const label = tramiteResultLabel(item.kind);
  const rows = selected && !results.some((row) => row.id === selected.id) ? [selected, ...results] : results;
  const first = (page - 1) * RESULTS_PAGE_SIZE + 1;
  const last = Math.min(page * RESULTS_PAGE_SIZE, total);
  const hasPrev = page > 1;
  const hasNext = page * RESULTS_PAGE_SIZE < total;

  return (
    <section id="resultados" aria-label={label} className="card scroll-mt-16 overflow-hidden">
      <div className="card-head">
        <h2 className="section-title">
          {label} <span className="count ml-1 align-middle">{total}</span>
        </h2>
        {total > 0 ? <ExportCsvButton href={exportHref} filename={`resultados-${item.id}.csv`} /> : null}
      </div>
      {item.kind !== "documentos" && (total > 0 || filtered || range.error) ? (
        <RangeFilter action={filterAction} hidden={filterHidden} range={range} />
      ) : null}
      {rows.length ? (
        rows.map((row) => (
          <ResultRow
            key={row.id}
            row={row}
            fields={forms[row.form] ?? []}
            registration={item.kind === "inscripcion"}
            selected={selected?.id === row.id}
            showArea={showArea}
          />
        ))
      ) : item.kind === "documentos" ? (
        <EmptyState
          title="Este trámite no recibe envíos"
          description="Ofrece documentos para descargar. Los archivos están en la pestaña Ficha."
        />
      ) : filtered ? (
        <EmptyState
          title={`No hay ${label.toLocaleLowerCase("es-AR")} en esas fechas`}
          description="Probá con otro rango o quitá el filtro."
        />
      ) : (
        <EmptyState
          title={`Todavía no hay ${label.toLocaleLowerCase("es-AR")}`}
          description={`Acá aparecen las ${label.toLocaleLowerCase("es-AR")} que llegan desde el sitio, de la más reciente a la más antigua.`}
        />
      )}
      {hasPrev || hasNext ? (
        <Pagination
          className="border-t border-[var(--border-soft)] px-3 py-2.5"
          prevHref={hasPrev ? pageHref(page - 1) : null}
          nextHref={hasNext ? pageHref(page + 1) : null}
          summary={total > 0 ? `${first}–${last} de ${total}` : undefined}
        />
      ) : null}
    </section>
  );
}
