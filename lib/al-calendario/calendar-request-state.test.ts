import test from 'node:test';import assert from 'node:assert/strict';import {CalendarRequestGate} from './calendar-request-state';
test('year and area changes reject stale responses including after denial',()=>{
 const gate=new CalendarRequestGate();const a=gate.begin('all:2026'),b=gate.begin('area:deportes:2027');
 assert.equal(gate.accept(a,'all:2026'),false);assert.equal(gate.accept(b,'area:deportes:2027'),true);
 gate.invalidate();assert.equal(gate.accept(b,'area:deportes:2027'),false);
});
test('search completion for the old scope cannot repopulate hits',()=>{const gate=new CalendarRequestGate();const a=gate.begin('deportes:clase');gate.begin('ninez:clase');assert.equal(gate.accept(a,'deportes:clase'),false)});
