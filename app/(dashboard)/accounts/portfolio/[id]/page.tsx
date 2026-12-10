import { redirect } from "next/navigation";

/**
 * Rutas antiguas /accounts/portfolio/:id → Cuentas (sección reconstruida desde cero).
 */
export default function LegacyPortfolioRedirect() {
  redirect("/accounts");
}
