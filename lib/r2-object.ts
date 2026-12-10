import "server-only";
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";

let cached: { signature: string; client: S3Client } | null = null;

/** Mismo cliente que `lib/r2.ts`, reutilizado entre pedidos de la misma instancia. */
function client(): { client: S3Client; bucket: string } | null {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKey = process.env.R2_ACCESS_KEY_ID;
  const secret = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME;
  if (!accountId || !accessKey || !secret || !bucket) return null;
  const signature = `${accountId}:${accessKey}`;
  if (cached?.signature !== signature) {
    cached = {
      signature,
      client: new S3Client({
        region: "auto",
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId: accessKey, secretAccessKey: secret },
      }),
    };
  }
  return { client: cached.client, bucket };
}

/** Un solo GET a R2: el cuerpo y el tipo salen de la misma respuesta (antes era HEAD + GET). */
export async function getObjectWithTypeR2(
  key: string,
): Promise<{ stream: ReadableStream; contentType: string | null } | null> {
  const r2 = client();
  if (!r2) return null;
  try {
    const res = await r2.client.send(new GetObjectCommand({ Bucket: r2.bucket, Key: key }));
    if (!res.Body) return null;
    return { stream: res.Body.transformToWebStream(), contentType: res.ContentType ?? null };
  } catch {
    return null;
  }
}
