"use client";

import { useEffect, useState, type RefObject } from "react";

const EVENTS = ["input", "change", "click", "keyup"] as const;
/** Campos técnicos que cambian sin que la persona edite nada (versión, botón elegido al enviar). */
const IGNORED = new Set(["revision", "expectedRevision", "published"]);

/**
 * Valores con nombre del formulario, incluidos los deshabilitados: mientras se guarda
 * el formulario queda deshabilitado y eso no debe contar como cambio.
 */
function snapshotForm(form: HTMLFormElement): string {
  const values: unknown[] = [];
  for (const element of Array.from(form.elements)) {
    if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement)) continue;
    if (!element.name || IGNORED.has(element.name)) continue;
    if (element instanceof HTMLInputElement) {
      if (["submit", "button", "reset", "image"].includes(element.type)) continue;
      if (element.type === "checkbox" || element.type === "radio") {
        values.push([element.name, element.value, element.checked]);
        continue;
      }
      if (element.type === "file") {
        values.push([element.name, Array.from(element.files ?? []).map((file) => [file.name, file.size, file.lastModified])]);
        continue;
      }
    }
    values.push([element.name, element.value]);
  }
  return JSON.stringify(values);
}

/**
 * Indica si lo que hay en el formulario difiere de lo que tenía al montarse
 * (o al cambiar `resetKey`, por ejemplo después de guardar).
 *
 * Compara el contenido real del formulario, así cubre campos controlados, ocultos y archivos.
 * Revisa después de cada interacción en la página, porque algunos controles (selectores,
 * diálogos de confirmación) cambian el formulario desde afuera.
 */
export function useFormDirty(ref: RefObject<HTMLFormElement | null>, resetKey: unknown = 0): boolean {
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    const form = ref.current;
    if (!form) return;
    let baseline = snapshotForm(form);
    let touched = false;
    setDirty(false);
    // Algunos campos ocultos se normalizan en los efectos del primer render: si nadie tocó
    // nada todavía, el punto de partida se vuelve a tomar cuando la pantalla ya se asentó.
    const settle = window.setTimeout(() => {
      if (!touched) baseline = snapshotForm(form);
    }, 300);
    let timer = 0;
    const check = () => {
      touched = true;
      window.clearTimeout(timer);
      // Después del render de React, cuando el formulario ya tiene el valor nuevo.
      timer = window.setTimeout(() => {
        if (form.isConnected) setDirty(snapshotForm(form) !== baseline);
      }, 0);
    };
    for (const name of EVENTS) document.addEventListener(name, check, true);
    return () => {
      window.clearTimeout(settle);
      window.clearTimeout(timer);
      for (const name of EVENTS) document.removeEventListener(name, check, true);
    };
  }, [ref, resetKey]);

  return dirty;
}
