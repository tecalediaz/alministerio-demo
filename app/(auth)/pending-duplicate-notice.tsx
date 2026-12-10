export function PendingDuplicateNotice() {
  return (
    <p
      role="alert"
      className="rounded-md bg-[var(--destructive)]/10 px-3 py-2 text-sm text-[var(--destructive)]"
    >
      Ese correo ya está pendiente de aprobación. Esperá a que un administrador
      acepte la solicitud, o contactate con el desarrollador de la página en{" "}
      <a
        href="https://tecalediaz.com"
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium underline underline-offset-2"
      >
        tecalediaz.com
      </a>
      .
    </p>
  );
}
