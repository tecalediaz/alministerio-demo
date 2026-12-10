import assert from "node:assert/strict";
import test from "node:test";
const loaded=import("./gestiones-image-write").catch(()=>null);
test("rejected persistence retains old asset and removes only the new asset",async()=>{
  const lib=await loaded;assert.ok(lib,"safe image write missing");
  for(const failure of [false,true]){
    const stored=new Set(["old"]);
    const write=lib.runGestionImageWrite({previousKey:"old",nextKey:"new",upload:async()=>{stored.add("new")},persist:async()=>{if(failure)throw new Error("DB unavailable");return false},remove:async key=>{stored.delete(key)},report:()=>{}});
    if(failure)await assert.rejects(write,/DB unavailable/);else assert.equal(await write,false);
    assert.deepEqual([...stored],["old"]);
  }
});
test("old cleanup failure does not report a saved write as failed",async()=>{
  const lib=await loaded;assert.ok(lib,"safe image write missing");let reported=0;
  assert.equal(await lib.runGestionImageWrite({previousKey:"old",nextKey:"new",upload:async()=>{},persist:async()=>true,remove:async()=>{throw new Error("cleanup failed")},report:()=>{reported++}}),true);
  assert.equal(reported,1);
});
