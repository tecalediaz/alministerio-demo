import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { generateDifusionTitle } from "./generateDifusionWhatsApp";

const originalFetch = globalThis.fetch;
const originalKey = process.env.DEEPSEEK_API_KEY;
afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalKey === undefined) delete process.env.DEEPSEEK_API_KEY;
  else process.env.DEEPSEEK_API_KEY = originalKey;
});

test("envía el texto completo aunque supere 560 caracteres", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  const brief = "Información sobre una actividad comunitaria. ".repeat(50) + "La inscripción abre el lunes.";
  globalThis.fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body));
    assert.equal(body.messages[1].content, brief);
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"title":"Inscripción a actividades comunitarias desde el lunes"}' } }] }));
  };
  assert.deepEqual(await generateDifusionTitle(brief), { title: "Inscripción a actividades comunitarias desde el lunes" });
});

test("rechaza párrafos largos y acepta títulos breves normalizados", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ title: "Celebramos el esfuerzo y los logros de todos nuestros deportistas que representan a la provincia con dedicación y compromiso en cada competencia nacional e internacional." }) } }] }));
  assert.ok("error" in await generateDifusionTitle("Se realizó un encuentro de deportistas."));
  globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ title: "  Encuentro\n de deportistas del barrio  " }) } }] }));
  assert.deepEqual(await generateDifusionTitle("Se realizó un encuentro de deportistas."), { title: "Encuentro de deportistas del barrio" });
});

test("informa claramente fallos de lectura sin lanzar excepciones", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  globalThis.fetch = async () => new Response("respuesta inválida");
  const result = await generateDifusionTitle("Se realizó un encuentro de deportistas.");
  assert.ok("error" in result);
  if ("error" in result) assert.match(result.error, /resumen|título|IA/i);
});
