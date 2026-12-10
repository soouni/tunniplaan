import {bindRooms} from './room-ui.mjs';
import {bindClasses} from './class-ui.mjs';
import {lokLabel,lokKey,withLok,renderLokCell,validateLokLessons} from './lok.mjs';
import {renderLokEditor} from './lok-editor.mjs';
import {renderCell,times} from './lesson-cell.mjs';
import {eventsForWeek,isSchoolClosed} from './events.mjs';
import {getEvents,restoreEvents} from './events-ui.mjs';
import {matrixToImport} from './pdf-bridge.mjs';
import {catalog,renameSubject} from './catalog.mjs';
import {updateTeacher,removeTeacher,teacherKey} from './teachers.mjs';
import {inspectLessons,editLesson,removeLesson,swapLessons} from './lesson-model.mjs';
import {effectiveSnapshot,restore,preview,versionForDate} from './versions.mjs';
import {prepareImport} from './import-model.mjs';
const versions=[];
const $=id=>document.getElementById(id);
let state=null,editing=null;
const form=$('teacher-form'), submit=form.querySelector('[type=submit]');
const renderRooms=bindRooms(()=>state,rooms=>{state={...state,rooms};updateDraftState();});
const renderClasses=bindClasses(()=>state,next=>{state=next;initLessons();render();});
$('add-teacher').onclick=()=>{reset();$('teacher-dialog').showModal();$('name').focus();};
function reset(){$('teacher-dialog').close();editing=null;form.reset();$('form-title').textContent='Lisa õpetaja';$('error').textContent='';}
const metadataFields=[['draft-title','title'],['draft-note','extraNote']];
for(const [id,key] of metadataFields){
 $(id).oninput=()=>{if(state){state={...state,[key]:$(id).value};updateDraftState();}};
}
function returnLessonEditor(){
 const editor=$('lesson-editor');
 const row=editor.closest('.inline-editor');
 if(row){$('editor-home').before(editor);row.remove();}
}
function openTeacherEditor(teacher, field){
 editing=teacher.name;
 $('name').value=teacher.name;
 $('color').value=teacher.color;
 $('form-title').textContent='Muuda õpetajat';
 $('error').textContent='';
 $('teacher-dialog').showModal();
 $(field).focus();
}
function render(){
 updateDraftState();
 for(const [id,key] of metadataFields)$(id).value=state[key]??'';
 renderCatalog();
 renderLessons();
 renderVersions();
 const query=$('search').value.trim().toLocaleLowerCase('et');
 $('count').textContent='('+state.teachers.length+')';
 const list=$('teachers');list.replaceChildren();
 for(const t of [...state.teachers].sort((a,b)=>a.name.localeCompare(b.name,'et'))){
  if(!t.name.toLocaleLowerCase('et').includes(query))continue;
  const row=list.insertRow();
  const lessons=state.lessons.filter(l=>l.teachers.some(name=>teacherKey(name)===teacherKey(t.name)));
  const count=lessons.length;
  const colorCell=row.insertCell();
  colorCell.className='teacher-color';
  const swatch=document.createElement('button');
  swatch.type='button';
  swatch.className='teacher-swatch';
  swatch.style.setProperty('--teacher-color',t.color);
  swatch.setAttribute('aria-label','Muuda õpetaja '+t.name+' värvi');
  swatch.title=t.color;
  swatch.onclick=()=>openTeacherEditor(t,'color');
  colorCell.append(swatch);
  row.insertCell().textContent=t.name;
  row.insertCell().textContent=[...new Set(lessons.map(l=>l.subject))].sort((a,b)=>a.localeCompare(b,'et')).join(', ') || '—';
  row.insertCell().textContent=new Set(lessons.map(l=>l.day+'-'+l.period)).size;
  const badge=document.createElement('span');badge.className='badge';badge.textContent='Aktiivne';row.insertCell().append(badge);
  const edit=document.createElement('button');edit.textContent='Muuda';edit.setAttribute('aria-label','Muuda '+t.name);edit.onclick=()=>openTeacherEditor(t,'name');
  const del=document.createElement('button');del.textContent='Kustuta';del.disabled=count>0;del.title=count?'Õpetaja on tunniplaanis kasutusel':'';del.setAttribute('aria-label','Kustuta '+t.name);del.onclick=()=>{if(!confirm('Kustuta '+t.name+'?'))return;try{state=removeTeacher(state,t.name);if(editing===t.name)reset();render();$('status').textContent='Õpetaja eemaldatud arendusvaatest.';}catch(e){$('error').textContent=e.message;}};
  row.insertCell().append(edit,del);
 }
 if(!list.children.length){const cell=list.insertRow().insertCell();cell.colSpan=6;cell.textContent='Õpetajaid ei leitud.';}
}
function renderCatalog(){
 renderRooms();
 renderClasses(state);
 const list=$('subjects');
 list.replaceChildren();
 for(const item of catalog(state).subjects){
  const row=document.createElement('div');row.className='line';
  const label=document.createElement('span');label.className='name';label.textContent=item.name;
  const count=document.createElement('span');count.className='muted';count.textContent=item.count+' tunnilahtrit';
  const edit=document.createElement('button');edit.textContent='Muuda';
  edit.onclick=()=>{
   const name=prompt('Uus nimetus',item.name);if(name===null)return;
   try{state=renameSubject(state,item.name,name);render();}catch(e){alert(e.message);}
  };
  row.append(label,count,edit);list.append(row);
 }
}
form.addEventListener('submit',e=>{e.preventDefault();if(!state)return;try{state=updateTeacher(state,editing,{name:$('name').value,color:$('color').value});reset();render();$('status').textContent='Muudatus tehtud arendusvaates.';}catch(e){$('error').textContent=e.message;}});
$('cancel').onclick=reset;$('search').oninput=()=>{if(state)render();};

