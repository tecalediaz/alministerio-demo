import type { StructuredSocialAccountDoc } from "@/lib/social-account-doc/schema";

export type SerializedAccountTableRow = {
  id: string;
  slug: string;
  name: string;
  updatedAt: string;
  doc: StructuredSocialAccountDoc;
};
