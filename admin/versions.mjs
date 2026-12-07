import {validateLokLessons} from './lok.mjs';
import {inspectLessons} from './lesson-model.mjs';
const clone = value => JSON.parse(JSON.stringify(value));
export function snapshot(data, label, now = new Date().toISOString()) {
  const name = String(label ?? '').trim();
  if (!name || name.length > 120) throw new Error('Sisesta versiooni nimi (1–120 märki).');
  validateLokLessons(data.lokLessons);
  const issues = inspectLessons(data);
  if (issues.some(i => ['invalid','duplicate-slot'].includes(i.type))) throw new Error('Paranda vigased või dubleerivad tunnid.');
  return {name,createdAt:now,data:clone(data)};
}
export function restore(version) { return clone(version.data); }
export function preview(data, cls) {
  if (!data.classes.includes(cls)) throw new Error('Tundmatu klass');
  const colors = new Map(data.teachers.map(t=>[t.name,t.color]));
  return Array.from({length:8},(_,p)=>Array.from({length:5},(_,d)=>{
    const l=data.lessons.find(l=>l.class===cls&&l.day===d+1&&l.period===p+1);
    return l ? {subject:l.subject,unverifiedTeacherLabels:l.unverifiedTeacherLabels,teachers:[...l.teachers],colors:l.teachers.map(n=>colors.get(n)||null)} : null;
  }));
}

export function effectiveSnapshot(data,label,effectiveFrom,now=new Date().toISOString()){
 if(typeof effectiveFrom!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom))throw Error('Määra kehtivuse alguskuupäev.');
 const d=new Date(effectiveFrom+'T00:00:00Z');
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==effectiveFrom)throw Error('Vigane kehtivuse alguskuupäev.');
 return {...snapshot(data,label,now),effectiveFrom};
}

/** Preview only: unpublished versions are never selected for the public view. */
export function versionForDate(versions,date,{publishedOnly=true}={}){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Vigane kuupäev.');
 const d=new Date(date+'T00:00:00Z');
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date)throw Error('Vigane kuupäev.');
 const candidates=versions.filter(v=>v.effectiveFrom&&v.effectiveFrom<=date&&(!publishedOnly||v.status==='published'));
 return candidates.reduce((best,v)=>!best||v.effectiveFrom>best.effectiveFrom||(v.effectiveFrom===best.effectiveFrom&&v.createdAt>best.createdAt)?v:best,null);
}

// Each weekday may have a different published version. Missing classes are empty, not errors.
export function weeklyPreview(days,cls){
 if(!Array.isArray(days)||days.length!==5)throw Error('Oodatud on viis päeva.');
 const grids=days.map(data=>data.classes.includes(cls)?preview(data,cls):null);
 return Array.from({length:8},(_,p)=>grids.map((grid,d)=>grid?.[p][d]??null));
}
