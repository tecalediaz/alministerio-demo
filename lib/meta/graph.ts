// Cliente mínimo de la Graph API de Meta. No loguea nada; el token va siempre en el encabezado.
export const GRAPH_VERSION = "v26.0";
export type FetchLike = typeof fetch;

export type GraphResult<T> = { ok: true; data: T } | { ok: false; code: number | null; message: string };

type GraphInput = {
  method: "GET" | "POST" | "DELETE";
  path: string;
  token: string;
  query?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
};

function asObject(v: unknown): Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function asString(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}

export async function graphRequest<T>(fetchImpl: FetchLike, input: GraphInput): Promise<GraphResult<T>> {
  const url = new URL(`https://graph.facebook.com/${GRAPH_VERSION}/${input.path}`);
  for (const [k, v] of Object.entries(input.query ?? {})) url.searchParams.set(k, v);
  const headers: Record<string, string> = { Authorization: `Bearer ${input.token}` };
  if (input.body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetchImpl(url.toString(), {
      method: input.method,
      headers,
      body: input.body !== undefined ? JSON.stringify(input.body) : undefined,
      signal: AbortSignal.timeout(input.timeoutMs ?? 10000),
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      return { ok: false, code: null, message: "Meta no respondió a tiempo" };
    }
    return { ok: false, code: null, message: "No se pudo conectar con Meta" };
  }

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  const error = asObject(asObject(json).error);
  if (Object.keys(error).length > 0 || !res.ok) {
    const code = typeof error.code === "number" ? error.code : null;
    const message = asString(error.message) ?? `Meta respondió con error ${res.status}`;
    return { ok: false, code, message };
  }
  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    return { ok: false, code: null, message: "Meta devolvió una respuesta inválida" };
  }
  return { ok: true, data: json as T };
}

export type MetaPageInfo = {
  pageId: string;
  name: string;
  pageToken: string;
  igUserId: string | null;
  igUsername: string | null;
  /** `true` si no se pudo leer el Instagram de la Página (timeout, error de Meta): no es lo mismo que no tenerlo. */
  igLookupFailed: boolean;
};

export async function listSystemUserPages(fetchImpl: FetchLike, userToken: string): Promise<GraphResult<MetaPageInfo[]>> {
  const res = await graphRequest<{ data?: unknown }>(fetchImpl, {
    method: "GET",
    path: "me/accounts",
    token: userToken,
    query: { fields: "id,name,access_token", limit: "100" },
  });
  if (!res.ok) return res;
  const raw = Array.isArray(res.data.data) ? res.data.data : [];
  const pages: MetaPageInfo[] = [];
  for (const item of raw) {
    const p = asObject(item);
    const pageId = asString(p.id);
    const name = asString(p.name);
    const pageToken = asString(p.access_token);
    if (!pageId || !name || !pageToken) continue;
    // Si Meta responde sin cuenta de Instagram, la Página queda solo para Facebook. Si la consulta falla
    // (timeout, límite de uso, error de Meta), se marca: quien guarda conserva el Instagram que ya tenía.
    const ig = await graphRequest<{ instagram_business_account?: unknown }>(fetchImpl, {
      method: "GET",
      path: encodeURIComponent(pageId),
      token: pageToken,
      query: { fields: "instagram_business_account{id,username}" },
    });
    const account = ig.ok ? asObject(ig.data.instagram_business_account) : {};
    pages.push({
      pageId,
      name,
      pageToken,
      igUserId: asString(account.id),
      igUsername: asString(account.username),
      igLookupFailed: !ig.ok,
    });
  }
  return { ok: true, data: pages };
}

export async function subscribePageToMessages(fetchImpl: FetchLike, pageId: string, pageToken: string): Promise<GraphResult<true>> {
  const res = await graphRequest<{ success?: boolean }>(fetchImpl, {
    method: "POST",
    path: `${encodeURIComponent(pageId)}/subscribed_apps`,
    token: pageToken,
    query: { subscribed_fields: "messages,message_echoes" },
  });
  if (!res.ok) return res;
  if (res.data.success !== true) return { ok: false, code: null, message: "Meta no confirmó la suscripción" };
  return { ok: true, data: true };
}

/** Deja de recibir los avisos de la Página (por ejemplo, si queda sin cuenta asociada). */
export async function unsubscribePageFromMessages(fetchImpl: FetchLike, pageId: string, pageToken: string): Promise<GraphResult<true>> {
  const res = await graphRequest<{ success?: boolean }>(fetchImpl, {
    method: "DELETE",
    path: `${encodeURIComponent(pageId)}/subscribed_apps`,
    token: pageToken,
  });
  if (!res.ok) return res;
  if (res.data.success !== true) return { ok: false, code: null, message: "Meta no confirmó la baja de la suscripción" };
  return { ok: true, data: true };
}

export async function sendInstagramMessage(
  fetchImpl: FetchLike,
  pageId: string,
  pageToken: string,
  recipientId: string,
  text: string,
): Promise<GraphResult<{ messageId: string }>> {
  const res = await graphRequest<{ message_id?: unknown }>(fetchImpl, {
    method: "POST",
    path: `${encodeURIComponent(pageId)}/messages`,
    token: pageToken,
    body: { recipient: { id: recipientId }, message: { text } },
  });
  if (!res.ok) return res;
  const messageId = asString(res.data.message_id);
  if (!messageId) return { ok: false, code: null, message: "Meta no devolvió el id del mensaje" };
  return { ok: true, data: { messageId } };
}

export async function lookupParticipantName(
  fetchImpl: FetchLike,
  pageId: string,
  pageToken: string,
  platform: "INSTAGRAM" | "FACEBOOK",
  userId: string,
): Promise<string | null> {
  const res = await graphRequest<{ data?: unknown }>(fetchImpl, {
    method: "GET",
    path: `${encodeURIComponent(pageId)}/conversations`,
    token: pageToken,
    query: { platform: platform === "INSTAGRAM" ? "instagram" : "messenger", user_id: userId, fields: "participants" },
    timeoutMs: 8000,
  });
  if (!res.ok) return null;
  const first = asObject(Array.isArray(res.data.data) ? res.data.data[0] : null);
  const participants = asObject(first.participants).data;
  if (!Array.isArray(participants)) return null;
  const me = participants.map(asObject).find((p) => p.id === userId);
  if (!me) return null;
  return asString(platform === "INSTAGRAM" ? me.username : me.name);
}
