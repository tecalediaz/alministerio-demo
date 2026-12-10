import assert from "node:assert/strict";
import test from "node:test";
const loaded = import("./area-content").catch(() => null);
function form() { const f = new FormData(); f.set("areaSlug", "deportes"); f.set("revision", "0"); f.set("faqs", "[]"); return f; }
test("blank location stays absent, zero is valid with an address", async () => {
  const lib = await loaded;
  assert.ok(lib, "area content parser missing");
  const data = form(); const empty = lib.parseAreaContentForm(data);
  assert.equal(empty.ok, true); if (empty.ok) assert.equal(empty.content.latitude, null);
  data.set("latitude", "0"); assert.equal(lib.parseAreaContentForm(data).ok, false);
  data.set("longitude", "0"); assert.equal(lib.parseAreaContentForm(data).ok, false);
  data.set("address", "Fixture aislado"); const zero = lib.parseAreaContentForm(data);
  assert.equal(zero.ok, true); if (zero.ok) assert.equal(zero.content.latitude, 0);
  const degrees = form();
  degrees.set("address", "Av. de los Fundadores 100");
  degrees.set("latitude", "29°25'58.9\"S");
  degrees.set("longitude", "66°51'35.7\"W");
  const located = lib.parseAreaContentForm(degrees);
  assert.equal(located.ok, true);
  if (located.ok) {
    assert.ok(located.content.latitude! < 0);
    assert.ok(located.content.longitude! < 0);
  }
});
test("rejects invalid FAQ contents, repeated ids, non-finite locations and revisions", async () => {
  const lib = await loaded;
  assert.ok(lib, "area content parser missing");
  const id = "f76bf48e-97c4-41bb-8e7b-d93c03a846d6";
  const faq = { id, question: "Consulta", answer: "Respuesta", published: false };
  for (const faqs of [[{...faq,answer:""}], [faq,faq], Array(31).fill(faq), [{...faq,published:"true"}]]) {
    const data = form(); data.set("faqs", JSON.stringify(faqs)); assert.equal(lib.parseAreaContentForm(data).ok, false);
  }
  for (const revision of ["-1", "1.5", "NaN", "9007199254740992", ""]) {
    const data = form(); data.set("revision", revision); assert.equal(lib.parseAreaContentForm(data).ok, false);
  }
  const data=form(); data.set("faqs", JSON.stringify([{...faq,answer:"<script>texto</script>"}]));
  const result=lib.parseAreaContentForm(data); assert.equal(result.ok,true);
  if(result.ok) assert.equal(result.content.faqs[0].answer,"<script>texto</script>");
});
test('section parser only validates and writes its own columns',async()=>{
 const lib=await loaded;assert.ok(lib);const f=form();f.set('address','Sede');f.set('latitude','0');f.set('longitude','0');f.set('faqs','broken');
 assert.equal(lib.parseAreaProfilePatch(f,'sede').ok,true);
 f.set('faqs','[]');f.set('latitude','Infinity');const faq=lib.parseAreaProfilePatch(f,'faqs');assert.equal(faq.ok,true);
 if(faq.ok)assert.deepEqual(Object.keys(faq.patch.data),['faqs']);
});
test("mostrar en la página se conserva al guardar las preguntas", async () => {
  const lib = await loaded; assert.ok(lib);
  const visible = "f76bf48e-97c4-41bb-8e7b-d93c03a846d6";
  const hidden = "bf1b29a6-228b-4f01-948f-7491d64e7c5d";
  const data = form();
  data.set("faqs", JSON.stringify([
    { id: visible, question: "Consulta", answer: "Respuesta", published: true },
    { id: hidden, question: "Oculta", answer: "No", published: false },
  ]));
  const parsed = lib.parseAreaProfilePatch(data, "faqs");
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.patch.section, "faqs");
  if (parsed.patch.section !== "faqs") return;
  assert.deepEqual(parsed.patch.data.faqs.map((item) => [item.id, item.published]), [
    [visible, true],
    [hidden, false],
  ]);
});
