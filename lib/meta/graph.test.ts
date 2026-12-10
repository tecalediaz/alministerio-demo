import assert from "node:assert/strict";
import test from "node:test";
import {
  graphRequest,
  listSystemUserPages,
  lookupParticipantName,
  sendInstagramMessage,
  subscribePageToMessages,
  unsubscribePageFromMessages,
  type FetchLike,
} from "./graph";

type Call = { url: string; method: string; headers: Record<string, string>; body: string | null };
type Responder = (call: Call, init: RequestInit) => Response | Promise<Response>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function fakeFetch(responder: Responder): { fetchImpl: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const call: Call = {
      url: String(input),
      method: init.method ?? "GET",
      headers: { ...(init.headers as Record<string, string> | undefined) },
      body: typeof init.body === "string" ? init.body : null,
    };
    calls.push(call);
    return responder(call, init);
  }) as FetchLike;
  return { fetchImpl, calls };
}

test("el token va en el encabezado y nunca en la URL", async () => {
  const { fetchImpl, calls } = fakeFetch(() => json({ id: "1" }));
  const r = await graphRequest<{ id: string }>(fetchImpl, { method: "GET", path: "me", token: "tok", query: { fields: "id" } });
  assert.deepEqual(r, { ok: true, data: { id: "1" } });
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.startsWith("https://graph.facebook.com/v26.0/"));
  assert.ok(!calls[0].url.includes("tok"));
  assert.equal(calls[0].headers.Authorization, "Bearer tok");
});

test("un error de Meta vuelve con su código y mensaje", async () => {
  const { fetchImpl } = fakeFetch(() => json({ error: { code: 10, message: "Sin permiso" } }, 400));
  const r = await graphRequest(fetchImpl, { method: "GET", path: "me", token: "tok" });
  assert.deepEqual(r, { ok: false, code: 10, message: "Sin permiso" });
});

test("si Meta no responde a tiempo se informa sin reintentar", async () => {
  const { fetchImpl, calls } = fakeFetch(
    (_call, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init.signal as AbortSignal;
        signal.addEventListener("abort", () => reject(signal.reason));
      }),
  );
  const r = await graphRequest(fetchImpl, { method: "GET", path: "me", token: "tok", timeoutMs: 10 });
  assert.deepEqual(r, { ok: false, code: null, message: "Meta no respondió a tiempo" });
  assert.equal(calls.length, 1);
});

test("lista las Páginas con su Instagram, sin él si no tiene, y marca cuando no se pudo leer", async () => {
  const { fetchImpl, calls } = fakeFetch((call) => {
    if (call.url.includes("/me/accounts")) {
      return json({
        data: [
          { id: "109", name: "Parroquia", access_token: "pt-109" },
          { id: "110", name: "Capilla", access_token: "pt-110" },
          { id: "111", name: "Colegio", access_token: "pt-111" },
        ],
      });
    }
    if (call.url.includes("/109?")) return json({ instagram_business_account: { id: "178", username: "feria" }, id: "109" });
    if (call.url.includes("/110?")) return json({ id: "110" });
    return json({ error: { code: 4, message: "Límite de uso" } }, 400);
  });
  const r = await listSystemUserPages(fetchImpl, "user-tok");
  assert.deepEqual(r, {
    ok: true,
    data: [
      { pageId: "109", name: "Parroquia", pageToken: "pt-109", igUserId: "178", igUsername: "feria", igLookupFailed: false },
      { pageId: "110", name: "Capilla", pageToken: "pt-110", igUserId: null, igUsername: null, igLookupFailed: false },
      { pageId: "111", name: "Colegio", pageToken: "pt-111", igUserId: null, igUsername: null, igLookupFailed: true },
    ],
  });
  assert.equal(calls[0].headers.Authorization, "Bearer user-tok");
  assert.match(calls[0].url, /fields=id%2Cname%2Caccess_token|fields=id,name,access_token/);
  assert.match(calls[0].url, /limit=100/);
  assert.equal(calls[1].headers.Authorization, "Bearer pt-109");
  assert.equal(calls[2].headers.Authorization, "Bearer pt-110");
  assert.equal(calls[3].headers.Authorization, "Bearer pt-111");
  assert.ok(calls.every((c) => !c.url.includes("pt-1") && !c.url.includes("user-tok")));
});

test("si Meta no responde a tiempo al leer el Instagram, la Página queda marcada", async () => {
  const { fetchImpl } = fakeFetch((call) => {
    if (call.url.includes("/me/accounts")) return json({ data: [{ id: "109", name: "Parroquia", access_token: "pt-109" }] });
    return Promise.reject(new DOMException("timeout", "TimeoutError"));
  });
  const r = await listSystemUserPages(fetchImpl, "user-tok");
  assert.deepEqual(r, {
    ok: true,
    data: [{ pageId: "109", name: "Parroquia", pageToken: "pt-109", igUserId: null, igUsername: null, igLookupFailed: true }],
  });
});

test("suscribe la Página solo a messages y message_echoes", async () => {
  const { fetchImpl, calls } = fakeFetch(() => json({ success: true }));
  const r = await subscribePageToMessages(fetchImpl, "109", "pt-109");
  assert.deepEqual(r, { ok: true, data: true });
  assert.equal(calls[0].method, "POST");
  const url = new URL(calls[0].url);
  assert.equal(url.pathname, "/v26.0/109/subscribed_apps");
  assert.equal(url.searchParams.get("subscribed_fields"), "messages,message_echoes");
  assert.equal(calls[0].headers.Authorization, "Bearer pt-109");
});

