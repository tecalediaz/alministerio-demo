import { PENDING_APPROVAL_MESSAGE } from "@/lib/auth/auth-messages";

export function PendingDuplicateNotice() {
  return (
    <p role="alert" className="banner banner-warning">
      {PENDING_APPROVAL_MESSAGE}
    </p>
  );
}
