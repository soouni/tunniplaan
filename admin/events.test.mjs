import test from 'node:test';import assert from 'node:assert/strict';import {initialEvents,saveEvent,removeEvent,eventsForWeek} from './events.mjs';
const e={name:'Aktus',start:'2027-02-01',end:'2027-02-01',type:'event'};
test('seed has 12 events',()=>assert.equal(initialEvents.length,12));
test('add and edit',()=>{const a=saveEvent([], 'a',e);assert.equal(saveEvent(a,'a',{...e,name:'Uus'})[0].name,'Uus');assert.equal(a[0].name,'Aktus');});
test('reject invalid dates',()=>assert.throws(()=>saveEvent([],'a',{...e,start:'2027-02-30'})));
test('reject reverse range',()=>assert.throws(()=>saveEvent([],'a',{...e,end:'2027-01-01'})));
test('reject duplicates',()=>assert.throws(()=>saveEvent(saveEvent([],'a',e),'b',e)));
test('remove',()=>assert.deepEqual(removeEvent(saveEvent([],'a',e),'a'),[]));

test('week includes overlapping break and holiday',()=>{const w=eventsForWeek(initialEvents,'2027-01-03');assert.equal(w[0].date,'2026-12-28');assert.equal(w[4].date,'2027-01-01');assert.deepEqual(w[4].events.map(e=>e.name).sort(),['II trimester','II vaheaeg','Uusaasta']);});
test('week excludes unrelated events',()=>assert.ok(eventsForWeek([], '2027-02-01').every(d=>d.events.length===0)));
test('week rejects impossible date',()=>assert.throws(()=>eventsForWeek([], '2027-02-30')));

import {isSchoolClosed} from './events.mjs';
test('summer break preserves grade nine lessons',()=>{const summer=initialEvents.filter(e=>e.name==='Suvevaheaeg');assert.equal(isSchoolClosed(summer,9),false);assert.equal(isSchoolClosed(summer,8),true);});
test('holiday overrides grade nine summer exception',()=>assert.equal(isSchoolClosed([{name:'Suvevaheaeg',type:'break'},{type:'holiday'}],9),true));
test('ordinary break closes school but term and event do not',()=>{assert.equal(isSchoolClosed([{type:'break',name:'I vaheaeg'}],9),true);assert.equal(isSchoolClosed([{type:'term'},{type:'event'}],9),false);assert.equal(isSchoolClosed([],9),false);});