test("da de baja la suscripción de la Página", async () => {
  const { fetchImpl, calls } = fakeFetch(() => json({ success: true }));
  const r = await unsubscribePageFromMessages(fetchImpl, "109", "pt-109");
  assert.deepEqual(r, { ok: true, data: true });
  assert.equal(calls[0].method, "DELETE");
  assert.equal(new URL(calls[0].url).pathname, "/v26.0/109/subscribed_apps");
  assert.equal(calls[0].headers.Authorization, "Bearer pt-109");
  const failed = await unsubscribePageFromMessages(fakeFetch(() => json({ success: false })).fetchImpl, "109", "pt-109");
  assert.equal(failed.ok, false);
});

test("envía el mensaje de Instagram y devuelve su id", async () => {
  const { fetchImpl, calls } = fakeFetch(() => json({ recipient_id: "IGSID", message_id: "mid.1" }));
  const r = await sendInstagramMessage(fetchImpl, "109", "pt-109", "IGSID", "Hola");
  assert.deepEqual(r, { ok: true, data: { messageId: "mid.1" } });
  assert.equal(calls[0].method, "POST");
  assert.equal(new URL(calls[0].url).pathname, "/v26.0/109/messages");
  assert.deepEqual(JSON.parse(calls[0].body ?? ""), { recipient: { id: "IGSID" }, message: { text: "Hola" } });
  assert.equal(calls[0].headers["Content-Type"], "application/json");
});

test("el nombre sale del participante: usuario en Instagram y nombre en Facebook", async () => {
  const ig = fakeFetch(() => json({ data: [{ participants: { data: [{ id: "PAGE" }, { id: "U", username: "vecina" }] } }] }));
  assert.equal(await lookupParticipantName(ig.fetchImpl, "109", "pt-109", "INSTAGRAM", "U"), "vecina");
  const url = new URL(ig.calls[0].url);
  assert.equal(url.pathname, "/v26.0/109/conversations");
  assert.equal(url.searchParams.get("platform"), "instagram");
  assert.equal(url.searchParams.get("user_id"), "U");
  assert.equal(url.searchParams.get("fields"), "participants");

  const fb = fakeFetch(() => json({ data: [{ participants: { data: [{ id: "PAGE", name: "Parroquia" }, { id: "U", name: "Ana Pérez" }] } }] }));
  assert.equal(await lookupParticipantName(fb.fetchImpl, "109", "pt-109", "FACEBOOK", "U"), "Ana Pérez");
  assert.equal(new URL(fb.calls[0].url).searchParams.get("platform"), "messenger");

  const err = fakeFetch(() => json({ error: { code: 10, message: "Sin permiso" } }, 400));
  assert.equal(await lookupParticipantName(err.fetchImpl, "109", "pt-109", "INSTAGRAM", "U"), null);
});

const html = () => new Response("<html>502</html>", { status: 200 });

test("un 200 que no es un objeto JSON se informa como respuesta inválida", async () => {
  for (const make of [html, () => new Response("", { status: 200 }), () => json([1]), () => json("x")]) {
    const { fetchImpl } = fakeFetch(make);
    const r = await graphRequest(fetchImpl, { method: "GET", path: "me", token: "tok" });
    assert.deepEqual(r, { ok: false, code: null, message: "Meta devolvió una respuesta inválida" });
  }
});

test("enviar con un 200 no JSON devuelve ok:false, no rechaza y llama una sola vez", async () => {
  const { fetchImpl, calls } = fakeFetch(html);
  const r = await sendInstagramMessage(fetchImpl, "109", "pt-109", "IGSID", "Hola");
  assert.equal(r.ok, false);
  assert.equal(calls.length, 1);
});

test("el nombre con un 200 no JSON es null", async () => {
  const { fetchImpl } = fakeFetch(html);
  assert.equal(await lookupParticipantName(fetchImpl, "109", "pt-109", "INSTAGRAM", "U"), null);
});

test("objetos con otra forma no hacen fallar a los helpers", async () => {
  const { fetchImpl } = fakeFetch(() => json({}));
  assert.deepEqual(await listSystemUserPages(fetchImpl, "t"), { ok: true, data: [] });
  assert.equal(await lookupParticipantName(fetchImpl, "109", "p", "FACEBOOK", "U"), null);
  assert.equal((await subscribePageToMessages(fetchImpl, "109", "p")).ok, false);
  assert.equal((await sendInstagramMessage(fetchImpl, "109", "p", "U", "x")).ok, false);
});

test("un error de red que no es timeout se informa sin reintentar", async () => {
  const { fetchImpl, calls } = fakeFetch(() => {
    throw new TypeError("fetch failed");
  });
  const r = await graphRequest(fetchImpl, { method: "GET", path: "me", token: "tok" });
  assert.deepEqual(r, { ok: false, code: null, message: "No se pudo conectar con Meta" });
  assert.equal(calls.length, 1);
});

test("suscribir con success:false es un error", async () => {
  const { fetchImpl } = fakeFetch(() => json({ success: false }));
  assert.equal((await subscribePageToMessages(fetchImpl, "109", "p")).ok, false);
});

test("el id de la Página se codifica en la ruta", async () => {
  const { fetchImpl, calls } = fakeFetch(() => json({ success: true }));
  await subscribePageToMessages(fetchImpl, "1/../x", "p");
  assert.equal(new URL(calls[0].url).pathname, "/v26.0/1%2F..%2Fx/subscribed_apps");
});
