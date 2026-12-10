import assert from "node:assert/strict";
import test from "node:test";
import { parseChatScreenshot } from "./screenshot";

const base = { message: "Consulta cuándo se pagan los bonos.", username: "@ana", platform: "INSTAGRAM", uncertain: false };
test("acepta entre uno y cinco mensajes seleccionados del último pedido", () => {
  for (const count of [1, 2, 3, 4, 5]) {
    const result = parseChatScreenshot(JSON.stringify({ ...base, selectedMessages: Array.from({ length: count }, () => "Texto visible") }));
    assert.equal("error" in result, false);
  }
});
test("no completa el campo si la IA selecciona más de cinco, ninguno o texto vacío", () => {
  for (const selectedMessages of [[], [""], Array(6).fill("Texto")]) {
    assert.equal("error" in parseChatScreenshot(JSON.stringify({ ...base, selectedMessages })), true);
  }
});
test("la identidad o cronología dudosa y el texto ilegible se informan sin adivinar", () => {
  for (const value of [{ ...base, uncertain: true }, { ...base, message: "" }, { ...base, platform: "OTRA" }]) {
    assert.equal("error" in parseChatScreenshot(JSON.stringify({ ...value, selectedMessages: ["Hola"] })), true);
  }
  assert.equal("error" in parseChatScreenshot("no es JSON"), true);
});

test("la lectura limita el razonamiento y la salida para evitar el modo alto por defecto", async () => {
  const { buildChatScreenshotRequest, SCREENSHOT_TIMEOUT_MS } = await import("./screenshot");
  const request = buildChatScreenshotRequest("imagen-base64", "Deportes");
  assert.equal(request.model, "deepseek-flash");
  assert.equal(request.reasoning_effort, "low");
  assert.equal(request.max_tokens, 4096);
  assert.deepEqual(request.thinking, { type: "enabled" });
  assert.equal(SCREENSHOT_TIMEOUT_MS, 120000);
});
