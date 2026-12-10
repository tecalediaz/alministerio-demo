import assert from "node:assert/strict";
import test from "node:test";
import { cronRequestAuthorized } from "./cron-auth";

const SECRET = "s3cr3t-del-cron";

test("acepta Bearer, el token solo y x-cron-secret con el secreto correcto", () => {
  assert.equal(cronRequestAuthorized(new Headers({ authorization: `Bearer ${SECRET}` }), SECRET), true);
  assert.equal(cronRequestAuthorized(new Headers({ authorization: `bearer  ${SECRET} ` }), SECRET), true);
  assert.equal(cronRequestAuthorized(new Headers({ authorization: SECRET }), SECRET), true);
  assert.equal(cronRequestAuthorized(new Headers({ "x-cron-secret": SECRET }), SECRET), true);
  assert.equal(cronRequestAuthorized(new Headers({ "cron-secret": SECRET }), SECRET), true);
});

test("rechaza secretos distintos, prefijos y pedidos sin cabecera", () => {
  assert.equal(cronRequestAuthorized(new Headers(), SECRET), false);
  assert.equal(cronRequestAuthorized(new Headers({ authorization: "Bearer otro" }), SECRET), false);
  assert.equal(cronRequestAuthorized(new Headers({ authorization: `Bearer ${SECRET.slice(0, -1)}` }), SECRET), false);
  assert.equal(cronRequestAuthorized(new Headers({ "x-cron-secret": `${SECRET}x` }), SECRET), false);
});

test("una cabecera equivocada no tapa a otra correcta, y sin secreto configurado no pasa nada", () => {
  assert.equal(cronRequestAuthorized(new Headers({ authorization: "Bearer otro", "x-cron-secret": SECRET }), SECRET), true);
  assert.equal(cronRequestAuthorized(new Headers({ authorization: "Bearer " }), ""), false);
  assert.equal(cronRequestAuthorized(new Headers({ "x-cron-secret": "algo" }), undefined), false);
});
