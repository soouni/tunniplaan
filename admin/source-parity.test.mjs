import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('seed preserves every subject, assignment and unresolved label from the approved public page',()=>{
 const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');
 const html=read('../index.html');
 const plan=JSON.parse(html.match(/<script[^>]+id="plan-data"[^>]*>(.*?)<\/script>/s)[1]);
 const seed=JSON.parse(read('./seed.json'));
 assert.deepEqual(seed.teachers,JSON.parse(read('../teacher-colors.json')));
 const render=vm.runInNewContext(html.slice(html.indexOf('const colorRows='),html.indexOf('const breaks='))+'\nrenderLesson');
 assert.equal(seed.lessons.length,plan.schedule.flat(2).filter(Boolean).length);
 for(const l of seed.lessons){
   const slot=[l.day-1,l.period-1,l.class-1];
   assert.equal(plan.schedule[slot[0]][slot[1]][slot[2]],l.subject);
   const names=Array.from(render(l.subject,...slot).matchAll(/<small class="lesson-teacher">([^<]+)<\/small>/g),m=>m[1]);
   assert.deepEqual([...l.teachers,...(l.unverifiedTeacherLabels??[])].sort(),names.sort());
   if(!l.teachers.length||l.unverifiedTeacherLabels?.length)assert.ok(l.reviewRequired);
 }
});
