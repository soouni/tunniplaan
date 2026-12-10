import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectLessons,editLesson,removeLesson,addGroupLesson,editLessonOccurrence,removeLessonOccurrence} from './lesson-model.mjs';
const lesson={day:1,period:1,class:1,subject:'Math',teachers:['A']};
const data={teachers:[{name:'A'}],classes:[1,2],lessons:[lesson]};
test('valid schedule',()=>assert.deepEqual(inspectLessons(data),[]));
test('immutable edit',()=>{const r=editLesson(data,0,{...lesson,subject:'Art'});assert.equal(r.data.lessons[0].subject,'Art');assert.equal(data.lessons[0].subject,'Math')});
test('duplicate rejected',()=>assert.throws(()=>editLesson(data,1,lesson)));
test('invalid period rejected',()=>assert.throws(()=>editLesson(data,0,{...lesson,period:9})));
test('possible combined class flagged',()=>assert.equal(editLesson(data,1,{...lesson,class:2}).issues[0].type,'possible-teacher-overlap'));
test('unknown teacher flagged',()=>assert.equal(editLesson(data,0,{...lesson,teachers:['B']}).issues[0].type,'unknown-teacher'));
test('remove immutable',()=>{assert.equal(removeLesson(data,0).lessons.length,0);assert.equal(data.lessons.length,1)});

test('a shared club lesson is added to all its classes without a teacher overlap',()=>{
 const next=addGroupLesson(data,{...lesson,period:2},{id:'club',classes:[1,2]});
 assert.deepEqual(next.lessons.slice(1).map(l=>l.class),[1,2]);
 assert.deepEqual(inspectLessons(next),[]);
});
test('a blocked class prevents adding the club to any class',()=>{
 assert.throws(()=>addGroupLesson(data,lesson,{id:'club',classes:[2,1]}),/hõivatud.*1/);
 assert.equal(data.lessons.length,1);
});

test('moving and deleting one occurrence updates both classes and preserves another occurrence',()=>{
 const group={id:'club',classes:[1,2]};
 const withClub=addGroupLesson(addGroupLesson(data,{...lesson,period:2},group),{...lesson,period:3},group);
 assert.throws(()=>editLessonOccurrence(withClub,2,lesson),/hõivatud/);
 const moved=editLessonOccurrence(withClub,2,{...lesson,day:2,period:2,subject:'Club'});
 assert.deepEqual(moved.lessons.filter(l=>l.day===2).map(l=>[l.class,l.subject]),[[1,'Club'],[2,'Club']]);
 const removed=removeLessonOccurrence(moved,moved.lessons.findIndex(l=>l.day===2));
 assert.equal(removed.lessons.some(l=>l.day===2),false);
 assert.equal(removed.lessons.filter(l=>l.period===3).length,2);
});
