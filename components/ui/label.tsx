import type { ReactNode } from "react";

/**
 * Texto que se acorta en celular: `<ShortLabel long="Siguiente página" short="Siguiente" />`.
 * Si no se pasa `short`, en celular queda solo el ícono vecino y el texto pasa a lectores de pantalla.
 */
export function ShortLabel({ long, short }: { long: ReactNode; short?: ReactNode }) {
  if (short == null) return <span className="max-sm:sr-only">{long}</span>;
  return (
    <>
      <span className="label-long">{long}</span>
      <span className="label-short">{short}</span>
    </>
  );
}
