import test from 'node:test';
import assert from 'node:assert/strict';
import {initialLokLessons,withLok,validateLokLessons} from './lok.mjs';
import {effectiveSnapshot,restore} from './versions.mjs';
const seed={classes:[5],teachers:[],lessons:[]};

test('PDF contains 5, 6, 7, 6 and 4 lessons and an empty Monday sixth period',()=>{
 assert.deepEqual([1,2,3,4,5].map(d=>initialLokLessons.filter(l=>l.day===d).length),[5,6,7,6,4]);
 assert.equal(initialLokLessons.find(l=>l.day===1&&l.period===6),undefined);
 validateLokLessons(initialLokLessons);
});
test('existing drafts acquire independent LÕK rows and an intentionally empty plan stays empty',()=>{
 const draft=withLok(seed);
 draft.lokLessons[0].note='Test';
 assert.notEqual(initialLokLessons[0].note,'Test');
 assert.deepEqual(withLok({...seed,lokLessons:[]}).lokLessons,[]);
 const version=effectiveSnapshot(draft,'Test','2026-12-07');
 const copy=restore(version);copy.lokLessons.pop();
 assert.equal(version.data.lokLessons.length,28);
});
test('reject duplicate or invalid LÕK slots',()=>{
 const lesson=initialLokLessons[0];
 for(const invalid of [[lesson,lesson],[{...lesson,day:6}],[{...lesson,subject:''}],[{...lesson,color:'invalid'}]]){
  assert.throws(()=>effectiveSnapshot({...seed,lokLessons:invalid},'Test','2026-12-07'),/LÕK/);
 }
});
