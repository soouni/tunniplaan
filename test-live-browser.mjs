import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const base='https://soouni.github.io/tunniplaan/test/';
const browser=await chromium.launch();
try {
  for(const width of [1440,390]){
    const context=await browser.newContext({viewport:{width,height:900}});
    await context.route('**/rest/v1/**',route=>['GET','HEAD','OPTIONS'].includes(route.request().method())?route.continue():route.abort());
    await context.route('**/auth/v1/**',route=>route.abort());
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base);
    await page.locator('#table tr[data-lesson]').first().waitFor();
    await page.locator('#week').click();
    await page.locator('#class').selectOption('1');
    assert.ok(await page.locator('#table tr[data-lesson]').count());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.goto(base+'admin/');
    await page.locator('#draft-grid table').waitFor();
    assert.equal(await page.locator('#draft-grid thead th').count(),10);
    await page.getByRole('button',{name:'Teisipäev',exact:true}).click();
    await page.locator('#filter-class').selectOption('1');
    assert.equal(await page.locator('#draft-grid thead th').count(),2);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    await context.close();
  }
} finally {await browser.close();}