const days=['Esmaspäev','Teisipäev','Kolmapäev','Neljapäev','Reede'];
let lessonEditing=null;
const reviewedDays=new Map();
function daySignature(day){
 return JSON.stringify([state.classes,state.teachers,state.lessons.filter(l=>l.day===day),state.lokLessons.filter(l=>l.day===day)]);
}
function isReviewed(day){return reviewedDays.get(day)===daySignature(day);}
function renderDayReview(){
 let nav=$('review-days');
 if(!nav){
  nav=document.createElement('nav');nav.id='review-days';nav.className='days';nav.setAttribute('aria-label','Kontrollitav nädalapäev');
  $('draft-grid').before(nav);
  const label=document.createElement('label');label.className='confirm';const check=document.createElement('input');check.type='checkbox';check.id='checked';label.append(check,document.createTextNode(' Kontrollisin selle päeva kõik klassid, rühmatunnid ja tühjad lahtrid.'));
  const progress=document.createElement('p');progress.id='review-progress';progress.setAttribute('role','status');
  $('draft-grid').after(label,progress);
  check.onchange=()=>{const day=Number($('filter-day').value);if(check.checked)reviewedDays.set(day,daySignature(day));else reviewedDays.delete(day);renderDayReview();};
 }
 const active=Number($('filter-day').value);
 nav.replaceChildren();
 days.forEach((name,i)=>{const day=i+1,b=document.createElement('button');b.type='button';b.textContent=name+(isReviewed(day)?' ✓':'');b.setAttribute('aria-pressed',String(day===active));b.onclick=()=>{$('filter-day').value=String(day);resetLesson();renderLessons();};nav.append(b);});
 $('checked').checked=isReviewed(active);
 $('checked').disabled=Boolean($('grid-teacher').value||$('filter-class').value);
 $('review-progress').textContent='Kontrollitud '+days.filter((_,i)=>isReviewed(i+1)).length+' / 5 päeva'+($('checked').disabled?' · Eemalda filtrid päeva kinnitamiseks.':'');
}

