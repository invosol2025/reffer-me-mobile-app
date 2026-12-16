const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.MOBILE_TEST_URL || 'http://localhost:8081';
const profile = { id: 2, role: 'CUSTOMER', fullName: 'Nadia Hassan', email: 'seed.customer@example.com', companyName: 'Nova Group', approvalStatus: 'APPROVED' };
const campaign = { id: 1, name: 'Business referrals', companyName: 'Nova Group', category: 'business-services', region: 'Dubai', countryCodes: ['AE'], productLine: 'Business setup', productBrief: 'Introduce a founder.', lifecycle: 'ACTIVE', version: 1, rewardKind: 'FIXED', fixedAmount: '750', currency: 'AED', leadCount: 4, wonCount: 1, monthlyQualifiedLeadTarget: 8, guides: [] };
const leads = [
  { id: 1, fullName: 'Aisha Rahman', email: 'aisha@example.com', phone: '+97150000101', campaignId: 1, campaignName: campaign.name, stage: 'SUBMITTED', createdAt: '2026-12-10', version: 1, capabilities: { changeStage: true, followUp: true } },
  { id: 2, fullName: 'Daniel Reed', phone: '+97150000102', campaignId: 1, campaignName: campaign.name, stage: 'VERIFIED', createdAt: '2026-12-10', version: 1 },
  { id: 3, fullName: 'Luca Moretti', phone: '+97150000103', campaignId: 1, campaignName: campaign.name, stage: 'IN_PROCESS', createdAt: '2026-12-10', version: 1 },
  { id: 4, capabilities: { followUp: true }, fullName: 'Zain Khalid', phone: '+97150000104', campaignId: 1, campaignName: campaign.name, stage: 'CLOSED', createdAt: '2026-12-10', wonAt: '2026-12-14', version: 1, reward: { id: 11, version: 1, status: 'APPROVED', amount: '750', currency: 'AED' } },
  { id: 5, fullName: 'Maya Stone', phone: '+97150000105', campaignId: 1, campaignName: campaign.name, stage: 'CLOSED', createdAt: '2026-12-10', wonAt: '2026-12-14', version: 1, reward: null },
];
async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 402, height: 874 }, reducedMotion: 'reduce' });
    const writes = []; const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/api/v1/**', async route => {
      const request = route.request();
      const path = new URL(request.url()).pathname.replace('/api/v1', '');
      if (request.method() !== 'GET' && path !== '/auth/refresh') writes.push({ path, method: request.method(), body: request.postDataJSON() });
      let data;
      if (path === '/auth/refresh') data = { accessToken: 'fixture', expiresIn: 3600, profile };
      else if (path === '/me/profile') data = profile;
      else if (path === '/customer/leads') data = leads;
      else if (path === '/customer/leads/1') data = leads[0];
      else if (path === '/customer/leads/4') data = leads[3];
      else if (path === '/customer/leads/5') data = leads[4];
      else if (path === '/leads/1/activities' || path === '/leads/4/activities' || path === '/leads/5/activities') data = [];
      else if (path === '/leads/1/follow-ups') data = { id: 1 };
      else if (path === '/customer/leads/1/stage') {
        const body = request.postDataJSON();
        if (body.stage !== 'VERIFIED') return route.fulfill({ status: 400, json: { error: { message: 'Invalid stage' } } });
        leads[0] = { ...leads[0], stage: body.stage, version: 2 }; data = leads[0];
      }
      else if (path === '/customer/leads/5/rewards') {
        const body = request.postDataJSON();
        assert.equal(body.outcomeReference, 'DEAL-5');
        assert.equal(body.outcomeDescription, 'Contract signed');
        leads[4].reward = { id: 12, version: 1, status: 'PENDING_APPROVAL', amount: '750', currency: 'AED' };
        data = leads[4].reward;
      }
      else if (path === '/customer/rewards/12/approve') {
        assert.deepEqual(request.postDataJSON(), { version: 1, eligibilityConfirmed: true });
        leads[4].reward = { ...leads[4].reward, version: 2, status: 'APPROVED' }; leads[4].stage = 'LEAD_COMMISSION_ADDED_IN_WALLET';
        data = leads[4].reward;
      }
      else if (path === '/customer/campaigns') data = [campaign];
      else if (path === '/notifications') data = [];
      else if (path === '/reference-data') data = { categories: [{ code: 'business-services', label: 'Business Services' }], currencies: ['AED'] };
      else if (path === '/customer/standard-plan') data = { amount: '0', currency: 'AED', version: 1 };
      else if (path === '/customer/featured-plan') data = { monthlyAmount: '0', currency: 'AED', version: 1 };
      else if (path === '/rewards/11/statement') data = { id: 11, status: 'APPROVED', amount: '750', currency: 'AED', campaignName: campaign.name, statementReference: 'R-11', events: [] };
      else return route.fulfill({ status: 404, json: { error: { message: `Unexpected ${path}` } } });
      return route.fulfill({ json: { data } });
    });
    async function open(path, title) {
      await page.goto(base + path);
      await page.getByRole('heading', { name: title, exact: true }).waitFor();
      await page.waitForTimeout(250);
    }
    await open('/customer/leads', 'Lead pipeline');
    await page.getByText('03', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: 'All statuses' }).click();
    await page.getByRole('radio', { name: 'Submitted' }).click();
    await page.getByRole('button', { name: /Aisha Rahman/ }).waitFor();
    assert.equal(await page.getByRole('button', { name: /Zain Khalid/ }).count(), 0);
    await open('/customer/leads/1', 'Lead details');
    const fixedFollowUp=page.getByTestId('workspace-fixed-actions').getByRole('button',{name:'Log follow-up',exact:true});
    const followUpTop=(await fixedFollowUp.boundingBox()).y;
    const stageAction=page.getByTestId('lead-actions-row').getByRole('button',{name:'Mark verified',exact:true});
    assert(Math.abs((await stageAction.boundingBox()).y-followUpTop)<=1,'Follow-up and main action must share a row');
    await page.getByTestId('workspace-content-scroll').evaluate(el=>{el.scrollTop=el.scrollHeight;});
    assert.equal((await fixedFollowUp.boundingBox()).y,followUpTop,'Follow-up must stay fixed when content scrolls');
    await fixedFollowUp.click();
    const notes=page.getByRole('textbox',{name:'Follow-up notes *',exact:true});
    const followDate=page.getByRole('button',{name:/^Follow-up date \(optional\):/});
    for(const width of [402,320]) {
      await page.setViewportSize({width,height:874});
      const sizes=await notes.evaluate(el=>({height:Math.round(el.getBoundingClientRect().height),font:getComputedStyle(el).fontSize}));
      assert.equal(sizes.height,88);assert.equal(sizes.font,'15px');
      assert.equal(Math.round((await followDate.boundingBox()).height),48);
      await followDate.click();
      const calendar=page.getByTestId('branded-calendar');
      await calendar.waitFor();
      await calendar.evaluate(async el => { const animations = []; for (let node = el; node; node = node.parentElement) animations.push(...node.getAnimations()); await Promise.all(animations.map(animation => animation.finished)); });
      for(let n=0;n<36;n++){
        const shown=await calendar.getByTestId('calendar-month').innerText();
        if(shown==='December 2026')break;
        const before=new Date('1 '+shown).getTime()<new Date(2026,11,1).getTime();
        await calendar.getByRole('button',{name:before?'Next month':'Previous month',exact:true}).click();
      }
      const dateLabel=new Date(2026,11,17,12).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
      const day=calendar.getByRole('button',{name:dateLabel,exact:true});
      await day.click();
      assert.equal(await calendar.getByTestId('calendar-header').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(22, 76, 61)');
      assert.equal(await day.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(216, 243, 106)');
      assert.equal(await page.locator('input[type="time"],input[type="datetime-local"]').count(),0);
      await page.screenshot({path:`/tmp/reffer-branded-calendar-${width}.png`});
      await calendar.getByRole('button',{name:'Select date',exact:true}).click();
      await page.getByRole('button',{name:'Follow-up date (optional): 17 Dec 2026',exact:true}).waitFor();
      const [save,cancel]=await Promise.all([page.getByRole('button',{name:'Save follow-up',exact:true}).boundingBox(),page.getByRole('dialog').getByRole('button',{name:'Cancel',exact:true}).boundingBox()]);
      assert(Math.abs(save.y-cancel.y)<=1,'Follow-up Save and Cancel must share one row');
      assert.equal(save.height,cancel.height);
      assert.equal(await page.getByRole('button',{name:'Save follow-up',exact:true}).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(216, 243, 106)');
      await followDate.click();
      await page.getByTestId('branded-calendar').getByRole('button',{name:'Cancel date selection',exact:true}).click();
      await page.getByRole('dialog').getByRole('heading',{name:'Log follow-up',exact:true}).waitFor();
      await page.screenshot({path:`/tmp/reffer-compact-follow-up-${width}.png`});
    }
    await page.getByRole('button',{name:'Save follow-up',exact:true}).click();
    await page.getByRole('dialog').getByText('Enter follow-up notes.',{exact:true}).waitFor();
    assert.equal(await page.getByText('Enter follow-up notes.',{exact:true}).count(),1,'Follow-up validation must appear only in its popup');
    assert.equal(writes.length,0,'Invalid follow-up must not send a request');
    await notes.fill('Discussed the brief; call tomorrow.');
    await page.getByRole('button',{name:'Save follow-up',exact:true}).click();
    await page.getByRole('heading',{name:'Follow-up saved',exact:true}).waitFor();
    assert.equal(writes.at(-1).path,'/leads/1/follow-ups');
    assert.equal(writes.at(-1).body.followUpAt,'2026-12-17');
    await page.getByRole('button',{name:'Back to lead',exact:true}).click();
    writes.length=0;
    await page.setViewportSize({width:402,height:874});
    await page.getByRole('button', { name: 'Mark verified' }).click();
    await page.getByText('Verified', { exact: true }).first().waitFor();
    assert.equal(writes.at(-1)?.path, '/customer/leads/1/stage');
    assert.equal(writes.at(-1)?.body.stage, 'VERIFIED');
    await open('/customer/leads/4', 'Lead details');
    for (const width of [402,320]) {
      await page.setViewportSize({width,height:874});
      const statementAction=page.getByRole('button',{name:'View reward statement',exact:true});
      const statementBounds=await statementAction.boundingBox();
      assert.equal(await page.getByTestId('workspace-fixed-actions').getByRole('button',{name:'View campaign',exact:true}).count(),0,'Campaign link must not occupy a footer button');
      assert.equal(await page.getByTestId('workspace-banner').getByRole('button',{name:'View campaign',exact:true}).count(),1);
      const follow=page.getByTestId('lead-actions-row').getByRole('button',{name:'Log follow-up',exact:true});
      const followBounds=await follow.boundingBox();
      assert(Math.abs(statementBounds.y-followBounds.y)<=1,'Reward statement and follow-up must share one row');
      assert.equal(statementBounds.height,followBounds.height);
      assert((await follow.getByText('Log follow-up',{exact:true}).boundingBox()).height<=18);
      assert((await page.getByRole('button',{name:'View reward statement',exact:true}).getByText('View statement',{exact:true}).boundingBox()).height<=18);
      const [scroll,footer]=await Promise.all([page.getByTestId('workspace-content-scroll').boundingBox(),page.getByTestId('workspace-fixed-actions').boundingBox()]);
      assert(scroll.y+scroll.height<=footer.y+1,'Lead content must end above both actions');
      await page.screenshot({path:`/tmp/reffer-lead-action-group-${width}.png`});
    }
    await page.getByRole('button', { name: 'View reward statement' }).click();
    await page.waitForURL('**/customer/rewards/11');
    await page.getByRole('heading',{name:'Statement Details',exact:true}).waitFor();
    await page.getByText('R-11',{exact:true}).waitFor();
    await page.getByText('No statement activity yet.',{exact:true}).waitFor();
    await page.screenshot({path:'/tmp/reffer-reward-statement-320.png'});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.setViewportSize({width:402,height:874});
    assert.equal(writes.length, 1, 'viewing a reward must not change the lead');
    await open('/customer/leads/5', 'Lead details');
    await page.getByRole('button', { name: 'Confirm referral reward' }).click();
    await page.getByRole('textbox', { name: 'Outcome reference *' }).fill('DEAL-5');
    await page.getByRole('textbox', { name: 'Outcome description *' }).fill('Contract signed');
    await page.getByRole('button', { name: 'Confirm outcome' }).click();
    await page.getByRole('button', { name: 'Back to lead' }).click();
    await page.getByRole('button', { name: 'Review & approve reward' }).click();
    assert.equal(await page.getByRole('button', { name: 'Yes, approve reward' }).isDisabled(), true);
    await page.getByRole('checkbox', { name: /I confirm that this introduction/ }).click();
    await page.getByRole('button', { name: 'Yes, approve reward' }).click();
    await page.getByRole('button', { name: 'Back to lead' }).click();
    await page.getByRole('button', { name: 'View reward statement' }).waitFor();
    assert.deepEqual(writes.slice(1).map(write => write.path), ['/customer/leads/5/rewards', '/customer/rewards/12/approve']);
    await page.goto(base + '/customer/notifications', { waitUntil: 'domcontentloaded' });
    await page.waitForURL('**/customer/overview', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await open('/customer/campaigns', 'Your campaigns');
    await page.getByText('No closing date').waitFor();
    await open('/customer/campaigns/new', 'Create campaign');
    await page.getByRole('button', { name: 'Continue to goals & rewards' }).click();
    await page.getByText('Enter a campaign name.').waitFor();
    await page.getByText('Choose a category.').waitFor();
    await page.getByText('Choose a closing date.').waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS customer live-contract UI regressions');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
