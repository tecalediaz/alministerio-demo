"use client";

import { useMemo } from "react";
import { Select } from "@/components/select";
import { messageAreaPills } from "@/lib/messages/unanswered";

type AreaFilterProps = {
  accounts: { id: string; name: string }[];
  pendingByAccount: ReadonlyMap<string, number>;
  totalPending: number;
  selected: string | null;
  onSelect: (id: string | null) => void;
};

function pendingText(count: number) {
  return count === 1 ? "1 consulta pendiente" : `${count} consultas pendientes`;
}

/** Escritorio: lista fija de áreas. Primero "Todas", después las que tienen pendientes y al final el resto. */
export function MessageAreaList({ accounts, pendingByAccount, totalPending, selected, onSelect }: AreaFilterProps) {
  const options = messageAreaPills(accounts, pendingByAccount, totalPending);
  return (
    <nav aria-label="Filtrar mensajes por área">
      <p className="mb-1 px-2.5 text-xs font-medium text-[var(--muted)]">Áreas</p>
      <ul className="grid gap-0.5">
        {options.map((option) => {
          const active = selected === option.id;
          return (
            <li key={option.id ?? "all"}>
              <button
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => onSelect(option.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] ${active ? "bg-[var(--accent-bg)] font-medium text-[var(--accent-text)]" : "text-[var(--foreground)] hover:bg-[var(--muted-bg)]"}`}
              >
                <span className="min-w-0 break-words">{option.name}</span>
                <span className={`count shrink-0 tabular-nums ${option.pending > 0 ? "count-alert" : ""}`} aria-label={pendingText(option.pending)}>{option.pending}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Tablet y celular: las mismas áreas en un desplegable, con el contador en la etiqueta. */
export function MessageAreaSelect({ accounts, pendingByAccount, totalPending, selected, onSelect, className }: AreaFilterProps & { className?: string }) {
  const options = useMemo(
    () => messageAreaPills(accounts, pendingByAccount, totalPending).map((option) => ({
      value: option.id ?? "",
      label: option.pending > 0 ? `${option.name} (${option.pending})` : option.name,
    })),
    [accounts, pendingByAccount, totalPending],
  );
  return <Select options={options} value={selected ?? ""} onChange={(value) => onSelect(value || null)} aria-label="Filtrar mensajes por área" className={className} />;
}
