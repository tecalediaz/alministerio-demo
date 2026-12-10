import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { PwaBootstrap } from "@/components/pwa-bootstrap";
import { themeInitScript } from "@/lib/theme";
import { DemoBanner } from "@/components/demo/demo-banner";
import { isDemoMode } from "@/lib/demo/mode";
import "./globals.css";

const sans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#e1e8f0",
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
        className={`${sans.variable} ${mono.variable} min-h-dvh overflow-x-clip antialiased`}
      >
        <Script id="alministerio-theme-init" strategy="beforeInteractive">
          {themeInitScript()}
        </Script>
        <ThemeProvider>
          <PwaBootstrap />
          {isDemoMode() ? <DemoBanner /> : null}
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
