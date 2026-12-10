"use client";

import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { PendingLink } from "@/components/pending-link";
import { cardClass, inputClass } from "@/lib/ui/styles";

export type AreaIndexItem = { slug: string; name: string };

function searchable(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");
}

export function AreasIndex({ areas }: { areas: AreaIndexItem[] }) {
  const [query, setQuery] = useState("");
  const needle = searchable(query.trim());
  const visible = needle ? areas.filter((area) => searchable(area.name).includes(needle)) : areas;

  return (
    <>
      <PageHeader
        title="Áreas"
        className="[&>div:first-child]:shrink-0 [&_.header-controls]:h-auto [&_.header-controls]:min-w-0 [&_.header-controls]:shrink [&_.header-controls]:basis-0 [&_.header-controls]:grow [&_.header-controls]:overflow-visible sm:[&_.header-controls]:w-80 sm:[&_.header-controls]:grow-0 sm:[&_.header-controls]:shrink-0 sm:[&_.header-controls]:basis-auto"
        actions={
          <label className="block w-full min-w-0">
            <span className="sr-only">Buscar área</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar área…"
              aria-label="Buscar área"
              className={`${inputClass} min-w-0`}
            />
          </label>
        }
      />
      {visible.length ? (
        <div className="@container">
          <ul className="mt-6 grid grid-cols-2 gap-3 @min-[64rem]:grid-cols-3 @min-[80rem]:grid-cols-4">
            {visible.map((area) => (
              <li key={area.slug} className="min-w-0">
                <PendingLink
                  href={`/areas/${area.slug}`}
                  className={`${cardClass} block h-full min-w-0 p-5 transition-colors hover:bg-[var(--muted-bg)] [&_.pending-label]:flex [&_.pending-label]:w-full [&_.pending-label]:min-w-0 [&_.pending-label]:items-start [&_.pending-label]:justify-start`}
                >
                  <h2 className="w-full min-w-0 font-semibold break-words">{area.name}</h2>
                </PendingLink>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-6 text-sm text-[var(--muted)]" role="status">
          No hay áreas que coincidan con la búsqueda.
        </p>
      )}
    </>
  );
}
