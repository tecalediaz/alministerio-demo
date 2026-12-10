import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { isDemoMode } from "./demo/mode";
import { demoDeleteObject, demoGetObject, demoPutObject, demoUsedBytes } from "./demo/object-store";

function client(): S3Client | null {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKey = process.env.R2_ACCESS_KEY_ID;
  const secret = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME;
  if (!accountId || !accessKey || !secret || !bucket) return null;
  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: accessKey, secretAccessKey: secret },
  });
}

export function r2Configured(): boolean {
  if (isDemoMode()) return true;
  return client() !== null;
}

/** Tope fijo de almacenamiento del bucket R2 (10 gibibytes). */
export const R2_STORAGE_CAP_BYTES = 10 * 1024 * 1024 * 1024;

export function r2StorageQuotaBytes(): number {
  return R2_STORAGE_CAP_BYTES;
}

/** Suma el tamaño de todos los objetos del bucket (paginado). */
export async function getBucketTotalUsedBytesR2(): Promise<number> {
  if (isDemoMode()) return demoUsedBytes();
  const c = client();
  const bucket = process.env.R2_BUCKET_NAME;
  if (!c || !bucket) {
    throw new Error("R2 is not configured");
  }
  let total = 0;
  let continuationToken: string | undefined;
  let pages = 0;
  const maxPages = 50_000;
  do {
    const res = await c.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        MaxKeys: 1000,
        ContinuationToken: continuationToken,
      }),
    );
    for (const o of res.Contents ?? []) {
      if (o.Size !== undefined) total += o.Size;
    }
    continuationToken = res.IsTruncated
      ? res.NextContinuationToken
      : undefined;
    pages++;
    if (pages > maxPages) break;
  } while (continuationToken);
  return total;
}

export async function putObjectR2(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string,
): Promise<void> {
  if (isDemoMode()) return demoPutObject(key, body, contentType);
  const c = client();
  const bucket = process.env.R2_BUCKET_NAME;
  if (!c || !bucket) {
    throw new Error("R2 is not configured");
  }

  const incoming = body.byteLength;
  let previous = 0;
  try {
    const head = await c.send(
      new HeadObjectCommand({ Bucket: bucket, Key: key }),
    );
    previous = Number(head.ContentLength ?? 0);
  } catch {
    /* objeto nuevo */
  }

  const used = await getBucketTotalUsedBytesR2();
  const nextTotal = used - previous + incoming;
  if (nextTotal > R2_STORAGE_CAP_BYTES) {
    throw new Error(
      "Almacenamiento R2 lleno (tope 10 GiB). Eliminá archivos o avisá a un admin.",
    );
  }

  await c.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );
}

export async function getObjectBufferR2(key: string): Promise<Buffer | null> {
  if (isDemoMode()) return demoGetObject(key)?.body ?? null;
  const c = client();
  const bucket = process.env.R2_BUCKET_NAME;
  if (!c || !bucket) return null;
  try {
    const res = await c.send(
      new GetObjectCommand({ Bucket: bucket, Key: key }),
    );
    const bytes = await res.Body?.transformToByteArray();
    if (!bytes) return null;
    return Buffer.from(bytes);
  } catch {
    return null;
  }
}

/** Stream del objeto (sin cargar todo en memoria); para descargas vía app. */
export async function getObjectWebStreamR2(
  key: string,
): Promise<ReadableStream | null> {
  if (isDemoMode()) {
    const stored = demoGetObject(key);
    return stored ? new Blob([new Uint8Array(stored.body)]).stream() : null;
  }
  const c = client();
  const bucket = process.env.R2_BUCKET_NAME;
  if (!c || !bucket) return null;
  try {
    const res = await c.send(
      new GetObjectCommand({ Bucket: bucket, Key: key }),
    );
    const body = res.Body;
    if (!body) return null;
    return body.transformToWebStream();
  } catch {
    return null;
  }
}

export async function deleteObjectR2(key: string): Promise<void> {
  if (isDemoMode()) return demoDeleteObject(key);
  const c = client();
  const bucket = process.env.R2_BUCKET_NAME;
  if (!c || !bucket) return;
  try {
    await c.send(
      new DeleteObjectCommand({ Bucket: bucket, Key: key }),
    );
  } catch {
    // Mejor esfuerzo: el objeto puede no existir o R2 fallar; el borrado en DB sigue.
  }
}

export async function getSignedGetUrl(
  key: string,
  expiresSeconds = 3600,
): Promise<string> {
  const c = client();
  const bucket = process.env.R2_BUCKET_NAME;
  if (!c || !bucket) {
    throw new Error("R2 is not configured");
  }
  const cmd = new GetObjectCommand({ Bucket: bucket, Key: key });
  return getSignedUrl(c, cmd, { expiresIn: expiresSeconds });
}

/** Metadatos del objeto en R2 (para confirmar subida). */
export async function headObjectR2(
  key: string,
): Promise<{ contentLength: number; contentType: string | null } | null> {
  if (isDemoMode()) {
    const stored = demoGetObject(key);
    return stored ? { contentLength: stored.body.byteLength, contentType: stored.contentType } : null;
  }
  const c = client();
  const bucket = process.env.R2_BUCKET_NAME;
  if (!c || !bucket) return null;
  try {
    const res = await c.send(
      new HeadObjectCommand({ Bucket: bucket, Key: key }),
    );
    const len = Number(res.ContentLength ?? 0);
    return {
      contentLength: Number.isFinite(len) ? len : 0,
      contentType: res.ContentType ?? null,
    };
  } catch {
    return null;
  }
}


