export function catalog(state){
 const subjects=new Map(),classes=new Map(state.classes.map(c=>[c,0]));
 for(const l of state.lessons){subjects.set(l.subject,(subjects.get(l.subject)||0)+1);classes.set(l.class,(classes.get(l.class)||0)+1);}
 return {subjects:[...subjects].map(([name,count])=>({name,count})).sort((a,b)=>a.name.localeCompare(b.name,'et')),classes:[...classes].map(([name,count])=>({name,count})).sort((a,b)=>a.name-b.name)};
}
export function renameSubject(state,oldName,newName){
 const name=newName.trim();
 if(!name||name.length>200)throw Error('Sisesta 1–200 märgiga nimetus.');
 const key=s=>s.trim().normalize('NFC').toLocaleLowerCase('et');
 if(!state.lessons.some(l=>l.subject===oldName))throw Error('Õppeainet ei leitud.');
 if(state.lessons.some(l=>l.subject!==oldName&&key(l.subject)===key(name)))throw Error('Selline nimetus on juba olemas.');
 return {...state,lessons:state.lessons.map(l=>l.subject===oldName?{...l,subject:name}:l)};
}
