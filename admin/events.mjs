export const initialEvents = [
["I vaheaeg","2026-10-26","2026-11-01","break"],["II vaheaeg","2026-12-21","2027-01-03","break"],["III vaheaeg","2027-02-22","2027-02-28","break"],["IV vaheaeg","2027-04-12","2027-04-18","break"],["Suvevaheaeg","2027-06-09","2027-08-31","break"],["I trimester","2026-09-01","2026-11-20","term"],["II trimester","2026-11-24","2027-02-19","term"],["III trimester","2027-03-01","2027-06-08","term"],["Uusaasta","2027-01-01","2027-01-01","holiday"],["Iseseisvuspäev","2027-02-24","2027-02-24","holiday"],["Suur reede","2027-03-26","2027-03-26","holiday"],["Kevadpüha","2027-05-01","2027-05-01","holiday"]
].map(([name,start,end,type],i)=>({id:'seed-'+i,name,start,end,type}));
export const types={break:'Koolivaheaeg',term:'Trimester',holiday:'Riigipüha',event:'Kooliüritus'};
function validDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s;}
export function saveEvent(events,id,input){
 const name=String(input.name??'').trim(),{start,end,type}=input;
 if(!name||name.length>120||!Object.hasOwn(types,type)||!validDate(start)||!validDate(end)||start>end)throw Error('Kontrolli nimetust, tüüpi ja kuupäevi.');
 if(events.some(e=>e.id!==id&&e.name.toLocaleLowerCase('et')===name.toLocaleLowerCase('et')&&e.start===start&&e.end===end&&e.type===type))throw Error('Sündmus on juba olemas.');
 const item={id,name,start,end,type};return [...events.filter(e=>e.id!==id),item].sort((a,b)=>a.start.localeCompare(b.start)||a.name.localeCompare(b.name,'et'));
}
export function removeEvent(events,id){return events.filter(e=>e.id!==id);}

/** Calendar annotations only; never suppress lessons on an uncertain school break. */
export function eventsForWeek(events,date){
 if(!validDate(date))throw Error('Vigane kuupäev.');
 const monday=new Date(date+'T00:00:00Z');
 monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));
 return Array.from({length:5},(_,i)=>{
  const day=new Date(monday);day.setUTCDate(day.getUTCDate()+i);
  const iso=day.toISOString().slice(0,10);
  return {date:iso,events:events.filter(e=>e.start<=iso&&e.end>=iso)};
 });
}

/** A holiday always closes school; summer break for grade 9 requires review. */
export function isSchoolClosed(events,grade){
 return events.some(e=>e.type==='holiday'||(e.type==='break'&&!(e.name==='Suvevaheaeg'&&grade===9)));
}
