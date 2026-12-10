import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { handleMetaWebhookPost } from "./webhook-handler";
import type { MetaMessageEvent } from "./webhook";

const SECRET = "s3cr3t";

function sign(body: string): string {
  return "sha256=" + createHmac("sha256", SECRET).update(body).digest("hex");
}

function message(mid: string, senderId = "u1"): unknown {
  return { sender: { id: senderId }, recipient: { id: "109" }, timestamp: 1765322695000, message: { mid, text: "hola" } };
}

function bodyWith(...messages: unknown[]): string {
  return JSON.stringify({ object: "page", entry: [{ id: "109", messaging: messages }] });
}

function recorder(results: (string | null)[] = []): { ingest: (e: MetaMessageEvent) => Promise<string | null>; mids: string[] } {
  const mids: string[] = [];
  return {
    mids,
    ingest: async (e) => {
      mids.push(e.mid);
      return results[mids.length - 1] ?? null;
    },
  };
}

test("sin secreto configurado responde 503 y no guarda nada", async () => {
  const body = bodyWith(message("m1"));
  const r = recorder();
  const res = await handleMetaWebhookPost(body, sign(body), { appSecret: undefined, ingest: r.ingest });
  assert.deepEqual(res, { status: 503, body: "Webhook sin configurar", needNames: [] });
  assert.deepEqual(r.mids, []);
});

test("con firma inválida responde 401 y no guarda nada", async () => {
  const body = bodyWith(message("m1"));
  const r = recorder();
  for (const firma of [null, "sha256=00", sign(body + " ")]) {
    const res = await handleMetaWebhookPost(body, firma, { appSecret: SECRET, ingest: r.ingest });
    assert.deepEqual(res, { status: 401, body: "Firma inválida", needNames: [] });
  }
  assert.deepEqual(r.mids, []);
});

test("un cuerpo que no es JSON responde 400", async () => {
  const body = "no es json";
  const r = recorder();
  const res = await handleMetaWebhookPost(body, sign(body), { appSecret: SECRET, ingest: r.ingest });
  assert.deepEqual(res, { status: 400, body: "Cuerpo inválido", needNames: [] });
  assert.deepEqual(r.mids, []);
});

test("guarda cada mensaje en orden y pide los nombres que faltan", async () => {
  const body = bodyWith(message("m1"), message("m2"), message("m3"));
  const r = recorder(["c1", null, "c1"]);
  const res = await handleMetaWebhookPost(body, sign(body), { appSecret: SECRET, ingest: r.ingest });
  assert.deepEqual(res, { status: 200, body: "EVENT_RECEIVED", needNames: ["c1"] });
  assert.deepEqual(r.mids, ["m1", "m2", "m3"]);
});

test("si falla el guardado responde 500 para que Meta reintente, y pide igual los nombres de lo ya guardado", async (t) => {
  t.mock.method(console, "error", () => {});
  const body = bodyWith(message("m1"), message("m2"), message("m3"));
  const mids: string[] = [];
  const res = await handleMetaWebhookPost(body, sign(body), {
    appSecret: SECRET,
    ingest: async (e) => {
      mids.push(e.mid);
      if (e.mid === "m2") throw new Error("base caída");
      return "c1";
    },
  });
  // En el reintento m1 ya está guardado y vuelve como repetido: si no se pide ahora, el nombre no llega más.
  assert.deepEqual(res, { status: 500, body: "Error al guardar", needNames: ["c1"] });
  assert.deepEqual(mids, ["m1", "m2"]);
});

test("si falla el guardado registra solo el nombre del error y su código, nunca el mensaje", async (t) => {
  const logged = t.mock.method(console, "error", () => {});
  const body = bodyWith(message("m1"));
  const failWith = (err: unknown) =>
    handleMetaWebhookPost(body, sign(body), { appSecret: SECRET, ingest: async () => { throw err; } });

  // Drizzle envuelve el error de la base: el SQLSTATE está en la causa y el mensaje lleva la consulta con sus datos.
  const pgError = Object.assign(new Error("invalid byte sequence for encoding UTF8: 0x00"), { name: "DatabaseError", code: "22021" });
  await failWith(new Error("Failed query: insert into meta_messages params: hola,Ana", { cause: pgError }));
  await failWith(Object.assign(new Error("duplicate key: Ana"), { name: "DatabaseError", code: "23505" }));
  await failWith("algo raro");

  assert.deepEqual(logged.mock.calls.map((call) => call.arguments), [
    ["meta-webhook", { error: "Error", code: "22021" }],
    ["meta-webhook", { error: "DatabaseError", code: "23505" }],
    ["meta-webhook", { error: "desconocido", code: null }],
  ]);
  assert.ok(!JSON.stringify(logged.mock.calls.map((call) => call.arguments)).includes("Ana"));
});

test("un aviso solo de comentarios responde 200 sin guardar", async () => {
  const body = JSON.stringify({ object: "page", entry: [{ id: "109", changes: [{ field: "feed", value: { item: "comment" } }] }] });
  const r = recorder();
  const res = await handleMetaWebhookPost(body, sign(body), { appSecret: SECRET, ingest: r.ingest });
  assert.deepEqual(res, { status: 200, body: "EVENT_RECEIVED", needNames: [] });
  assert.deepEqual(r.mids, []);
});
