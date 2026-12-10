import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--background)] px-4 pt-[calc(1.25rem+env(safe-area-inset-top,0px))] pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
      <Link href="/" className="rounded-md" aria-label="AlMinisterio, inicio">
        <img
          src="/logo.svg"
          alt=""
          width={280}
          height={38}
          className="h-7 w-auto dark:hidden"
          decoding="async"
        />
        <img
          src="/Logo-dark.svg"
          alt=""
          width={280}
          height={38}
          className="hidden h-7 w-auto dark:block"
          decoding="async"
        />
      </Link>
      <main className="card mt-5 w-full max-w-sm p-4 sm:mt-6 sm:p-6">{children}</main>
    </div>
  );
}
