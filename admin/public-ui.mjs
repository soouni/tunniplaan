import {publishedForDate} from './cloud.mjs';
import {weeklyPreview} from './versions.mjs';
import {eventsForWeek,isSchoolClosed,initialEvents} from './events.mjs';
const $=id=>document.getElementById(id);
$('date').value=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Tallinn'}).format(new Date());
let serial=0;
async function render(){
 const n=++serial,date=$('date').value; $('status').textContent='Laadimine…';$('grid').replaceChildren();
 try{
 const dates=eventsForWeek([],date).map(d=>d.date);const rows=await Promise.all(dates.map(d=>publishedForDate(d)));const row=await publishedForDate(date);if(n!==serial)return;
 const seed=await fetch('./seed.json').then(r=>{if(!r.ok)throw Error('Algandmed puuduvad.');return r.json();});const data=row?.data??seed;if(n!==serial)return;
 const events=row?.events??initialEvents;
 const old=$('cls').value;$('cls').replaceChildren(...data.classes.map(c=>new Option(c+'. klass',c)));if(data.classes.includes(Number(old)))$('cls').value=old;
 const cls=Number($('cls').value),week=dates.map((d,i)=>({date:d,events:(rows[i]?.events??initialEvents).filter(e=>e.start<=d&&e.end>=d)})),grid=weeklyPreview(rows.map(r=>r?.data??seed),cls);
 $('status').textContent=row?row.name+' · kehtib alates '+row.effective_from:'Avaldatud versioon puudub; kuvatakse algne tunniplaan.';
 const table=document.createElement('table'),head=table.createTHead().insertRow();
 for(const [i,name] of ['Tund','E','T','K','N','R'].entries()){const th=document.createElement('th');th.textContent=name;if(i){const d=week[i-1];const note=document.createElement('small');note.textContent=d.date;th.append(note);for(const e of d.events){const el=document.createElement('small');el.textContent=e.name;th.append(el);}}head.append(th);}
 const body=table.createTBody();grid.forEach((period,i)=>{const tr=body.insertRow();tr.insertCell().textContent=i+1;period.forEach((l,j)=>{const td=tr.insertCell();if(isSchoolClosed(week[j].events,cls)){td.textContent='Õppetööd ei toimu';return;}if(!l)return;const title=document.createElement('strong');title.textContent=l.subject;const staff=document.createElement('small');staff.textContent=l.teachers.join(', ');const colors=l.colors.filter(c=>/^#[0-9a-f]{6}$/i.test(c));if(colors.length){td.style.background=colors.length===1?colors[0]:'linear-gradient(135deg, '+colors.map((c,i)=>c+' '+(i*100/colors.length)+'%, '+c+' '+((i+1)*100/colors.length)+'%').join(', ')+')';td.style.color='#111';title.style.background='rgba(255,255,255,.82)';staff.style.background='rgba(255,255,255,.82)';}td.append(title,staff);});});$('grid').append(table);
 }catch(e){if(n===serial)$('status').textContent=e.message;}
}
$('date').onchange=render;$('cls').onchange=render;render();
