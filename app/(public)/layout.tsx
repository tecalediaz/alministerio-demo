import Link from "next/link";
import {
  CONTACTO_EMAIL,
  ORGANISMO,
  ORGANISMO_DOMICILIO,
  ORGANISMO_JURISDICCION,
} from "@/lib/public-site";

const shell = "mx-auto w-full max-w-4xl px-4 sm:px-6";
const footLink = "rounded-sm underline-offset-2 hover:text-[var(--foreground)] hover:underline";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--background)] text-[var(--foreground)]">
      <header className="border-b border-[var(--border)] bg-[var(--card)] pt-[env(safe-area-inset-top,0px)]">
        <div className={`${shell} flex h-12 items-center justify-between gap-3 sm:h-14`}>
          <Link href="/" aria-label="AlMinisterio, inicio" className="shrink-0 rounded-md">
            <img src="/logo.svg" alt="" width={280} height={38} className="h-6 w-auto dark:hidden" decoding="async" />
            <img src="/Logo-dark.svg" alt="" width={280} height={38} className="hidden h-6 w-auto dark:block" decoding="async" />
          </Link>
          <Link href="/login" className="btn btn-secondary btn-sm sm:h-[var(--control-h)] sm:px-3 sm:text-sm">
            Iniciar sesión
          </Link>
        </div>
      </header>

      <main id="contenido" className="flex-1">
        {children}
      </main>

      <footer className="mt-12 border-t border-[var(--border)] sm:mt-16">
        <div
          className={`${shell} flex flex-col gap-4 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] text-[13px] text-[var(--muted)] sm:flex-row sm:items-start sm:justify-between sm:gap-8`}
        >
          <div className="max-w-md">
            <p className="font-semibold text-[var(--foreground)]">{ORGANISMO}</p>
            <p className="mt-0.5">{ORGANISMO_JURISDICCION}</p>
            <p className="mt-2">{ORGANISMO_DOMICILIO}</p>
            <p className="mt-0.5">
              <a href={`mailto:${CONTACTO_EMAIL}`} className={`${footLink} break-all`}>
                {CONTACTO_EMAIL}
              </a>
            </p>
          </div>
          <nav aria-label="Enlaces del pie" className="flex shrink-0 flex-col gap-1.5 sm:items-end">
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
