import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshot,restore,preview} from './versions.mjs';
const fixture=()=>({classes:[1],teachers:[{name:'A',color:'#123456'}],lessons:[{class:1,day:1,period:1,subject:'Math',teachers:['A']}]});
test('snapshot and restore isolate edits',()=>{const d=fixture(),v=snapshot(d,'V1');d.lessons[0].subject='Other';const r=restore(v);r.lessons[0].teachers.push('B');assert.equal(v.data.lessons[0].subject,'Math');assert.deepEqual(v.data.lessons[0].teachers,['A']);});
test('reject blank label',()=>assert.throws(()=>snapshot(fixture(),' ')));
test('reject duplicate slots',()=>{const d=fixture();d.lessons.push({...d.lessons[0]});assert.throws(()=>snapshot(d,'V1'));});
test('preview has 8 periods and 5 days',()=>{const p=preview(fixture(),1);assert.equal(p.length,8);assert.ok(p.every(r=>r.length===5));assert.equal(p[0][0].colors[0],'#123456');assert.equal(p[0][1],null);});
test('unknown class rejected',()=>assert.throws(()=>preview(fixture(),2)));

import {effectiveSnapshot} from './versions.mjs';
test('effective date retained',()=>assert.equal(effectiveSnapshot(fixture(),'V1','2027-01-04').effectiveFrom,'2027-01-04'));
test('invalid effective date rejected',()=>assert.throws(()=>effectiveSnapshot(fixture(),'V1','2027-02-30')));
