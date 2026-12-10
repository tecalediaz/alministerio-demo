import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { conversationUserId, hasValidSignature, parseMetaWebhook, verifyChallenge } from "./webhook";

const ESPERADO = "valor-de-prueba";

test("la verificación devuelve el desafío solo con el valor esperado", () => {
  const params = new URLSearchParams({ "hub.mode": "subscribe", "hub.verify_token": ESPERADO, "hub.challenge": "1234" });
  assert.equal(verifyChallenge(params, ESPERADO), "1234");
  const casos: Record<string, string>[] = [
    { "hub.mode": "subscribe", "hub.verify_token": "otro", "hub.challenge": "1234" },
    { "hub.mode": "unsubscribe", "hub.verify_token": ESPERADO, "hub.challenge": "1234" },
    { "hub.mode": "subscribe", "hub.verify_token": ESPERADO },
    {},
  ];
  for (const caso of casos) {
    assert.equal(verifyChallenge(new URLSearchParams(caso), ESPERADO), null, JSON.stringify(caso));
  }
  assert.equal(verifyChallenge(new URLSearchParams({ "hub.mode": "subscribe", "hub.verify_token": "", "hub.challenge": "1234" }), ""), null);
});

test("la firma válida pasa y cualquier cambio la rompe", () => {
  const body = '{"object":"page"}';
  const sig = "sha256=" + createHmac("sha256", "s3cr3t").update(body).digest("hex");
  assert.equal(hasValidSignature(body, sig, "s3cr3t"), true);
  assert.equal(hasValidSignature(body + " ", sig, "s3cr3t"), false);
  assert.equal(hasValidSignature(body, sig, "otro"), false);
  assert.equal(hasValidSignature(body, null, "s3cr3t"), false);
  assert.equal(hasValidSignature(body, sig.replace("sha256=", "sha1="), "s3cr3t"), false);
  assert.equal(hasValidSignature(body, sig, ""), false);
  assert.equal(hasValidSignature(body, "sha256=abc", "s3cr3t"), false);
});

test("un mensaje de Messenger se normaliza", () => {
  const eventos = parseMetaWebhook({
    object: "page",
    entry: [
      {
        id: "109",
        time: 1,
        messaging: [{ sender: { id: "PSID" }, recipient: { id: "109" }, timestamp: 1765322695000, message: { mid: "m1", text: " hola " } }],
      },
    ],
  });
  assert.deepEqual(eventos, [
    {
      platform: "FACEBOOK",
      entryId: "109",
      mid: "m1",
      senderId: "PSID",
      recipientId: "109",
      isEcho: false,
      text: "hola",
      attachments: [],
      sentAt: new Date(1765322695000),
    },
  ]);
  assert.equal(conversationUserId(eventos[0]), "PSID");
});

test("un eco de Instagram apunta a la persona", () => {
  const [evento] = parseMetaWebhook({
    object: "instagram",
    entry: [
      {
        id: "178",
        messaging: [{ sender: { id: "178" }, recipient: { id: "IGSID" }, timestamp: 1765322695000, message: { mid: "m2", text: "listo", is_echo: true } }],
      },
    ],
  });
  assert.equal(evento.platform, "INSTAGRAM");
  assert.equal(evento.isEcho, true);
  assert.equal(conversationUserId(evento), "IGSID");
});

test("un mensaje con solo adjuntos queda sin texto y con sus tipos", () => {
  const [evento] = parseMetaWebhook({
    object: "instagram",
    entry: [
      {
        id: "178",
        messaging: [
          {
            sender: { id: "u" },
            recipient: { id: "178" },
            timestamp: 1765322695000,
            message: { mid: "m3", attachments: [{ type: "image", payload: { url: "https://x" } }, { type: "audio" }] },
          },
        ],
      },
    ],
  });
  assert.equal(evento.text, null);
  assert.deepEqual(evento.attachments, [
    { type: "image", url: "https://x" },
    { type: "audio", url: null },
  ]);
});

test("se ignora lo que no es un mensaje", () => {
  const base = { sender: { id: "u" }, recipient: { id: "109" }, timestamp: 1765322695000 };
  const casos: unknown[] = [
    { object: "page", entry: [{ id: "109", messaging: [{ ...base, reaction: { mid: "m", action: "react" } }] }] },
    { object: "page", entry: [{ id: "109", messaging: [{ ...base, read: { watermark: 1 } }] }] },
    { object: "page", entry: [{ id: "109", messaging: [{ ...base, delivery: { watermark: 1 } }] }] },
    { object: "page", entry: [{ id: "109", messaging: [{ ...base, postback: { payload: "x" } }] }] },
    { object: "page", entry: [{ id: "109", changes: [{ field: "feed", value: { item: "comment" } }] }] },
    { object: "instagram", entry: [{ id: "178", changes: [{ field: "comments", value: { id: "c1", text: "x" } }] }] },
    { object: "page", entry: [{ id: "109", messaging: [{ ...base, message: { mid: "m", is_deleted: true } }] }] },
    { object: "page", entry: [{ id: "109", messaging: [{ ...base, message: { text: "sin mid" } }] }] },
    { object: "page", entry: [{ id: "109", messaging: [{ sender: { id: "u" }, recipient: { id: "109" }, message: { mid: "m", text: "sin fecha" } }] }] },
    { object: "page", entry: [{ id: "109", messaging: [{ ...base, sender: {}, message: { mid: "m", text: "x" } }] }] },
    { object: "whatsapp", entry: [{ id: "1", messaging: [{ ...base, message: { mid: "m", text: "x" } }] }] },
    { object: "page", entry: "x" },
    null,
    "texto",
    42,
    [],
  ];
  for (const caso of casos) {
    assert.deepEqual(parseMetaWebhook(caso), [], JSON.stringify(caso));
  }
});

test("dos mensajes en el mismo aviso salen los dos, en orden", () => {
  const base = { sender: { id: "u" }, recipient: { id: "109" }, timestamp: 1765322695000 };
  const eventos = parseMetaWebhook({
    object: "page",
    entry: [{ id: "109", messaging: [{ ...base, message: { mid: "m1", text: "uno" } }, { ...base, message: { mid: "m2", text: "dos" } }] }],
  });
  assert.deepEqual(eventos.map((e) => e.mid), ["m1", "m2"]);
});

test("quita los caracteres nulos del texto y de los enlaces de adjuntos, que Postgres no acepta", () => {
  const eventos = parseMetaWebhook({
    object: "instagram",
    entry: [
      {
        id: "178",
        messaging: [
          {
            sender: { id: "IGSID" },
            recipient: { id: "178" },
            timestamp: 1765322695000,
            message: {
              mid: "m1",
              text: "ho\u0000la\u0000",
              attachments: [{ type: "image", payload: { url: "https://cdn.example/a\u0000.jpg" } }],
            },
          },
          { sender: { id: "IGSID" }, recipient: { id: "178" }, timestamp: 1765322695001, message: { mid: "m2", text: " \u0000 " } },
        ],
      },
    ],
  });
  assert.equal(eventos[0].text, "hola");
  assert.deepEqual(eventos[0].attachments, [{ type: "image", url: "https://cdn.example/a.jpg" }]);
  assert.equal(eventos[1].text, null);
  assert.ok(eventos.every((e) => !JSON.stringify(e).includes("\\u0000")));
});
