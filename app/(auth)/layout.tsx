import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--background)] px-4 pt-[calc(2.5rem+env(safe-area-inset-top,0px))] pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))]">
      <Link
        href="/"
        className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        aria-label="Alministerio"
      >
        <img
          src="/logo.svg"
          alt="Alministerio"
          width={280}
          height={38}
          className="h-9 w-auto max-w-[min(100vw-2rem,16rem)] dark:hidden"
          decoding="async"
        />
        <img
          src="/Logo-dark.svg"
          alt="Alministerio"
          width={280}
          height={38}
          className="hidden h-9 w-auto max-w-[min(100vw-2rem,16rem)] dark:block"
          decoding="async"
        />
      </Link>
      <div className="glass relative mt-8 w-full max-w-sm rounded-2xl p-6 shadow-sm sm:p-7">
        {children}
      </div>
    </div>
  );
}
