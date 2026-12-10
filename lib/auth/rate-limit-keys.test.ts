import assert from "node:assert/strict";
import test from "node:test";
import { clientIpFromHeaders, emailLimitKey, ipLimitKey } from "./rate-limit-keys";

test("la clave por correo no guarda el correo y no distingue mayúsculas", () => {
  const key = emailLimitKey("login", "Ana@Ejemplo.org ");
  assert.equal(key, emailLimitKey("login", "ana@ejemplo.org"));
  assert.ok(!key.includes("ana"));
  assert.match(key, /^auth:login:email:[0-9a-f]{32}$/);
});

test("login, registro y recuperación tienen contadores separados", () => {
  assert.notEqual(emailLimitKey("login", "a@b.co"), emailLimitKey("reset", "a@b.co"));
  assert.notEqual(ipLimitKey("login", "1.2.3.4"), ipLimitKey("register", "1.2.3.4"));
  assert.notEqual(ipLimitKey("login", "1.2.3.4"), ipLimitKey("login", "1.2.3.5"));
});

test("la IP sale del primer valor de x-forwarded-for, después x-real-ip", () => {
  assert.equal(clientIpFromHeaders(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" })), "203.0.113.7");
  assert.equal(clientIpFromHeaders(new Headers({ "x-real-ip": "198.51.100.2" })), "198.51.100.2");
  assert.equal(clientIpFromHeaders(new Headers()), "unknown");
});
