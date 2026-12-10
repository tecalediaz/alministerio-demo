"use server";

import { redirect } from "next/navigation";
import { canAccessPortfoliosArea } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session";
import {
  accountsAccessCodeMatches,
  safeAccountsNextPath,
} from "@/lib/auth/accounts-gate-token";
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

  const code = String(formData.get("code") ?? "");
  if (!accountsAccessCodeMatches(code)) {
    return { error: "Código incorrecto." };
  }

  await setAccountsGateCookie(session.sub);
  redirect(safeAccountsNextPath(formData.get("next")));
}
