import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import {once} from 'node:events';
import {chromium} from 'playwright-core';

const server=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1','--directory','dist'],{stdio:['ignore','pipe','inherit']});
let browser;
try {
  const [message]=await once(server.stdout,'data');
  const url='http://127.0.0.1:'+String(message).match(/port (\d+)/)[1];
  browser=await chromium.launch();
  const seed=JSON.parse(await fs.readFile('admin/seed.json','utf8'));
  const original=JSON.parse(await fs.readFile('initial.json','utf8'));
  await fs.mkdir('screenshots',{recursive:true});
  // Exercise the administrator workflow without writing a test version to the school's database.
  const recoveryPage=await browser.newPage();
  let changedPassword;
  await recoveryPage.route('**/auth/v1/**',async route=>{
    const request=route.request();
    if (request.method()==='PUT') {
      assert.equal(request.headers().authorization,'Bearer test-recovery-token');
      changedPassword=request.postDataJSON().password;
    } else {
      assert.equal(new URL(request.url()).searchParams.get('redirect_to'),'https://soouni.github.io/tunniplaan/test/admin/');
    }
    await route.fulfill({json:{}});
  });
  await recoveryPage.goto(url+'/admin/#publication');
  await recoveryPage.getByText('Unustasin parooli',{exact:true}).click();
  await recoveryPage.locator('#recovery-email-form input').fill('admin@example.invalid');
  await recoveryPage.getByRole('button',{name:'Saada taastamislink'}).click();
  await recoveryPage.getByText('Kui aadress on registreeritud, saadetakse sinna taastamislink.').waitFor();
  await recoveryPage.goto(url+'/admin/?test=recovery#type=recovery&access_token=test-recovery-token');
  await recoveryPage.getByLabel('Uus parool',{exact:true}).fill('mock-password-123');
  await recoveryPage.getByLabel('Korda uut parooli',{exact:true}).fill('mock-password-123');
  assert.equal(new URL(recoveryPage.url()).hash,'#publication');
  await recoveryPage.getByRole('button',{name:'Määra uus parool'}).click();
  await recoveryPage.getByText('Parool muudetud. Logi sisse uue parooliga.').waitFor();
  assert.equal(changedPassword,'mock-password-123');
  await recoveryPage.close();
  const adminPage=await browser.newPage();
  adminPage.setDefaultTimeout(15000);
  adminPage.on('pageerror',error=>console.error('Haldusvaade',error.message));
  adminPage.on('console',message=>{if(message.type()==='error')console.error(message.text());});
  let draft={data:structuredClone(seed),revision:1,events:[]};
  let savedVersion=null,publication=null;
  adminPage.on('dialog',dialog=>dialog.accept());
  await adminPage.route('https://vmfenaobchwqmzkvjbaz.supabase.co/**',async route=>{
    const req=route.request(),path=new URL(req.url()).pathname,method=req.method();
    console.log(method,path);
    let result=[];
    if(path==='/auth/v1/token')result={access_token:'test-session'};
    else if(path.endsWith('/schedule_admins'))result=[{user_id:'test-admin'}];
    else if(path.endsWith('/schedule_drafts')){
      if(method==='PATCH'){
        if(!req.url().includes('revision=eq.'+draft.revision))return route.fulfill({json:[]});
        draft=req.postDataJSON();
      }
      result=[draft];
    }else if(path.endsWith('/schedule_versions')){
      if(method==='POST')savedVersion={...req.postDataJSON(),id:'test-version',created_at:'2026-12-01T10:00:00Z'};
      result=savedVersion?[savedVersion]:[];
    }else if(path.endsWith('/schedule_publications')){
      if(method==='POST')publication=req.postDataJSON();
      result=publication?[publication]:[];
    }else throw Error('Ootamatu päring '+path);
    await route.fulfill({json:result});
  });
  await adminPage.goto(url+'/admin/#tunniplaan');
  await adminPage.locator('#draft-grid table').waitFor();
  await adminPage.locator('#filter-class').selectOption('1');
  const firstSlot=adminPage.locator('#draft-grid tbody tr').first().getByRole('button');
  const originalFirst=await firstSlot.textContent();
  await firstSlot.click();
  await adminPage.getByRole('button',{name:'Vaheta tunniga'}).click();
  await adminPage.locator('#swap-target').selectOption({index:1});
  await adminPage.getByRole('button',{name:'Vaheta tunnid',exact:true}).click();
  await adminPage.getByText('Tunnid vahetatud mustandis.').waitFor();
  assert.notEqual(await firstSlot.textContent(),originalFirst);
  await adminPage.reload();
  await adminPage.getByText(/Muudatused taastati sellest brauseri vahelehest/).waitFor();
  await adminPage.locator('#filter-class').selectOption('1');
  assert.notEqual(await firstSlot.textContent(),originalFirst);
  await adminPage.evaluate(()=>sessionStorage.removeItem('halliste-admin-unsaved-v1'));
  await adminPage.reload();
  await adminPage.locator('#draft-grid table').waitFor();
  await adminPage.locator('#cloud-email').fill('admin@example.invalid');
  await adminPage.locator('#cloud-password').fill('test');
  await adminPage.getByRole('button',{name:'Logi sisse'}).click();
  await adminPage.waitForFunction(()=>document.querySelector('#cloud-status').textContent.includes('rev 1'));
  await adminPage.getByRole('link',{name:'Õpetajad',exact:true}).click();
  const teacherRow=adminPage.locator('#teachers tr').filter({hasText:'Anne Gomaa'});
  await teacherRow.getByRole('button',{name:'Muuda Anne Gomaa',exact:true}).click();
  await adminPage.getByRole('button',{name:'Eemalda Mulgi folklooriõpetus'}).click();
  await adminPage.locator('#teacher-subject').selectOption({label:'Bioloogia'});
  await adminPage.getByRole('button',{name:'+ Lisa aine',exact:true}).click();
  await adminPage.locator('#teacher-form').getByRole('button',{name:'Salvesta',exact:true}).click();
  await teacherRow.getByText('Bioloogia',{exact:true}).waitFor();
  await adminPage.getByText('Muudatused on serverisse salvestatud.',{exact:true}).waitFor();
  assert.deepEqual(draft.data.teachers.find(teacher=>teacher.name==='Anne Gomaa').subjects,['Bioloogia']);
  assert.equal(publication,null);
  const roomsLink=adminPage.getByRole('link',{name:'Ruumid',exact:true});
  const scheduleLink=adminPage.getByRole('link',{name:'Tunniplaan',exact:true});
  await roomsLink.click();
  await adminPage.getByLabel('Ruumi nimi või number').fill('201');
  await adminPage.getByRole('button',{name:'Lisa ruum',exact:true}).click();
  await adminPage.locator('#room-list').getByText('201',{exact:true}).waitFor();
  await adminPage.locator('#room-list').getByRole('button',{name:'Muuda'}).click();
  await adminPage.getByLabel('Ruumi nimi või number').fill('Muusikaklass');
  await adminPage.getByRole('button',{name:'Salvesta muudatus'}).click();
  await scheduleLink.click();
  await adminPage.locator('#lok-editor summary').click();
  const lokSubject=adminPage.getByLabel('1. tund · Õppeaine',{exact:true});
  assert.equal(await lokSubject.inputValue(),'Inimeseõpetus');
  await lokSubject.fill('Muudetud LÕK-tund');
  await adminPage.locator('#preview-class').selectOption('lok-5');
  assert.match(await adminPage.locator('#week-preview').textContent(),/Muudetud LÕK-tund/);
  await adminPage.locator('#draft-note').fill('Kontrollitud märkus');
  assert.match(await adminPage.locator('#draft-state').textContent(),/Salvestamata/);
  await adminPage.getByText('Muudatused on salvestatud ja avalik tunniplaan uuendatud.',{exact:true}).waitFor();
  assert.deepEqual(draft.data.rooms,['Muusikaklass']);
  assert.equal(draft.data.extraNote,'Kontrollitud märkus');
  const conflictRevision=draft.revision+1;
  draft={...draft,revision:conflictRevision};
  await adminPage.locator('#draft-note').fill('Kattuv muudatus');
  await adminPage.waitForFunction(()=>document.querySelector('#cloud-status').textContent.includes('vahepeal muutunud'));
  await adminPage.locator('#cloud-load').click();
  await adminPage.waitForFunction(revision=>document.querySelector('#cloud-status').textContent.endsWith('(rev '+revision+').'),conflictRevision);
  await roomsLink.click();
  await adminPage.locator('#room-list').getByText('Muusikaklass',{exact:true}).waitFor();
  await adminPage.locator('#room-list').getByRole('button',{name:'Kustuta'}).click();
  await adminPage.getByText('Ruume pole veel lisatud.').waitFor();
  await scheduleLink.click();
  // Loading a server draft must discard a staged import, without applying it.
  assert.equal(await adminPage.locator('#import-section').evaluate(details=>details.open),false);
  await adminPage.locator('#import-section > summary').click();
  await adminPage.locator('#import-file').setInputFiles({
    name:'kontroll.json',mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify({lessons:[{...seed.lessons[0],subject:'Rakendamata import'}]}))
  });
  await adminPage.waitForFunction(()=>!document.querySelector('#import-apply').disabled);
  await adminPage.locator('#cloud-load').click();
  await adminPage.waitForFunction(()=>document.querySelector('#import-apply').disabled);
  assert.equal(await adminPage.locator('#import-file').inputValue(),'');
  assert.equal(await adminPage.locator('#draft-grid').getByText('Rakendamata import').count(),0);
  assert.equal(publication.data.lokLessons.find(l=>l.day===1&&l.period===1).subject,'Muudetud LÕK-tund');
  assert.match(publication.effective_from,/^\d{4}-\d{2}-\d{2}$/);
  assert.equal(publication.data.rooms,undefined);
  assert.equal(publication.data.extraNote,'Kontrollitud märkus');
  await adminPage.close();
  for(const width of [1440,390]){
    const context=await browser.newContext({viewport:{width,height:900}});
    context.setDefaultTimeout(20000);
    context.on('dialog',dialog=>dialog.accept());
    let page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url+'/uuenda.html');
    await page.locator('#pdf-file').setInputFiles({name:'tunniplaan.pdf',mimeType:'application/pdf',buffer:Buffer.from(original.pdfBase64,'base64')});
    await page.locator('#import').click();
    await page.locator('#edit-table td').first().waitFor();
    await page.locator('#review-days').scrollIntoViewIfNeeded();
    await page.screenshot({path:'screenshots/algne-'+width+'.png'});
    await page.goto(url+'/admin/');
    await page.locator('#teachers tr').first().waitFor();
    await page.screenshot({path:'screenshots/opetajad-'+width+'.png'});
    await page.getByRole('link',{name:'Klassid ja rühmad'}).click();
    await page.locator('#classes tr').first().waitFor();
    await page.screenshot({path:'screenshots/klassid-'+width+'.png'});
    await page.locator('#add-group').click();
    await page.getByLabel('Rühm',{exact:true}).fill('Kunstiring');
    await page.getByLabel('Õpetaja / juhendaja',{exact:true}).selectOption('Andres Savi');
    await page.getByRole('checkbox',{name:'Kolmapäev',exact:true}).check();
    await page.getByRole('checkbox',{name:'Neljapäev',exact:true}).check();
    await page.locator('#record-form button[type=submit]').click();
    await page.locator('#groups').getByText('Kunstiring').waitFor();
    assert.match(await page.locator('#groups tr').filter({hasText:'Kunstiring'}).textContent(),/Kolmapäev, Neljapäev/);
    await page.getByRole('link',{name:'Tunniplaan',exact:true}).click();
    await page.locator('#draft-grid tbody tr').first().getByRole('button').first().click();
    await page.locator('#lesson-group').selectOption({label:'Kunstiring'});
    assert.equal(await page.locator('#lesson-subject-choice').inputValue(),'Kunstiring');
    await page.locator('#lesson-teacher-list').getByText('Andres Savi').waitFor();
    await page.locator('#lesson-cancel').click();
    await page.locator('#draft-grid table').waitFor();
    assert.equal(await page.locator('#draft-grid thead th').count(),10);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Haldusvaade ületab ekraani laiust');
    await page.locator('#review-days').scrollIntoViewIfNeeded();
    await page.screenshot({path:'screenshots/haldus-'+width+'.png'});
    await page.getByRole('button',{name:'Teisipäev',exact:true}).click();
    await page.locator('#filter-class').selectOption('1');
    assert.equal(await page.locator('#draft-grid thead th').count(),2);
    await page.locator('#grid-teacher').selectOption('Andres Savi');
    assert.ok(await page.locator('#draft-grid button').count()<8);
    const filteredRows=await page.locator('#lesson-list .name').allTextContents();
    const selectedDay=Number(await page.locator('#filter-day').inputValue());
    assert.equal(filteredRows.length,seed.lessons.filter(l=>l.class===1&&l.day===selectedDay&&l.teachers.includes('Andres Savi')).length);
    assert.ok(filteredRows.every(row=>row.includes('Andres Savi')));
    await page.locator('#grid-teacher').selectOption('');
    await page.locator('#draft-grid button').first().click();
    await page.locator('#lesson-subject-choice').selectOption({label:'Sisesta uus õppeaine'});
    await page.locator('#lesson-subject').fill('Kontrolltund');
    await page.getByRole('button',{name:'Salvesta tund',exact:true}).click();
    assert.equal(await page.locator('#week-preview').getByText('Kontrolltund').count(),1);
    // Regression: opening a grid editor then editing from the list must return
    // the shared form to its normal location and update the existing lesson.
    await page.locator('#draft-grid button').first().click();
    await page.getByText('Tundide nimekiri',{exact:true}).click();
    await page.locator('#lesson-list').getByRole('button',{name:'Muuda',exact:true}).first().click();
    assert.equal(await page.locator('#draft-grid #lesson-editor').count(),0);
    assert.equal(await page.locator('#lesson-title').textContent(),'Muuda tundi');
    const beforeCount=await page.locator('#lesson-list .line').count();
    await page.locator('#lesson-subject-choice').selectOption({label:'Sisesta uus õppeaine'});
    await page.locator('#lesson-subject').fill('Nimekirjast muudetud tund');
    await page.getByRole('button',{name:'Salvesta tund',exact:true}).click();
    assert.equal(await page.locator('#lesson-list .line').count(),beforeCount);
    assert.equal(await page.locator('#week-preview').getByText('Nimekirjast muudetud tund',{exact:true}).count(),1);
    await page.locator('#filter-class').selectOption('');
    const changed=structuredClone(seed);
    for(const l of changed.lessons)if(l.period===1&&l.class===1)l.subject='Avaldatud tund';
    changed.lokLessons=[{day:3,period:1,subject:'Avaldatud LÕK-tund',note:'Rühmatund',color:'#66FF99'}];
    await page.route('https://vmfenaobchwqmzkvjbaz.supabase.co/rest/v1/**',async route=>{
      const req=new URL(route.request().url());
      assert.equal(req.pathname,'/rest/v1/schedule_publications');
      const date=req.searchParams.get('effective_from').slice(4);
      await route.fulfill({json:date>='2026-12-02'?[{name:'Uus nädal',data:changed,events:[]}]:[]});
    });
    // The previous checks deliberately leave an unsaved draft in memory.
    await page.clock.setFixedTime(new Date('2026-12-01T09:20:00Z'));
    await page.goto(url);
    await page.locator('#date').fill('2026-12-01');
    await page.locator('#date').dispatchEvent('change');
    await page.waitForFunction(()=>document.querySelector('#subtitle').textContent==='2026-12-01');
    const checkClock=async(weekly=false)=>{
      await page.locator('#now-label').waitFor();
      const bounds=await page.evaluate(()=>{
        const label=document.querySelector('#now-label').getBoundingClientRect();
        const header=document.querySelector('#table tr[data-lesson="3"] th');
        const text=document.createRange();text.selectNodeContents(header);
        return {offset:label.left-header.getBoundingClientRect().left,gap:text.getBoundingClientRect().left-label.right};
      });
      assert.ok(Math.abs(bounds.offset)<1 && bounds.gap>0,JSON.stringify(bounds));
      const lineWidth=await page.locator('#now-line').evaluate(line=>line.getBoundingClientRect().width);
      const lessonWidth=await page.locator('#table tr[data-lesson="3"]').evaluate((row,weekly)=>{
        const cells=[...row.querySelectorAll('td')];
        return weekly?cells[1].getBoundingClientRect().width:
          row.getBoundingClientRect().right-cells[0].getBoundingClientRect().left;
      },weekly);
      assert.ok(Math.abs(lineWidth-lessonWidth)<1);
      const lessonText=page.locator('#table .lesson-name').first();
      assert.equal(await lessonText.evaluate(node=>getComputedStyle(node).zIndex),'5');
    };
    await checkClock();
    await page.getByRole('button',{name:'Nädal',exact:true}).click();
    assert.equal(await page.locator('#class').inputValue(),'all');
    await page.getByRole('button',{name:'Päev',exact:true}).click();
    assert.equal(await page.locator('#class').inputValue(),'all');
    await page.route('**/rest/v1/schedule_publications?*',route=>route.fulfill({status:503}));
    await page.locator('#date').fill('2026-12-03');
    const retry=page.getByRole('button',{name:'Proovi uuesti'});
    await retry.waitFor();
    assert.equal(await page.locator('#subtitle').textContent(),'2026-12-01');
    assert.ok(await page.locator('#table tr[data-lesson]').count());
    await page.unroute('**/rest/v1/schedule_publications?*');
    await page.route('**/rest/v1/schedule_publications?*',route=>{
      const date=new URL(route.request().url()).searchParams.get('effective_from').slice(4);
      return route.fulfill({json:date>='2026-12-02'?[{name:'Uus nädal',data:changed,events:[]}]:[]});
    });
    await retry.click();
    await page.waitForFunction(()=>document.querySelector('#subtitle').textContent==='2026-12-03');
    await page.locator('#date').fill('2026-12-01');
    await page.waitForFunction(()=>document.querySelector('#subtitle').textContent==='2026-12-01');
    await page.locator('#table tr[data-lesson="3"]').scrollIntoViewIfNeeded();
    await page.screenshot({path:'screenshots/kell-'+width+'.png'});
    await page.locator('#week').click();
    await page.locator('#class').selectOption('1');
    await checkClock(true);
    const cells=page.locator('#table tr[data-lesson="0"] td');
    assert.doesNotMatch(await cells.nth(1).textContent(),/Avaldatud tund/);
    assert.match(await cells.nth(2).textContent(),/Avaldatud tund/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Avalik vaade ületab ekraani laiust');
    await page.screenshot({path:'screenshots/avalik-'+width+'.png'});
    await page.locator('#class').selectOption('lok-5');
    assert.match(await cells.nth(1).textContent(),/Kunst.*Klassiga/);
    assert.match(await cells.nth(2).textContent(),/Avaldatud LÕK-tund.*Rühmatund/);
    assert.equal(await cells.nth(3).textContent(),'');
    await page.goto(url+'/?plaan=lok');
    await page.waitForFunction(()=>document.querySelector('#class').value==='lok-5');
    assert.equal(await page.locator('#week').getAttribute('aria-pressed'),'true');
    await page.screenshot({path:'screenshots/lok-'+width+'.png'});
    assert.deepEqual(errors,[]);
    await context.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
