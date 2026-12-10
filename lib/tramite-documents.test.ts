import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { prepareDocument, saveDocuments } from "./tramite-documents";
test("accepts PDF, JPEG and PNG content and rejects mismatched files", async () => {
  assert.equal((await prepareDocument(new File(["%PDF-1.4\n%%EOF"], "recurso.pdf", {type:"application/pdf"}))).mimeType,"application/pdf");
  for (const format of ["png","jpeg"] as const) {
    const bytes = await sharp({create:{width:1,height:1,channels:3,background:"white"}}).toFormat(format).toBuffer();
    assert.equal((await prepareDocument(new File([new Uint8Array(bytes)], `recurso.${format}`,{type:`image/${format}`}))).mimeType,`image/${format}`);
  }
  await assert.rejects(prepareDocument(new File(["not a PDF"],"fake.pdf",{type:"application/pdf"})));
  await assert.rejects(prepareDocument(new File(["x"],"archivo.webp",{type:"image/webp"})));
  await assert.rejects(prepareDocument(new File([new Uint8Array(8*1024*1024+1)],"grande.pdf",{type:"application/pdf"})));
});
test("keeps trusted stored metadata and refuses browser-supplied arbitrary asset URLs", async () => {
  const id = "90d8df7c-9ac3-4dca-a619-fc32f472d470";
  const existing = {slots:[],documents:[{id,title:"Anterior",url:"https://example.org/real.pdf",mimeType:"application/pdf" as const}]};
  const result = await saveDocuments({slots:[],documents:[{id,title:"Nuevo",url:"https://attacker.invalid/fake"}]},new FormData(),id,"https://example.org",existing);
  assert.equal(result.config.documents[0].url, existing.documents[0].url);
  assert.equal(result.config.documents[0].title,"Nuevo");
  await assert.rejects(saveDocuments({slots:[],documents:[{title:"Otro",url:"https://attacker.invalid/fake"}]},new FormData(),id,"https://example.org",existing));
});
