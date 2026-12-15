// Local visual verifier: all API responses are fixtures; no backend state is changed.
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.MOBILE_TEST_URL || 'http://localhost:8081';
const output = process.env.MOBILE_TEST_OUTPUT || '/tmp/reffer-customer-dashboard';
const profile = { id: 2, role: 'CUSTOMER', fullName: 'Sarah Ali', email: 'sarah@example.com', mobile: '+971501234567', companyName: 'Studio Forma', emailNotifications: true, approvalStatus: 'APPROVED' };
const campaign = { id: 1, name: 'Workplace design referrals', companyName: 'Studio Forma', category: 'interiors', region: 'Dubai', countryCodes: ['AE'], productLine: 'Workplace design & fit-out', productBrief: 'Introduce businesses planning an office fit-out or workplace redesign in Dubai.', qualificationCriteria: 'New business contacts, shared with permission.', startsAt: '2026-12-03', closesAt: '2026-12-31', lifecycle: 'ACTIVE', isFeatured: true, version: 1, rewardKind: 'FIXED', fixedAmount: '450', currency: 'AED', monthlyQualifiedLeadTarget: 20, leadCount: 12, wonCount: 3, guides: [] };
const leads = [
  { id: 1, fullName: 'Amina Khan', email: 'amina@example.com', phone: '+971500000000', campaignId: 1, campaignName: campaign.name, freelancerName: 'Muneeb Azhar', companyName: 'Amina Trading', interestedIn: 'Workplace design & fit-out', contactConsent: true, stage: 'NEW', createdAt: '2026-12-14', version: 1 },
  { id: 2, fullName: 'Omar Malik', email: 'omar@example.com', phone: '+971500000001', campaignId: 1, campaignName: campaign.name, stage: 'PROPOSITION', createdAt: '2026-12-13', version: 1 },
  { id: 3, fullName: 'Sara Ali', email: 'sara@example.com', phone: '+971500000002', campaignId: 1, campaignName: campaign.name, stage: 'QUALIFIED', createdAt: '2026-12-12', version: 1 },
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
    else if (path === '/customer/campaigns') data = [campaign];
    else if (path === '/customer/leads') data = leads;
    else if (path === '/customer/leads/1') data = leads[0];
    else if (path === '/leads/1/activities') data = [];
    else if (path === '/customer/campaign-payments') data = [{ id: 1, campaignId: 1, campaignName: campaign.name, campaignType: 'FEATURED', paymentMethod: 'CARD_DEMO', createdAt: '2026-12-03', campaignClosesAt: '2026-12-31' }];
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
    await page.waitForTimeout(500);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${name} overflows`);
    await page.screenshot({ path: `${output}/${name}.png` });
  }
  try {
    await capture('/customer/overview', 'overview', 'Hello, Sarah');
    await page.getByRole('button', { name: 'Open profile menu' }).click();
    await page.screenshot({ path: `${output}/profile-menu.png` });
    await capture('/customer/leads', 'lead-pipeline', 'Lead pipeline');
    await capture('/customer/leads/1', 'lead-details', 'Lead details');
    await capture('/customer/payments', 'payments', 'Campaign payments');
    await capture('/customer/profile', 'profile', 'Your profile');
    await capture('/customer/notifications', 'notifications', 'Notifications');
    await capture('/customer/search?q=workplace', 'search', 'Search');
    await capture('/customer/rewards/1', 'reward-statement', 'Reward statement');
    await capture('/customer/campaigns/new', 'campaign-create', 'Create campaign');
    assert.deepEqual(errors, []);
    console.log(`PASS customer dashboard screenshots: ${output}`);
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
