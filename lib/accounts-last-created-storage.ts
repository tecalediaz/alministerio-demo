const KEY = "alministerio.accounts.lastCreated";
const MAX_AGE_MS = 15 * 60 * 1000;

export type AccountsLastCreatedStored = {
  id: string;
  name: string;
  slug: string;
  savedAt: number;
};

export function storeLastCreatedAccount(row: {
  id: string;
  name: string;
  slug: string;
}): void {
  if (typeof window === "undefined") return;
  try {
    const payload: AccountsLastCreatedStored = {
      ...row,
      savedAt: Date.now(),
    };
    sessionStorage.setItem(KEY, JSON.stringify(payload));
  } catch {
    /* quota / modo privado */
  }
}

export function clearLastCreatedAccount(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function readLastCreatedAccount(): AccountsLastCreatedStored | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<AccountsLastCreatedStored>;
    if (
      typeof p?.id !== "string" ||
      typeof p?.name !== "string" ||
      typeof p?.slug !== "string" ||
      typeof p?.savedAt !== "number"
    ) {
      sessionStorage.removeItem(KEY);
      return null;
    }
    if (Date.now() - p.savedAt > MAX_AGE_MS) {
      sessionStorage.removeItem(KEY);
      return null;
    }
    return p as AccountsLastCreatedStored;
  } catch {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    return null;
  }
}
