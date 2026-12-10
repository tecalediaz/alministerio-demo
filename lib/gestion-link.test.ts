import assert from "node:assert/strict";
import test from "node:test";
const loaded = import("./gestion-link").catch(() => null);
test("links reject executable and cross-origin relative destinations", async () => {
  const lib = await loaded;
  assert.ok(lib, "link validator missing");
  for(const href of ["javascript:alert(1)","data:text/html,test","//evil.example","/\\evil.example","/%2f%2fevil.example","/x\n","https://user:pass@example.org"]) assert.equal(lib.normalizeGestionHref(href).ok,false,href);
  assert.deepEqual(lib.normalizeGestionHref(""),{ok:true,href:null});
  assert.deepEqual(lib.normalizeGestionHref("/tramites?area=deportes"),{ok:true,href:"/tramites?area=deportes"});
});