function options(id,values){const el=$(id),old=el.value;el.replaceChildren();for(const [v,label] of values){const o=document.createElement('option');o.value=v;o.textContent=label;el.append(o);}if([...el.options].some(o=>o.value===old))el.value=old;}
function initLessons(){
 const classes=state.classes.map(c=>[c,c+'. klass']);
 options('filter-class',[['','Kõik klassid'],...classes]);
 options('lesson-class',classes);
 for(const id of ['filter-day','lesson-day'])options(id,days.map((d,i)=>[i+1,d]));
 options('lesson-period',Array.from({length:8},(_,i)=>[i+1,String(i+1)]));
 $('lesson-form').querySelector('[type=submit]').disabled=false;
}
function resetLesson(){returnLessonEditor();lessonEditing=null;$('lesson-swap').hidden=true;$('lesson-title').textContent='Lisa tund';$('lesson-class').value=$('filter-class').value||state.classes[0];$('lesson-day').value=$('filter-day').value;$('lesson-period').value='1';$('lesson-subject').value='';$('lesson-review').checked=false;for(const o of $('lesson-teachers').options)o.selected=false;$('lesson-error').textContent='';}
function renderDraftGrid(){
 returnLessonEditor();
 const names=[...state.teachers].sort((a,b)=>a.name.localeCompare(b.name,'et'));
 options('grid-teacher',[['','Kõik õpetajad'],...names.map(t=>[t.name,t.name])]);
 const filter=$('grid-teacher').value,day=Number($('filter-day').value),colors=new Map(names.map(t=>[t.name,t.color]));
 const classes=state.classes.filter(c=>!$('filter-class').value||c===Number($('filter-class').value));
 const table=document.createElement('table'),head=table.createTHead().insertRow();
 if(classes.length===1)table.style.minWidth='0';
 for(const name of ['Tund / aeg',...classes.map(c=>c+'. klass')]){const th=document.createElement('th');th.textContent=name;head.append(th);}
 const body=table.createTBody();
 for(let period=1;period<=8;period++){
 const row=body.insertRow(),th=document.createElement('th');th.textContent=period+'. tund';const time=document.createElement('small');time.textContent=times[period-1]?.join('–')||'Aeg täpsustamisel';th.append(time);row.append(th);
 for(const cls of classes){const td=row.insertCell(),i=state.lessons.findIndex(l=>l.class===cls&&l.day===day&&l.period===period),l=state.lessons[i];if(filter&&(!l||!l.teachers.includes(filter)))continue;
 const b=document.createElement('button');b.type='button';b.textContent=l?.subject||'＋';b.style.background='#edf3f8';
 if(l){renderCell(b,l,colors);td.style.background=b.style.background;b.style.background='transparent';}
 b.onclick=()=>{resetLesson();
 const editRow=table.insertRow(row.rowIndex+1);editRow.className='inline-editor';
 const cell=editRow.insertCell();cell.colSpan=classes.length+1;cell.append($('lesson-editor'));
 lessonEditing=l?i:null;$('lesson-swap').hidden=!l;$('lesson-title').textContent=l?'Muuda tundi':'Lisa tund';$('lesson-class').value=cls;$('lesson-day').value=day;$('lesson-period').value=period;$('lesson-subject').value=l?.subject||'';$('lesson-review').checked=!!l?.reviewRequired;for(const o of $('lesson-teachers').options)o.selected=!!l?.teachers.includes(o.value);$('lesson-subject').focus();};td.append(b);}
 if(period<7){const rr=body.insertRow();rr.className='recess';rr.insertCell().textContent='Vahetund';const td=rr.insertCell();td.colSpan=classes.length;td.textContent=times[period-1][1]+'–'+times[period][0];}
 }
 $('draft-grid').replaceChildren(table);renderDayReview();
}
$('grid-teacher').onchange=()=>{if(state){resetLesson();renderLessons();}};
$('lok-day').onchange=()=>{
 $('filter-day').value=$('lok-day').value;
 resetLesson();renderLessons();
};
if(location.hash==='#lok-editor')$('lok-editor').open=true;
function renderLessons(){
 const dayNumber=Number($('filter-day').value);
 options('lok-day',days.map((name,i)=>[i+1,name]));
 $('lok-day').value=String(dayNumber);
 renderLokEditor($('lok-grid'),state.lokLessons,dayNumber,lesson=>{
  const others=state.lokLessons.filter(l=>l.day!==lesson.day||l.period!==lesson.period);
  state={...state,lokLessons:lesson.subject?[...others,lesson]:others};
  updateDraftState();renderDayReview();renderPreview();
 });

 const selected=new Set([...$('lesson-teachers').selectedOptions].map(o=>o.value));
 const names=new Set(state.teachers.map(t=>t.name));for(const l of state.lessons)for(const n of l.teachers)names.add(n);
 options('lesson-teachers',[...names].sort((a,b)=>a.localeCompare(b,'et')).map(n=>[n,n+(state.teachers.some(t=>t.name===n)?'':' (kontrolli)')]));
 for(const o of $('lesson-teachers').options)o.selected=selected.has(o.value);
 const issues=inspectLessons(state);const labels={invalid:'Vigane kirje','duplicate-slot':'Topeltkirje',review:'Vajab kontrolli','unknown-teacher':'Tundmatu õpetaja','possible-teacher-overlap':'Võimalik õpetaja kattuvus'};
 const counts={};for(const i of issues)counts[i.type]=(counts[i.type]||0)+1;
 $('lesson-issues').textContent=issues.length?Object.entries(counts).map(([k,v])=>labels[k]+': '+v).join(' · '):'Kontrollimärkusi ei ole.';
 const list=$('lesson-list');list.replaceChildren();
 const cls=Number($('filter-class').value),day=Number($('filter-day').value),teacher=$('grid-teacher').value;
 const rows=state.lessons.map((l,i)=>({l,i})).filter(({l})=>(!cls||l.class===cls)&&l.day===day&&(!teacher||l.teachers.includes(teacher))).sort((a,b)=>a.l.period-b.l.period);
 for(const {l,i} of rows){
 const row=document.createElement('div');row.className='line';const label=document.createElement('span');label.className='name';label.textContent=l.period+'. '+l.subject+' — '+(l.teachers.join(', ')||'õpetaja määramata');
 const flags=issues.filter(x=>x.index===i||x.indices?.includes(i));if(flags.length){const note=document.createElement('span');note.className='muted';note.textContent=[...new Set(flags.map(x=>labels[x.type]))].join(', ');row.append(label,note);}else row.append(label);
 const edit=document.createElement('button');edit.textContent='Muuda';edit.onclick=()=>{resetLesson();lessonEditing=i;$('lesson-swap').hidden=false;$('lesson-title').textContent='Muuda tundi';$('lesson-class').value=l.class;$('lesson-day').value=l.day;$('lesson-period').value=l.period;$('lesson-subject').value=l.subject;$('lesson-review').checked=!!l.reviewRequired;for(const o of $('lesson-teachers').options)o.selected=l.teachers.includes(o.value);$('lesson-subject').focus();};
 const del=document.createElement('button');del.textContent='Kustuta';del.onclick=()=>{if(!confirm('Eemalda tund mustandist?'))return;state=removeLesson(state,i);resetLesson();render();};row.append(edit,del);list.append(row);
 }if(!rows.length)list.textContent='Sellel päeval tunde ei ole.';renderDraftGrid();
}
$('lesson-filter').onsubmit=e=>e.preventDefault();
for(const id of ['filter-class','filter-day'])$(id).onchange=()=>{if(state){resetLesson();renderLessons();}};
const describeLesson = lesson => days[lesson.day-1]+' · '+lesson.period+'. tund · '+lesson.subject;
let swapSource;
$('lesson-swap').onclick=()=>{
 const lesson=state.lessons[lessonEditing];
 swapSource=lesson;
 const targets=state.lessons.map((item,index)=>({item,index}))
  .filter(({item})=>item!==lesson&&item.class===lesson.class)
  .sort((a,b)=>a.item.day-b.item.day||a.item.period-b.item.period);
 options('swap-target',[['','Vali tund'],...targets.map(({item,index})=>[index,describeLesson(item)])]);
 $('swap-target').value='';
 $('swap-form').querySelector('[type=submit]').disabled=!targets.length;
 $('swap-source').textContent=lesson.class+'. klass · '+describeLesson(lesson);
 $('swap-status').textContent=targets.length?'':'Selles klassis pole teist tundi.';
 $('swap-dialog').showModal();
};
$('swap-cancel').onclick=()=>$('swap-dialog').close();
$('swap-form').onsubmit=event=>{
 event.preventDefault();
 try {
  state=swapLessons(state,state.lessons.indexOf(swapSource),Number($('swap-target').value));
  $('swap-dialog').close();
  resetLesson();
  render();
  $('swap-result').textContent='Tunnid vahetatud mustandis.';
 } catch(error) {
  $('swap-status').textContent=error.message;
 }
};
$('lesson-cancel').onclick=resetLesson;
$('lesson-form').onsubmit=e=>{e.preventDefault();if(!state)return;try{const lesson={...(lessonEditing===null?{}:state.lessons[lessonEditing]),class:Number($('lesson-class').value),day:Number($('lesson-day').value),period:Number($('lesson-period').value),subject:$('lesson-subject').value.trim(),teachers:[...$('lesson-teachers').selectedOptions].map(o=>o.value),reviewRequired:$('lesson-review').checked};if(!lesson.reviewRequired)delete lesson.unverifiedTeacherLabels;
 state=editLesson(state,lessonEditing??state.lessons.length,lesson).data;if($('filter-class').value)$('filter-class').value=lesson.class;$('filter-day').value=lesson.day;resetLesson();render();}catch(e){$('lesson-error').textContent=e.message==='Invalid or occupied slot'?'Tunnilahter on vigane või juba hõivatud.':e.message;}};

