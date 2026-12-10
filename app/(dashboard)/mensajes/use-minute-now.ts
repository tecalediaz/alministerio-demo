"use client";

import { useSyncExternalStore } from "react";

// Un solo reloj para toda la bandeja: avanza cada minuto mientras haya tarjetas que lo usen.
let current = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  current = Date.now();
  if (!timer) {
    timer = setInterval(() => {
      current = Date.now();
      for (const notify of listeners) notify();
    }, 60_000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) { clearInterval(timer); timer = undefined; }
  };
}

/**
 * La hora actual en milisegundos, actualizada cada minuto. En el servidor y al hidratar es `null`:
 * lo que depende de la hora se muestra recién en el navegador, así no difiere del HTML del servidor.
 */
export function useMinuteNow(): number | null {
  return useSyncExternalStore(subscribe, () => current, () => null);
}
