"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { useToast } from "@/components/ui/toast";
import { NO_ACCESS_MESSAGE, NO_ACCESS_PARAM, NO_ACCESS_VALUE } from "@/lib/auth/auth-messages";

/**
 * El middleware redirige con `?aviso=sin-acceso` cuando falta permiso. Muestra el
 * motivo una vez y saca el parámetro de la dirección sin volver a pedir la página.
 */
export function NoAccessNotice() {
  const params = useSearchParams();
  const pathname = usePathname();
  const toast = useToast();
  const shownFor = useRef<string | null>(null);
  const aviso = params.get(NO_ACCESS_PARAM);

  useEffect(() => {
    if (aviso !== NO_ACCESS_VALUE) {
      shownFor.current = null;
      return;
    }
    const key = `${pathname}?${params.toString()}`;
    if (shownFor.current === key) return;
    shownFor.current = key;
    toast.error(NO_ACCESS_MESSAGE);
    const rest = new URLSearchParams(params.toString());
    rest.delete(NO_ACCESS_PARAM);
    const search = rest.toString();
    window.history.replaceState(window.history.state, "", `${pathname}${search ? `?${search}` : ""}${window.location.hash}`);
  }, [aviso, params, pathname, toast]);

  return null;
}
