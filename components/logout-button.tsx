"use client";

import { logoutAction } from "@/app/actions/auth";
import { PendingSubmitButton } from "@/components/pending-submit-button";
import { IconLogout } from "@/components/ui/icons";

/** Fila "Cerrar sesión" de la barra lateral. En modo íconos queda solo el ícono. */
export function LogoutButton() {
  return (
    <form action={logoutAction}>
      <PendingSubmitButton busyLabel="Cerrando…" variant="muted" title="Cerrar sesión" className="nav-item w-full">
        <span className="inline-flex items-center gap-2.5">
          <IconLogout />
          <span className="nav-label">Cerrar sesión</span>
        </span>
      </PendingSubmitButton>
    </form>
  );
}
