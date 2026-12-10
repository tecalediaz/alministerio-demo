import assert from "node:assert/strict";
import test from "node:test";
import type {SessionPayload} from "./auth/session";
import {APP_PERMISSIONS_EPOCH,SEED_ROLE_PERMISSIONS} from "./auth/permissions-catalog";
const loaded=import("./gestiones-access").catch(()=>null);
const responsible:SessionPayload={sub:"actor",email:"test@example.org",roleId:"area",roleSlug:"area",roleName:"Área",permissions:[...SEED_ROLE_PERMISSIONS.area],permissionsVersion:APP_PERMISSIONS_EPOCH,accessVersion:1,areaMemberships:[{areaSlug:"deportes",canManageTramites:false,canManageContent:true}]};
test("both old and new destinations must be authorized",async()=>{
  const lib=await loaded;assert.ok(lib,"scoped destacados access missing");
  assert.equal(lib.canChangeGestionScope(responsible,"deportes","deportes"),true);
  for(const pair of [["deportes","ninez"],["deportes",null],[null,"deportes"]])assert.equal(lib.canChangeGestionScope(responsible,pair[0],pair[1]),false);
  assert.equal(lib.canManageGestionScope(null,"deportes"),false);
  assert.equal(lib.canManageGestionScope({...responsible,roleSlug:"general",permissions:[...SEED_ROLE_PERMISSIONS.general]},null),false);
});
