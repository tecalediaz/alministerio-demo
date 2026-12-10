/** Intenta la API moderna y usa el comando de copia como respaldo. */
export async function copyWithFallback(write: (() => Promise<void>) | null, fallback: () => boolean, timeoutMs = 1500): Promise<boolean> {
  if (write) {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        write(),
        new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error("clipboard timeout")), timeoutMs); }),
      ]);
      return true;
    } catch { /* Probar la alternativa. */ }
    finally { if (timeout) clearTimeout(timeout); }
  }
  try { return fallback(); }
  catch { return false; }
}

export function copyMessageText(text: string): Promise<boolean> {
  const modern = navigator.clipboard?.writeText ? () => navigator.clipboard.writeText(text) : null;
  return copyWithFallback(modern, () => {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.top = "-10000px";
    document.body.appendChild(field);
    field.select();
    try { return document.execCommand("copy"); }
    finally { field.remove(); }
  });
}
