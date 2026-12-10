// Pure draft operations; never mutate the published schedule.
export function inspectLessons(data) {
  const issues = [], slots = new Map(), staff = new Map();
  const names = new Set(data.teachers.map(t => t.name));
  for (const [index, l] of data.lessons.entries()) {
    const key = [l.day,l.period,l.class].join(':');
    if (!Number.isInteger(l.day) || l.day < 1 || l.day > 5 || !Number.isInteger(l.period) || l.period < 1 || l.period > 8 || !data.classes.includes(l.class) || typeof l.subject !== 'string' || !l.subject.trim() || !Array.isArray(l.teachers)) {
      issues.push({type:'invalid',index}); continue;
    }
    if (slots.has(key)) issues.push({type:'duplicate-slot',indices:[slots.get(key),index]});
    else slots.set(key,index);
    if (l.reviewRequired || !l.teachers.length) issues.push({type:'review',index});
    for (const name of new Set(l.teachers)) {
      if (!names.has(name)) issues.push({type:'unknown-teacher',index,name});
      const k = JSON.stringify([l.day,l.period,name]);
      if (!staff.has(k)) staff.set(k,[]);
      staff.get(k).push(index);
    }
  }
  for (const [key,indices] of staff) {
    const assignments = new Set(indices.map(i=>{
      const lesson=data.lessons[i];
      return lesson.groupId ? 'group:'+lesson.groupId : 'class:'+lesson.class;
    }));
    if (assignments.size > 1 && new Set(indices.map(i=>data.lessons[i].class)).size > 1)
      issues.push({type:'possible-teacher-overlap',name:JSON.parse(key)[2],indices});
  }
  return issues;
}
export function editLesson(data, index, lesson) {
  if (!Number.isInteger(index) || index < 0 || index > data.lessons.length) throw new RangeError('Invalid lesson index');
  const next = {...data, lessons:[...data.lessons]};
  next.lessons[index] = {...lesson, teachers:[...lesson.teachers]};
  const issues = inspectLessons(next);
  if (issues.some(i=>i.type==='invalid' && i.index===index || i.type==='duplicate-slot' && i.indices.includes(index))) throw new Error('Invalid or occupied slot');
  return {data:next,issues};
}
export function addGroupLesson(data, lesson, group) {
  const classes = [...new Set(group.classes.length ? group.classes : [lesson.class])];
  const occupied = classes.filter(grade=>data.lessons.some(existing=>
    existing.class===grade && existing.day===lesson.day && existing.period===lesson.period));
  if (occupied.length) {
    throw Error('Tunnilahter on hõivatud järgmistes klassides: '+occupied.join(', ')+'. Vali teine tund.');
  }
  let next = data;
  for (const grade of classes) {
    next = editLesson(next,next.lessons.length,{...lesson,class:grade,groupId:group.id}).data;
  }
  return next;
}
export function lessonOccurrence(data,index) {
  const lesson=data.lessons[index];
  if(!lesson)return [];
  if(!lesson.groupId)return [lesson];
  return data.lessons.filter(item=>item.groupId===lesson.groupId&&item.day===lesson.day&&item.period===lesson.period);
}

export function editLessonOccurrence(data,index,lesson) {
  const occurrence=lessonOccurrence(data,index);
  if(occurrence.length<2)return editLesson(data,index,lesson).data;
  const remaining={...data,lessons:data.lessons.filter(item=>!occurrence.includes(item))};
  return addGroupLesson(remaining,lesson,{
    id:occurrence[0].groupId,
    classes:occurrence.map(item=>item.class)
  });
}

export function removeLessonOccurrence(data,index) {
  const occurrence=lessonOccurrence(data,index);
  if(occurrence.length<2)return removeLesson(data,index);
  return {...data,lessons:data.lessons.filter(item=>!occurrence.includes(item))};
}

export function removeLesson(data,index) {
  if (!Number.isInteger(index) || index < 0 || index >= data.lessons.length) throw new RangeError('Invalid lesson index');
  return {...data,lessons:data.lessons.filter((_,i)=>i!==index)};
}

export function swapLessons(data, first, second) {
  const a = data.lessons[first], b = data.lessons[second];
  if (!a || !b || first === second || a.class !== b.class) {
    throw Error('Vali kaks erinevat sama klassi tundi.');
  }
  if(lessonOccurrence(data,first).length>1||lessonOccurrence(data,second).length>1){
    throw Error('Mitme klassi huviringi aja muutmiseks vali Muuda tundi.');
  }
  const lessons = [...data.lessons];
  lessons[first] = {...a, day:b.day, period:b.period};
  lessons[second] = {...b, day:a.day, period:a.period};
  const next = {...data, lessons};
  if (inspectLessons(next).some(issue =>
    (issue.type === 'invalid' && [first,second].includes(issue.index)) ||
    (issue.type === 'duplicate-slot' && issue.indices.some(index=>index===first||index===second))
  )) {
    throw Error('Tunde ei saa vahetada, sest tunnilahtris on vigane või dubleeriv kirje.');
  }
  return next;
}
