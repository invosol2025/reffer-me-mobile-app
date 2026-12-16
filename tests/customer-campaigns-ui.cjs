// Isolated fixtures: no requests reach a backend and no real campaign is changed.
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.MOBILE_TEST_URL || 'http://localhost:8081';
const output = process.env.MOBILE_TEST_OUTPUT || '/tmp/reffer-customer-campaigns';
const campaign = { id: 1, name: 'Workplace design referrals', companyName: 'Studio Forma', category: 'interiors', region: 'Dubai', countryCodes: ['AE'], productLine: 'Workplace design & fit-out services', productBrief: 'Introduce businesses planning a new office, an office fit-out or a workplace redesign in Dubai.', qualificationCriteria: 'New business contacts, shared with permission. The reward is due when the deal closes.', startsAt: '2026-12-03', closesAt: '2026-12-31', lifecycle: 'ACTIVE', isFeatured: true, version: 1, rewardKind: 'FIXED', fixedAmount: '450', currency: 'AED', monthlyQualifiedLeadTarget: 20, leadCount: 12, wonCount: 3, guides: [], capabilities: { changeStatus: true, delete: true } };
const initial = [campaign, { ...campaign, id: 2, name: 'Business launch referrals', category: 'business-services', isFeatured: false, closesAt: '2027-01-20', leadCount: 8, wonCount: 2, monthlyQualifiedLeadTarget: 15, fixedAmount: '300' }, { ...campaign, id: 3, name: 'Premium apartment introductions', category: 'real-estate', lifecycle: 'DRAFT', isFeatured: false, leadCount: 0, wonCount: 0, fixedAmount: null }];
const profile = { id: 2, role: 'CUSTOMER', fullName: 'Sarah Ali', email: 'test@example.com', approvalStatus: 'APPROVED', companyName: 'Studio Forma' };
async function main() {
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(20000); page.setDefaultNavigationTimeout(90000);
  const errors = []; const writes = [];
  let longLeadList = false; let rows = structuredClone(initial); let failedMutation = false; let failedList = false;
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/api/v1/**', async route => {
    const req = route.request(); const path = new URL(req.url()).pathname.replace('/api/v1', ''); const method = req.method();
    if (method !== 'GET' && path !== '/auth/refresh') writes.push({ path, method, body: req.postDataJSON() });
    if ((failedMutation && method !== 'GET' && path !== '/auth/refresh') || (failedList && path === '/customer/campaigns')) return route.fulfill({ status: 503, json: { error: { message: 'Campaigns temporarily unavailable.' } } });
    let data;
    if (path === '/auth/refresh') data = { accessToken: 'fixture', expiresIn: 3600, profile };
    else if (path === '/me/profile') data = profile;
    else if (path === '/customer/campaigns') data = rows;
    else if (path.endsWith('/status')) { const c = rows.find(c => c.id === Number(path.split('/').at(-2))); Object.assign(c, req.postDataJSON()); c.version++; data = c; }
    else if (/\/campaigns\/\d+\/leads$/.test(path)) data = [{ id: 1, fullName: 'Amina Khan', email: 'amina@example.com', phone: '+971500000000', campaignId: 1, campaignName: campaign.name, stage: 'SUBMITTED', createdAt: '2026-12-14', version: 1 }, { id: 2, fullName: 'Omar Malik', email: 'omar@example.com', campaignId: 1, campaignName: campaign.name, stage: 'IN_PROCESS', createdAt: '2026-12-13', version: 1 }];
    else if (/\/campaigns\/\d+$/.test(path)) { const id = Number(path.split('/').pop()); data = rows.find(c => c.id === id); if (method === 'DELETE') { rows = rows.filter(c => c.id !== id); data = {}; } }
    else if (path === '/reference-data') data = { categories: [], currencies: ['AED'] };
    else if (path === '/customer/standard-plan') data = { amount: '0', currency: 'AED', version: 1 };
    else if (path === '/customer/featured-plan') data = { monthlyAmount: '100', currency: 'AED', version: 1 };
    else return route.fulfill({ status: 404, json: { error: { message: `Unexpected fixture ${path}` } } });
    if (longLeadList && path.endsWith('/leads')) data.push(...Array.from({ length: 12 }, (_, i) => ({ ...data[0], id: i + 10, fullName: `Additional introduction ${i}` })));
    await route.fulfill({ json: { data } });
  });
  const button = name => page.getByRole('button', { name, exact: true });
  const tab = name => page.getByRole('tab', { name, exact: true });
  async function capture(name) { await page.waitForTimeout(450); await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: `${output}/${name}.png` }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, name); }
  async function open(path, title) { await page.goto(base + path, { waitUntil: 'domcontentloaded' }); await page.getByRole('heading', { name: title, exact: true }).waitFor(); await page.getByRole('progressbar').waitFor({ state: 'hidden' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(450); }
  try {
    await open('/customer/campaigns/1', 'Campaign details');
    for(const width of [402,320]) {
      await page.setViewportSize({width,height:874});
      await page.getByTestId('workspace-content-scroll').evaluate(el=>{el.scrollTop=el.scrollHeight;});
      const [pause,remove]=await Promise.all([button('Pause campaign').boundingBox(),button('Delete campaign').boundingBox()]);
      assert(Math.abs(pause.y-remove.y)<=1,'Pause and Delete must share a row');
      assert.equal(pause.height,remove.height);
      assert(Math.abs(remove.x-pause.x-pause.width-12)<=1,'Campaign controls need a consistent gap');
      await capture(`campaign-actions-${width}`);
    }
    await page.setViewportSize({width:402,height:874});
    await page.getByTestId('workspace-content-scroll').evaluate(el=>{el.scrollTop=0;});
    await capture('campaign-details-initial');
    const detailsUrl = page.url();
    const detailTabsTop = (await tab('Leads · 12').boundingBox()).y;
    const originalTab = await tab('Leads · 12').elementHandle();
    await tab('Leads · 12').click();
    await page.getByRole('heading', { name: 'Campaign details', exact: true }).waitFor();
    assert.equal(page.url(), detailsUrl, 'Detail tabs must not navigate');
    assert(await originalTab.evaluate(el => el.isConnected), 'Detail tabs must preserve the screen instance');
    assert(Math.abs((await tab('Leads · 12').boundingBox()).y - detailTabsTop) <= 1, 'Detail tab position must remain stable');
    await button('Status: All statuses').click(); await page.getByRole('radio', { name: 'In process', exact: true }).click();
    await button('View Omar Malik').waitFor(); assert.equal(await button('View Amina Khan').count(), 0);
    await capture('campaign-leads-filtered');
    await button('Status: In process').click(); await page.getByRole('radio', { name: 'All statuses', exact: true }).click();
    await capture('campaign-leads'); await tab('Overview').first().click();
    await capture('campaign-details');
    await button('Pause campaign').click(); await capture('pause-dialog');
    await button('Cancel').click(); await page.getByRole('heading', { name: 'Pause this campaign?', exact: true }).waitFor({ state: 'hidden' }); assert.equal(writes.length, 0);
    await button('Pause campaign').click(); failedMutation = true;
    await button('Pause campaign').last().click(); await page.getByRole('alert').filter({ hasText: 'Campaigns temporarily unavailable.' }).waitFor();
    failedMutation = false; await button('Pause campaign').last().click(); await button('Activate campaign').waitFor();
    await page.getByText('ACTIVE · FEATURED · STUDIO FORMA', { exact: true }).waitFor({ state: 'hidden' }); await page.getByText('PAUSED · STUDIO FORMA', { exact: true }).evaluate(el => el.scrollIntoView({ block: 'start' }));
    await capture('campaign-paused');
    await button('Activate campaign').click(); await button('Pause campaign').first().waitFor();
    await button('Delete campaign').click(); await capture('delete-dialog'); await button('Cancel').click();
    await open('/customer/campaigns', 'Your campaigns'); await button(`View ${campaign.name}`).waitFor(); await capture('campaigns-all');
    // The complete card must navigate, including its status row above the title.
    await button(`View ${campaign.name}`).getByText('ACTIVE · FEATURED', { exact: true }).click();
    await page.getByRole('heading', { name: 'Campaign details', exact: true }).waitFor();
    await open('/customer/campaigns', 'Your campaigns');
    const listUrl = page.url();
    const tabsTop = Math.round((await tab('All · 3').boundingBox()).y);
    await tab('Active · 2').click();
    assert.equal(page.url(), listUrl, 'List tabs must not navigate');
    assert(Math.abs(Math.round((await tab('Active · 2').boundingBox()).y) - tabsTop) <= 1, 'Active tab moved when metrics disappeared');
    await page.getByText('Active campaigns', { exact: true }).waitFor();
    assert.equal(await button('View Premium apartment introductions').count(), 0); await capture('campaigns-active');
    await tab('Draft · 1').click();
    assert.equal(page.url(), listUrl, 'Draft tab must filter the same page');
    assert(Math.abs(Math.round((await tab('Draft · 1').boundingBox()).y) - tabsTop) <= 1, 'Draft tab moved when metrics disappeared');
    await page.getByText('Leads introduced', { exact: true }).waitFor();
    await page.getByText('Your draft is private until you complete checkout and publish.', { exact: true }).waitFor(); await capture('campaigns-drafts');
    await button('View Premium apartment introductions').click(); await page.waitForURL('**/customer/campaigns/new?draft=3');
    await open('/customer/campaigns/1', 'Campaign details'); await button('Delete campaign').click(); await button('Delete campaign').last().click(); await page.waitForURL('**/customer/campaigns');
    assert(writes.some(w => w.method === 'DELETE' && w.path === '/customer/campaigns/1' && w.body.version === 3));
    // Long lead lists must preserve the campaign shell and tab controls.
    longLeadList = true; rows = structuredClone(initial);
    await open('/customer/campaigns/1', 'Campaign details');
    await tab('Leads · 12').click(); await button('View Amina Khan').waitFor();
    const stableTab = await tab('Leads · 12').elementHandle();
    await tab('Overview').first().click();
    await page.getByRole('heading', { name: 'Product Details', exact: true }).scrollIntoViewIfNeeded();
    await tab('Leads · 12').click(); await button('View Amina Khan').waitFor();
    assert(await stableTab.evaluate(el => el.isConnected), 'Long content must not remount the screen');
    assert.equal(await page.getByRole('heading', { name: 'Campaign leads', exact: true }).count(), 0);
    longLeadList = false;
    rows[0].capabilities = { changeStatus: false, delete: false };
    await open('/customer/campaigns/1', 'Campaign details');
    assert.equal(await button('Pause campaign').count(), 0); assert.equal(await button('Delete campaign').count(), 0);
    rows[0].lifecycle = 'CLOSED'; rows[0].capabilities = { changeStatus: true, delete: true };
    await open('/customer/campaigns/1', 'Campaign details');
    await page.getByText('Closed — new introductions are stopped.', { exact: true }).waitFor();
    assert.equal(await button('Activate campaign').count(), 0); assert.equal(await button('Pause campaign').count(), 0);
    rows = []; await open('/customer/campaigns', 'Your campaigns'); await page.getByText('Your first campaign starts here', { exact: true }).waitFor(); await button('Create your first campaign').waitFor(); await capture('campaigns-empty');
    failedList = true; await open('/customer/campaigns', 'Your campaigns'); await page.getByRole('alert').filter({ hasText: 'Campaigns temporarily unavailable.' }).waitFor(); assert.equal(await page.getByText('Your first campaign starts here', { exact: true }).count(), 0);
    failedList = false; await button('Reload').click(); await button('Create your first campaign').waitFor();
    await page.setViewportSize({ width: 320, height: 700 }); rows = structuredClone(initial); await open('/customer/campaigns', 'Your campaigns'); await capture('campaigns-320');
    await open('/customer/campaigns/1', 'Campaign details'); await capture('campaign-details-320');
    const narrowTabsTop = (await tab('Leads · 12').boundingBox()).y;
    await tab('Leads · 12').click(); await button('View Amina Khan').waitFor();
    assert(Math.abs((await tab('Leads · 12').boundingBox()).y - narrowTabsTop) <= 1, 'Narrow detail tabs must stay stationary');
    await capture('campaign-leads-320');
    assert.deepEqual(errors, []); console.log(`PASS customer campaigns: filters, whole-card navigation, drafts, lead status, pause/reactivate, cancellation, failed mutations/retry, deletion, empty state, errors and mobile overflow. Screenshots: ${output}`);
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
