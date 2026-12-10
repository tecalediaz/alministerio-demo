import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { commitReplyText, correctMessageSpelling, MESSAGE_REWRITE_INSTRUCTIONS, REPLY_INSTITUTIONAL_INSTRUCTIONS, runReplySavePhases } from "./spelling";

const originalFetch = globalThis.fetch;
const originalKey = process.env.DEEPSEEK_API_KEY;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalKey === undefined) delete process.env.DEEPSEEK_API_KEY;
  else process.env.DEEPSEEK_API_KEY = originalKey;
});

test("corrige la consulta y conserva el texto devuelto por la IA", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  globalThis.fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body));
    assert.match(body.messages[1].content, /Dame infooormacion sobre el bolsón/);
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"message":"Dame información sobre el bolsón."}' } }] }), { status: 200 });
  };
  assert.deepEqual(await correctMessageSpelling("Dame infooormacion sobre el bolsón"), { message: "Dame información sobre el bolsón." });
});

test("no acepta una corrección vacía o inválida", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"message":"  "}' } }] }), { status: 200 });
  assert.deepEqual(await correctMessageSpelling("Quiero saber más"), { message: "Quiero saber más" });
});

test("conserva la consulta manual si la IA no está configurada", async () => {
  delete process.env.DEEPSEEK_API_KEY;
  assert.deepEqual(await correctMessageSpelling("Quiero saber más"), { message: "Quiero saber más" });
});

test("conserva la consulta si la IA rechaza la solicitud", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  globalThis.fetch = async () => new Response("", { status: 503 });
  assert.deepEqual(await correctMessageSpelling("¿Cuándo entregan los bonos?"), { message: "¿Cuándo entregan los bonos?" });
});

test("conserva la consulta ante un fallo de red o de lectura de la respuesta", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  globalThis.fetch = async () => { throw new TypeError("fetch failed"); };
  assert.deepEqual(await correctMessageSpelling("Quiero inscribirme"), { message: "Quiero inscribirme" });
  globalThis.fetch = async () => new Response("not JSON", { status: 200 });
  assert.deepEqual(await correctMessageSpelling("Quiero inscribirme"), { message: "Quiero inscribirme" });
});

test("un servicio que no responde deja continuar el guardado en ocho segundos", { timeout: 10000 }, async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  globalThis.fetch = async (_input, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
  });
  const started = Date.now();
  assert.deepEqual(await correctMessageSpelling("Consulta manual"), { message: "Consulta manual" });
  assert.ok(Date.now() - started < 9000, "No debe bloquear el guardado por más de ocho segundos");
});

test("usa el área como contexto para dejar una petición clara para el referente", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  globalThis.fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body));
    const input = JSON.parse(body.messages[1].content);
    assert.equal(input.area, "Desarrollo");
    assert.equal(input.texto, "quiero un bolson");
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"message":"Solicita un bolsón."}' } }] }), { status: 200 });
  };
  assert.deepEqual(await correctMessageSpelling("quiero un bolson", "Desarrollo"), { message: "Solicita un bolsón." });
});

test("al guardar una respuesta, se almacena solo la corrección ortográfica", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  const draft = "La entrga es el martes 12 en https://ejemplo.org/turno.";
  const corrected = "La entrega es el martes 12 en https://ejemplo.org/turno.";
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), "https://api.deepseek.com/chat/completions");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.model, "deepseek-chat");
    assert.equal(body.response_format.type, "json_object");
    assert.match(body.messages[0].content, /ortografía/);
    assert.equal(body.messages[0].content.includes(REPLY_INSTITUTIONAL_INSTRUCTIONS), true);
    assert.equal(body.messages[0].content.includes(MESSAGE_REWRITE_INSTRUCTIONS), false);
    assert.equal(/tercera persona|reformulá/.test(body.messages[0].content), false);
    assert.match(body.messages[1].content, /entrga/);
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ message: corrected }) } }] }), { status: 200 });
  };
  let stored: string | null | undefined;
  const result = await commitReplyText(draft, async (replyText) => { stored = replyText; });
  assert.equal(stored, corrected);
  assert.equal(result.replyText, corrected);
  assert.equal(result.spellingNotice, undefined);
});

