import assert from "node:assert/strict";
import test from "node:test";
import { isPublicPath, PUBLIC_HOME_PATH, publicRewriteFor } from "./public-paths";

test("la portada y la política de privacidad se abren sin sesión", () => {
  assert.equal(isPublicPath("/privacidad"), true);
  assert.equal(isPublicPath(PUBLIC_HOME_PATH), true);
});

test("las secciones internas no son públicas, aunque empiecen igual", () => {
  for (const path of ["/", "/mensajes", "/accounts", "/privacidad/otra", "/privacidades", "/portada/x", "/login"]) {
    assert.equal(isPublicPath(path), false, path);
  }
});

test("sin sesión, la raíz muestra la portada sin cambiar la dirección", () => {
  assert.equal(publicRewriteFor("/", false), PUBLIC_HOME_PATH);
});

test("con sesión, la raíz sigue siendo el inicio del panel", () => {
  assert.equal(publicRewriteFor("/", true), null);
});

test("ninguna otra ruta se reescribe a la portada", () => {
  assert.equal(publicRewriteFor("/mensajes", false), null);
  assert.equal(publicRewriteFor("/privacidad", false), null);
});
