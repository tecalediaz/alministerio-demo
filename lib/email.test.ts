import assert from "node:assert/strict";
import { test } from "node:test";
import { EmailDeliveryError, sendEmail } from "./email";

const config = { apiKey: "re_test", from: "AlMinisterio <avisos@example.org>" };
const message = { to: "deportes@example.org", subject: "Asunto", html: "<p>Hola</p>", text: "Hola" };

test("Resend confirma con un id y recibe clave, remitente e idempotencia", async () => {
  const result = await sendEmail(message, config, {
    idempotencyKey: "submission-notice/1",
    fetcher: async (url, options) => {
      assert.equal(String(url), "https://api.resend.com/emails");
      const headers = new Headers(options?.headers);
      assert.equal(headers.get("Authorization"), "Bearer re_test");
      assert.equal(headers.get("Idempotency-Key"), "submission-notice/1");
      const body = JSON.parse(String(options?.body));
      assert.deepEqual(body.to, ["deportes@example.org"]);
      assert.equal(body.from, config.from);
      return Response.json({ id: "email_1" });
    },
  });
  assert.deepEqual(result, { messageId: "email_1", logId: null });
});

test("credenciales o datos inválidos no se reintentan; límites y caídas sí", async () => {
  const isTransient = (value: boolean) => (e: unknown) => e instanceof EmailDeliveryError && e.transient === value;
  await assert.rejects(sendEmail(message, config, { fetcher: async () => Response.json({ message: "API key is invalid" }, { status: 401 }) }), isTransient(false));
  await assert.rejects(sendEmail(message, config, { fetcher: async () => Response.json({ message: "domain is not verified" }, { status: 403 }) }), isTransient(false));
  await assert.rejects(sendEmail(message, config, { fetcher: async () => Response.json({ message: "Too many requests" }, { status: 429 }) }), isTransient(true));
  await assert.rejects(sendEmail(message, config, { fetcher: async () => new Response("oops", { status: 502 }) }), isTransient(true));
  await assert.rejects(sendEmail(message, config, { fetcher: async () => { throw new TypeError("network"); } }), isTransient(true));
});

test("un 200 sin id no se da por enviado", async () => {
  await assert.rejects(sendEmail(message, config, { fetcher: async () => Response.json({ ok: true }) }));
});