function renderVersions(){
 options('preview-version',[['','Praegune mustand'],['date','Kuupäevapõhine mustandi eelvaade'],...versions.map((v,i)=>[String(i),v.name])]);
 const list=$('version-list');list.replaceChildren();
 versions.forEach((v,i)=>{const row=document.createElement('div');row.className='line';const label=document.createElement('span');label.className='name';label.textContent=v.name+' · Kehtib alates '+v.effectiveFrom+' · '+new Date(v.createdAt).toLocaleString('et-EE');const b=document.createElement('button');b.textContent='Taasta mustandiks';b.onclick=()=>{if(!confirm('Asenda praegune mustand selle versiooniga?'))return;state=withLok(restore(v));clearPendingImport();reviewedDays.clear();restoreEvents(state.events??[]);reset();initLessons();resetLesson();render();$('version-status').textContent='Mustand taastatud.';};const pub=document.createElement('button');pub.textContent=v.status==='published'?'Avaldatud':'Avalda';pub.disabled=!v.id||v.status==='published';pub.onclick=()=>cloudAction(async()=>{if(!connected||!confirm('Avalda versioon '+v.name+' alates '+v.effectiveFrom+'?'))return;await cloud.publish(v);await loadVersions();renderVersions();$('publish-status').textContent='Avaldatud: '+v.name+' · kehtib alates '+v.effectiveFrom+'.';},'publish-status');row.append(label,b,pub);list.append(row);});
 renderPreview();
}
function renderPreview(){
 const selected=$('preview-version').value;
 const dateInput=$('preview-date');dateInput.disabled=selected!=='date';
 let version=null;
 if(selected==='date'){
  try{version=versionForDate(versions,dateInput.value,{publishedOnly:false});}catch(e){$('preview-status').textContent=e.message;$('week-preview').replaceChildren();return;}
  if(!version){$('preview-status').textContent='Selleks kuupäevaks pole salvestatud versiooni.';$('week-preview').replaceChildren();return;}
 }else if(selected!=='')version=versions[Number(selected)];
 const data=version?version.data:state;
 $('preview-status').textContent=version?'Mustandi eelvaade: '+version.name+' · kehtib alates '+version.effectiveFrom:'Praegune mustand. Avalikku vaadet ei muudeta.';
 options('preview-class',[...data.classes.map(c=>[c,c+'. klass']),[lokKey,lokLabel]]);
 const lokPreview=$('preview-class').value===lokKey;
 const palette=new Map(data.teachers.map(t=>[t.name,t.color]));
 const grid=lokPreview?Array.from({length:8},(_,p)=>days.map((_,d)=>withLok(data).lokLessons.find(l=>l.day===d+1&&l.period===p+1))):preview(data,Number($('preview-class').value));const table=document.createElement('table');
 const week=selected==='date'?eventsForWeek(data.events??[],dateInput.value):null;
 const head=table.createTHead().insertRow();for(const [i,name] of ['Tund',...days].entries()){const th=document.createElement('th');th.scope='col';th.textContent=name;if(week&&i>0){const d=week[i-1];const note=document.createElement('small');note.textContent=d.date;th.append(note);for(const event of d.events){const item=document.createElement('small');item.textContent=event.name+(event.type==='break'&&event.name==='Suvevaheaeg'&&Number($('preview-class').value)===9?' (lõpuklass: kontrolli)':'');th.append(item);}}head.append(th);}
 const body=table.createTBody();grid.forEach((period,i)=>{const row=body.insertRow();const th=document.createElement('th');th.scope='row';th.textContent=i+1;row.append(th);for(const [dayIndex,l] of period.entries()){const td=row.insertCell();const closed=isSchoolClosed(week?.[dayIndex]?.events??[],Number($('preview-class').value));if(closed){td.textContent='Õppetööd ei toimu';td.style.backgroundColor='#f0f2f4';continue;}if(!l)continue;if(lokPreview)renderLokCell(td,l);else renderCell(td,l,palette);}});
 $('week-preview').replaceChildren(table);
}
$('preview-form').onsubmit=e=>e.preventDefault();
for(const id of ['preview-version','preview-class','preview-date'])$(id).onchange=()=>{if(state)renderPreview();};
let pendingImport=null,importSerial=0;
function clearPendingImport(){pendingImport=null;$('import-review').hidden=true;++importSerial;$('import-apply').disabled=true;$('import-file').value='';$('import-status').textContent='';}
$('import-file').onchange=async()=>{const serial=++importSerial;pendingImport=null;$('import-review').hidden=true;$('import-apply').disabled=true;const file=$('import-file').files[0];if(!file||!state)return;try{let parsed;if(/\.pdf$/i.test(file.name)){ $('import-status').textContent='Loen PDF-i…';const {readPDF}=await import('./pdf-reader-built.mjs');parsed=await readPDF(file);}else{if(file.size>1000000)throw Error('Fail on liiga suur.');parsed=JSON.parse(await file.text());}const raw=Array.isArray(parsed?.schedule)?matrixToImport(parsed):parsed;if(serial!==importSerial)return;const result=prepareImport(state,raw);pendingImport=raw;
 const unresolved=result.data.lessons.filter(l=>l.reviewRequired);
 $('import-review').querySelector('ul').replaceChildren(...unresolved.map(l=>{
  const item=document.createElement('li');
  item.textContent=days[l.day-1]+', '+l.period+'. tund, '+l.class+'. klass · '+l.subject+' · '+(l.teachers.join(', ')||'Õpetaja määramata');
  return item;
 }));
 $('import-review').hidden=!unresolved.length;
 $('import-status').textContent=result.data.lessons.length+' tunnilahtrit; '+result.issues.length+' kontrollimärkust. Praegune mustand: '+state.lessons.length+' tunnilahtrit.';$('import-apply').disabled=false;}catch(e){if(serial===importSerial)$('import-status').textContent=e.message;}};
