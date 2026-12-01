import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,renameSubject} from './catalog.mjs';
const state=()=>({classes:[2,1,3],teachers:[{name:'A',color:'#123456'}],lessons:[{class:1,subject:'Matemaatika',teachers:['A'],day:1,period:1},{class:2,subject:'Matemaatika',teachers:['A'],day:2,period:1},{class:1,subject:'Eesti keel',teachers:['A'],day:2,period:2}]});
test('catalog counts subjects and includes empty classes',()=>{
 const s=state();const c=catalog(s);
 assert.deepEqual(c.classes,[{name:1,count:2},{name:2,count:1},{name:3,count:0}]);
 assert.deepEqual(c.subjects,[{name:'Eesti keel',count:1},{name:'Matemaatika',count:2}]);
});
test('rename preserves slots, teachers and original draft',()=>{
 const s=state(),before=structuredClone(s),next=renameSubject(s,'Matemaatika','  Matemaatika II  ');
 assert.deepEqual(s,before);
 assert.deepEqual(next.lessons,s.lessons.map(l=>({...l,subject:l.subject==='Matemaatika'?'Matemaatika II':l.subject})));
 assert.deepEqual(next.teachers,s.teachers);
});
test('rename rejects collisions and invalid names',()=>{
 const s=state();
 for(const name of [' eesti KEEL ','','x'.repeat(201)])assert.throws(()=>renameSubject(s,'Matemaatika',name));
 assert.throws(()=>renameSubject(s,'Puuduv','Uus'));
});
