import test from 'node:test';import assert from 'node:assert/strict';
import {calendarFailureEffect} from './calendar-failure';
test('an 81-character search validation error keeps search recoverable and calendar visible',()=>{
 assert.deepEqual(calendarFailureEffect({error:'Búsqueda demasiado larga',code:'invalid'}),{clearEvents:false,blockMutations:false,preserveDraft:true});
});
test('revoked-session or write-scope errors clear lists and block retries while preserving draft',()=>{
 for(const message of ['Sin permiso','El evento no está disponible o tu permiso cambió.'])assert.deepEqual(calendarFailureEffect({error:message,code:'forbidden'}),{clearEvents:true,blockMutations:true,preserveDraft:true});
 assert.equal(calendarFailureEffect({error:'No se pudo guardar',code:'unavailable'}).blockMutations,false);
});
