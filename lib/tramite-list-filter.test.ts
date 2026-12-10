import test from 'node:test';
import assert from 'node:assert/strict';
import {isTramiteVisible} from './tramite-list-filter';
test('Todos excludes deleted records; Eliminados is their exclusive filter',()=>{
 const active={published:true,deletedAt:null};const draft={published:false,deletedAt:null};const deleted={published:true,deletedAt:'2026-10-16'};
 assert.equal(isTramiteVisible(deleted,'todos'),false);assert.equal(isTramiteVisible(deleted,'publicados'),false);assert.equal(isTramiteVisible(deleted,'borradores'),false);assert.equal(isTramiteVisible(deleted,'eliminados'),true);
 assert.equal(isTramiteVisible(active,'todos'),true);assert.equal(isTramiteVisible(draft,'todos'),true);assert.equal(isTramiteVisible(draft,'publicados'),false);assert.equal(isTramiteVisible(active,'eliminados'),false);
});
