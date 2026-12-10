import {times} from './lesson-cell.mjs';

export function renderLokEditor(table,lessons,day,onEdit){
  table.replaceChildren();
  const header=table.createTHead().insertRow();
  for(const name of ['Tund / aeg','Õppeaine','Õpetaja, ruum või rühm','Värv']){
    const th=document.createElement('th');th.scope='col';th.textContent=name;header.append(th);
  }
  const body=table.createTBody();
  for(let period=1;period<=8;period++){
    const current=lessons.find(l=>l.day===day&&l.period===period);
    const row=body.insertRow(),th=document.createElement('th');
    th.scope='row';th.textContent=period+'. tund';
    const time=document.createElement('small');time.textContent=times[period-1]?.join('–')??'Aeg täpsustamisel';th.append(time);row.append(th);
    function field(label,type,value,limit){
      const input=document.createElement('input');input.type=type;input.value=value;
      input.setAttribute('aria-label',period+'. tund · '+label);
      if(limit)input.maxLength=limit;
      row.insertCell().append(input);return input;
    }
    const subject=field('Õppeaine','text',current?.subject??'',200);
    const note=field('Õpetaja, ruum või rühm','text',current?.note??'',300);
    subject.setAttribute('list','lok-subject-suggestions');
    note.setAttribute('list','lok-teacher-suggestions');
    const color=field('Värv','color',current?.color??'#FFFFFF');
    function update(){
      note.disabled=color.disabled=!subject.value.trim();
      onEdit({day,period,subject:subject.value.trim(),note:note.value.trim(),color:color.value});
    }
    note.disabled=color.disabled=!subject.value.trim();
    for(const input of [subject,note,color])input.oninput=update;
  }
}
