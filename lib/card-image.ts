export const CARD_IMAGE_MAX_BYTES = 20 * 1024 * 1024;

export function cardImageError(file: { type: string; size: number }): string | null {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return "Usá una imagen JPG, PNG o WebP.";
  }
  if (!file.size) return "La imagen está vacía. Elegí otro archivo.";
  if (file.size > CARD_IMAGE_MAX_BYTES) return "La imagen no puede superar 20 MB.";
  return null;
}
