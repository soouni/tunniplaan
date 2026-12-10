import {lokKey,lokLabel,withLok,renderLokCell} from './lok.mjs';
import {publishedForDate} from './cloud.mjs';
import {initialEvents,eventsForWeek,isSchoolClosed,types} from './events.mjs';
import {renderCell,times} from './lesson-cell.mjs';

const $ = id => document.getElementById(id);
const names = ['Esmaspäev','Teisipäev','Kolmapäev','Neljapäev','Reede'];
const tallinn = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Tallinn'});
const clock = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Tallinn',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const seed = await fetch(new URL('./seed.json',import.meta.url)).then(r=>r.json());
const defaultLok=withLok(seed).lokLessons;
const original = JSON.parse($('plan-data').textContent);
const pdf = URL.createObjectURL(new Blob([Uint8Array.from(atob(original.pdfBase64),c=>c.charCodeAt(0))],{type:'application/pdf'}));
let openLok=new URLSearchParams(location.search).get('plaan')==='lok';
let mode=openLok?'week':'day', serial=0, week=[], selected=null;
function node(tag,text){const el=document.createElement(tag);el.textContent=text;return el;}
function options(id,all,values){
  const el=$(id), previous=el.value;
  el.replaceChildren(new Option(all,'all'),...values.map(([value,label])=>new Option(label,value)));
  if([...el.options].some(o=>o.value===previous))el.value=previous;
}
let loading=false, failed=false;
async function load(){
  const date=$('date').value, request=++serial;
  if(!date)return;
  loading=true;failed=false;
  $('retry-load').hidden=true;
  $('status').textContent='Laadin avaldatud tunniplaani…';
  try {
    const dates=eventsForWeek([],date).map(d=>d.date);
    const entries=await Promise.all([...new Set([...dates,date])].map(async day=>{
      const row=await publishedForDate(day);
      const data=row?.data??seed, events=row?.events??initialEvents;
      return [day,{date:day,data,events,active:events.filter(e=>e.start<=day&&e.end>=day),name:row?.name??seed.title,published:Boolean(row),palette:new Map(data.teachers.map(t=>[t.name,t.color]))}];
    }));
    if(request!==serial)return;
    loading=false;
    const versions=new Map(entries);
    week=dates.map(day=>versions.get(day));selected=versions.get(date);
    redraw();
  } catch {
    if(request!==serial)return;
    loading=false;failed=true;
    $('status').textContent='Valitud kuupäeva tunniplaani laadimine ebaõnnestus.'+
      (selected?' Allpool on varem laaditud tunniplaan.':'');
    $('retry-load').hidden=false;
  }
}
function tableHeading(text,scope){
  const heading=node('th',text);
  heading.scope=scope;
  return heading;
}
function redraw(){
  if(!selected)return;
  const weekday=week.findIndex(d=>d.date===selected.date);
  const sources=mode==='week'?week:[selected];
  const classes=[...new Set(sources.flatMap(d=>d.data.classes))].sort((a,b)=>a-b);
  const teachers=[...new Set(sources.flatMap(d=>d.data.teachers.map(t=>t.name)))].sort((a,b)=>a.localeCompare(b,'et'));
  options('class',mode==='week'&&$('teacher').value==='all'&&classes.length?'Kõik klassid · nädalas '+classes[0]+'. klass':'Kõik klassid',[...classes.map(c=>[c,c+'. klass']),[lokKey,lokLabel]]);
  if(openLok){$('class').value=lokKey;openLok=false;}
  const lok=$('class').value===lokKey;
  options('teacher','Kõik õpetajad',teachers.map(t=>[t,t]));

  $('teacher').disabled=lok;
  if(lok)$('teacher').value='all';
  const teacher=$('teacher').value;
  const grade=lok?5:Number($('class').value)||(mode==='week'&&teacher==='all'?classes[0]:0);
  const restoreDayFocus=$('days').contains(document.activeElement);
  $('days').replaceChildren(...week.map((d,i)=>{
    const button=node('button',names[i][0]);
    const rest=node('span',names[i].slice(1));rest.className='day-name';
    const shortDate=new Intl.DateTimeFormat('et-EE',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d.date+'T12:00:00Z'));
    button.append(rest,node('small',shortDate));button.setAttribute('aria-label',names[i]+' '+d.date);
    if(d.date===selected.date)button.setAttribute('aria-current','date');
    button.onclick=()=>{$('date').value=d.date;load();};return button;
  }));
  if(restoreDayFocus)$('days').querySelector('[aria-current=date]')?.focus({preventScroll:true});
  $('day').setAttribute('aria-pressed',mode==='day');$('week').setAttribute('aria-pressed',mode==='week');
  $('title').textContent=(mode==='week'?'Nädal':names[weekday]??'Nädalavahetus')+' · '+(lok?lokLabel:grade?grade+'. klass':'Kõik klassid');
  $('subtitle').textContent=mode==='week'?week[0].date+' – '+week[4].date:selected.date;
  $('plan-name').textContent=selected.name;
  if(!loading&&!failed)$('status').textContent=[selected.published?'Avaldatud tunniplaan':'Algne tunniplaan',...selected.active.map(e=>e.name)].join(' · ');
  $('extra').textContent=lok?'':selected.data.extraNote??'';
  $('source-pdf').hidden=lok||selected.published;$('source-pdf').href=pdf;
  $('source-note').textContent=selected.published?selected.name:'Alus: '+original.sourceName;
  if(lok)$('source-note').textContent='5. klassi lihtsustatud õppekava tunniplaan. Tundide kellaajad pärinevad kooli päevakavast.';
  $('calendar').replaceChildren(...Object.entries(types).map(([type,title])=>{
    const section=document.createElement('section');section.append(node('h3',title));
    for(const ev of selected.events.filter(e=>e.type===type)){
      const row=node('div','');row.className='event';row.append(node('strong',ev.name),node('span',ev.start+(ev.start===ev.end?'':' – '+ev.end)));section.append(row);
    }return section;
  }));
  const columns=mode==='week'?week.map((source,i)=>({source,day:i+1,grade,label:names[i]})):
    (lok?[5]:classes.filter(c=>!grade||c===grade)).map(c=>({source:selected,day:weekday+1,grade:c,label:lok?lokLabel:c+'. klass'}));
  const table=$('table');table.replaceChildren();table.style.setProperty('--table-min',Math.max(300,162+columns.length*110)+'px');
  const header=table.createTHead().insertRow();header.append(tableHeading('Tund / aeg','col'));
  for(const col of columns){const th=tableHeading(col.label,'col');if(mode==='week')th.append(node('small',col.source.date));header.append(th);}
  const body=table.createTBody();
  for(let period=1;period<=8;period++){
    const row=body.insertRow();row.dataset.lesson=period-1;
    const th=tableHeading(period+'. tund','row');th.append(node('small',times[period-1]?.join('–')??'Aeg täpsustamisel'));row.append(th);
    let populated=false;
    for(const col of columns){
      const td=row.insertCell();
      if(isSchoolClosed(col.source.active,col.grade)){td.textContent='Õppetööd ei toimu';continue;}
      if(lok){
        const entries=col.source.data.lokLessons??defaultLok;
        const lesson=entries.find(l=>l.day===col.day&&l.period===period);
        if(lesson){renderLokCell(td,lesson);populated=true;}
        continue;
      }
      for(const lesson of col.source.data.lessons.filter(l=>l.day===col.day&&l.period===period&&(!col.grade||l.class===col.grade)&&(teacher==='all'||l.teachers.includes(teacher)))){
        if(isSchoolClosed(col.source.active,lesson.class))continue;
        const el=col.grade?td:document.createElement('div');renderCell(el,lesson,col.source.palette);
        if(!col.grade){el.prepend(node('small',lesson.class+'. klass'));td.append(el);}populated=true;
      }
    }
    if(period===8&&!populated)row.remove();
    if(period<times.length){
      const recess=body.insertRow();recess.className='recess';recess.dataset.recess=period-1;
      recess.append(tableHeading('Vahetund','row'));const td=recess.insertCell();td.colSpan=columns.length;td.textContent=times[period-1][1]+'–'+times[period][0];
    }
  }
  tick();
}
function tick(){
  const now=new Date(),date=tallinn.format(now),time=clock.format(now),line=$('now-line');
  $('clock').textContent='Tallinn · '+date+' · '+time.slice(0,5);line.hidden=true;
  const index=week.findIndex(d=>d.date===date);
  if(index<0||(mode==='day'&&selected?.date!==date)||isSchoolClosed(week[index].active,Number($('class').value)))return;
  const seconds=s=>s.split(':').reduce((n,v,i)=>n+Number(v)*[3600,60,1][i],0);
  const t=seconds(time);
  for(const [i,[start,end]] of times.entries()){
    if(t<seconds(start))return;
    const lesson=t<seconds(end), finish=lesson?end:times[i+1]?.[0];
    if(!finish||t>=seconds(finish))continue;
    const row=$('table').querySelector('[data-'+(lesson?'lesson':'recess')+'="'+i+'"]');
    if(!row)return;
    const host=$('timeline-table').getBoundingClientRect(),rect=row.getBoundingClientRect();
    const from=seconds(lesson?start:end);
    line.hidden=false;
    const inset=Math.min($('now-label').offsetHeight/2,rect.height/2);
    const progress=(t-from)/(seconds(finish)-from);
    line.style.top=rect.top-host.top+inset+(rect.height-2*inset)*progress+'px';
    const clockLeft=row.cells[0].getBoundingClientRect().left;
    const startCell=mode==='week'?(lesson?row.cells[index+1]:$('table').tHead.rows[0].cells[index+1]):row.cells[1];
    const startBounds=startCell.getBoundingClientRect();
    const right=mode==='week'?startBounds.right:$('table').getBoundingClientRect().right;
    line.style.left=startBounds.left-host.left+'px';
    line.style.width=Math.max(0,right-startBounds.left)+'px';
    line.style.setProperty('--clock-left',clockLeft-startBounds.left+'px');
    $('now-label').textContent=time.slice(0,5);line.hidden=false;return;
  }
}
$('date').onchange=load;
$('retry-load').onclick=load;
$('class').onchange=redraw;
$('teacher').onchange=redraw;
for(const view of ['day','week'])$(view).onclick=()=>{mode=view;redraw();};
$('today').onclick=()=>{$('date').value=tallinn.format(new Date());load();};
$('reset-view').onclick=()=>{mode='day';$('teacher').value='all';$('class').value='all';$('today').click();};
$('date').value=tallinn.format(new Date());load();setInterval(tick,1000);

window.addEventListener('scroll',tick,{capture:true,passive:true});
window.addEventListener('resize',tick);
