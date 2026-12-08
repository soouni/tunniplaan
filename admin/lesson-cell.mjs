export const times = [
  ['08:35','09:15'], ['09:25','10:10'], ['10:20','11:00'], ['11:20','12:05'],
  ['12:25','13:05'], ['13:15','14:00'], ['14:10','14:55']
];

export function renderCell(element, lesson, palette) {
  const subject = document.createElement('strong');
  subject.className = 'lesson-name';
  subject.textContent = lesson.subject;
  const staff = document.createElement('small');
  staff.className = 'lesson-teacher';
  const labels = lesson.teachers.map(name => palette.has(name) ? name : name+' (kontrolli)');
  for (const name of lesson.unverifiedTeacherLabels ?? []) {
    if (!lesson.teachers.includes(name)) labels.push(name+' (kontrolli)');
  }
  staff.textContent = labels.join(', ') || 'Õpetaja määramata';
  element.replaceChildren(subject, staff);
  // Only split a combined subject when the source explicitly identifies both parts.
  const sourceParts = lesson.subject.split(' / ').map(part => part.split(' · '));
  const embedded = sourceParts.every(parts => parts.length === 2 &&
    [...lesson.teachers,...(lesson.unverifiedTeacherLabels ?? [])].includes(parts[1]));
  const knownPairs = new Map([
    ['Käsitöö / tehnoloogia', [['Käsitöö','Merli Sõstra'],['Tehnoloogia','Andres Savi']]],
    ['Vene keel / Soome keel', [['Vene keel','Marita Jeršova'],['Soome keel','Kristi Tupits']]]
  ]);
  const parts = embedded ? sourceParts : knownPairs.get(lesson.subject);
  const assigned = [...lesson.teachers,...(lesson.unverifiedTeacherLabels ?? [])];
  const split = parts?.length > 1 && parts.length === assigned.length && parts.every(([,name])=>assigned.includes(name));
  if (split) {
    element.replaceChildren();
    const groups = document.createElement('span');
    groups.className = 'lesson-groups';
    groups.style.setProperty('--lesson-group-count',parts.length);
    element.append(groups);
    for(const [text,name] of parts){
      const title=subject.cloneNode(false), teacher=staff.cloneNode(false);
      title.textContent=text;
      teacher.textContent=lesson.teachers.includes(name)&&palette.has(name)?name:name+' (kontrolli)';
      const group = document.createElement('span');
      group.append(title,teacher);
      groups.append(group);
    }
  }
  const colorNames = split ? parts.map(([,name])=>name) : lesson.teachers;
  const colors = colorNames.map(name=>palette.get(name))
    .filter(color => split || /^#[0-9a-f]{6}$/i.test(color))
    .map(color => /^#[0-9a-f]{6}$/i.test(color) ? color : '#e1e9f1')
    .map(color => '#'+[1,3,5].map(i => Math.round(parseInt(color.slice(i,i+2),16)*.43+255*.57).toString(16).padStart(2,'0')).join(''));
  element.style.background = '';
  if (colors.length === 1) element.style.background = colors[0];
  if (colors.length > 1) {
    const stops = colors.map((color,i) => color+' '+i*100/colors.length+'% '+(i+1)*100/colors.length+'%');
    element.style.background = 'linear-gradient('+(split?'96deg':'135deg')+','+stops.join(',')+')';
  }
}
