"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadSessionPayloadForUserId } from "@/lib/auth/load-session-payload";
import { setSessionCookie, signSession } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/demo/mode";
import { DEMO_USERS } from "@/lib/demo/users";

/** Entra como uno de los usuarios de prueba. Fuera del modo demo no hace nada. */
export async function demoLoginAction(formData: FormData): Promise<void> {
  if (!isDemoMode()) redirect("/login");
  const user = DEMO_USERS.find((item) => item.key === formData.get("user"));
  const payload = user ? await loadSessionPayloadForUserId(user.id) : null;
  if (!payload) redirect("/login");
  await setSessionCookie(await signSession(payload));
  revalidatePath("/");
  redirect("/");
}
