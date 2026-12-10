import type { NextConfig } from "next";

/**
 * Cabeceras de seguridad. La CSP no restringe scripts ni estilos (Next los inyecta
 * en línea): solo impide que otro sitio muestre el panel en un iframe, los plugins
 * y el cambio de `<base>`. Los iframes que el panel carga (Google Maps) no se ven
 * afectados: no hay `frame-src`.
 */
const BASE_SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];
const FRAME_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/:path*", headers: BASE_SECURITY_HEADERS },
      // Imágenes y PDF de `/api/public/*` los abre el sitio público: un PDF con
      // `object-src 'none'` no se ve en el visor de Chrome.
      { source: "/((?!api/public/).*)", headers: FRAME_HEADERS },
    ];
  },
  async redirects() {
    return [
      { source: "/drive", destination: "/", permanent: true },
      { source: "/drive/:path*", destination: "/", permanent: true },
      { source: "/aldrive", destination: "/", permanent: true },
      { source: "/aldrive/:path*", destination: "/", permanent: true },
      { source: "/api/drive/:path*", destination: "/", permanent: true },
      { source: "/api/aldrive/:path*", destination: "/", permanent: true },
      { source: "/treyo", destination: "/", permanent: true },
      { source: "/treyo/:path*", destination: "/", permanent: true },
      { source: "/altrelo", destination: "/", permanent: true },
      { source: "/altrelo/:path*", destination: "/", permanent: true },
      { source: "/content", destination: "/", permanent: true },
      { source: "/content/:path*", destination: "/", permanent: true },
      { source: "/algenda", destination: "/", permanent: true },
      { source: "/algenda/:path*", destination: "/", permanent: true },
      { source: "/contenido", destination: "/", permanent: true },
      { source: "/contenido/:path*", destination: "/", permanent: true },
      { source: "/tareas", destination: "/", permanent: true },
      { source: "/tareas/:path*", destination: "/", permanent: true },
      { source: "/library", destination: "/", permanent: true },
      { source: "/library/:path*", destination: "/", permanent: true },
      { source: "/users/activity", destination: "/users", permanent: true },
      { source: "/users/activity/:path*", destination: "/users", permanent: true },
      { source: "/settings/roles", destination: "/?settings=1", permanent: true },
      { source: "/settings/roles/:path*", destination: "/?settings=1", permanent: true },
      { source: "/settings", destination: "/?settings=1", permanent: false },
      { source: "/settings/:path*", destination: "/?settings=1", permanent: true },
      { source: "/review", destination: "/", permanent: true },
      { source: "/publish/:id", destination: "/", permanent: true },
      { source: "/al-formularios", destination: "/", permanent: true },
      { source: "/al-formularios/:path*", destination: "/", permanent: true },
      { source: "/api/al-formularios/:path*", destination: "/", permanent: true },
      { source: "/f", destination: "/", permanent: true },
      { source: "/f/:path*", destination: "/", permanent: true },
    ];
  },
  /** pdf-parse usa fs; si se empaqueta con Turbopack/Webpack puede fallar. */
  serverExternalPackages: ["fontkit", "pdf-parse", "pdfjs-dist", "@electric-sql/pglite"],
  /** Solo en el deploy de demo: PGlite carga su `.wasm` y `.data` desde disco. */
  ...(process.env.DEMO_MODE === "1"
    ? { outputFileTracingIncludes: { "/**": ["./node_modules/@electric-sql/pglite/dist/pglite.*"] } }
    : {}),
  /**
   * Límite de cuerpo de las acciones: un trámite puede llevar documentos por hasta
   * 64 MB (`lib/tramite-documents.ts`) más la imagen de 20 MB (`lib/card-image.ts`)
   * en el mismo envío, más el multipart. Por eso no baja de 90 MB.
   */
  /**
   * Next 15: el default de `dynamic` en caché del router cliente es 0 s → cada ida/vuelta
   * en rutas dinámicas refetch-ea todo. Un valor moderado hace instantáneo “atrás” y saltos
   * recientes en Cuentas/Tabla; `router.refresh()` tras mutaciones sigue alineando datos.
   */
  experimental: {
    // Middleware clones the request before Server Actions; its default 10 MB
    // truncates accepted covers. Keep both transport limits aligned.
    middlewareClientMaxBodySize: "90mb",
    serverActions: {
      bodySizeLimit: "90mb",
    },
    staleTimes: {
      dynamic: 45,
      static: 180,
    },
  },
};

export default nextConfig;
