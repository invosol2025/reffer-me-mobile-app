const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.MOBILE_TEST_URL || 'http://localhost:8081';
const profile = { id: 2, role: 'CUSTOMER', fullName: 'Nadia Hassan', email: 'seed.customer@example.com', companyName: 'Nova Group', approvalStatus: 'APPROVED' };
const campaign = { id: 1, name: 'Business referrals', companyName: 'Nova Group', category: 'business-services', region: 'Dubai', countryCodes: ['AE'], productLine: 'Business setup', productBrief: 'Introduce a founder.', lifecycle: 'ACTIVE', version: 1, rewardKind: 'FIXED', fixedAmount: '750', currency: 'AED', leadCount: 4, wonCount: 1, monthlyQualifiedLeadTarget: 8, guides: [] };
const leads = [
  { id: 1, fullName: 'Aisha Rahman', email: 'aisha@example.com', phone: '+97150000101', campaignId: 1, campaignName: campaign.name, stage: 'NEW', createdAt: '2026-12-10', version: 1, capabilities: { changeStage: true, followUp: true } },
  { id: 2, fullName: 'Daniel Reed', phone: '+97150000102', campaignId: 1, campaignName: campaign.name, stage: 'QUALIFIED', createdAt: '2026-12-10', version: 1 },
  { id: 3, fullName: 'Luca Moretti', phone: '+97150000103', campaignId: 1, campaignName: campaign.name, stage: 'PROPOSITION', createdAt: '2026-12-10', version: 1 },
  { id: 4, fullName: 'Zain Khalid', phone: '+97150000104', campaignId: 1, campaignName: campaign.name, stage: 'WON', createdAt: '2026-12-10', wonAt: '2026-12-14', version: 1, reward: { id: 11, version: 1, status: 'APPROVED', amount: '750', currency: 'AED' } },
  { id: 5, fullName: 'Maya Stone', phone: '+97150000105', campaignId: 1, campaignName: campaign.name, stage: 'WON', createdAt: '2026-12-10', wonAt: '2026-12-14', version: 1, reward: null },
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
      else if (path === '/customer/leads/1/stage') {
        const body = request.postDataJSON();
        if (body.stage !== 'QUALIFIED') return route.fulfill({ status: 400, json: { error: { message: 'Invalid stage' } } });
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
        assert.equal(request.postDataJSON().version, 1);
        leads[4].reward = { ...leads[4].reward, version: 2, status: 'APPROVED' };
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
    await page.getByRole('button', { name: 'Mark verified' }).click();
    await page.getByText('Verified', { exact: true }).first().waitFor();
    assert.equal(writes.at(-1)?.path, '/customer/leads/1/stage');
    assert.equal(writes.at(-1)?.body.stage, 'QUALIFIED');
    await open('/customer/leads/4', 'Lead details');
    await page.getByRole('button', { name: 'View reward statement' }).click();
    await page.waitForURL('**/customer/rewards/11');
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
    await open('/customer/notifications', 'Notifications');
    await page.getByText('No updates yet.').waitFor();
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
