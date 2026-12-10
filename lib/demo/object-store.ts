/** Archivos del modo demo: quedan en memoria en lugar de subirse a R2 y se pierden al reiniciar. */
type StoredObject = { body: Buffer; contentType: string };

const MAX_TOTAL_BYTES = 48 * 1024 * 1024;
const globalForDemo = globalThis as typeof globalThis & { demoObjects?: Map<string, StoredObject> };
const objects = (globalForDemo.demoObjects ??= new Map<string, StoredObject>());

export function demoUsedBytes(): number {
  let total = 0;
  for (const item of objects.values()) total += item.body.byteLength;
  return total;
}

export function demoPutObject(key: string, body: Buffer | Uint8Array, contentType: string): void {
  const previous = objects.get(key)?.body.byteLength ?? 0;
  if (demoUsedBytes() - previous + body.byteLength > MAX_TOTAL_BYTES) {
    throw new Error("La demo ya no tiene lugar para más archivos. Se libera sola al reiniciarse.");
  }
  objects.set(key, { body: Buffer.from(body), contentType });
}

export function demoGetObject(key: string): StoredObject | null {
  return objects.get(key) ?? null;
}

export function demoDeleteObject(key: string): void {
  objects.delete(key);
}

export function demoClearObjects(): void {
  objects.clear();
}
