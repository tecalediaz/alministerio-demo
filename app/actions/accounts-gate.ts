"use server";

import { redirect } from "next/navigation";
import { canAccessPortfoliosArea } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import { safeAccountsNextPath } from "@/lib/auth/accounts-gate-token";
import {
  ACCOUNTS_CODE_MAX_FAILURES,
  accountsAccessCodeConfigured,
  accountsAccessCodeMatches,
  clearAccountsCodeAttempts,
  reserveAccountsCodeAttempt,
} from "@/lib/auth/accounts-access-code";
import { setAccountsGateCookie } from "@/lib/auth/accounts-gate";

export type AccountsGateState = {
  error?: string;
};

export async function unlockAccountsAction(
  _prev: AccountsGateState,
  formData: FormData,
): Promise<AccountsGateState> {
  const session = await getSession();
  if (!session || !canAccessPortfoliosArea(session)) {
    return { error: "Sin permiso." };
  }

  if (!accountsAccessCodeConfigured()) {
    return { error: "El código de Cuentas no está configurado. Avisá a Administración." };
  }

  if (!(await reserveAccountsCodeAttempt(session.sub))) {
    return {
      error: `Superaste los ${ACCOUNTS_CODE_MAX_FAILURES} intentos. Esperá 15 minutos y probá de nuevo.`,
    };
  }

  const code = String(formData.get("code") ?? "");
  if (!accountsAccessCodeMatches(code)) {
    return { error: "Código incorrecto." };
  }

  await clearAccountsCodeAttempts(session.sub);

  await setAccountsGateCookie(session.sub);
  redirect(safeAccountsNextPath(formData.get("next")));
}
