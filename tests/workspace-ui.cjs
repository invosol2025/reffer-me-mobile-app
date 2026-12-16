// Uses the workspace's existing Playwright installation; no real API writes.
const assert = require('node:assert/strict');
const { mkdir, writeFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { createRequire } = require('node:module');
const workspaceRequire = createRequire(resolve(__dirname, '../../reffer-me/package.json'));
const { chromium } = workspaceRequire('playwright');
const base = process.env.MOBILE_TEST_URL || 'http://localhost:8081';
const output = process.env.MOBILE_TEST_OUTPUT || '/tmp/reffer-mobile-verification';
const day = new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 10);
const close = `${Number(day.slice(0, 4)) + 1}-01-31`;
const campaign = { id: 1, name: 'Workplace design referrals', companyName: 'Studio Forma', category: 'interiors', productLine: 'Office design, space planning and fit-out services.', productBrief: 'Introduce businesses planning an office fit-out or workspace redesign in Dubai.', qualificationCriteria: 'Businesses planning a new office, a fit-out or a workspace redesign in Dubai.', countryCodes: ['AE'], region: 'Dubai', startsAt: `${day}T00:00:00+04:00`, closesAt: `${close}T23:59:59+04:00`, lifecycle: 'ACTIVE', version: 1, rewardKind: 'FIXED', currency: 'AED', fixedAmount: '450', calculationBasis: 'Per qualified referral', eligibilityTerms: 'Paid after project confirmation', termsText: 'Introduce new contacts only, with their permission to share details.', termsRevision: 1, isFeatured: true, isFavourite: true, monthlyQualifiedLeadTarget: 20, leadCount: 12, wonCount: 3, customLeadFields: [], guides: [], capabilities: { introduceLead: true, changeStatus: true, delete: true } };
const lead = { id: 1, fullName: 'Amina Khan', email: 'amina@example.com', phone: '+971500000000', companyName: 'Studio Forma', campaignId: 1, campaignName: campaign.name, freelancerName: 'Muneeb Azhar', stage: 'SUBMITTED', introductionNotes: 'Planning a new office for a growing team.', contactConsent: true, createdAt: `${day}T08:00:00Z`, version: 1, capabilities: { changeStage: true, followUp: true }, attachments: [] };
const fixtures = {
  '/reference-data': { categories: [{ code: 'interiors', label: 'Interiors' }, { code: 'business-services', label: 'Business services' }, { code: 'real-estate', label: 'Real estate' }, { code: 'technology', label: 'Technology' }], currencies: ['AED', 'USD'] },
  '/freelancer/settings': { preferredCategories: ['interiors', 'business-services'], preferredCities: ['Dubai', 'Abu Dhabi'], countryCode: 'AE' },
  '/freelancer/payout-accounts': [{ id: 1, details: { method: 'BANK_TRANSFER', holderName: 'Muneeb Azhar', bankName: 'Demo Bank', iban: 'AE070331234567890123456' } }],
  '/freelancer/wallet': [{ currency: 'AED', available: '450', pending: '0', reserved: '0', paid: '300' }],
  '/freelancer/withdrawals': [{ id: 1, amount: '300', currency: 'AED', status: 'PAID', createdAt: `${day}T08:00:00Z` }],
  '/freelancer/earnings': [{ id: 1, amount: '450', currency: 'AED', walletCreditedAt: `${day}T08:00:00Z`, campaignName: campaign.name, status: 'APPROVED' }],
  '/freelancer/payment-history': [{ id: 1, amount: '300', currency: 'AED', status: 'PAID', createdAt: `${day}T08:00:00Z` }],
  '/customer/standard-plan': { amount: '0', currency: 'AED', version: 1 },
  '/customer/featured-plan': { monthlyAmount: '100', currency: 'AED', version: 1 },
  '/customer/campaign-payments': [{ id: 1, campaignId: 1, campaignName: campaign.name, campaignType: 'FEATURED', paymentMethod: 'CARD_DEMO', createdAt: `${day}T08:00:00Z` }],
  '/customer/dashboard': { metrics: { activeCampaigns: 2, leadsInPeriod: 20, openLeads: 8, wonInPeriod: 5, wonDealValue: [{ currency: 'AED', currentValue: '125000' }] }, series: Array.from({ length: 28 }, (_, i) => ({ date: day, introduced: i % 7 === 0 ? [3, 6, 4, 7][Math.floor(i / 7)] : 0, won: 0 })) },
  '/notifications': [{ id: 1, title: 'A new introduction is waiting', body: 'Amina Khan was referred to Workplace design referrals.', createdAt: `${day}T08:00:00Z`, deepLink: '/customer/leads/1' }],
  '/leads/1/activities': [{ id: 1, eventType: 'INTRODUCED', note: 'Contact details shared with permission.', createdAt: `${day}T08:00:00Z` }],
  '/rewards/1/statement': { id: 1, amount: '450', currency: 'AED', status: 'APPROVED', walletCreditedAt: day, campaignName: campaign.name, leadName: 'Amina Khan', freelancerName: 'Muneeb Azhar', statementReference: 'REWARD-2026-0041', events: [{ id: 1, eventType: 'REWARD_APPROVED', createdAt: day }] },
};
async function main() {
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
  const errors = [];
  const writes = [];
  const captures = [];
  try {
    for (const role of ['FREELANCER', 'CUSTOMER']) {
      const context = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      page.setDefaultNavigationTimeout(90000);
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error' && !m.text().includes('401') && !m.text().includes('503 (Service Unavailable)')) errors.push(m.text()); });
      const profile = { id: role === 'FREELANCER' ? 3 : 2, role, fullName: role === 'FREELANCER' ? 'Muneeb Azhar' : 'Sarah Ali', email: 'test@example.com', mobile: '+971500000000', approvalStatus: 'APPROVED', city: 'Dubai', countryCode: 'AE', companyName: 'Studio Forma', emailNotifications: true };
      let currentLead = structuredClone(lead);
      let preferences = structuredClone(fixtures['/freelancer/settings']);
      let campaigns = [structuredClone(campaign)];
      let failCampaigns = false;
      await page.route('**/api/v1/**', async route => {
        const request = route.request();
        const url = new URL(request.url());
        const path = url.pathname.replace('/api/v1', '');
        const method = request.method();
        const body = request.postDataJSON();
        if (method !== 'GET') writes.push({ role, path, method, body, key: request.headers()['idempotency-key'] });
        let data;
        if (path === '/auth/refresh') data = { accessToken: 'test-access', expiresIn: 3600, profile };
        else if (path === '/me/profile') { if (method === 'PATCH') Object.assign(profile, body); data = profile; }
        else if (path === '/freelancer/settings') { if (method === 'PUT') preferences = { ...preferences, ...body }; data = preferences; }
        else if (path === '/freelancer/campaigns' || path === '/freelancer/my-campaigns' || path === '/customer/campaigns') {
          if (failCampaigns) return route.fulfill({ status: 503, json: { error: { message: 'Campaigns temporarily unavailable.' } } });
          if (method === 'POST') { const c = { ...campaign, ...body, id: 2, lifecycle: 'DRAFT' }; campaigns.push(c); data = c; }
          else { await new Promise(r => setTimeout(r, 1800)); data = campaigns; }
        }
        else if (/^\/(customer|freelancer)\/campaigns\/\d+$/.test(path)) {
          const id = Number(path.split('/').pop());
          const c = campaigns.find(c => c.id === id) ?? campaign;
          if (method === 'PATCH') Object.assign(c, body, { version: c.version + 1 });
          data = c;
        }
        else if (path.endsWith('/publish')) { const id = Number(path.split('/').at(-2)); const c = campaigns.find(c => c.id === id); c.lifecycle = 'ACTIVE'; data = c; }
        else if (path.endsWith('/favourite')) { campaigns[0].isFavourite = method === 'PUT'; data = {}; }
        else if (path === '/freelancer/leads' || path === '/customer/leads' || path === '/customer/campaigns/1/leads') {
          if (method === 'POST') { assert.equal(body.contactConsent, true); assert.equal(body.acceptedTermsRevision, 1); data = { ...currentLead, ...body }; }
          else data = [currentLead, { ...lead, id: 2, fullName: 'Omar Malik', stage: 'IN_PROCESS' }, { ...lead, id: 3, fullName: 'Sara Ali', stage: 'VERIFIED' }];
        }
        else if (/^\/(freelancer|customer)\/leads\/1$/.test(path)) data = currentLead;
        else if (path === '/customer/leads/1/stage') { currentLead = { ...currentLead, ...body, version: currentLead.version + 1 }; data = currentLead; }
        else if (path === '/customer/leads/1/rewards/approve') { assert.equal(body.eligibilityConfirmed, true); currentLead.stage = 'LEAD_COMMISSION_ADDED_IN_WALLET'; currentLead.reward = fixtures['/rewards/1/statement']; data = currentLead.reward; }
        else if (path === '/leads/1/follow-ups') data = { id: 2, ...body };
        else if (path === '/freelancer/withdrawals' && method === 'POST') data = { id: 2, ...body, status: 'PENDING' };
        else if (/^\/freelancer\/payout-accounts\/\d+$/.test(path)) data = { id: 2, details: body };
        else if (path === '/notifications/read-all') data = { updated: 1 };
        else data = fixtures[path];
        if (data === undefined) throw new Error(`Missing fixture: ${method} ${path}`);
        return route.fulfill({ json: { data } });
      });
      async function screen(path, heading, capture = true) {
        console.log('Checking', path);
        await page.goto(base + path, { waitUntil: 'domcontentloaded' });
        await page.getByLabel('Starting Reffer Me',{exact:true}).waitFor({state:'hidden'});
        await page.getByRole('heading', { name: heading, exact: true }).waitFor();
        await page.getByRole('progressbar').waitFor({ state: 'hidden' }).catch(() => {});
        await page.locator('body').evaluate(() => document.fonts.ready);
        await page.waitForFunction(() => Array.from(document.images).every(img => img.complete && img.naturalWidth > 0));
        assert((await page.getByRole('heading', {name: heading, exact: true}).evaluate(el => getComputedStyle(el).fontFamily)).includes('Manrope'), `Wrong font on ${path}`);
        await page.getByRole('button', {name:'Open profile menu',exact:true}).waitFor();
        assert.equal(await page.getByRole('button', {name:'Open profile menu',exact:true}).count(), 1, `Duplicate profile menu on ${path}`);
        const fixedActions = page.getByTestId('workspace-fixed-actions');
        if (await fixedActions.count()) {
          const [viewport, footer] = await Promise.all([page.getByTestId('workspace-content-scroll').boundingBox(), fixedActions.boundingBox()]);
          assert(viewport.y + viewport.height <= footer.y + 1, `Scroll overlaps fixed actions on ${path}`);
        }
        if (capture) { const file = `${path.replace(/[/?]/g, '-').replace(/^-/, '')}.png`; await page.screenshot({ path: resolve(output, file) }); captures.push(file); }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Overflow on ${path}`);
      }
      if (role === 'FREELANCER') {
        await page.goto(base + '/freelancer/discover');
        await page.getByRole('progressbar', { name: 'Loading content' }).waitFor().catch(async error => { await page.screenshot({path: resolve(output, 'failure.png')}); console.error('PAGE', await page.locator('body').innerText(), 'ERRORS', errors); throw error; });
        await page.getByRole('button', { name: 'View Workplace design referrals', exact: true }).waitFor();
        await screen('/freelancer/discover', 'Hello, Muneeb');
        await page.getByRole('textbox', { name: 'Search campaigns or companies' }).fill('no-match');
        await page.getByText('No campaigns found.', { exact: true }).waitFor();
        await page.getByRole('textbox', { name: 'Search campaigns or companies' }).fill('');
        await page.getByRole('button', { name: 'Filter campaigns' }).click();
        await page.getByRole('button', { name: 'Show campaigns', exact: true }).click();
        await page.getByRole('button', { name: 'Unsave campaign' }).click();
        assert(writes.some(w => w.path.endsWith('/favourite') && w.method === 'DELETE'));
        await screen('/freelancer/campaigns', 'My campaigns');
        await screen('/freelancer/campaigns/1', 'Campaign details');
        await screen('/freelancer/campaigns/1/add-lead', 'Add a lead');
        await page.getByRole('button', { name: 'Submit lead', exact: true }).click();
        await page.getByRole('alert').filter({ hasText: 'Enter the lead name' }).waitFor();
        await page.getByRole('textbox', { name: 'Lead name *', exact: true }).fill('Amina Khan');
        await page.getByRole('textbox', { name: 'Phone number *', exact: true }).fill('+971500000000');
        await page.getByRole('checkbox', { name: 'Same as phone number', exact: true }).click();
        await page.getByRole('checkbox', { name: 'I have permission to share this contact’s details.', exact: true }).click();
        await page.getByRole('checkbox', { name: 'I accept the campaign eligibility and terms.', exact: true }).click();
        await page.getByRole('button', { name: 'Submit lead', exact: true }).click();
        await page.getByRole('heading', { name: 'Lead submitted', exact: true }).waitFor();
        await page.screenshot({ path: resolve(output, 'freelancer-lead-submitted.png') });
        assert(writes.find(w => w.path === '/freelancer/leads' && w.method === 'POST').key);
        await screen('/freelancer/leads', 'My leads');
        await page.getByRole('button', { name: 'Filters', exact: true }).click();
        await page.getByRole('radio', { name: 'Verified', exact: true }).click();
        await page.getByRole('button', { name: 'Show results', exact: true }).click();
        await page.getByRole('button', { name: 'View Sara Ali', exact: true }).waitFor();
        assert.equal(await page.getByRole('button', { name: 'View Amina Khan', exact: true }).count(), 0);
        await screen('/freelancer/leads/1', 'Lead details');
        await screen('/freelancer/earnings', 'Earnings');
        await page.getByRole('button', { name: 'Withdraw funds', exact: true }).click();
        await page.getByRole('textbox', { name: 'Amount (AED)', exact: true }).fill('451');
        await page.getByRole('button', { name: 'Send request', exact: true }).click();
        await page.getByRole('alert').filter({ hasText: 'within your available balance' }).waitFor();
        await page.getByRole('textbox', { name: 'Amount (AED)', exact: true }).fill('100');
        await page.getByRole('button', { name: 'Send request', exact: true }).click();
        await page.getByRole('heading', { name: 'Withdrawal requested', exact: true }).waitFor();
        assert(writes.find(w => w.path === '/freelancer/withdrawals' && w.method === 'POST').key);
        await screen('/freelancer/settings', 'Settings');
        await page.getByRole('checkbox', { name: 'Technology', exact: true }).click();
        await page.getByRole('checkbox', { name: 'Technology', exact: true, checked: true }).waitFor();
        await screen('/freelancer/profile', 'Profile');
        assert.equal(await page.getByRole('button', { name: 'Save changes', exact: true }).isDisabled(), true);
        await page.getByRole('textbox', { name: 'Full name', exact: true }).fill('Muneeb Test');
        await page.getByRole('textbox', { name: 'Mobile number', exact: true }).fill('501234567');
        await page.getByRole('button', { name: 'Save changes', exact: true }).click();
        await page.getByRole('heading', { name: 'Profile saved', exact: true }).waitFor();
        assert.equal(writes.filter(w => w.path === '/me/profile' && w.method === 'PATCH').at(-1).body.mobile, '+971501234567');
        await screen('/freelancer/rewards/1', 'Reward statement');
        failCampaigns = true;
        await screen('/freelancer/discover', 'Hello, Muneeb', false);
        await page.getByRole('alert').filter({ hasText: 'Campaigns temporarily unavailable.' }).waitFor();
        await page.setViewportSize({ width: 320, height: 700 });
        failCampaigns = false;
        await screen('/freelancer/settings', 'Settings', false);
      } else {
        await screen('/customer/overview', 'Hello, Sarah');
        await screen('/customer/campaigns', 'Your campaigns');
        await screen('/customer/campaigns/1', 'Campaign details');
        await page.getByRole('tab', { name: 'Leads · 12', exact: true }).click();
        await page.getByRole('button', { name: 'View Amina Khan', exact: true }).waitFor();
        await screen('/customer/leads', 'Lead pipeline');
        await screen('/customer/leads/1', 'Lead details');
        for (const button of ['Mark verified', 'Move to in process']) {
          await page.getByRole('button', { name: button, exact: true }).click();
        }
        await page.getByRole('button', { name: 'Close lead', exact: true }).click();
        await page.getByRole('button', { name: 'Confirm successful close', exact: true }).click();
        await page.getByRole('button', { name: 'Review & approve reward', exact: true }).click();
        assert.equal(await page.getByRole('button', { name: 'Yes, approve reward', exact: true }).isDisabled(), true);
        await page.getByRole('checkbox', { name: /I confirm that this introduction/ }).click();
        await page.getByRole('button', { name: 'Yes, approve reward', exact: true }).click();
        await page.getByRole('heading', { name: 'Reward approved', exact: true }).waitFor();
        await screen('/customer/rewards/1', 'Reward statement');
        await screen('/customer/payments', 'Campaign payments');
        await screen('/customer/overview', 'Hello, Sarah');
        await screen('/customer/search?q=workplace', 'Search');
        await page.getByText('Results for “workplace”', { exact: true }).waitFor();
        await screen('/customer/profile', 'Your profile');
        await screen('/customer/campaigns/new', 'Create campaign');
        await page.getByRole('button', { name: 'Continue to goals & rewards', exact: true }).click();
        await page.getByRole('alert').filter({ hasText: 'Complete all required campaign details.' }).waitFor();
        await page.getByRole('textbox', { name: 'Campaign name *', exact: true }).fill('Mobile test campaign');
        await page.getByRole('button', { name: 'Category *: Select an option', exact: true }).click();
        await page.getByRole('radio', { name: 'Interiors', exact: true }).click();
        await page.getByRole('textbox', { name: 'Product line *', exact: true }).fill('Workplace design');
        await page.getByRole('textbox', { name: 'Product brief *', exact: true }).fill('Introduce growing businesses planning an office redesign.');
        await page.getByRole('button', { name: 'City *: Select an option', exact: true }).click();
        await page.getByRole('radio', { name: 'Dubai', exact: true }).click();
        await page.getByRole('textbox', { name: 'Campaign closes *', exact: true }).fill(close);
        await page.getByRole('button', { name: 'Continue to goals & rewards', exact: true }).click();
        await page.getByRole('textbox', { name: 'Leads per month *', exact: true }).fill('20');
        await page.getByRole('textbox', { name: 'Reward per closed referral *', exact: true }).fill('450');
        await page.screenshot({ path: resolve(output, 'customer-create-goals.png') });
        await page.getByRole('button', { name: 'Review campaign', exact: true }).click();
        await page.getByRole('tab', { name: 'Featured', exact: true }).click();
        await page.getByRole('textbox', { name: 'Featured start date *', exact: true }).waitFor();
        await page.getByRole('button', { name: 'Continue to payment details', exact: true }).click();
        await page.getByRole('textbox', { name: 'Billing address *', exact: true }).fill('Dubai, United Arab Emirates');
        await page.getByRole('tab', { name: 'Card · demo', exact: true }).click();
        await page.getByRole('textbox', { name: 'Cardholder name *', exact: true }).fill('Sarah Ali');
        await page.getByRole('textbox', { name: 'Card number *', exact: true }).fill('4242424242424242');
        await page.getByRole('textbox', { name: 'Expiry date *', exact: true }).fill('12/29');
        await page.getByRole('textbox', { name: 'CVV *', exact: true }).fill('123');
        await page.screenshot({ path: resolve(output, 'customer-create-checkout.png') });
        await page.getByRole('button', { name: 'Publish campaign', exact: true }).click();
        await page.getByRole('heading', { name: 'Your campaign is live', exact: true }).waitFor();
        const publish = writes.find(w => w.path.endsWith('/publish'));
        assert.equal(publish.body.isFeatured, true);
        assert.equal(publish.body.paymentDetails.method, 'CARD_DEMO');
        assert(!JSON.stringify(publish.body).includes('4242424242424242'), 'Card details must never be sent or stored.');
        await page.setViewportSize({ width: 320, height: 700 });
        await screen('/customer/campaigns', 'Your campaigns', false);
      }
      await context.close();
    }
    assert.deepEqual(errors, [], 'Unexpected browser errors');
    await writeFile(resolve(output, 'results.json'), JSON.stringify({ captures, mutations: writes.map(({ body, ...w }) => w), errors }, null, 2));
    console.log(`Passed: ${captures.length} mobile reference screens, lead/withdrawal validation, stage transitions, reward eligibility, preference and profile saving, featured checkout, errors, skeletons and 320px overflow.`);
    console.log(`Screenshots: ${output}`);
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
