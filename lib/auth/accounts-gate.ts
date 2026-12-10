import { cookies } from "next/headers";
import {
  ACCOUNTS_GATE_COOKIE,
  ACCOUNTS_JUST_UNLOCKED_COOKIE,
  ACCOUNTS_JUST_UNLOCKED_TTL_SECONDS,
  signAccountsGateToken,
  verifyAccountsGateToken,
} from "@/lib/auth/accounts-gate-token";

function cookieBase() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

export async function hasValidAccountsGate(userId: string): Promise<boolean> {
  const jar = await cookies();
  const token = jar.get(ACCOUNTS_GATE_COOKIE)?.value;
  if (!token) return false;
  return verifyAccountsGateToken(token, userId);
}

export async function setAccountsGateCookie(userId: string): Promise<void> {
  const token = await signAccountsGateToken(userId);
  const jar = await cookies();
  const base = cookieBase();
  jar.set(ACCOUNTS_GATE_COOKIE, token, base);
  jar.set(ACCOUNTS_JUST_UNLOCKED_COOKIE, "1", {
    ...base,
    maxAge: ACCOUNTS_JUST_UNLOCKED_TTL_SECONDS,
  });
}

export async function clearAccountsGateCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(ACCOUNTS_GATE_COOKIE);
  jar.delete(ACCOUNTS_JUST_UNLOCKED_COOKIE);
}
