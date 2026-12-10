import type { ClientAccountDoc } from "@/lib/social-account-doc/client-doc";

export type SerializedAccountTableRow = {
  id: string;
  slug: string;
  name: string;
  updatedAt: string;
  /** Sin contraseñas: solo si hay una y su referencia. */
  doc: ClientAccountDoc;
};
