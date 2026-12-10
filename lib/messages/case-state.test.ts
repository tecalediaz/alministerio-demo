import assert from "node:assert/strict";
import test from "node:test";
import {
  areaCopySelection,
  canMarkCaseSent,
  DEFAULT_BOARD_FILTERS,
  isPendingCase,
  MAX_DERIVE_BATCH,
  messageCaseState,
  parseBoardFilters,
  recentSentCutoff,
  rowMatchesBoardFilters,
  startOfMessageDay,
  ymdInMessageZone,
} from "./case-state";

test("tres estados: sin respuesta, lista sin enviar y enviada", () => {
  assert.equal(messageCaseState({ status: "new", replyText: null }), "unanswered");
  assert.equal(messageCaseState({ status: "sent_to_area", replyText: "   " }), "unanswered");
  assert.equal(messageCaseState({ status: "ready_to_reply", replyText: "Hola" }), "ready");
  assert.equal(messageCaseState({ status: "new", replyText: "Hola" }), "ready");
  assert.equal(messageCaseState({ status: "responded", replyText: "Hola" }), "sent");
  // Enviada aunque después se haya borrado el texto: no vuelve a pendientes.
  assert.equal(messageCaseState({ status: "responded", replyText: null }), "sent");
});

test("una respuesta lista sin enviar sigue pendiente", () => {
  assert.equal(isPendingCase({ status: "ready_to_reply", replyText: "Respuesta" }), true);
  assert.equal(isPendingCase({ status: "new", replyText: null }), true);
  assert.equal(isPendingCase({ status: "responded", replyText: "Respuesta" }), false);
});

test("marcar como enviada: manuales y Facebook; Instagram solo con la ventana vencida", () => {
  assert.equal(canMarkCaseSent({ state: "ready", metaPlatform: null, instagramWindowOpen: false }), true);
  assert.equal(canMarkCaseSent({ state: "ready", metaPlatform: "FACEBOOK", instagramWindowOpen: false }), true);
  assert.equal(canMarkCaseSent({ state: "ready", metaPlatform: "INSTAGRAM", instagramWindowOpen: true }), false);
  assert.equal(canMarkCaseSent({ state: "ready", metaPlatform: "INSTAGRAM", instagramWindowOpen: false }), true);
  assert.equal(canMarkCaseSent({ state: "unanswered", metaPlatform: null, instagramWindowOpen: false }), false);
  assert.equal(canMarkCaseSent({ state: "sent", metaPlatform: null, instagramWindowOpen: false }), false);
});

test("copiar pendientes toma las sin respuesta no derivadas y deja aparte las derivadas", () => {
  const rows = [
    { id: "a", status: "new", replyText: null },
    { id: "b", status: "sent_to_area", replyText: null },
    { id: "c", status: "ready_to_reply", replyText: "Lista" },
    { id: "d", status: "responded", replyText: "Enviada" },
    { id: "e", status: "new", replyText: "  " },
  ];
  const { fresh, derived } = areaCopySelection(rows);
  assert.deepEqual(fresh.map((row) => row.id), ["a", "e"]);
  assert.deepEqual(derived.map((row) => row.id), ["b"]);
  const many = Array.from({ length: MAX_DERIVE_BATCH + 5 }, (_, index) => ({ id: String(index), status: "new", replyText: null }));
  assert.equal(areaCopySelection(many).fresh.length, MAX_DERIVE_BATCH);
});

test("los filtros guardados se validan y cualquier dato roto vuelve a Pendientes", () => {
  assert.deepEqual(parseBoardFilters(null), DEFAULT_BOARD_FILTERS);
  assert.deepEqual(parseBoardFilters("no es json"), DEFAULT_BOARD_FILTERS);
  assert.deepEqual(parseBoardFilters('{"view":"otra","mine":"si","from":"2026-02-31","to":"ayer"}'), DEFAULT_BOARD_FILTERS);
  assert.deepEqual(parseBoardFilters('{"view":"all","mine":true,"from":"2026-12-01","to":"2026-12-10"}'), { view: "all", mine: true, from: "2026-12-01", to: "2026-12-10" });
  // Desde y hasta invertidos se acomodan.
  assert.deepEqual(parseBoardFilters('{"view":"sent","from":"2026-12-10","to":"2026-12-01"}'), { view: "sent", mine: false, from: "2026-12-01", to: "2026-12-10" });
});

test("el día de llegada se cuenta en hora de Argentina", () => {
  assert.equal(ymdInMessageZone("2026-12-10T02:30:00Z"), "2026-12-09");
  assert.equal(ymdInMessageZone("2026-12-10T03:00:00Z"), "2026-12-10");
  assert.equal(startOfMessageDay("2026-12-10")?.toISOString(), "2026-12-10T03:00:00.000Z");
  assert.equal(startOfMessageDay("2026-13-01"), null);
});

test("filtrar por vista, por responsable y por fechas", () => {
  const me = "u1";
  const base = { createdAt: "2026-12-05T15:00:00Z", assignedToUserId: me };
  const pending = { ...base, status: "ready_to_reply", replyText: "Lista" };
  const sent = { ...base, status: "responded", replyText: "Enviada" };
  assert.equal(rowMatchesBoardFilters(pending, DEFAULT_BOARD_FILTERS, me), true);
  assert.equal(rowMatchesBoardFilters(sent, DEFAULT_BOARD_FILTERS, me), false);
  assert.equal(rowMatchesBoardFilters(sent, { ...DEFAULT_BOARD_FILTERS, view: "sent" }, me), true);
  assert.equal(rowMatchesBoardFilters(pending, { ...DEFAULT_BOARD_FILTERS, view: "sent" }, me), false);
  assert.equal(rowMatchesBoardFilters(sent, { ...DEFAULT_BOARD_FILTERS, view: "all" }, me), true);
  assert.equal(rowMatchesBoardFilters({ ...pending, assignedToUserId: "otro" }, { ...DEFAULT_BOARD_FILTERS, mine: true }, me), false);
  assert.equal(rowMatchesBoardFilters({ ...pending, assignedToUserId: null }, { ...DEFAULT_BOARD_FILTERS, mine: true }, me), false);
  assert.equal(rowMatchesBoardFilters(pending, { ...DEFAULT_BOARD_FILTERS, from: "2026-12-05", to: "2026-12-05" }, me), true);
  assert.equal(rowMatchesBoardFilters(pending, { ...DEFAULT_BOARD_FILTERS, from: "2026-12-06" }, me), false);
  assert.equal(rowMatchesBoardFilters(pending, { ...DEFAULT_BOARD_FILTERS, to: "2026-12-04" }, me), false);
});

test("las enviadas recientes son las de los últimos 30 días", () => {
  assert.equal(recentSentCutoff(new Date("2026-12-31T00:00:00Z")).toISOString(), "2026-12-01T00:00:00.000Z");
});
