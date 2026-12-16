// Local visual verifier: all API responses are fixtures; no backend state is changed.
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.MOBILE_TEST_URL || 'http://localhost:8081';
const output = process.env.MOBILE_TEST_OUTPUT || '/tmp/reffer-customer-dashboard';
const profile = { id: 2, role: 'CUSTOMER', fullName: 'Sarah Ali', email: 'sarah@example.com', mobile: '+971501234567', companyName: 'Studio Forma', emailNotifications: true, approvalStatus: 'APPROVED' };
const campaign = { id: 1, name: 'Workplace design referrals', companyName: 'Studio Forma', category: 'interiors', region: 'Dubai', countryCodes: ['AE'], productLine: 'Workplace design & fit-out', productBrief: 'Introduce businesses planning an office fit-out or workplace redesign in Dubai.', qualificationCriteria: 'New business contacts, shared with permission.', startsAt: '2026-12-03', closesAt: '2026-12-31', lifecycle: 'ACTIVE', isFeatured: true, version: 1, rewardKind: 'FIXED', fixedAmount: '450', currency: 'AED', monthlyQualifiedLeadTarget: 20, leadCount: 12, wonCount: 3, guides: [] };
const leads = [
  { id: 1, fullName: 'Amina Khan', email: 'amina@example.com', phone: '+971500000000', campaignId: 1, campaignName: campaign.name, freelancerName: 'Muneeb Azhar', companyName: 'Amina Trading', interestedIn: 'Workplace design & fit-out', contactConsent: true, stage: 'SUBMITTED', createdAt: '2026-12-14', version: 1 },
  { id: 2, fullName: 'Omar Malik', email: 'omar@example.com', phone: '+971500000001', campaignId: 1, campaignName: campaign.name, stage: 'IN_PROCESS', createdAt: '2026-12-13', version: 1 },
  { id: 3, fullName: 'Sara Ali', email: 'sara@example.com', phone: '+971500000002', campaignId: 1, campaignName: campaign.name, stage: 'VERIFIED', createdAt: '2026-12-12', version: 1 },
];
const reward = { id: 1, amount: '450', currency: 'AED', status: 'APPROVED', walletCreditedAt: '2026-12-03', statementReference: 'REWARD-2026-0041', campaignName: campaign.name, freelancerName: 'Muneeb Azhar', leadName: 'Amina Khan', events: [{ id: 1, eventType: 'REWARD_APPROVED', note: 'Eligibility confirmed by Studio Forma.', createdAt: '2026-12-03' }] };
async function main() {
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname.replace('/api/v1', '');
    let data;
    if (path === '/auth/refresh') data = { accessToken: 'fixture', expiresIn: 3600, profile };
    else if (path === '/me/profile') data = profile;
    else if (path === '/customer/dashboard') data = { metrics: { activeCampaigns: 2, leadsInPeriod: 20, openLeads: 8, wonInPeriod: 5, wonDealValue: [{ currency: 'AED', currentValue: '125000' }] }, series: Array.from({ length: 28 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`, introduced: [0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1][i], won: 0 })) };
    else if (path === '/customer/campaigns') data = [campaign, { ...campaign, id: 2, name: 'Business launch referrals', isFeatured: false, leadCount: 8, wonCount: 2 }];
    else if (path === '/customer/leads') data = leads;
    else if (path === '/customer/leads/1') data = leads[0];
    else if (path === '/leads/1/activities') data = [];
    else if (path === '/customer/campaign-payments') data = [{ id: 1, campaignId: 1, campaignName: campaign.name, campaignType: 'FEATURED', paymentMethod: 'CARD_DEMO', createdAt: '2026-12-03', campaignClosesAt: '2026-12-31' }];
    else if (path === '/workspace/search') data = { campaigns: [campaign], leads: [], navigation: [], pagination: { campaigns: { hasMore: false }, leads: { hasMore: false } } };
    else if (path === '/notifications/read-all') data = { updated: 2 };
    else if (path === '/notifications') data = [{ id: 1, title: 'A new introduction is waiting', body: 'Amina Khan was referred to Workplace design referrals.', createdAt: '2026-12-14', deepLink: '/customer/leads/1' }, { id: 2, title: 'Your campaign is live', body: 'Freelancers can now introduce contacts to your campaign.', createdAt: '2026-12-14', deepLink: '/customer/campaigns/1' }];
    else if (path === '/rewards/1/statement') data = reward;
    else if (path === '/reference-data') data = { categories: [{ code: 'interiors', label: 'Interiors' }], currencies: ['AED'] };
    else if (path === '/customer/standard-plan') data = { amount: '0', currency: 'AED', version: 1 };
    else if (path === '/customer/featured-plan') data = { monthlyAmount: '0', currency: 'AED', version: 1 };
    else return route.fulfill({ status: 404, json: { error: { message: `Unexpected fixture ${path}` } } });
    return route.fulfill({ json: { data } });
  });
  async function capture(path, name, title) {
    await page.goto(base + path, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: title, exact: true }).waitFor();
    await page.getByLabel('Starting Reffer Me', { exact: true }).waitFor({ state: 'hidden' }).catch(() => {});
    await page.waitForTimeout(500);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${name} overflows`);
    await page.screenshot({ path: `${output}/${name}.png` });
  }
  try {
    await capture('/customer/overview', 'overview', 'Hello, Sarah');
    const firstCampaign = page.getByRole('button', { name: `View ${campaign.name}`, exact: true });
    const campaignBounds = await firstCampaign.boundingBox();
    const navigationBounds = await page.getByRole('tablist', { name: 'customer navigation', exact: true }).boundingBox();
    assert(campaignBounds.y + campaignBounds.height < navigationBounds.y, 'The first campaign should fit above navigation without scrolling');
    assert.equal(await page.getByText('Studio Forma · Customer workspace', { exact: true }).count(), 0);
    assert.equal(await page.getByText('Connections into customers', { exact: true }).count(), 0);
    const monthly = page.getByText('Introduced leads', { exact: true });
    assert.equal(await page.getByRole('button',{name:'View Business launch referrals',exact:true}).count(),1);
    assert.equal(await page.getByText('12 of 20 monthly target',{exact:true}).count(),0,'Overview uses compact campaign previews');
    const bannerBounds = await page.getByTestId('workspace-banner').boundingBox();
    const monthlyBounds = await monthly.boundingBox();
    assert(monthlyBounds.y > bannerBounds.y && monthlyBounds.y + monthlyBounds.height < bannerBounds.y + bannerBounds.height, 'Monthly figures must sit inside the green banner');
    assert(campaignBounds.y > bannerBounds.y + bannerBounds.height, 'Campaigns must follow the monthly banner');
    assert.equal(await page.getByText('This month', { exact: true }).count(), 1, 'Do not repeat the monthly section below campaigns');
    const metricStyle = await monthly.evaluate(el => ({ background: getComputedStyle(el.parentElement).backgroundColor, border: getComputedStyle(el.parentElement).borderWidth }));
    assert.equal(metricStyle.background, 'rgba(0, 0, 0, 0)'); assert.equal(metricStyle.border, '0px');
    await page.getByRole('button',{name:'New campaign',exact:true}).click();await page.waitForURL('**/customer/campaigns/new');
    await capture('/customer/overview','overview','Hello, Sarah');
    const dashboardUrl = page.url();
    const search = page.getByRole('textbox', { name: 'Search campaigns', exact: true });
    await search.fill('business launch');
    assert.equal(page.url(), dashboardUrl, 'Dashboard search must stay on the dashboard');
    await page.getByRole('button', { name: 'View Business launch referrals', exact: true }).waitFor();
    assert.equal(await firstCampaign.count(), 0);
    await search.fill('no-matching-campaign');
    await page.getByText('No matching campaigns.', { exact: true }).waitFor();
    await search.fill('');
    await firstCampaign.waitFor();
    const bannerHeight = await page.getByTestId('workspace-banner').evaluate(el => el.getBoundingClientRect().height);
    assert(bannerHeight <= 205, 'Dashboard monthly banner should stay compact');
    await capture('/customer/overview','overview','Hello, Sarah');
    await page.getByRole('button', { name: 'View all campaigns', exact: true }).click();
    await page.waitForURL('**/customer/campaigns');
    await capture('/customer/overview', 'overview', 'Hello, Sarah');
    const leadsAction = page.getByRole('button', { name: 'View leads · 8', exact: true });
    await leadsAction.scrollIntoViewIfNeeded();
    await leadsAction.click(); await page.waitForURL('**/customer/leads');
    await page.setViewportSize({ width: 320, height: 740 });
    await capture('/customer/overview', 'overview-320', 'Hello, Sarah');
    assert((await firstCampaign.boundingBox()).y < 500, 'Campaigns should remain near the top on a narrow screen');
    await page.setViewportSize({ width: 402, height: 874 });
    let releaseDashboard;
    const dashboardGate = new Promise(resolve => { releaseDashboard = resolve; });
    await page.route('**/api/v1/customer/dashboard', async route => { await dashboardGate; await route.fallback(); });
    try {
      await page.goto(base + '/customer/overview', { waitUntil: 'domcontentloaded' });
      await firstCampaign.waitFor();
      assert.equal(await page.getByText('Introduced leads', { exact: true }).count(), 0, 'Campaigns must not wait for monthly analytics');
    } finally { releaseDashboard(); }
    await page.getByText('Introduced leads', { exact: true }).waitFor();
    await page.unroute('**/api/v1/customer/dashboard');

    await page.getByRole('button', { name: 'Open profile menu' }).click();
    await page.screenshot({ path: `${output}/profile-menu.png` });
    await capture('/customer/leads', 'lead-pipeline', 'Lead pipeline');
    await capture('/customer/leads/1', 'lead-details', 'Lead details');
    await capture('/customer/payments', 'payments', 'Campaign payments');
    await capture('/customer/profile', 'profile', 'Your profile');
    await page.goto(base + '/customer/notifications', { waitUntil: 'domcontentloaded' });
    await page.waitForURL('**/customer/overview', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.getByRole('heading', { name: 'Hello, Sarah', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Notifications', exact: true }).count(), 0);
    await capture('/customer/search?q=workplace', 'search', 'Search');
    await capture('/customer/rewards/1', 'reward-statement', 'Reward statement');
    await capture('/customer/campaigns/new', 'campaign-create', 'Create campaign');
    assert.deepEqual(errors, []);
    console.log(`PASS customer dashboard screenshots: ${output}`);
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
