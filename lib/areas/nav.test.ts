import assert from "node:assert/strict";
import test from "node:test";

import { catalogNavItem, insertCatalogNav } from "./nav";

test("catalog nav sits before pagina web for managers only", () => {
  assert.equal(catalogNavItem("admin")?.href, "/organizacion");
  assert.equal(catalogNavItem("redes_sistemas"), null);
  assert.equal(catalogNavItem("area"), null);
  const items = insertCatalogNav(
    [{ href: "/difusion" }, { href: "/pagina/tramites?area=todas" }, { href: "/users" }],
    { href: "/organizacion" },
  );
  assert.deepEqual(items.map((item) => item.href), ["/difusion", "/organizacion", "/pagina/tramites?area=todas", "/users"]);
});
