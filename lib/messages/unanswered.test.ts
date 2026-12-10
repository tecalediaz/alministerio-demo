import assert from "node:assert/strict";
import test from "node:test";
import { areaPendingCounts, messageAreaPills, messageHasNoReply } from "./unanswered";

test("sin respuesta es reply_text vacío y no el filtro de estado pendiente", () => {
  assert.equal(messageHasNoReply(null), true);
  assert.equal(messageHasNoReply(undefined), true);
  assert.equal(messageHasNoReply(""), true);
  assert.equal(messageHasNoReply("   "), true);
  assert.equal(messageHasNoReply("Podés inscribirte en la sede."), false);
});

test("cuenta por área las pendientes: sin respuesta y listas sin enviar; las enviadas no", () => {
  const { byAccount, total } = areaPendingCounts(
    [{ id: "desarrollo" }, { id: "deportes" }, { id: "salud" }],
    [
      { accountId: "desarrollo", status: "new", replyText: null },
      { accountId: "desarrollo", status: "new", replyText: "" },
      { accountId: "desarrollo", status: "sent_to_area", replyText: "  " },
      { accountId: "desarrollo", status: "ready_to_reply", replyText: "Respuesta lista" },
      { accountId: "desarrollo", status: "responded", replyText: "Enviada" },
      { accountId: "deportes", status: "responded", replyText: "Ya respondimos" },
      { accountId: "deportes", status: "responded", replyText: null },
      { accountId: "salud", status: "new", replyText: null },
      { accountId: "cuenta-ajena", status: "new", replyText: null },
    ],
  );
  assert.equal(byAccount.get("desarrollo"), 4);
  assert.equal(byAccount.get("deportes"), 0);
  assert.equal(byAccount.get("salud"), 1);
  assert.equal(byAccount.has("cuenta-ajena"), false);
  assert.equal(total, 5);
});

test("las áreas con burbuja quedan después de Todas las áreas, en su orden relativo", () => {
  const accounts = [
    { id: "adultos", name: "Adultos Mayores" },
    { id: "deportes", name: "Deportes" },
    { id: "desarrollo", name: "Desarrollo" },
    { id: "discapacidad", name: "Discapacidad" },
    { id: "economia", name: "Economia" },
    { id: "espacios", name: "Espacios Rurales" },
    { id: "inclusion", name: "Inclusion" },
    { id: "territorial", name: "Territorial" },
  ];
  const counts = new Map<string, number>([
    ["adultos", 0],
    ["deportes", 0],
    ["desarrollo", 1],
    ["discapacidad", 0],
    ["economia", 0],
    ["inclusion", 4],
    ["territorial", 0],
  ]);
  const pills = messageAreaPills(accounts, counts, 5);
  assert.deepEqual(
    pills.map((pill) => `${pill.name}:${pill.pending}`),
    [
      "Todas las áreas:5",
      "Desarrollo:1",
      "Inclusion:4",
      "Adultos Mayores:0",
      "Deportes:0",
      "Discapacidad:0",
      "Economia:0",
      "Espacios Rurales:0",
      "Territorial:0",
    ],
  );
  assert.equal(pills[0]?.id, null);
});

test("un conteo ausente no adelanta el área y Todas las áreas sigue primera aunque el total sea 0", () => {
  const accounts = [
    { id: "a", name: "Adultos Mayores" },
    { id: "b", name: "Desarrollo" },
    { id: "c", name: "Inclusion" },
  ];
  const pills = messageAreaPills(accounts, new Map([["c", 2]]), 0);
  assert.deepEqual(pills.map((pill) => pill.name), ["Todas las áreas", "Inclusion", "Adultos Mayores", "Desarrollo"]);
  assert.equal(pills[0]?.pending, 0);
  assert.equal(pills[2]?.pending, 0);
});
