import test from 'node:test';import assert from 'node:assert/strict';import {matrixToImport} from './pdf-bridge.mjs';import {prepareImport} from './import-model.mjs';
const grid=()=>Array.from({length:5},()=>Array.from({length:8},()=>Array(9).fill('')));
test('maps slots and preserves combined subjects without guessing teachers',()=>{const schedule=grid();schedule[4][7][8]='Vene / Soome';const raw=matrixToImport({schedule});assert.deepEqual(raw.lessons,[{day:5,period:8,class:9,subject:'Vene / Soome',teachers:[],reviewRequired:true}]);assert.equal(prepareImport({classes:[9],teachers:[],lessons:[]},raw).issues[0].type,'review');});
test('rejects malformed grid',()=>assert.throws(()=>matrixToImport({schedule:[]})));
test('rejects malformed cell',()=>{const schedule=grid();schedule[0][0][0]=42;assert.throws(()=>matrixToImport({schedule}));});
