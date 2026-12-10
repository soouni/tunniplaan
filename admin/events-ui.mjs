import {initialEvents,types,saveEvent,removeEvent} from './events.mjs';
const $=id=>document.getElementById(id);
let events=initialEvents.slice(),editing=null;
const form=$('event-form');
for(const [v,n] of Object.entries(types).sort((a,b)=>a[1].localeCompare(b[1],'et'))) $('event-type').add(new Option(n,v));
function reset(){editing=null;form.reset();$('event-title').textContent='Lisa sündmus';$('event-status').textContent='';}
function render(){const list=$('event-list');list.replaceChildren();for(const e of [...events].sort((a,b)=>a.start.localeCompare(b.start)||a.name.localeCompare(b.name,'et'))){const row=document.createElement('div');row.className='line';const label=document.createElement('span');label.className='name';label.textContent=e.name+' · '+types[e.type]+' · '+e.start+(e.end===e.start?'':' – '+e.end);const edit=document.createElement('button');edit.textContent='Muuda';edit.onclick=()=>{editing=e.id;$('event-title').textContent='Muuda sündmust';for(const k of ['name','start','end','type'])$('event-'+k).value=e[k];$('event-name').focus();};const del=document.createElement('button');del.textContent='Kustuta';del.onclick=()=>{if(confirm('Eemalda sündmus?')){events=removeEvent(events,e.id);reset();render();document.dispatchEvent(new Event('schedule-events-changed'));}};row.append(label,edit,del);list.append(row);}if(!events.length)list.textContent='Sündmusi pole.';}
form.onsubmit=e=>{e.preventDefault();try{events=saveEvent(events,editing??crypto.randomUUID(),Object.fromEntries(['name','start','end','type'].map(k=>[k,$('event-'+k).value])));reset();render();document.dispatchEvent(new Event('schedule-events-changed'));$('event-status').textContent='Salvestatud lehe mällu.';}catch(e){$('event-status').textContent=e.message;}};
$('event-cancel').onclick=reset;
render();

export function getEvents(){return events.map(e=>({...e}));}
export function restoreEvents(items){events=items.map(e=>({...e}));reset();render();}
