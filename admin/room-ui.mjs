export function bindRooms(getState, setRooms) {
  const byId = id => document.getElementById(id);
  const input = byId('room-name'), list = byId('room-list');
  const feedback = byId('room-feedback');
  let editing = null;

  function reset() {
    editing = null;
    input.value = '';
    byId('room-title').textContent = 'Lisa ruum';
    byId('room-submit').textContent = 'Lisa ruum';
    byId('room-cancel').hidden = true;
    feedback.textContent = '';
  }

  function render() {
    reset();
    const rooms = getState()?.rooms ?? [];
    byId('room-submit').disabled = !getState();
    list.replaceChildren();
    if (!rooms.length) {
      const cell = list.insertRow().insertCell();
      cell.colSpan = 2;
      cell.textContent = 'Ruume pole veel lisatud.';
    }
    for (const name of [...rooms].sort((a,b)=>a.localeCompare(b,'et',{numeric:true}))) {
      const row = list.insertRow();
      row.insertCell().textContent = name;
      const actions = row.insertCell();
      const edit = document.createElement('button');
      edit.textContent = 'Muuda';
      edit.onclick = () => {
        editing = name;
        input.value = name;
        byId('room-title').textContent = 'Muuda ruumi';
        byId('room-submit').textContent = 'Salvesta muudatus';
        byId('room-cancel').hidden = false;
        feedback.textContent = '';
        input.focus();
      };
      const remove = document.createElement('button');
      remove.textContent = 'Kustuta';
      remove.onclick = () => {
        if (!confirm('Kustuta ruum „'+name+'“?')) return;
        setRooms(getState().rooms.filter(room=>room!==name));
        render();
        feedback.textContent = 'Ruum eemaldatud mustandist.';
      };
      actions.append(edit, ' ', remove);
    }
  }

  byId('room-cancel').onclick = reset;
  byId('room-form').onsubmit = event => {
    event.preventDefault();
    if (!getState()) return;
    const name = input.value.normalize('NFC').trim().replace(/\s+/gu,' ');
    const rooms = getState().rooms ?? [];
    if (!name || rooms.some(room=>room!==editing && room.toLocaleLowerCase('et')===name.toLocaleLowerCase('et'))) {
      feedback.textContent = name ? 'Sellise nimega ruum on juba olemas.' : 'Sisesta ruumi nimi või number.';
      input.focus();
      return;
    }
    setRooms(editing === null ? [...rooms,name] : rooms.map(room=>room===editing ? name : room));
    render();
    feedback.textContent = 'Ruum salvestatud mustandisse.';
  };
  return render;
}
