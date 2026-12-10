import test from 'node:test';import assert from 'node:assert/strict';
import {areaTestSession} from '../test-fixtures/area-session';
import {validateCalendarBatchTargets,prepareCalendarAiContext} from './calendar-ai-scope';
const actor=areaTestSession('area',['deportes','ninez'].map(areaSlug=>({areaSlug,canManageTramites:false})));
const areas=[{slug:'deportes',name:'Deportes'},{slug:'ninez',name:'Niñez'}];
test('AI batches require all destinations, 1 to 40 items',()=>{
 assert.equal(validateCalendarBatchTargets(actor,[{areaSlug:'deportes'},{areaSlug:'ninez'}],areas).ok,true);
 for(const items of [[],Array(41).fill({areaSlug:'deportes'}),[{areaSlug:null}],[{areaSlug:'deportes'},{areaSlug:'economia-popular'}],[{}]])assert.equal(validateCalendarBatchTargets(actor,items as {areaSlug:string|null}[],areas).ok,false);
});
test('AI context requires one writable destination before reads; duplicates scoped to that destination',async()=>{
 const calls:string[]=[];const readers={recent:async(_a:unknown,_n:number,s:unknown)=>{calls.push(JSON.stringify(s));return []},inRange:async(_a:unknown,_s:Date,_e:Date,s:unknown)=>{calls.push(JSON.stringify(s));return []}};
 const range={start:new Date(),end:new Date()};
 for(const selection of [{kind:'all'},{kind:'area',areaSlug:'economia-popular'}])assert.equal((await prepareCalendarAiContext(actor,selection,range,readers,areas)).ok,false);
 assert.equal(calls.length,0);
 assert.equal((await prepareCalendarAiContext(actor,{kind:'area',areaSlug:'deportes'},range,readers,areas)).ok,true);
 assert.deepEqual(calls,[JSON.stringify({kind:'area',areaSlug:'deportes'}),JSON.stringify({kind:'area',areaSlug:'deportes'})]);
});
