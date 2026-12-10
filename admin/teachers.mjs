// Pure teacher-management domain functions; no persistence or authorization implied.
export function normalizeName(value){if(typeof value!=="string")throw new Error("Nimi peab olema tekst");const name=value.normalize("NFC").trim().replace(/\s+/g," ");if(!name||name.length>120)throw new Error("Nimi peab sisaldama 1–120 märki");return name;}

export function normalizeColor(value){if(typeof value!=="string"||!/^#[0-9a-f]{6}$/i.test(value))throw new Error("Värv peab olema HEX-vormingus");return value.toUpperCase();}

export function teacherKey(name){return normalizeName(name).toLocaleLowerCase("et");}

export function saveTeacher(teachers,previousName,input){const name=normalizeName(input.name),color=normalizeColor(input.color);const subjects=input.subjects===undefined?{}:{subjects:[...new Set(input.subjects)]};const oldKey=previousName==null?null:teacherKey(previousName);if(oldKey!==null&&!teachers.some(t=>teacherKey(t.name)===oldKey))throw new Error("Õpetajat ei leitud");if(teachers.some(t=>teacherKey(t.name)===teacherKey(name)&&teacherKey(t.name)!==oldKey))throw new Error("Õpetaja on juba olemas");return oldKey===null?[...teachers,{name,color,...subjects}]:teachers.map(t=>teacherKey(t.name)===oldKey?{...t,name,color,...subjects}:t);}

export function updateTeacher(state,previousName,input){const teachers=saveTeacher(state.teachers,previousName,input);const name=normalizeName(input.name);const lessons=previousName==null?state.lessons:state.lessons.map(l=>({...l,teachers:l.teachers.map(t=>teacherKey(t)===teacherKey(previousName)?name:t)}));return {...state,teachers,lessons};}

export function removeTeacher(state,name){const key=teacherKey(name);if(!state.teachers.some(t=>teacherKey(t.name)===key))throw new Error("Õpetajat ei leitud");if(state.lessons.some(l=>l.teachers.some(t=>teacherKey(t)===key)))throw new Error("Õpetaja on tunniplaanis kasutusel");return {...state,teachers:state.teachers.filter(t=>teacherKey(t.name)!==key)};}
