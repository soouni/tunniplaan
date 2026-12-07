// The supplied 5th-grade LÕK PDF identifies some teachers by first name only.
export const lokLabel='5. klass (LÕK)';
export const lokKey='lok-5';
const sourceDays=[
  [
    ['Inimeseõpetus','Õp Leeve','#A3C2F4'],
    ['Matemaatika','Õp Liina · õpetajate toa kõrval','#66FF99'],
    ['Matemaatika','Õp Liina · õpetajate toa kõrval','#66FF99'],
    ['Liikumisõpetus','Klassiga','#808080'],
    ['Liikumisõpetus','Klassiga','#808080']
  ],
  [
    ['Kunst','Klassiga','#F7C9AC'],
    ['Eesti keel','Muusikaklassis','#FF6600'],
    ['Eesti keel','Klassijuh. õp Merli','#FF0000'],
    ['Käsitöö ja kodundus','Klassiga','#FFFF00'],
    ['Käsitöö ja kodundus','Klassiga','#FFFF00'],
    ['Eesti keel','Õp Milvi','#FF6600']
  ],
  [
    ['Inglise keel','Klassiga','#FFE399'],
    ['Loodusõpetus','Klassiga','#006600'],
    ['Loodusõpetus','Klassiga','#006600'],
    ['Muusika','Klassiga','#6600CC'],
    ['Matemaatika','Õp Liina · õpetajate toa kõrval','#66FF99'],
    ['Eesti keel','Arvutiklassis','#FF0000'],
    ['Liikumisõpetus','Klassiga','#808080']
  ],
  [
    ['Eesti keel','Muusikaklassis','#FF6600'],
    ['Käsitöö ja kodundus','Koos 4. klassiga','#FFFF00'],
    ['Käsitöö ja kodundus','Koos 4. klassiga','#FFFF00'],
    ['Matemaatika','Õp Annika · teisel korrusel III–IV klassiruumis','#66FF99'],
    ['Kirjandus','Teisel korrusel III–IV klassiruumis','#FF6600'],
    ['Kirjandus','Klassiga raamatukogus','#FF0000']
  ],
  [
    ['Inimeseõpetus','Klassiga','#9999FF'],
    ['Inglise keel','Klassiga','#FFE399'],
    ['Matemaatika','Õp Annika','#66FF99'],
    ['Informaatika','Klassiga','#F9ACC9']
  ]
];
export const initialLokLessons=sourceDays.flatMap((rows,d)=>rows.map(([subject,note,color],p)=>({day:d+1,period:p+1,subject,note,color})));

export function withLok(data){
  return data.lokLessons===undefined?{...data,lokLessons:structuredClone(initialLokLessons)}:data;
}
export function renderLokCell(el,lesson){
  const title=document.createElement('strong');
  title.className='lesson-name';title.textContent=lesson.subject;
  const note=document.createElement('small');
  note.className='lesson-teacher';note.textContent=lesson.note;
  el.replaceChildren(title,note);
  if(/^#[a-f0-9]{6}$/i.test(lesson.color)){
    el.style.backgroundColor='color-mix(in srgb, '+lesson.color+' 43%, white)';
  }
}

export function validateLokLessons(lessons){
  if(lessons===undefined)return; // Drafts created before the LÕK view.
  if(!Array.isArray(lessons)||lessons.length>40)throw Error('Vigane LÕK-tunniplaan.');
  const slots=new Set();
  for(const l of lessons){
    if(!l||!Number.isInteger(l.day)||l.day<1||l.day>5||
       !Number.isInteger(l.period)||l.period<1||l.period>8||
       typeof l.subject!=='string'||!l.subject.trim()||l.subject.length>200||
       typeof l.note!=='string'||l.note.length>300||!/^#[0-9a-f]{6}$/i.test(l.color)){
      throw Error('Kontrolli LÕK-tunniplaani lahtrite sisu.');
    }
    const slot=l.day+':'+l.period;
    if(slots.has(slot))throw Error('LÕK-tunniplaanis kordub sama tunnilahter.');
    slots.add(slot);
  }
}
