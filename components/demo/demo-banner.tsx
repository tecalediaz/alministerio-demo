/**
 * Aviso de que todo lo que se ve es ficticio. Solo se renderiza en modo demo.
 * Flota abajo y no recibe clics: no corre el diseño ni tapa botones.
 */
export function DemoBanner() {
  return (
    <p
      role="note"
      className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] z-[100] mx-auto w-fit max-w-[calc(100%-1.5rem)] rounded-full bg-amber-300/95 px-3 py-1 text-center text-xs font-medium text-black shadow-md"
    >
      <span className="sm:hidden">Demo · datos ficticios</span>
      <span className="hidden sm:inline">Demo con datos ficticios · los cambios se borran solos y no hay servicios reales conectados</span>
    </p>
  );
}
