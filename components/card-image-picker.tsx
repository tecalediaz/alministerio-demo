"use client";

import { useEffect, useRef, useState } from "react";
import { cardImageError } from "@/lib/card-image";

/** Shared cover picker: validate before replacing a usable selection, and retain the file on errors. */
export function CardImagePicker({
  id,
  name = "image",
  imageUrl = null,
  required = false,
  disabled = false,
  landscape = false,
  stretch = false,
  matchFields = false,
}: {
  id: string;
  name?: string;
  imageUrl?: string | null;
  required?: boolean;
  disabled?: boolean;
  landscape?: boolean;
  /** Desktop only: fill the grid row when a taller column sits beside this picker. */
  stretch?: boolean;
  /** Alta de destacados: alto de los campos en desktop; caja corta al apilarse. */
  matchFields?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const selectedRef = useRef<File | null>(null);
  const requestRef = useRef(0);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [validating, setValidating] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => () => { requestRef.current += 1; }, []);

  function setInputFile(selected: File | null) {
    const input = inputRef.current;
    if (!input) return;
    if (!selected) { input.value = ""; return; }
    const transfer = new DataTransfer();
    transfer.items.add(selected);
    input.files = transfer.files;
  }

  async function takeFile(next: File | null) {
    if (disabled) return;
    if (!next) { setInputFile(selectedRef.current); return; }
    const request = ++requestRef.current;
    // The native chooser has already changed its files; restore the last valid selection first.
    setInputFile(selectedRef.current);
    const invalid = cardImageError(next);
    if (invalid) {
      inputRef.current?.setCustomValidity("");
      setValidating(false);
      setError(invalid);
      return;
    }
    setError("");
    setValidating(true);
    inputRef.current?.setCustomValidity("Esperá a que termine de cargar la imagen.");
    const url = URL.createObjectURL(next);
    try {
      const image = new window.Image();
      image.src = url;
      await image.decode();
      if (request !== requestRef.current) return;
      selectedRef.current = next;
      setInputFile(next);
      setFile(next);
    } catch {
      if (request === requestRef.current) setError("No pudimos leer la imagen. Elegí otro archivo JPG, PNG o WebP.");
    } finally {
      URL.revokeObjectURL(url);
      if (request === requestRef.current) {
        inputRef.current?.setCustomValidity("");
        setValidating(false);
      }
    }
  }

  const previewUrl = preview ?? imageUrl;
  const fillRow = landscape && stretch;
  const frame = matchFields
    ? "min-h-0 flex-1"
    : fillRow
      ? "aspect-[16/10] min-h-[11rem] lg:aspect-auto lg:flex-1"
      : landscape
        ? "aspect-[16/10] min-h-[11rem]"
        : "aspect-[3/4]";
  const shell = matchFields
    ? "flex h-40 min-w-0 flex-col sm:h-44 lg:h-auto lg:min-h-0 lg:self-stretch"
    : fillRow
      ? "min-w-0 lg:flex lg:flex-col lg:self-stretch"
      : "min-w-0";
  return <div className={shell}>
    <input ref={inputRef} id={id} name={name} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
      required={required} disabled={disabled} className="sr-only" aria-label="Foto de la tarjeta"
      aria-describedby={error ? `${id}-error` : undefined}
      onChange={event => void takeFile(event.target.files?.[0] ?? null)} />
    <label htmlFor={id} aria-busy={validating}
      onDragOver={event => { event.preventDefault(); if (!disabled) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => { event.preventDefault(); setDragging(false); if (!disabled) void takeFile(event.dataTransfer.files?.[0] ?? null); }}
      className={`relative flex w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-dashed border-[var(--border)] ${frame} ${dragging ? "bg-[var(--accent)]/10" : "bg-[var(--muted-bg)]/40"} ${disabled ? "pointer-events-none opacity-60" : ""}`}>
      {previewUrl ? <>
        {/* Local preview and remote proxy both bypass the image optimizer. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={previewUrl} alt="Vista previa de la foto de la tarjeta" className="absolute inset-0 h-full w-full object-cover object-center" />
        <span className="absolute inset-x-0 bottom-0 bg-[var(--background)]/85 px-3 py-2 text-center text-xs font-medium">{validating ? "Cargando imagen…" : "Cambiar imagen"}</span>
      </> : <span className="m-auto grid gap-2 px-3 py-6 text-center text-sm text-[var(--muted)]">
        <span>{validating ? "Cargando imagen…" : "Arrastrá una imagen o hacé clic"}</span>
        <span className="text-xs">JPG, PNG o WebP · hasta 20 MB</span>
      </span>}
    </label>
    {error ? <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-[var(--destructive)]">{error}</p> : null}
  </div>;
}