$('import-apply').onclick=()=>{if(!pendingImport||!state)return;try{const result=prepareImport(state,pendingImport);if(!confirm('Asenda kõik mustandi tunnid?'))return;state=result.data;reviewedDays.clear();clearPendingImport();reset();initLessons();resetLesson();render();$('import-status').textContent='Import tehtud ainult mustandisse.';}catch(e){$('import-status').textContent=e.message;}};
function draftSignature(){return JSON.stringify([state,getEvents()]);}
let savedDraft=null;
let revision=null,connected=false,busy=false;
let saveTimer, saveError=null, saving=false;
window.addEventListener('beforeunload',event=>{
 if(savedDraft!==null&&draftSignature()!==savedDraft){event.preventDefault();event.returnValue='';}
});
try{const response=await fetch('./seed.json');if(!response.ok)throw new Error('HTTP '+response.status);state=withLok(await response.json());savedDraft=draftSignature();$('preview-date').value=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Tallinn'}).format(new Date());initLessons();$('version-form').querySelector('[type=submit]').disabled=false;render();submit.disabled=false;$('status').textContent='Algandmed laaditud.';}catch(e){$('status').textContent='Algandmete laadimine ebaõnnestus: '+e.message;}

const {createCloud}=await import('./cloud.mjs');
const cloud=createCloud();
function hasDraftChanges(){
 return savedDraft!==null&&draftSignature()!==savedDraft;
}
function updateDraftState(){
 clearTimeout(saveTimer);
 const dirty=hasDraftChanges();
 const loaded=revision!==null;
 const message=saving?'Salvestan muudatusi…':dirty?'Salvestamata muudatused.':loaded?'Muudatused on serverisse salvestatud.':'Avatud on algandmed.';
 const guidance=loaded?'':connected?' Ava serveri mustand konto vaates.':' Logi automaatseks salvestamiseks sisse.';
 $('draft-state').textContent=message+guidance+(saveError?' '+saveError:'');
 $('draft-action').textContent=connected?'Konto ja avaldamine':'Logi sisse';
 $('draft-retry').hidden=!saveError||!connected||!loaded;
 if(connected&&loaded&&dirty&&!busy&&!saveError)saveTimer=setTimeout(saveDraft,750);
}
document.addEventListener('schedule-events-changed',updateDraftState);
function cloudButtons(){
 updateDraftState();
 $('account').textContent=connected?'Sisse logitud':'Logi sisse';
 document.body.classList.toggle('admin-signed-in',connected);
 for(const id of ['cloud-load','cloud-logout'])$(id).disabled=busy||!connected;
 $('cloud-login').querySelector('button').disabled=busy||connected;
}
async function cloudAction(fn,statusId='cloud-status'){
 if(busy)return;
 busy=true;cloudButtons();
 try{await fn();}catch(e){$(statusId).textContent=e.message;}finally{busy=false;cloudButtons();}
}
async function loadDraft(){
 const before=draftSignature();
 const row=await cloud.load();
 if(before!==draftSignature())throw Error('Mustand muutus laadimise ajal. Kohalikud muudatused on alles.');
 state=withLok(row.data);revision=row.revision;saveError=null;
 clearPendingImport();reviewedDays.clear();restoreEvents(row.events??[]);savedDraft=draftSignature();
 reset();initLessons();resetLesson();render();
 $('cloud-status').textContent='Serveri mustand laaditud (rev '+revision+').';
}
$('cloud-login').onsubmit=e=>{
 e.preventDefault();
 cloudAction(async()=>{
  const loginStatus=$('login-status');
  loginStatus.textContent='Kontrollin sisselogimisandmeid…';
  let authenticated=false;
  try{
   await cloud.login($('cloud-email').value,$('cloud-password').value);
   authenticated=true;
   connected=true;
   cloudButtons();
   loginStatus.textContent='Sisse logitud. Laadin serveri andmeid…';
   const tasks=[loadVersions()];
   if(hasDraftChanges()){
    $('cloud-status').textContent='Lehel on enne sisselogimist tehtud muudatusi. Serveri mustandi saad avada pärast kinnitamist.';
   }else tasks.push(loadDraft());
   const [versionsResult,draftResult]=await Promise.allSettled(tasks);
   if(state)renderVersions();
   loginStatus.textContent='Sisse logitud.';
   if(draftResult?.status==='rejected'){
    $('cloud-status').textContent='Mustand jäi avamata. '+draftResult.reason.message;
   }
   if(versionsResult.status==='rejected'){
    $('version-status').textContent='Versioone ei õnnestunud laadida. '+versionsResult.reason.message;
   }
  }finally{if(authenticated)$('cloud-password').value='';}
 },'login-status');
};
$('cloud-load').onclick=()=>cloudAction(async()=>{
 if(hasDraftChanges()&&!confirm('Lehel on salvestamata muudatused. Kas asendada need serveri mustandiga?'))return;
 await loadDraft();
});
function saveDraft(){
 if(!connected||busy||revision===null||!hasDraftChanges())return;
 saveError=null;
 saving=true;
 return cloudAction(async()=>{
  try {
   if(inspectLessons(state).some(i=>['invalid','duplicate-slot'].includes(i.type)))throw Error('Paranda vigased või dubleerivad tunnid ja proovi uuesti.');
   validateLokLessons(state.lokLessons);
   const submitted=draftSignature();
   const row=await cloud.save(state,getEvents(),revision);
   revision=row.revision;savedDraft=submitted;
   $('cloud-status').textContent='Mustand serverisse salvestatud (rev '+revision+').';
  }catch(error){
   saveError='Automaatne salvestamine ebaõnnestus. '+error.message;
   $('cloud-status').textContent=saveError;
  }finally{saving=false;}
 });
}
$('draft-retry').onclick=saveDraft;
$('cloud-logout').onclick=()=>cloudAction(async()=>{try{await cloud.logout();}finally{connected=false;revision=null;$('login-status').textContent='Välja logitud.';reviewedDays.clear();clearPendingImport();versions.splice(0);if(state){renderVersions();renderDayReview();}$('cloud-status').textContent='Välja logitud. Lehe kohalik mustand jääb alles kuni värskendamiseni.';}});
cloudButtons();

async function loadVersions(){
 const [rows,pubs]=await Promise.all([cloud.versions(),cloud.publications()]);
 const published=new Set(pubs.map(p=>p.version_id));
 versions.splice(0,versions.length,...rows.map(v=>({id:v.id,name:v.name,effectiveFrom:v.effective_from,createdAt:v.created_at,data:{...v.data,events:v.events},status:published.has(v.id)?'published':'draft'})));
}
$('version-form').onsubmit=e=>{e.preventDefault();cloudAction(async()=>{
 if(!connected||!state||revision===null)throw Error('Logi sisse ja ava serveri mustand.');
 if(hasDraftChanges())throw Error('Oota, kuni muudatused on serverisse salvestatud.');
 if(!days.every((_,i)=>isReviewed(i+1)))throw Error('Kontrolli enne versiooni salvestamist kõik viis päeva.');
 const v=effectiveSnapshot({...state,events:getEvents()},$('version-name').value,$('version-effective').value);
 await cloud.createVersion(v);await loadVersions();$('version-name').value='';renderVersions();$('version-status').textContent='Versioon salvestatud serverisse. Avaldamiseks vajuta Avalda.';
},'version-status');};
