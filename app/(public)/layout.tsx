import Link from "next/link";
import { btnSecondary } from "@/lib/ui/styles";
import {
  CONTACTO_EMAIL,
  ORGANISMO,
  ORGANISMO_DOMICILIO,
  ORGANISMO_JURISDICCION,
} from "@/lib/public-site";

const shell = "mx-auto w-full max-w-5xl px-5 sm:px-8";
const footLink =
  "rounded-sm underline-offset-4 outline-none hover:text-[var(--foreground)] hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ring)]";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--background)] text-[var(--foreground)]">
      <header
        className={`${shell} flex items-center justify-between gap-4 pb-4 pt-[calc(1.25rem+env(safe-area-inset-top,0px))]`}
      >
        <Link
          href="/"
          aria-label="AlMinisterio, inicio"
          className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <img src="/logo.svg" alt="" width={280} height={38} className="h-7 w-auto dark:hidden" decoding="async" />
          <img src="/Logo-dark.svg" alt="" width={280} height={38} className="hidden h-7 w-auto dark:block" decoding="async" />
        </Link>
        <Link href="/login" className={btnSecondary}>
          Iniciar sesión
        </Link>
      </header>

      <main id="contenido" className="flex-1">
        {children}
      </main>

      <footer className="mt-20 border-t border-[var(--border)]">
        <div
          className={`${shell} flex flex-col gap-6 pt-8 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] text-sm text-[var(--muted)] md:flex-row md:items-start md:justify-between`}
        >
          <div className="max-w-md">
            <p className="font-semibold text-[var(--foreground)]">{ORGANISMO}</p>
            <p className="mt-1">{ORGANISMO_JURISDICCION}</p>
            <p className="mt-3">{ORGANISMO_DOMICILIO}</p>
            <p className="mt-1">
              <a href={`mailto:${CONTACTO_EMAIL}`} className={`${footLink} break-all`}>
                {CONTACTO_EMAIL}
              </a>
            </p>
          </div>
          <nav aria-label="Enlaces del pie" className="flex flex-col gap-2 md:items-end">
            <Link href="/privacidad" className={footLink}>
              Política de privacidad
            </Link>
            <Link href="/privacidad#borrar-datos" className={footLink}>
              Pedir el borrado de mis datos
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
