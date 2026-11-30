import test from 'node:test';import assert from 'node:assert/strict';import {initialEvents,saveEvent,removeEvent} from './events.mjs';
const e={name:'Aktus',start:'2027-02-01',end:'2027-02-01',type:'event'};
test('seed has 12 events',()=>assert.equal(initialEvents.length,12));
test('add and edit',()=>{const a=saveEvent([], 'a',e);assert.equal(saveEvent(a,'a',{...e,name:'Uus'})[0].name,'Uus');assert.equal(a[0].name,'Aktus');});
test('reject invalid dates',()=>assert.throws(()=>saveEvent([],'a',{...e,start:'2027-02-30'})));
test('reject reverse range',()=>assert.throws(()=>saveEvent([],'a',{...e,end:'2027-01-01'})));
test('reject duplicates',()=>assert.throws(()=>saveEvent(saveEvent([],'a',e),'b',e)));
test('remove',()=>assert.deepEqual(removeEvent(saveEvent([],'a',e),'a'),[]));
