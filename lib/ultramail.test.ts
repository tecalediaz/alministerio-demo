import assert from "node:assert/strict";
import { test } from "node:test";
import { sendUltramailNotice } from "./ultramail";
const config = { url: "https://correo.example.org", apiKey: "private-key", templateId: "template", senderId: "sender", appUrl: "https://al.example.org" };
const job = { recipient: "deportes@example.org", submission: { id: "abc", areaSlug: "deportes", tramiteTitle: "Inscripción", createdAt: new Date("2026-09-28T12:00:00Z") } };

test("confirmed Ultramail delivery returns provider identifiers", async () => {
  const result = await sendUltramailNotice(job, config, async (url, options) => {
    assert.equal(String(url), "https://correo.example.org/api/send");
    assert.equal(new Headers(options?.headers).get("X-API-Key"), "private-key");
    const body = JSON.parse(String(options?.body));
    assert.equal(body.to, "deportes@example.org");
    assert.equal(body.template_id, "template");
    return Response.json({ success: true, messageId: "smtp1", logId: "log1" });
  });
  assert.deepEqual(result, { messageId: "smtp1", logId: "log1" });
});

test("invalid credentials are permanent and SMTP outages are transient", async () => {
  await assert.rejects(sendUltramailNotice(job, config, async () => Response.json({ success: false, error: "Invalid API key" }, { status: 401 })), (e: unknown) => e instanceof Error && "transient" in e && e.transient === false);
  await assert.rejects(sendUltramailNotice(job, config, async () => Response.json({ success: false, error: "SMTP temporarily unavailable" }, { status: 500 })), (e: unknown) => e instanceof Error && "transient" in e && e.transient === true);
});

test("HTTP 200 without explicit success is not recorded as delivered", async () => {
  await assert.rejects(sendUltramailNotice(job, config, async () => Response.json({ message: "hello" })));
});
