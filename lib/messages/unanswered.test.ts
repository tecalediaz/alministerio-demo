import assert from "node:assert/strict";
import test from "node:test";
import { areaUnansweredCounts, messageAreaPills, messageHasNoReply } from "./unanswered";

test("sin respuesta es reply_text vacío y no el filtro de estado pendiente", () => {
  assert.equal(messageHasNoReply(null), true);
  assert.equal(messageHasNoReply(undefined), true);
  assert.equal(messageHasNoReply(""), true);
  assert.equal(messageHasNoReply("   "), true);
  assert.equal(messageHasNoReply("Podés inscribirte en la sede."), false);
});

test("cuenta por área las consultas sin respuesta y deja en cero las que ya tienen texto", () => {
  const { byAccount, total } = areaUnansweredCounts(
    [{ id: "desarrollo" }, { id: "deportes" }, { id: "salud" }],
    [
      { accountId: "desarrollo", replyText: null },
      { accountId: "desarrollo", replyText: "" },
      { accountId: "desarrollo", replyText: "  " },
      { accountId: "desarrollo", replyText: "Respuesta lista" },
      { accountId: "deportes", replyText: "Ya respondimos" },
      { accountId: "salud", replyText: null },
      { accountId: "cuenta-ajena", replyText: null },
    ],
  );
  assert.equal(byAccount.get("desarrollo"), 3);
  assert.equal(byAccount.get("deportes"), 0);
  assert.equal(byAccount.get("salud"), 1);
  assert.equal(byAccount.has("cuenta-ajena"), false);
  assert.equal(total, 4);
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
    pills.map((pill) => `${pill.name}:${pill.unanswered}`),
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
  assert.equal(pills[0]?.unanswered, 0);
  assert.equal(pills[2]?.unanswered, 0);
});
