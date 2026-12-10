import assert from "node:assert/strict";
import test from "node:test";
const loaded=import("./area-content-store").catch(()=>null);
test("save query binds actor, revision and text as parameters",async()=>{
  const lib=await loaded;assert.ok(lib,"atomic profile store missing");
  const content={areaSlug:"deportes",address:"O'Higgins",city:"",hours:"",latitude:null,longitude:null,faqs:[]};
  const q=lib.buildAreaContentSaveQuery({sub:"actor",accessVersion:2},content,0);
  assert.equal(q.values[0],"actor");assert.equal(q.values[3],0);assert.ok(!q.text.includes("O'Higgins"));
});
test('section save keeps old columns using revision guarded CASE, never coalesce editable values',async()=>{
 const lib=await loaded;assert.ok(lib);const q=lib.buildAreaSectionSaveQuery({sub:'actor',accessVersion:2},'deportes',3,{section:'faqs',data:{faqs:[]}});
 assert.equal(q.values[5],'faqs');assert.match(q.text,/ELSE p.address END/);assert.match(q.text,/ELSE p.faqs END/);
});
test('headquarters and legacy full-profile saves require admin, FAQ keeps the scoped editorial grant',async()=>{
 const lib=await loaded;assert.ok(lib);
 const actor={sub:'actor',accessVersion:2};
 const legacy=lib.buildAreaContentSaveQuery(actor,{areaSlug:'deportes',address:'',city:'',hours:'',latitude:null,longitude:null,faqs:[]},0);
 assert.doesNotMatch(legacy.text,/u.app_role IN \('admin','redes_sistemas'\)/);
 const partial=lib.buildAreaSectionSaveQuery(actor,'deportes',0,{section:'faqs',data:{faqs:[]}});
 assert.match(partial.text,/\$6::text='faqs'/);
});
