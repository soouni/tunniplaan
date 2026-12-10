export function catalog(state){
 const subjects=new Map(),classes=new Map(state.classes.map(c=>[c,0]));
 for(const teacher of state.teachers??[])for(const name of teacher.subjects??[])subjects.set(name,0);
 for(const l of state.lessons){subjects.set(l.subject,(subjects.get(l.subject)||0)+1);classes.set(l.class,(classes.get(l.class)||0)+1);}
 return {subjects:[...subjects].map(([name,count])=>({name,count})).sort((a,b)=>a.name.localeCompare(b.name,'et')),classes:[...classes].map(([name,count])=>({name,count})).sort((a,b)=>a.name-b.name)};
}
export function renameSubject(state,oldName,newName){
 const name=newName.trim();
 if(!name||name.length>200)throw Error('Sisesta 1–200 märgiga nimetus.');
 const key=s=>s.trim().normalize('NFC').toLocaleLowerCase('et');
 const subjects=catalog(state).subjects;
 if(!subjects.some(subject=>subject.name===oldName))throw Error('Õppeainet ei leitud.');
 if(subjects.some(subject=>subject.name!==oldName&&key(subject.name)===key(name)))throw Error('Selline nimetus on juba olemas.');
 const teachers=state.teachers?.map(teacher=>teacher.subjects?.includes(oldName)?{...teacher,subjects:teacher.subjects.map(subject=>subject===oldName?name:subject)}:teacher);
 return {...state,...(teachers?{teachers}:{}),lessons:state.lessons.map(l=>l.subject===oldName?{...l,subject:name}:l)};
}
