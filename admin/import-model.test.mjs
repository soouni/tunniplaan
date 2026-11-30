import test from 'node:test';import assert from 'node:assert/strict';import {prepareImport} from './import-model.mjs';
const d={classes:[1],teachers:[{name:'A'}],lessons:[]};const l={day:1,period:1,class:1,subject:'Math',teachers:['A']};
test('valid import is isolated',()=>{const r=prepareImport(d,{lessons:[l]});assert.equal(r.data.lessons.length,1);assert.equal(d.lessons.length,0);});
test('unknown teacher requires review',()=>assert.equal(prepareImport(d,{lessons:[{...l,teachers:['B']}]}).data.lessons[0].reviewRequired,true));
test('duplicate rejected',()=>assert.throws(()=>prepareImport(d,{lessons:[l,l]})));
test('invalid day rejected',()=>assert.throws(()=>prepareImport(d,{lessons:[{...l,day:6}]})));
test('invalid teacher rejected',()=>assert.throws(()=>prepareImport(d,{lessons:[{...l,teachers:[null]}]})));
test('empty import rejected',()=>assert.throws(()=>prepareImport(d,{lessons:[]})));
