// Profile/menu regression against a running preview; all API calls are mocked.
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { chromium } = createRequire(resolve(__dirname, '../../reffer-me/package.json'))('playwright');
const base = (process.env.MOBILE_TEST_URL || 'http://localhost:8081').replace(/\/$/, '');
(async () => {
 const browser = await chromium.launch({channel:'chrome',args:['--no-sandbox']});
 try {
  for (const role of ['FREELANCER','CUSTOMER']) {
   const context = await browser.newContext({viewport:{width:402,height:874},reducedMotion:'reduce'});
   const page = await context.newPage(); page.setDefaultTimeout(20000);
   const profile = {id:1,role,fullName:'Sara Ali',email:'preview@example.com',mobile:'+971500000000',approvalStatus:'APPROVED',city:'Dubai',companyName:'Demo business',emailNotifications:true};
   const writes=[]; let logoutCount=0; let signedOut=false;
   await page.route('**/api/v1/**', async route => {
    const req=route.request(), path=new URL(req.url()).pathname;
    if (/\/auth\/refresh$/.test(path)) return signedOut ? route.fulfill({status:401,json:{error:{message:'Not signed in'}}}) : route.fulfill({json:{data:{accessToken:'preview-token',expiresIn:3600,profile}}});
    if (path.endsWith('/auth/logout')) {
     logoutCount++;
     if(logoutCount===1) return route.fulfill({status:503,json:{error:{code:'SERVICE_UNAVAILABLE',message:'Sign out is temporarily unavailable. Please try again.'}}});
     signedOut=true; return route.fulfill({status:204});
    }
    if (path.endsWith('/me/profile')) {
     if(req.method()==='PATCH'){const body=req.postDataJSON();writes.push(body);Object.assign(profile,body);}
     return route.fulfill({json:{data:profile}});
    }
    return route.fulfill({json:{data:[]}});
   });
   const profileUrl=`${base}/${role.toLowerCase()}/profile`;
   await page.goto(profileUrl,{waitUntil:'domcontentloaded',timeout:90000});
   const save=page.getByRole('button',{name:'Save changes',exact:true});
   const trigger=page.getByRole('button',{name:'Open profile menu',exact:true});
   const menu=page.getByRole('menu',{name:'Account menu',exact:true});
   await page.getByRole('textbox',{name:'Mobile number',exact:true}).waitFor();
   assert.equal(await save.isDisabled(),true);
   for (const width of [402,320]) {
    await page.setViewportSize({width,height:874});
    const scroll=page.getByTestId('workspace-content-scroll');
    const footer=page.getByTestId('workspace-fixed-actions');
    await scroll.evaluate(el=>{el.scrollTop=el.scrollHeight;});
    const [viewportBounds,footerBounds]=await Promise.all([scroll.boundingBox(),footer.boundingBox()]);
    assert(viewportBounds.y+viewportBounds.height<=footerBounds.y+1,'Scrollable content must stop above fixed actions');
    const paint=await save.evaluate(el=>({opacity:getComputedStyle(el).opacity,background:getComputedStyle(el).backgroundColor}));
    assert.equal(paint.opacity,'1','Disabled action must stay opaque');
    assert.equal(paint.background,'rgb(229, 233, 224)','Disabled action must have a solid fill');
    await page.screenshot({path:`/tmp/reffer-profile-footer-${role.toLowerCase()}-${width}.png`});
   }
   await page.setViewportSize({width:402,height:874});

   assert.equal(await page.getByRole('button',{name:'Sign out',exact:true}).count(),0);
   await trigger.click(); await menu.waitFor();
   assert.equal(await trigger.getAttribute('aria-expanded'),'true');
   await page.getByRole('menuitem',{name:'My Profile',exact:true}).waitFor();
   await page.getByRole('menuitem',{name:'Sign Out',exact:true}).waitFor();
   await page.screenshot({path:`/tmp/reffer-profile-menu-${role.toLowerCase()}.png`});
   const [anchor,dropdown]=await Promise.all([trigger.boundingBox(),menu.boundingBox()]);
   assert.ok(dropdown.y>=anchor.y+anchor.height+7,'Menu must open beneath its profile icon');
   await page.getByRole('button',{name:'Close profile menu',exact:true}).click();
   await menu.waitFor({state:'hidden'});
   await trigger.click(); await menu.waitFor(); await page.keyboard.press('Escape');
   await menu.waitFor({state:'hidden'});
   await trigger.click(); await menu.waitFor();
   await page.getByRole('menuitem',{name:'My Profile',exact:true}).click();
   await page.waitForURL(profileUrl); await menu.waitFor({state:'hidden'});
   await page.getByRole('textbox',{name:'Full name',exact:true}).fill('Sara Updated');
   await page.getByRole('textbox',{name:'Mobile number',exact:true}).fill('501234567');
   await save.click();
   await page.getByRole('heading',{name:'Profile saved',exact:true}).waitFor();
   assert.equal(writes.length,1); assert.equal(writes[0].mobile,'+971501234567');
   await page.getByRole('button',{name:role==='CUSTOMER'?'Back to profile':'Done',exact:true}).click();
   assert.equal(await save.isDisabled(),true);
   await page.getByRole('textbox',{name:'Mobile number',exact:true}).fill('1');
   await save.click();
   await page.getByText('Enter a valid mobile number including the country code.',{exact:true}).waitFor();
   assert.equal(writes.length,1);
   await page.setViewportSize({width:320,height:740});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await trigger.click(); await menu.waitFor();
   const narrow=await menu.boundingBox();
   assert.ok(narrow.x>=19 && narrow.x+narrow.width<=301,'Menu must stay inside narrow-screen gutters');
   await page.getByRole('menuitem',{name:'Sign Out',exact:true}).click();
   await page.getByText('Sign out is temporarily unavailable. Please try again.',{exact:true}).waitFor();
   assert.equal(logoutCount,1); assert.equal(page.url(),profileUrl);
   const logoutDestinations=[];page.on('framenavigated',frame=>{if(frame===page.mainFrame())logoutDestinations.push(new URL(frame.url()).pathname);});
   await page.getByRole('menuitem',{name:'Sign Out',exact:true}).click();
   await page.waitForURL(url=>url.pathname==='/auth/sign-in'&&url.searchParams.get('accountRole')===role.toLowerCase()); assert.equal(logoutCount,2);
   await page.getByText(`Sign in to your ${role.toLowerCase()} account.`,{exact:true}).waitFor();
   assert.equal(await page.getByRole('heading',{name:'Welcome to Reffer Me',exact:true}).count(),0);
   assert.equal(logoutDestinations.includes('/'),false,'Sign out must not pass through Welcome');
   await page.goto(profileUrl,{waitUntil:'domcontentloaded'});
   await page.waitForURL(url=>url.pathname==='/auth/sign-in'&&url.searchParams.get('accountRole')===role.toLowerCase());
   await page.getByText(`Sign in to your ${role.toLowerCase()} account.`,{exact:true}).waitFor();
   console.log(`PASS ${role}: anchored menu, outside/Escape dismissal, My Profile, phone save/validation, 320px layout and logout failure/retry.`);
   await context.close();
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
