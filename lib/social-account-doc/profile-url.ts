/** Enlace de perfil aceptable: `https://` o `http://`, con dominio y sin usuario/clave en la URL. */
export function isSafeProfileUrl(value: string | undefined | null): boolean {
  const raw = (value ?? "").trim();
  if (!/^https?:\/\//i.test(raw)) return false;
  try {
    const url = new URL(raw);
    return (url.protocol === "https:" || url.protocol === "http:") && !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}