test("un fragmento en voseo se guarda como una oración institucional breve", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  const draft = "y cuando vos desees podes pasar a retirar.";
  const adjusted = "Cuando usted desee puede pasar a retirar, gracias.";
  globalThis.fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body));
    assert.match(body.messages[0].content, /usted/);
    assert.match(body.messages[0].content, /solo si el borrador todavía no está en trato institucional/i);
    assert.match(body.messages[0].content, /no es un texto para pegar/i);
    assert.match(body.messages[1].content, /vos desees/);
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ message: adjusted }) } }] }), { status: 200 });
  };
  let stored: string | null | undefined;
  const result = await commitReplyText(draft, async (replyText) => { stored = replyText; });
  assert.equal(stored, adjusted);
  assert.equal(result.replyText, adjusted);
  assert.equal(result.spellingNotice, undefined);
});

test("una respuesta que ya es institucional no recibe otro cierre", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  const draft = "Cuando usted desee puede pasar a retirar, gracias.";
  globalThis.fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body));
    assert.match(body.messages[0].content, /sin sumar otro cierre/);
    assert.match(body.messages[1].content, /Cuando usted desee puede pasar a retirar, gracias/);
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ message: draft }) } }] }), { status: 200 });
  };
  let stored: string | null | undefined;
  const result = await commitReplyText(draft, async (replyText) => { stored = replyText; });
  assert.equal(stored, draft);
  assert.equal(result.replyText, draft);
  assert.equal(result.spellingNotice, undefined);
  assert.equal((stored.match(/gracias/gi) ?? []).length, 1);
});

test("la revisión termina antes de escribir el texto ajustado", async () => {
  const phases: string[] = [];
  let stored: string | null | undefined;
  const adjusted = "Cuando usted desee puede pasar a retirar, gracias.";
  const result = await runReplySavePhases("y cuando vos desees podes pasar a retirar.", {
    onPhase: (phase) => phases.push(phase),
    async prepare() {
      assert.deepEqual(phases, ["ai"]);
      assert.equal(stored, undefined);
      return { replyText: adjusted };
    },
    async write(replyText) {
      assert.deepEqual(phases, ["ai", "save"]);
      stored = replyText;
    },
  });
  assert.deepEqual(phases, ["ai", "save"]);
  assert.equal(stored, adjusted);
  assert.equal(result.replyText, adjusted);
});

test("una respuesta vacía no entra en la fase de IA", async () => {
  let prepared = false;
  let stored: string | null | undefined;
  const result = await runReplySavePhases("   ", {
    async prepare() { prepared = true; return { replyText: "" }; },
    async write(replyText) { stored = replyText; },
  });
  assert.equal(prepared, false);
  assert.equal(stored, null);
  assert.equal(result.replyText, null);
});

test("si la IA falla, el guardado de la respuesta almacena el original", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  globalThis.fetch = async () => new Response("", { status: 503 });
  const draft = "La entrga es el martes 12.";
  let stored: string | null | undefined;
  const result = await commitReplyText(draft, async (replyText) => { stored = replyText; });
  assert.equal(stored, draft);
  assert.equal(result.replyText, draft);
  assert.match(result.spellingNotice ?? "", /Guardamos la respuesta tal como la escribiste/);
});

test("una respuesta vacía no consulta a la IA", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("no debe consultar"); };
  let stored: string | null | undefined;
  const result = await commitReplyText("   ", async (replyText) => { stored = replyText; });
  assert.equal(called, false);
  assert.equal(stored, null);
  assert.equal(result.replyText, null);
  assert.equal(result.spellingNotice, undefined);
});

test("si la corrección cambia un número, se guarda la respuesta original", async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  const draft = "La entrega es el martes 12.";
  globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"message":"La entrega es el martes 13."}' } }] }), { status: 200 });
  let stored: string | null | undefined;
  const result = await commitReplyText(draft, async (replyText) => { stored = replyText; });
  assert.equal(stored, draft);
  assert.equal(result.replyText, draft);
  assert.match(result.spellingNotice ?? "", /No pudimos corregir la ortografía/);
});

test("un timeout de la corrección guarda la respuesta original", { timeout: 10000 }, async () => {
  process.env.DEEPSEEK_API_KEY = "test-key";
  globalThis.fetch = async (_input, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
  });
  const draft = "La entrga es mañana.";
  const started = Date.now();
  let stored: string | null | undefined;
  const result = await commitReplyText(draft, async (replyText) => { stored = replyText; });
  assert.equal(stored, draft);
  assert.equal(result.replyText, draft);
  assert.match(result.spellingNotice ?? "", /Guardamos la respuesta tal como la escribiste/);
  assert.ok(Date.now() - started < 9000, "No debe bloquear el guardado por más de ocho segundos");
});
