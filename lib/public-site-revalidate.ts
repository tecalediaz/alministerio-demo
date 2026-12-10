import { after } from "next/server";

/**
 * Avisa al sitio público (el sitio público) que cambió contenido que muestra,
 * para que no espere los 120 segundos de su caché.
 * Corre con `after`: no demora la respuesta del panel y un fallo no rompe el guardado.
 * Sin `PUBLIC_SITE_REVALIDATE_URL` o `PUBLIC_SITE_REVALIDATE_SECRET` no hace nada.
 */
export function notifyPublicSite(): void {
  const url = process.env.PUBLIC_SITE_REVALIDATE_URL?.trim();
  const secret = process.env.PUBLIC_SITE_REVALIDATE_SECRET?.trim();
  if (!url || !secret) return;
  after(async () => {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${secret}` },
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) console.warn(`[sitio público] revalidación respondió ${response.status}`);
    } catch (error) {
      console.warn("[sitio público] no se pudo revalidar", error);
    }
  });
}
