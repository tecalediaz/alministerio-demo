import { requestPasswordResetAction } from "@/app/actions/auth";
import { RecoverForm } from "./recover-form";

export const metadata = { title: "Recuperar contraseña" };

export default function RecoverPage() {
  return <RecoverForm action={requestPasswordResetAction} />;
}
