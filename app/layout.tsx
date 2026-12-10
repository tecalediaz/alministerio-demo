import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Public_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { PwaBootstrap } from "@/components/pwa-bootstrap";
import { themeInitScript } from "@/lib/theme";
import { DemoBanner } from "@/components/demo/demo-banner";
import { DemoWarmup } from "@/components/demo/demo-warmup";
import { isDemoMode } from "@/lib/demo/mode";
import "./globals.css";

const sans = Public_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export const metadata: Metadata = {
  title: "Alministerio",
  manifest: "/manifest.webmanifest",
  description:
    "Plataforma interna Alministerio: contenido, aprobación y publicación en redes",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Alministerio",
  },
  icons: {
    icon: [{ url: "/isotipo.svg", type: "image/svg+xml" }],
    shortcut: "/isotipo.svg",
    apple: "/icons/apple-touch-icon.png",
  },
  openGraph: {
    title: "Alministerio",
    description:
      "Plataforma interna Alministerio: contenido, aprobación y publicación en redes",
    images: [{ url: "/logo-app.png", alt: "Alministerio" }],
  },
  twitter: {
    card: "summary",
    title: "Alministerio",
    description:
      "Plataforma interna Alministerio: contenido, aprobación y publicación en redes",
    images: ["/logo-app.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${sans.variable} min-h-dvh overflow-x-clip antialiased`}
      >
        <Script id="alministerio-theme-init" strategy="beforeInteractive">
          {themeInitScript()}
        </Script>
        <ThemeProvider>
          <PwaBootstrap />
          {isDemoMode() ? (
            <>
              <DemoBanner />
              <DemoWarmup />
            </>
          ) : null}
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
