"use client";

import { Select } from "@/components/select";
import type { CalendarSelection } from "@/lib/al-calendario/calendar-access";

export type CalendarAreaOption = { slug: string; name: string };

export function CalendarAreaFilter({
  selection,
  onChange,
  areaOptions,
  canUseGeneral,
  className = "",
}: {
  selection: CalendarSelection;
  onChange: (s: CalendarSelection) => void;
  areaOptions: CalendarAreaOption[];
  canUseGeneral: boolean;
  className?: string;
}) {
  const value = selection.kind === "area" ? selection.areaSlug : selection.kind;
  return (
    <Select
      aria-label="Filtrar agenda"
      value={value}
      onChange={(v) =>
        onChange(
          v === "all"
            ? { kind: "all" }
            : v === "general"
              ? { kind: "general" }
              : { kind: "area", areaSlug: v },
        )
      }
      options={[
        { value: "all", label: "Todas mis áreas" },
        ...(canUseGeneral ? [{ value: "general", label: "Agenda general" }] : []),
        ...areaOptions.map((a) => ({ value: a.slug, label: a.name })),
      ]}
      className={className}
    />
  );
}

export function CalendarTargetSelector({
  id,
  value,
  onChange,
  areaOptions,
  canUseGeneral,
  disabled,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  areaOptions: CalendarAreaOption[];
  canUseGeneral: boolean;
  disabled?: boolean;
}) {
  const options = [
    ...(canUseGeneral ? [{ value: "general", label: "Agenda general" }] : []),
    ...areaOptions.map((a) => ({ value: a.slug, label: a.name })),
  ];
  if (options.length === 1) {
    return <p className="text-sm text-[var(--foreground)]">{options[0].label}</p>;
  }
  return (
    <Select
      id={id}
      aria-label="Agenda del evento"
      value={value}
      onChange={onChange}
      options={options}
      placeholder="Elegí la agenda del evento"
      disabled={disabled}
      className="w-full"
    />
  );
}
