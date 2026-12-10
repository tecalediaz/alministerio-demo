/** Only known diagnostics become user-facing copy; never expose SQL, credentials or stack traces. */
function diagnostics(error: unknown): string {
  const parts: string[] = [];
  let current = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth++) {
    const detail = current as { name?: unknown; code?: unknown; message?: unknown; cause?: unknown };
    for (const value of [detail.name, detail.code, detail.message]) {
      if (typeof value === "string") parts.push(value);
    }
    current = detail.cause;
  }
  return parts.join(" ");
}

export function formRequestError(error: unknown): string {
  const detail = diagnostics(error);
  let reason = "El servidor no pudo completar el guardado. Intentá nuevamente; si persiste, avisá a Redes y sistemas.";
  if (/body.*(?:exceed|limit)|payload too large|request entity too large|\b413\b/i.test(detail)) {
    reason = "La carga supera el tamaño que admite el servidor. Las fotos de tarjeta permiten hasta 20 MB; si cumplen ese límite, avisá a Redes y sistemas.";
  } else if (/unexpected end of form|unexpected end of multipart/i.test(detail)) {
    reason = "La carga del archivo se interrumpió antes de llegar completa al servidor. Reintentá; si persiste, avisá a Redes y sistemas.";
  } else if (/failed to fetch|network|fetch failed|ECONN|ETIMEDOUT|timeout/i.test(detail)) {
    reason = "No se pudo completar la conexión con el servidor. Revisá tu conexión e intentá nuevamente.";
  }
  return `${reason} Tus datos y archivos siguen en el formulario.`;
}

export function programaSaveError(error: unknown, step: "database" | "image"): string {
  const detail = diagnostics(error);
  if (step === "image") {
    if (/Almacenamiento R2 lleno/i.test(detail)) return "El almacenamiento de imágenes está lleno. Avisá a Redes y sistemas para liberar espacio.";
    if (/AccessDenied|InvalidAccessKeyId|SignatureDoesNotMatch|NoSuchBucket|not configured/i.test(detail)) {
      return "No se pudo subir la foto: revisá la configuración y los permisos del almacenamiento con Redes y sistemas.";
    }
    return "No se pudo subir la foto al almacenamiento. Reintentá; si persiste, avisá a Redes y sistemas.";
  }
  if (/42P01|42703/i.test(detail)) return "No se pudo guardar el programa: falta actualizar la estructura de la base de datos. Avisá a Redes y sistemas.";
  if (/DATABASE_URL is not set|28P01|28000/i.test(detail)) return "No se pudo guardar el programa: revisá la configuración de la base de datos con Redes y sistemas.";
  if (/ECONN|ETIMEDOUT|timeout|fetch failed|network/i.test(detail)) return "No se pudo conectar con la base de datos. Intentá nuevamente en unos instantes.";
  return "La base de datos no pudo guardar el programa. Reintentá; si persiste, avisá a Redes y sistemas.";
}
