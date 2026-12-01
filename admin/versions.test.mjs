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

import {versionForDate} from './versions.mjs';
test('public selection excludes drafts and future versions',()=>{
 const a={effectiveFrom:'2027-01-01',createdAt:'2026-12-01',status:'published'};
 const b={effectiveFrom:'2027-01-02',createdAt:'2026-12-02'};
 const c={effectiveFrom:'2027-02-01',createdAt:'2026-12-03',status:'published'};
 assert.equal(versionForDate([a,b,c],'2027-01-03'),a);
 assert.equal(versionForDate([a,b,c],'2027-01-03',{publishedOnly:false}),b);
 assert.equal(versionForDate([a,b,c],'2026-12-31'),null);
});
test('latest creation wins same effective date',()=>{
 const a={effectiveFrom:'2027-01-01',createdAt:'2026-12-01',status:'published'};
 const b={...a,createdAt:'2026-12-02'};
 assert.equal(versionForDate([b,a],'2027-01-01'),b);
});
test('invalid lookup date rejected',()=>assert.throws(()=>versionForDate([],'2027-02-30')));

import {weeklyPreview} from './versions.mjs';
test('weekly preview handles a class introduced midweek',()=>{
 const old={classes:[1],teachers:[],lessons:[]};
 const next={classes:[1,2],teachers:[],lessons:[{class:2,day:3,period:1,subject:'Matemaatika',teachers:[]}]};
 const grid=weeklyPreview([old,old,next,next,next],2);
 assert.equal(grid.length,8);assert.equal(grid[0][0],null);assert.equal(grid[0][2].subject,'Matemaatika');assert.equal(grid[0][3],null);
});
