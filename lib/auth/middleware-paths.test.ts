import assert from "node:assert/strict";
import test from "node:test";
import { isAuthPath, isRecoveryPath, noAccessRedirectPath, shouldCheckSessionFreshness } from "./middleware-paths";
import { loginNoticeFor } from "./auth-messages";

const request = (headers: Record<string, string> = {}, method = "GET") => ({ method, headers: new Headers(headers) });

test("la carga completa de una página consulta la base; prefetch, acciones y RSC no", () => {
  assert.equal(shouldCheckSessionFreshness("/mensajes", request()), true);
  assert.equal(shouldCheckSessionFreshness("/mensajes", request({ "next-router-prefetch": "1", rsc: "1" })), false);
  assert.equal(shouldCheckSessionFreshness("/mensajes", request({ "next-action": "abc" }, "POST")), false);
  assert.equal(shouldCheckSessionFreshness("/mensajes", request({ rsc: "1" })), false);
  assert.equal(shouldCheckSessionFreshness("/mensajes", request({}, "POST")), false);
});

test("en /login y /register siempre se consulta, para no rebotar con una cuenta dada de baja", () => {
  assert.equal(shouldCheckSessionFreshness("/login", request({ rsc: "1" })), true);
  assert.equal(shouldCheckSessionFreshness("/register", request({ "next-router-prefetch": "1" })), true);
});

test("recuperar contraseña se abre aparte de las pantallas de ingreso", () => {
  assert.equal(isRecoveryPath("/recuperar"), true);
  assert.equal(isRecoveryPath("/recuperar/nueva"), true);
  assert.equal(isRecoveryPath("/recuperar/otra"), false);
  assert.equal(isAuthPath("/recuperar"), false);
  assert.equal(isAuthPath("/login"), true);
});

test("la redirección por falta de permiso lleva el aviso y conserva la ruta", () => {
  assert.equal(noAccessRedirectPath("/"), "/?aviso=sin-acceso");
  assert.equal(noAccessRedirectPath("/accounts"), "/accounts?aviso=sin-acceso");
});

test("avisos del login", () => {
  assert.match(loginNoticeFor("contrasena-cambiada") ?? "", /contraseña/);
  assert.match(loginNoticeFor("sesiones-cerradas") ?? "", /todos los dispositivos/);
  assert.equal(loginNoticeFor("otra"), null);
  assert.equal(loginNoticeFor(undefined), null);
});
