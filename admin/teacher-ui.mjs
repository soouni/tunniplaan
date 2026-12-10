import {bindRooms} from './room-ui.mjs';
import {bindClasses} from './class-ui.mjs';
import {lokLabel,lokKey,withLok,renderLokCell,validateLokLessons} from './lok.mjs';
import {renderLokEditor} from './lok-editor.mjs';
import {renderCell,times} from './lesson-cell.mjs';
import {getEvents,restoreEvents} from './events-ui.mjs';
import {matrixToImport} from './pdf-bridge.mjs';
import {catalog,renameSubject} from './catalog.mjs';
import {updateTeacher,removeTeacher,teacherKey} from './teachers.mjs';
import {inspectLessons,editLessonOccurrence,removeLessonOccurrence,lessonOccurrence,swapLessons,addGroupLesson} from './lesson-model.mjs';
import {effectiveSnapshot,preview} from './versions.mjs';
import {prepareImport} from './import-model.mjs';
const $=id=>document.getElementById(id);
let state=null,editing=null;
let selectedSubjects=[];
const form=$('teacher-form'), submit=form.querySelector('[type=submit]');
const renderRooms=bindRooms(()=>state,rooms=>{state={...state,rooms};updateDraftState();});
const renderClasses=bindClasses(()=>state,next=>{state=next;initLessons();render();});
$('add-teacher').onclick=()=>{if(!state)return;reset();selectedSubjects=[];renderTeacherSubjects();$('teacher-dialog').showModal();$('name').focus();};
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
function teacherSubjects(teacher, lessons=state.lessons.filter(
 lesson=>lesson.teachers.some(name=>teacherKey(name)===teacherKey(teacher.name))
)){
 return teacher.subjects ?? [...new Set(lessons.map(lesson=>lesson.subject))];
}
function renderTeacherSubjects(){
 const picker=$('teacher-subject');
 const available=catalog(state).subjects.filter(({name})=>!selectedSubjects.includes(name));
 picker.replaceChildren(new Option('Vali õppeaine',''),...available.map(({name})=>new Option(name,name)));
 picker.disabled=!available.length;
 $('teacher-subject-add').disabled=true;
 const list=$('teacher-subject-list');
 list.replaceChildren();
 for(const name of [...selectedSubjects].sort((a,b)=>a.localeCompare(b,'et'))){
  const item=document.createElement('li'), remove=document.createElement('button');
  remove.type='button';
  remove.textContent='−';
  remove.setAttribute('aria-label','Eemalda '+name);
  remove.onclick=()=>{
   selectedSubjects=selectedSubjects.filter(subject=>subject!==name);
   renderTeacherSubjects();
   picker.focus();
  };
  item.append(document.createTextNode(name),remove);
  list.append(item);
 }
}
$('teacher-subject').onchange=event=>{$('teacher-subject-add').disabled=!event.target.value;};
$('teacher-subject-add').onclick=()=>{
 const picker=$('teacher-subject');
 if(!picker.value)return;
 selectedSubjects.push(picker.value);
 renderTeacherSubjects();
 picker.focus();
};
function openTeacherEditor(teacher, field){
 editing=teacher.name;
 selectedSubjects=[...teacherSubjects(teacher)];
 renderTeacherSubjects();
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
 renderPreview();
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
  row.insertCell().textContent=[...teacherSubjects(t,lessons)].sort((a,b)=>a.localeCompare(b,'et')).join(', ') || '—';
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
form.addEventListener('submit',e=>{e.preventDefault();if(!state)return;try{state=updateTeacher(state,editing,{name:$('name').value,color:$('color').value,subjects:selectedSubjects});reset();render();$('status').textContent='Muudatus tehtud arendusvaates.';}catch(e){$('error').textContent=e.message;}});
$('cancel').onclick=reset;$('search').oninput=()=>{if(state)render();};

const days=['Esmaspäev','Teisipäev','Kolmapäev','Neljapäev','Reede'];
let lessonEditing=null;
function renderDayButtons(){
 let nav=$('review-days');
 if(!nav){
  nav=document.createElement('nav');nav.id='review-days';nav.className='days';nav.setAttribute('aria-label','Nädalapäev');
  $('draft-grid').before(nav);
 }
 const active=Number($('filter-day').value);
 nav.replaceChildren();
 days.forEach((name,i)=>{const day=i+1,b=document.createElement('button');b.type='button';b.textContent=name;b.setAttribute('aria-pressed',String(day===active));b.onclick=()=>{$('filter-day').value=String(day);resetLesson();renderLessons();};nav.append(b);});

}

function options(id,values){const el=$(id),old=el.value;el.replaceChildren();for(const [v,label] of values){const o=document.createElement('option');o.value=v;o.textContent=label;el.append(o);}if(el instanceof HTMLSelectElement&&[...el.options].some(o=>o.value===old))el.value=old;}
function initLessons(){
 const classes=state.classes.map(c=>[c,c+'. klass']);
 options('filter-class',[['','Kõik klassid'],...classes]);
 options('lesson-class',classes);
 for(const id of ['filter-day','lesson-day'])options(id,days.map((d,i)=>[i+1,d]));
 options('lesson-period',Array.from({length:8},(_,i)=>[i+1,String(i+1)]));
 $('lesson-form').querySelector('[type=submit]').disabled=false;
}
const newSubjectOption='__uus_oppeaine__';
let lessonTeachers=[];
function setLessonSubject(value){
 const names=new Set([...catalog(state).subjects.map(({name})=>name),...(state.groups??[]).map(group=>group.name)]);
 const choices=[...names].sort((a,b)=>a.localeCompare(b,'et')).map(name=>[name,name]);
 options('lesson-subject-choice',[['','Vali õppeaine'],...choices,[newSubjectOption,'Sisesta uus õppeaine']]);
 $('lesson-subject-choice').value=value;
 $('lesson-subject').value='';
 $('lesson-subject-custom').hidden=true;
 $('lesson-subject').required=false;
}
$('lesson-subject-choice').onchange=()=>{
 const custom=$('lesson-subject-choice').value===newSubjectOption;
 $('lesson-subject-custom').hidden=!custom;
 $('lesson-subject').required=custom;
 if(custom)$('lesson-subject').focus();
};
function renderLessonTeachers(){
 const known=new Set(state.teachers.map(t=>t.name));
 const names=new Set([...known,...state.lessons.flatMap(l=>l.teachers)]);
 options('lesson-teachers',[['','Vali õpetaja'],...[...names].filter(name=>!lessonTeachers.includes(name))
  .sort((a,b)=>a.localeCompare(b,'et')).map(name=>[name,known.has(name)?name:name+' (kontrolli)'])]);
 $('lesson-teachers').value='';
 $('lesson-teacher-add').disabled=true;
 const list=$('lesson-teacher-list');
 list.replaceChildren();
 for(const name of lessonTeachers){
  const item=document.createElement('li'), remove=document.createElement('button');
  remove.type='button';remove.textContent='−';remove.setAttribute('aria-label','Eemalda '+name);
  remove.onclick=()=>{lessonTeachers=lessonTeachers.filter(teacher=>teacher!==name);renderLessonTeachers();};
  item.append(name,' ',remove);list.append(item);
 }
}
$('lesson-teachers').onchange=()=>{$('lesson-teacher-add').disabled=!$('lesson-teachers').value;};
$('lesson-teacher-add').onclick=()=>{
 const name=$('lesson-teachers').value;
 if(name)lessonTeachers.push(name);
 renderLessonTeachers();
};
function setLessonGroup(id=''){
 const groups=[...(state.groups??[])].sort((a,b)=>a.name.localeCompare(b.name,'et'));
 options('lesson-group',[['','Vali huviring'],...groups.map(group=>[group.id,group.name])]);
 $('lesson-group').value=groups.some(group=>group.id===id)?id:'';
 $('lesson-group').disabled=groups.length===0;
 $('lesson-group-help').hidden=groups.length>0;
 updateGroupScope();
}
function updateGroupScope(){
 const group=(state.groups??[]).find(item=>item.id===$('lesson-group').value);
 const occurrence=lessonOccurrence(state,lessonEditing);
 const shared=occurrence.length>1;
 const classes=shared?occurrence.map(lesson=>lesson.class):(lessonEditing===null?group?.classes??[]:[]);
 $('lesson-class').disabled=shared;
 if(shared){
  $('lesson-group').disabled=true;
  $('lesson-swap').hidden=true;
 }
 $('lesson-group-scope').textContent=classes.length>1
  ? (shared?'Muudatus kehtib kõigile selle tunni klassidele: ':'Lisatakse kõigile ringi klassidele: ')
    +classes.map(grade=>grade+'. klass').join(', ')+'.' : '';
}
$('lesson-group').onchange=()=>{
 updateGroupScope();
 const group=(state.groups??[]).find(item=>item.id===$('lesson-group').value);
 if(!group)return;
 setLessonSubject(group.name);
 lessonTeachers=group.teacher?[group.teacher]:[];
 renderLessonTeachers();
};
function assignLessonGroup(lesson){
 const group=(state.groups??[]).find(item=>item.id===$('lesson-group').value);
 if(!group){delete lesson.groupId;return;}
 if(group.classes.length&&!group.classes.includes(lesson.class))throw Error('Valitud klass ei osale selles huviringis.');
 lesson.groupId=group.id;
 return group;
}
function deleteLesson(index){
 const lesson=state?.lessons[index];
 if(!lesson)return;
 const shared=lessonOccurrence(state,index).length>1;
 if(!confirm('Kustuta tund „'+lesson.subject+'“ '+(shared?'kõigi osalevate klasside tunniplaanist?':'tunniplaanist?')))return;
 state=removeLessonOccurrence(state,index);
 resetLesson();
 render();
}
$('lesson-delete').onclick=()=>deleteLesson(lessonEditing);
function resetLesson(){returnLessonEditor();lessonEditing=null;$('lesson-swap').hidden=true;$('lesson-delete').hidden=true;$('lesson-title').textContent='Lisa tund';$('lesson-class').value=$('filter-class').value||state.classes[0];$('lesson-day').value=$('filter-day').value;$('lesson-period').value='1';setLessonGroup();setLessonSubject('');$('lesson-review').checked=false;lessonTeachers=[];renderLessonTeachers();$('lesson-error').textContent='';}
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
 lessonEditing=l?i:null;$('lesson-swap').hidden=!l;$('lesson-delete').hidden=!l;$('lesson-title').textContent=l?'Muuda tundi':'Lisa tund';$('lesson-class').value=cls;$('lesson-day').value=day;$('lesson-period').value=period;setLessonGroup(l?.groupId);setLessonSubject(l?.subject||'');$('lesson-review').checked=!!l?.reviewRequired;lessonTeachers=[...(l?.teachers??[])];renderLessonTeachers();$('lesson-subject-choice').focus();};td.append(b);}
 if(period<7){const rr=body.insertRow();rr.className='recess';rr.insertCell().textContent='Vahetund';const td=rr.insertCell();td.colSpan=classes.length;td.textContent=times[period-1][1]+'–'+times[period][0];}
 }
 $('draft-grid').replaceChildren(table);renderDayButtons();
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
 options('lok-subject-suggestions',catalog(state).subjects.map(({name})=>[name,name]));
 options('lok-teacher-suggestions',state.teachers.map(t=>t.name).sort((a,b)=>a.localeCompare(b,'et')).map(name=>[name,name]));
 renderLokEditor($('lok-grid'),state.lokLessons,dayNumber,lesson=>{
  const others=state.lokLessons.filter(l=>l.day!==lesson.day||l.period!==lesson.period);
  state={...state,lokLessons:lesson.subject?[...others,lesson]:others};
  updateDraftState();renderDayButtons();renderPreview();
 });

 setLessonGroup();setLessonSubject('');
 lessonTeachers=[];renderLessonTeachers();
 const issues=inspectLessons(state);const labels={invalid:'Vigane kirje','duplicate-slot':'Topeltkirje',review:'Vajab kontrolli','unknown-teacher':'Tundmatu õpetaja','possible-teacher-overlap':'Võimalik õpetaja kattuvus'};
 const counts={};for(const i of issues)counts[i.type]=(counts[i.type]||0)+1;
 $('lesson-issues').textContent=issues.length?Object.entries(counts).map(([k,v])=>labels[k]+': '+v).join(' · '):'Kontrollimärkusi ei ole.';
 const list=$('lesson-list');list.replaceChildren();
 const cls=Number($('filter-class').value),day=Number($('filter-day').value),teacher=$('grid-teacher').value;
 const rows=state.lessons.map((l,i)=>({l,i})).filter(({l})=>(!cls||l.class===cls)&&l.day===day&&(!teacher||l.teachers.includes(teacher))).sort((a,b)=>a.l.period-b.l.period);
 for(const {l,i} of rows){
 const row=document.createElement('div');row.className='line';const label=document.createElement('span');label.className='name';label.textContent=l.period+'. '+l.subject+' — '+(l.teachers.join(', ')||'õpetaja määramata');
 const flags=issues.filter(x=>x.index===i||x.indices?.includes(i));if(flags.length){const note=document.createElement('span');note.className='muted';note.textContent=[...new Set(flags.map(x=>labels[x.type]))].join(', ');row.append(label,note);}else row.append(label);
 const edit=document.createElement('button');edit.textContent='Muuda';edit.onclick=()=>{resetLesson();lessonEditing=i;$('lesson-swap').hidden=false;$('lesson-delete').hidden=false;$('lesson-title').textContent='Muuda tundi';$('lesson-class').value=l.class;$('lesson-day').value=l.day;$('lesson-period').value=l.period;setLessonGroup(l.groupId);setLessonSubject(l.subject);$('lesson-review').checked=!!l.reviewRequired;lessonTeachers=[...l.teachers];renderLessonTeachers();$('lesson-subject-choice').focus();};
 const del=document.createElement('button');del.textContent='Kustuta';del.onclick=()=>deleteLesson(i);row.append(edit,del);list.append(row);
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
$('lesson-form').onsubmit=e=>{e.preventDefault();if(!state)return;try{const lesson={...(lessonEditing===null?{}:state.lessons[lessonEditing]),class:Number($('lesson-class').value),day:Number($('lesson-day').value),period:Number($('lesson-period').value),subject:($('lesson-subject-choice').value===newSubjectOption?$('lesson-subject').value:$('lesson-subject-choice').value).trim(),teachers:[...new Set([...lessonTeachers,$('lesson-teachers').value].filter(Boolean))],reviewRequired:$('lesson-review').checked};if(!lesson.reviewRequired)delete lesson.unverifiedTeacherLabels;
 const group=lessonOccurrence(state,lessonEditing).length>1?null:assignLessonGroup(lesson);
 state=group&&lessonEditing===null?addGroupLesson(state,lesson,group):editLessonOccurrence(state,lessonEditing??state.lessons.length,lesson);if($('filter-class').value)$('filter-class').value=lesson.class;$('filter-day').value=lesson.day;resetLesson();render();}catch(e){$('lesson-error').textContent=e.message==='Invalid or occupied slot'?'Tunnilahter on vigane või juba hõivatud.':e.message;}};

function renderPreview(){
 const data=state;
 $('preview-status').textContent='Praeguse tunniplaani eelvaade.';
 options('preview-class',[...data.classes.map(c=>[c,c+'. klass']),[lokKey,lokLabel]]);
 const lokPreview=$('preview-class').value===lokKey;
 const palette=new Map(data.teachers.map(t=>[t.name,t.color]));
 const grid=lokPreview?Array.from({length:8},(_,p)=>days.map((_,d)=>withLok(data).lokLessons.find(l=>l.day===d+1&&l.period===p+1))):preview(data,Number($('preview-class').value));const table=document.createElement('table');
 const head=table.createTHead().insertRow();
 for(const name of ['Tund',...days]){
  const th=document.createElement('th');th.scope='col';th.textContent=name;head.append(th);
 }
 const body=table.createTBody();
 grid.forEach((period,i)=>{
  const row=body.insertRow(), th=document.createElement('th');
  th.scope='row';th.textContent=i+1;row.append(th);
  for(const lesson of period){
   const cell=row.insertCell();
   if(!lesson)continue;
   if(lokPreview)renderLokCell(cell,lesson);else renderCell(cell,lesson,palette);
  }
 });
 $('week-preview').replaceChildren(table);
}
$('preview-form').onsubmit=e=>e.preventDefault();
$('preview-class').onchange=()=>{if(state)renderPreview();};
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
$('import-apply').onclick=()=>{if(!pendingImport||!state)return;try{const result=prepareImport(state,pendingImport);if(!confirm('Asenda kõik mustandi tunnid?'))return;state=result.data;clearPendingImport();reset();initLessons();resetLesson();render();$('import-status').textContent='Faili tunnid rakendatud.';}catch(e){$('import-status').textContent=e.message;}};
function draftSignature(){return JSON.stringify([state,getEvents()]);}
let savedDraft=null;
let revision=null,connected=false,busy=false;
let saveTimer, saveError=null, saving=false;
let pendingPublication=null, publicUpdated=false;

const recoveryKey='halliste-admin-unsaved-v1';
let recoveryRevision=null;
let loadError=null;
let restoredLocally=false;
function persistLocalDraft(){
 try {
  if(!hasDraftChanges()&&!pendingPublication){
   sessionStorage.removeItem(recoveryKey);
   return;
  }
  sessionStorage.setItem(recoveryKey,JSON.stringify({
   state,events:getEvents(),savedDraft,savedPublic,pendingPublication,
   revision:revision??recoveryRevision
  }));
 } catch {
  // Browser storage can be disabled or full; the navigation warning still applies.
 }
}
function restoreLocalDraft(){
 try {
  const local=JSON.parse(sessionStorage.getItem(recoveryKey));
  if(!local||!Array.isArray(local.state?.lessons)||!Array.isArray(local.events))return;
  state=withLok(local.state);
  restoreEvents(local.events);
  savedDraft=local.savedDraft;
  savedPublic=local.savedPublic;
  pendingPublication=local.pendingPublication;
  recoveryRevision=local.revision;
  restoredLocally=true;
 } catch {
  // An unreadable local copy must not prevent the timetable from opening.
 }
}
function publicSchedule(){
 const {title,extraNote,classes,teachers,lessons,lokLessons}=state;
 return {title,extraNote,classes,teachers:teachers.map(({name,color})=>({name,color})),lessons:lessons.map(({groupId,...lesson})=>lesson),lokLessons,events:getEvents()};
}
let savedPublic=null;
window.addEventListener('beforeunload',event=>{
 if(savedDraft!==null&&(draftSignature()!==savedDraft||pendingPublication)){event.preventDefault();event.returnValue='';}
});
try{const response=await fetch('./seed.json');if(!response.ok)throw new Error('HTTP '+response.status);state=withLok(await response.json());savedDraft=draftSignature();restoreLocalDraft();initLessons();render();submit.disabled=false;$('status').textContent='Algandmed laaditud.';}catch(e){$('status').textContent='Algandmete laadimine ebaõnnestus: '+e.message;}

const {createCloud,publishedForDate}=await import('./cloud.mjs');
const cloud=createCloud();
function hasDraftChanges(){
 return savedDraft!==null&&draftSignature()!==savedDraft;
}
function updateDraftState(){
 clearTimeout(saveTimer);
 persistLocalDraft();
 const dirty=hasDraftChanges()||Boolean(pendingPublication);
 const loaded=revision!==null;
 const message=connected&&!loaded&&busy&&!loadError?'Avan serveri tunniplaani…':saving?'Salvestan muudatusi…':dirty?'Salvestamata muudatused.':loaded?(publicUpdated?'Muudatused on salvestatud ja avalik tunniplaan uuendatud.':'Muudatused on serverisse salvestatud.'):'Avatud on algandmed.';
 const guidance=loaded?'':connected?' Ava serveri mustand konto vaates.':' Logi automaatseks salvestamiseks sisse.';
 $('draft-state').textContent=(restoredLocally?'Muudatused taastati sellest brauseri vahelehest. ':'')+message+guidance+(loadError?' '+loadError:saveError?' '+saveError:'');
 $('draft-action').textContent=connected?'Minu konto':'Logi sisse';
 $('draft-retry').hidden=!connected||(!loadError&&!saveError);
 $('draft-retry').textContent=loadError?'Proovi tunniplaan uuesti avada':'Proovi uuesti salvestada';
 if(connected&&loaded&&dirty&&!busy&&!saveError)saveTimer=setTimeout(saveDraft,750);
}
document.addEventListener('submit',event=>{
 if(!connected||revision!==null||!event.target.closest('main')||
    event.target.closest('#publication')||!event.target.closest('#teacher-form,#record-form,#lesson-form,#room-form,#event-form'))return;
 event.preventDefault();
 event.stopImmediatePropagation();
 loadError='Muudatuste salvestamiseks ava esmalt serveri tunniplaan.';
 updateDraftState();
},true);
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
async function loadDraft({resumeLocal=false}={}){
 const before=draftSignature();
 let row=await cloud.load();
 if(!row&&!resumeLocal&&!hasDraftChanges()){
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Tallinn'}).format(new Date());
  const published=await publishedForDate(today);
  await cloud.initializeDraft(published?.data??state,published?.events??getEvents());
  row=await cloud.load();
 }
 if(!row)throw Error('Serveri tunniplaani ei õnnestunud avada.');
 if(before!==draftSignature())throw Error('Mustand muutus laadimise ajal. Kohalikud muudatused on alles.');
 const serverState=withLok(row.data);
 loadError=null;
 if(resumeLocal){
  if(recoveryRevision!==row.revision&&JSON.stringify([serverState,row.events??[]])!==before){
   throw Error('Serveris on teine seis. Sinu muudatused on selles vahelehes alles.');
  }
  revision=row.revision;
  saveError=null;
  return;
 }
 state=serverState;revision=row.revision;recoveryRevision=row.revision;restoredLocally=false;saveError=null;
 clearPendingImport();restoreEvents(row.events??[]);savedDraft=draftSignature();savedPublic=JSON.stringify(publicSchedule());pendingPublication=null;publicUpdated=false;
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
   if((hasDraftChanges()||pendingPublication)&&recoveryRevision!==null){
    try{await loadDraft({resumeLocal:true});}catch(error){loadError=error.message;$('cloud-status').textContent=loadError;}
   }else if(hasDraftChanges()){
    $('cloud-status').textContent='Lehel on enne sisselogimist tehtud muudatusi. Serveri mustandi saad avada pärast kinnitamist.';
   }else{
    try{await loadDraft();}catch(error){loadError='Muudatusi ei saa salvestada. '+error.message;$('cloud-status').textContent=loadError;}
   }
   loginStatus.textContent='Sisse logitud.';
  }finally{if(authenticated)$('cloud-password').value='';}
 },'login-status');
};
$('cloud-load').onclick=()=>cloudAction(async()=>{
 if((hasDraftChanges()||pendingPublication)&&!confirm('Lehel on salvestamata muudatused. Kas asendada need serveri mustandiga?'))return;
 await loadDraft();
});
function saveDraft(){
 if(!connected||busy||revision===null||(!hasDraftChanges()&&!pendingPublication))return;
 saveError=null;
 saving=true;
 return cloudAction(async()=>{
  try {
   if(inspectLessons(state).some(i=>['invalid','duplicate-slot'].includes(i.type)))throw Error('Paranda vigased või dubleerivad tunnid ja proovi uuesti.');
   validateLokLessons(state.lokLessons);
   if(hasDraftChanges()){
    const submitted=draftSignature();
    const publicData=publicSchedule();
    const publicSignature=JSON.stringify(publicData);
    const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Tallinn'}).format(new Date());
    const snapshot=publicSignature===savedPublic?null:effectiveSnapshot(publicData,publicData.title||'Tunniplaan',date);
    const row=await cloud.save(state,publicData.events,revision);
    revision=row.revision;recoveryRevision=row.revision;savedDraft=submitted;publicUpdated=false;
    if(publicSignature!==pendingPublication?.signature){
     pendingPublication=snapshot?{snapshot,signature:publicSignature}:null;
    }
   }
   if(pendingPublication){
    const pending=pendingPublication;
    if(!pending.id)pending.id=(await cloud.createVersion(pending.snapshot)).id;
    try{await cloud.publish({...pending.snapshot,id:pending.id});}
    catch(error){
     const rows=await cloud.publications();
     if(!rows.some(row=>row.version_id===pending.id))throw error;
    }
    savedPublic=pending.signature;
    pendingPublication=null;
    publicUpdated=true;
   }
   restoredLocally=false;
   $('cloud-status').textContent='Mustand serverisse salvestatud (rev '+revision+').';
  }catch(error){
   saveError=(pendingPublication?'Muudatused on serveris, kuid avalik tunniplaan jäi uuendamata. ':'Automaatne salvestamine ebaõnnestus. ')+error.message;
   $('cloud-status').textContent=saveError;
  }finally{saving=false;}
 });
}
$('draft-retry').onclick=()=>loadError?$('cloud-load').click():saveDraft();
$('cloud-logout').onclick=()=>cloudAction(async()=>{try{await cloud.logout();}finally{connected=false;revision=null;loadError=null;$('login-status').textContent='Välja logitud.';clearPendingImport();$('cloud-status').textContent='Välja logitud. Lehe kohalik mustand jääb alles kuni värskendamiseni.';}});
cloudButtons();
