import {inspectLessons} from './lesson-model.mjs';
// Intermediate JSON from a reviewed PDF extraction. Never infer teacher names from colors here.
export function prepareImport(data,raw){
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.lessons)||!raw.lessons.length||raw.lessons.length>360)throw Error('Fail peab sisaldama 1–360 tunnikirjet.');
 const lessons=raw.lessons.map(l=>{
 if(!l||typeof l.subject!=='string'||!l.subject.trim()||l.subject.length>200||!Array.isArray(l.teachers)||l.teachers.some(n=>typeof n!=='string'||!n.trim()||n.length>120))throw Error('Vigane tunnikirje.');
 const teachers=[...new Set(l.teachers.map(n=>n.trim()))];
 return {day:l.day,period:l.period,class:l.class,subject:l.subject.trim(),teachers,reviewRequired:!!l.reviewRequired||!teachers.length||teachers.some(n=>!data.teachers.some(t=>t.name===n))};
 });
 const next={...data,lessons};const issues=inspectLessons(next);
 if(issues.some(i=>i.type==='invalid'||i.type==='duplicate-slot'))throw Error('Vigased või dubleerivad tunnilahtrid.');
 return {data:next,issues};
}
