const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const load = require('./load-typescript.cjs');
const { translate, formatLocale } = load(resolve(__dirname, '../src/i18n/messages.ts'));
const { calendarKey } = load(resolve(__dirname, '../src/features/workspace/calendar.ts'));
(async () => {
 const browser = await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
 try {
  for(const locale of ['ar','hi','ur']) {
   const page=await browser.newPage({viewport:{width:320,height:874},reducedMotion:'reduce'});
   const errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));
   const profile={id:2,role:'CUSTOMER',fullName:'Technology',mobile:'+971500000002',email:'fixture@example.com',approvalStatus:'APPROVED',preferredLocale:locale};
   const lead={id:1,fullName:'Unchanged Name',phone:'+971500000001',campaignId:1,campaignName:'Unchanged Campaign',stage:'SUBMITTED',createdAt:'2026-12-15',version:1,capabilities:{followUp:true,changeStage:true}};
   await page.route('**/api/v1/**',async route=>{
    const req=route.request(),p=new URL(req.url()).pathname.replace('/api/v1','');let data;
    if(p==='/auth/refresh')data={accessToken:'fixture',expiresIn:3600,profile};
    else if(p==='/me/profile')data=profile;
    else if(p==='/customer/leads/1')data=lead;
    else if(p==='/leads/1/activities')data=[];
    else if(p==='/leads/1/follow-ups'){writes.push(req.postDataJSON());data={id:1};}
    else return route.fulfill({status:404,json:{error:{message:'Unexpected fixture route'}}});
    return route.fulfill({json:{data}});
   });
   const t=s=>translate(locale,s);
   await page.goto((process.env.MOBILE_TEST_URL || 'http://127.0.0.1:8081') + '/customer/leads/1');
   await page.getByLabel('Starting Reffer Me',{exact:true}).waitFor({state:'hidden'});
   await page.getByRole('button',{name:t('Log follow-up'),exact:true}).click();
   const notes=page.getByRole('textbox',{name:t('Follow-up notes *'),exact:true});await notes.fill('Keep this note unchanged');
   await page.getByRole('button',{name:new RegExp('^'+t('Follow-up date (optional)').replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))}).click();
   const panel=page.getByTestId('branded-calendar');await panel.waitFor();
   const today=new Date();const key=calendarKey(today);const label=today.toLocaleDateString(formatLocale(locale),{weekday:'long',day:'numeric',month:'long',year:'numeric'});
   await panel.getByRole('button',{name:label,exact:true}).click();
   assert.equal(await panel.evaluate(el=>el.closest('[lang]')?.getAttribute('lang')),locale);
   assert.equal(await panel.evaluate(el=>el.closest('[dir]')?.getAttribute('dir')),locale==='hi'?'ltr':'rtl');
   await panel.evaluate(async el=>{const animations=[];for(let n=el;n;n=n.parentElement)animations.push(...n.getAnimations());await Promise.all(animations.map(a=>a.finished));});
   await page.screenshot({path:'/tmp/reffer-merge-calendar-'+locale+'.png'});
   assert.equal(await page.locator('input[type=time],input[type=datetime-local]').count(),0);
   await panel.getByRole('button',{name:t('Select date'),exact:true}).click();
   assert.equal(await notes.inputValue(),'Keep this note unchanged');
   await page.getByRole('button',{name:t('Save follow-up'),exact:true}).click();
   await page.getByRole('heading',{name:t('Follow-up saved'),exact:true}).waitFor();
   assert.equal(writes.length,1);assert.equal(writes[0].followUpAt,key);assert.equal(writes[0].note,'Keep this note unchanged');assert.deepEqual(errors,[]);
   await page.close();console.log('PASS branded date-only calendar, RTL and preserved note/payload: '+locale);
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
