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
  for(const width of [1440,390]){
    const page=await browser.newPage({viewport:{width,height:900}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url+'/uuenda.html');
    await page.locator('#pdf-file').setInputFiles({name:'tunniplaan.pdf',mimeType:'application/pdf',buffer:Buffer.from(original.pdfBase64,'base64')});
    await page.locator('#import').click();
    await page.locator('#edit-table td').first().waitFor();
    await page.locator('#review-days').scrollIntoViewIfNeeded();
    await page.screenshot({path:'screenshots/algne-'+width+'.png'});
    await page.goto(url+'/admin/');
    await page.locator('#draft-grid table').waitFor();
    assert.equal(await page.locator('#draft-grid thead th').count(),10);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Haldusvaade ületab ekraani laiust');
    await page.locator('#review-days').scrollIntoViewIfNeeded();
    await page.screenshot({path:'screenshots/haldus-'+width+'.png'});
    await page.getByRole('button',{name:'Teisipäev',exact:true}).click();
    await page.locator('#filter-class').selectOption('1');
    assert.equal(await page.locator('#draft-grid thead th').count(),2);
    assert.ok(await page.locator('#checked').isDisabled());
    await page.locator('#grid-teacher').selectOption('Andres Savi');
    assert.ok(await page.locator('#draft-grid button').count()<8);
    await page.locator('#grid-teacher').selectOption('');
    await page.locator('#draft-grid button').first().click();
    await page.locator('#lesson-subject').fill('Kontrolltund');
    await page.getByRole('button',{name:'Salvesta tund',exact:true}).click();
    assert.equal(await page.locator('#week-preview').getByText('Kontrolltund').count(),1);
    await page.locator('#filter-class').selectOption('');
    await page.locator('#checked').check();
    assert.match(await page.locator('#review-progress').textContent(),/1 \/ 5/);
    const changed=structuredClone(seed);
    for(const l of changed.lessons)if(l.period===1&&l.class===1)l.subject='Avaldatud tund';
    await page.route('https://vmfenaobchwqmzkvjbaz.supabase.co/rest/v1/**',async route=>{
      const req=new URL(route.request().url());
      assert.equal(req.pathname,'/rest/v1/schedule_publications');
      const date=req.searchParams.get('effective_from').slice(4);
      await route.fulfill({json:date>='2026-12-02'?[{name:'Uus nädal',data:changed,events:[]}]:[]});
    });
    // The previous checks deliberately leave an unsaved draft in memory.
    page.on('dialog',dialog=>dialog.accept());
    await page.goto(url);
    await page.locator('#date').fill('2026-12-01');
    await page.locator('#date').dispatchEvent('change');
    await page.waitForFunction(()=>document.querySelector('#subtitle').textContent==='2026-12-01');
    await page.locator('#week').click();
    await page.locator('#class').selectOption('1');
    const cells=page.locator('#table tr[data-lesson="0"] td');
    assert.doesNotMatch(await cells.nth(1).textContent(),/Avaldatud tund/);
    assert.match(await cells.nth(2).textContent(),/Avaldatud tund/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Avalik vaade ületab ekraani laiust');
    await page.screenshot({path:'screenshots/avalik-'+width+'.png'});
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
