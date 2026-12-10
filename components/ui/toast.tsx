"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconAlert, IconCheck, IconX } from "@/components/ui/icons";

type Toast = { id: number; message: string; tone: "success" | "error" | "info" };
type ToastApi = {
  /** Confirmación breve: "Guardado", "Copiado". Se va sola. */
  success: (message: string) => void;
  /** Falla menor que no necesita un diálogo. Queda hasta que se cierra o pasan 8 s. */
  error: (message: string) => void;
  info: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

/** Avisos breves al pie de la pantalla. Disponible en todo el panel vía `useToast()`. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [mounted, setMounted] = useState(false);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, number>());

  useEffect(() => {
    setMounted(true);
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const push = useCallback(
    (message: string, tone: Toast["tone"]) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-2), { id, message, tone }]);
      timers.current.set(id, window.setTimeout(() => dismiss(id), tone === "error" ? 8000 : 3500));
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push(message, "success"),
      error: (message) => push(message, "error"),
      info: (message) => push(message, "info"),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {mounted
        ? createPortal(
            <div
              aria-live="polite"
              className="pointer-events-none fixed inset-x-0 bottom-0 z-[130] flex flex-col items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:items-end sm:px-5 sm:pb-5"
            >
              {toasts.map((toast) => (
                <div
                  key={toast.id}
                  role={toast.tone === "error" ? "alert" : "status"}
                  className="ui-sheet-in pointer-events-auto flex w-full max-w-sm items-start gap-2 rounded-lg border border-[var(--border)] bg-[var(--foreground)] py-2 pl-3 pr-1.5 text-[13px] text-[var(--card)] shadow-[var(--shadow-md)]"
                >
                  <span className={`mt-0.5 shrink-0 ${toast.tone === "error" ? "text-[#ff9d94]" : toast.tone === "success" ? "text-[#7ddba9]" : ""}`}>
                    {toast.tone === "error" ? <IconAlert /> : toast.tone === "success" ? <IconCheck /> : null}
                  </span>
                  <span className="min-w-0 flex-1 py-0.5">{toast.message}</span>
                  <button type="button" aria-label="Cerrar aviso" onClick={() => dismiss(toast.id)} className="flex size-7 shrink-0 items-center justify-center rounded opacity-70 hover:opacity-100">
                    <IconX size={14} />
                  </button>
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}

const noop: ToastApi = { success: () => {}, error: () => {}, info: () => {} };

export function useToast(): ToastApi {
  return useContext(ToastContext) ?? noop;
}
