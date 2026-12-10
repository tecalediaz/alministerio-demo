"use client";

import type { InputHTMLAttributes } from "react";
import { IconSearch, IconX } from "@/components/ui/icons";

/** Buscador con ícono y botón para limpiar. Controlado (`value` + `onChange`) o nativo dentro de un form GET (`name` + `defaultValue`). */
export function SearchInput({
  value,
  onValueChange,
  className = "",
  placeholder = "Buscar",
  "aria-label": ariaLabel,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "type"> & {
  value?: string;
  onValueChange?: (value: string) => void;
}) {
  const controlled = value !== undefined;
  return (
    <div className={`relative min-w-0 ${className}`.trim()}>
      <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        className="input pl-8 [&::-webkit-search-cancel-button]:hidden"
        {...(controlled ? { value, onChange: (event) => onValueChange?.(event.target.value) } : {})}
        {...rest}
        style={controlled && value ? { paddingRight: "2rem" } : undefined}
      />
      {controlled && value ? (
        <button type="button" aria-label="Limpiar búsqueda" onClick={() => onValueChange?.("")} className="absolute right-1 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--muted-bg)] hover:text-[var(--foreground)]">
          <IconX size={14} />
        </button>
      ) : null}
    </div>
  );
}
