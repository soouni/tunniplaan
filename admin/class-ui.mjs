export const groupDays = ['Esmaspäev','Teisipäev','Kolmapäev','Neljapäev','Reede'];

// Class numbers are shared with the lesson grid. Group membership uses those same numbers.
export function bindClasses(getState, commit) {
  const byId = id => document.getElementById(id);
  const dialog = byId('record-dialog'), form = byId('record-form');
  let save;
  function field(label, type, value, choices) {
    const wrapper = document.createElement('label');
    wrapper.textContent = label;
    const input = document.createElement(choices ? 'select' : 'input');
    if (choices) {
      input.multiple = true;
      for (const n of choices) input.add(new Option(n + '. klass', n, false, value.includes(n)));
    } else {
      input.type = type;
      input.value = value ?? '';
      if (type === 'number') input.min = '0';
      else input.maxLength = 120;
    }
    wrapper.append(input);
    byId('record-fields').append(wrapper);
    return input;
  }
  function teacherField(label, value, teachers) {
    const wrapper = document.createElement('label');
    wrapper.textContent = label;
    const select = document.createElement('select');
    select.setAttribute('aria-label', label);
    const names = new Set(teachers.map(teacher => teacher.name));
    if (value) names.add(value);
    select.add(new Option('Määramata', ''));
    for (const name of [...names].sort((a,b)=>a.localeCompare(b,'et'))) {
      select.add(new Option(name,name));
    }
    select.value = value || '';
    wrapper.append(select);
    byId('record-fields').append(wrapper);
    return select;
  }
  function edit(group, key) {
    const state = getState();
    if (!state) return;
    byId('record-fields').replaceChildren();
    form.querySelector('h2').textContent = group ? (key == null ? 'Lisa rühm' : 'Muuda rühma') : (key == null ? 'Lisa klass' : 'Muuda klassi');
    if (group) {
      const groups = state.groups ?? [], item = groups.find(g => g.id === key);
      const name = field('Rühm','text',item?.name), teacher = teacherField('Õpetaja / juhendaja',item?.teacher,state.teachers);
      const grades = field('Klassid',null,item?.classes ?? [],state.classes);
      const dayFields = document.createElement('fieldset');
      dayFields.className = 'group-days';
      const legend = document.createElement('legend');
      legend.textContent = 'Nädalapäevad';
      dayFields.append(legend);
      groupDays.forEach((day,index)=>{
        const label=document.createElement('label'), check=document.createElement('input');
        check.type='checkbox';
        check.value=String(index+1);
        check.checked=item?.days?.includes(index+1)??false;
        label.append(check,day);
        dayFields.append(label);
      });
      byId('record-fields').append(dayFields);
      name.required = true;
      save = () => {
        if (!name.value.trim()) throw Error('Sisesta rühma nimi.');
        const data = {id:key ?? crypto.randomUUID(), name:name.value.trim(), teacher:teacher.value.trim(), classes:Array.from(grades.selectedOptions,o=>Number(o.value)),days:Array.from(dayFields.querySelectorAll('input:checked'),input=>Number(input.value))};
        return {...state, groups:item ? groups.map(g => g.id === key ? data : g) : [...groups,data]};
      };
    } else {
      const meta = state.classDetails?.[key];
      const number = field('Klassi number','number',key);
      number.min = 1; number.required = true; number.readOnly = key != null;
      const count = field('Õpilasi','number',meta?.count), teacher = teacherField('Klassijuhataja',meta?.teacher,state.teachers);
      save = () => {
        const grade = Number(number.value);
        if (!key && state.classes.includes(grade)) throw Error('See klass on juba olemas.');
        return {...state,classes:key ? state.classes : [...state.classes,grade].sort((a,b)=>a-b),classDetails:{...state.classDetails,[grade]:{count:count.value === '' ? null : Number(count.value),teacher:teacher.value.trim()}}};
      };
    }
    dialog.showModal();
  }
  form.onsubmit = event => {
    event.preventDefault();
    try { commit(save()); dialog.close(); } catch (error) { alert(error.message); }
  };
  byId('record-cancel').onclick = () => dialog.close();
  byId('add-class').onclick = () => edit(false,null);
  byId('add-group').onclick = () => edit(true,null);
  return state => {
    for (const id of ['classes','groups']) byId(id).replaceChildren();
    function row(id, fields, change, remove) {
      const tr = byId(id).insertRow();
      for (const value of fields) tr.insertCell().textContent = value;
      const actions = tr.insertCell();
      for (const [label,action] of [['Muuda',change],['Kustuta',remove]]) {
        const button = document.createElement('button');
        button.textContent = label; button.disabled = !action; button.onclick = action; actions.append(button);
      }
    }
    for (const n of state.classes) {
      const meta = state.classDetails?.[n];
      const used = state.classes.length === 1 || state.lessons.some(l=>l.class===n) || (state.groups??[]).some(g=>g.classes.includes(n));
      row('classes',[n+'. klass',meta?.count ?? '—',meta?.teacher || '—','Aktiivne'],()=>edit(false,n),used ? null : ()=>{
        if (!confirm('Kustuta '+n+'. klass?')) return;
        const details = {...state.classDetails}; delete details[n];
        commit({...state,classes:state.classes.filter(c=>c!==n),classDetails:details});
      });
    }
    for (const g of state.groups ?? []) row('groups',[g.name,g.teacher || '—',g.classes.join(', ') || '—',(g.days??[]).map(day=>groupDays[day-1]).join(', ') || '—'],()=>edit(true,g.id),()=>{
      if (confirm('Kustuta rühm '+g.name+'?')) commit({...state,groups:state.groups.filter(item=>item.id!==g.id)});
    });
  };
}
