import {catalog,renameSubject} from './catalog.mjs';
import {updateTeacher,removeTeacher,teacherKey} from './teachers.mjs';
const $=id=>document.getElementById(id);
let state=null,editing=null;
const form=$('teacher-form'), submit=form.querySelector('[type=submit]');
function reset(){editing=null;form.reset();$('form-title').textContent='Lisa õpetaja';$('cancel').hidden=true;$('error').textContent='';}
function render(){
 renderCatalog();
 const query=$('search').value.trim().toLocaleLowerCase('et');
 $('count').textContent='('+state.teachers.length+')';
 const list=$('teachers');list.replaceChildren();
 const counts=new Map();
 for(const l of state.lessons)for(const n of new Set(l.teachers.map(teacherKey)))counts.set(n,(counts.get(n)||0)+1);
 for(const t of [...state.teachers].sort((a,b)=>a.name.localeCompare(b.name,'et'))){
  if(!t.name.toLocaleLowerCase('et').includes(query))continue;
  const row=document.createElement('div');row.className='line';
  const swatch=document.createElement('span');swatch.className='swatch';swatch.style.backgroundColor=t.color;swatch.title=t.color;
  const name=document.createElement('span');name.className='name';name.textContent=t.name;
  const info=document.createElement('span');info.className='muted';const count=counts.get(teacherKey(t.name))||0;info.textContent=t.color+' · '+count+' tunnilahtrit';
  const edit=document.createElement('button');edit.textContent='Muuda';edit.setAttribute('aria-label','Muuda '+t.name);edit.onclick=()=>{editing=t.name;$('name').value=t.name;$('color').value=t.color;$('form-title').textContent='Muuda õpetajat';$('cancel').hidden=false;$('error').textContent='';$('name').focus();};
  const del=document.createElement('button');del.textContent='Kustuta';del.disabled=count>0;del.title=count?'Õpetaja on tunniplaanis kasutusel':'';del.setAttribute('aria-label','Kustuta '+t.name);del.onclick=()=>{if(!confirm('Kustuta '+t.name+'?'))return;try{state=removeTeacher(state,t.name);if(editing===t.name)reset();render();$('status').textContent='Õpetaja eemaldatud arendusvaatest.';}catch(e){$('error').textContent=e.message;}};
  row.append(swatch,name,info,edit,del);list.append(row);
 }
 if(!list.children.length)list.textContent='Õpetajaid ei leitud.';
}
function renderCatalog(){
 const data=catalog(state);
 for(const [id,items] of [['subjects',data.subjects],['classes',data.classes]]){
  const list=$(id);list.replaceChildren();
  for(const item of items){
   const row=document.createElement('div');row.className='line';
   const label=document.createElement('span');label.className='name';label.textContent=id==='classes'?item.name+'. klass':item.name;
   const count=document.createElement('span');count.className='muted';count.textContent=item.count+' tunnilahtrit';
   row.append(label,count);
   if(id==='subjects'){
    const edit=document.createElement('button');edit.textContent='Muuda';edit.onclick=()=>{
     const name=prompt('Uus nimetus',item.name);if(name===null)return;
     try{state=renameSubject(state,item.name,name);render();$('status').textContent='Nimetus muudetud arendusvaates.';}catch(e){alert(e.message);}
    };row.append(edit);
   }list.append(row);
  }
 }
}
form.addEventListener('submit',e=>{e.preventDefault();if(!state)return;try{state=updateTeacher(state,editing,{name:$('name').value,color:$('color').value});reset();render();$('status').textContent='Muudatus tehtud arendusvaates.';}catch(e){$('error').textContent=e.message;}});
$('cancel').onclick=reset;$('search').oninput=()=>{if(state)render();};
try{const response=await fetch('./seed.json');if(!response.ok)throw new Error('HTTP '+response.status);state=await response.json();render();submit.disabled=false;$('status').textContent='Algandmed laaditud.';}catch(e){$('status').textContent='Algandmete laadimine ebaõnnestus: '+e.message;}
