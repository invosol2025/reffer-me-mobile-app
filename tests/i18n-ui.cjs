// Expo web end-to-end checks with an isolated API fixture.
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { resolve } = require('node:path');
const { createRequire } = require('node:module');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || createRequire(resolve(__dirname, '../../reffer-me/package.json')).resolve('playwright'));
const load = require('./load-typescript.cjs');
const { translate } = load('src/i18n/messages.ts');

const base = process.env.MOBILE_TEST_URL || 'http://localhost:8081';
const output = process.env.MOBILE_TEST_OUTPUT || '/tmp/reffer-mobile-i18n';
const localeKey = 'refferme.language.v1';

async function waitForStartup(page) {
  await page.getByTestId('splash-wordmark').waitFor({ state: 'detached' });
}

async function choose(page, locale, expectClosed = true) {
  await page.getByTestId('language-selector').filter({ visible: true }).last().click();
  const option = page.getByTestId(`language-${locale}`);
  await option.click();
  if (expectClosed) await option.waitFor({ state: 'hidden' });
}

async function fixture(page, { role, preferred, failFirst } = {}) {
  const writes = [];
  const profile = { id: 7, role, fullName: 'Technology', approvalStatus: 'APPROVED', email: 'test@example.com', preferredLocale: preferred };
  await page.route('**/api/v1/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice('/api/v1'.length);
    let data = [];
    if (path === '/auth/refresh') {
      if (!role) return route.fulfill({ status: 401, json: { error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } } });
      data = { accessToken: 'test', profile, expiresIn: 900 };
    } else if (path === '/auth/preferences') {
      assert.equal(request.method(), 'PATCH');
      assert.equal(request.headers().authorization, 'Bearer test');
      const body = request.postDataJSON();
      assert.deepEqual(Object.keys(body), ['preferredLocale']);
      writes.push(body.preferredLocale);
      if (failFirst && writes.length === 1) return route.fulfill({ status: 503, json: { error: { message: 'Fixture failure' } } });
      profile.preferredLocale = body.preferredLocale;
      data = body;
    } else if (path === '/auth/login') {
      return route.fulfill({ status: 401, json: { error: { code: 'INVALID_CREDENTIALS_OR_ACCOUNT_UNAVAILABLE', message: 'Invalid credentials or account unavailable' } } });
    } else if (path === '/auth/mobile/signup') {
      data = { userId: 123, draftToken: 'test-draft', expiresAt: new Date(Date.now() + 3600000).toISOString() };
    } else if (path === '/me/profile') data = profile;
    else if (path === '/reference-data') data = { categories: [], currencies: ['AED'] };
    else if (path === '/customer/dashboard') data = { metrics: { activeCampaigns: 0, openLeads: 0, leadsInPeriod: 0, wonInPeriod: 0, wonDealValue: [] }, series: [] };
    return route.fulfill({ json: { data } });
  });
  return writes;
}

async function main() {
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const guest = await browser.newContext({ locale: 'ar', viewport: { width: 402, height: 874 } });
    const page = await guest.newPage();
    page.setDefaultTimeout(20000);
    page.setDefaultNavigationTimeout(90000);
    const errors = [];
    if (process.env.I18N_TEST_DEBUG) page.on('console', message => { if (message.type() === 'error' || message.type() === 'warning') console.log(message.text()); });
    page.on('pageerror', error => errors.push(error.message));
    assert.deepEqual(await fixture(page), []);
    const email = locale => page.getByLabel(translate(locale, 'Email address'), { exact: true });
    const password = locale => page.getByLabel(translate(locale, 'Password'), { exact: true });
    await page.goto(base + '/auth/sign-in');
    await waitForStartup(page);
    await email('en').fill('unchanged@example.com');
    await password('en').fill('Draft1234');
    assert.equal(await email('en').inputValue(), 'unchanged@example.com');
    await page.screenshot({ path: resolve(output, 'sign-in-en.png') });
    const enRect = await page.getByTestId('language-selector').boundingBox();
    await choose(page, 'ur');
    assert.equal(await email('ur').inputValue(), 'unchanged@example.com');
    assert.equal(await password('ur').inputValue(), 'Draft1234');
    assert.equal(await email('ur').getAttribute('dir'), 'ltr');
    assert.equal(await email('ur').evaluate(el => el.closest('[lang=ur][dir=rtl]') !== null), true);
    assert.ok((await page.getByTestId('language-selector').boundingBox()).x < enRect.x);
    await page.getByRole('button', { name: translate('ur', 'Sign in'), exact: true }).click();
    await page.getByText(translate('ur', 'Invalid credentials or account unavailable'), { exact: true }).waitFor();
    await page.screenshot({ path: resolve(output, 'sign-in-ur.png') });
    await page.reload();
    await waitForStartup(page);
    await email('ur').waitFor();
    await choose(page, 'hi');
    await email('hi').waitFor();
    assert.equal(await email('hi').evaluate(el => el.closest('[lang=hi][dir=ltr]') !== null), true);
    await page.screenshot({ path: resolve(output, 'sign-in-hi.png') });
    await choose(page, 'ar');
    await email('ar').waitFor();
    await page.screenshot({ path: resolve(output, 'sign-in-ar.png') });
    await choose(page, 'en');

    // Resume the actual customer application with a selected file and unsaved values.
    await page.goto(base);
    await waitForStartup(page);
    await page.getByRole('radio', { name: 'Customer', exact: true }).click();
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
    for (const [label, value] of [
      ['Full name', 'Technology'], ['Email address', 'draft@example.com'], ['Mobile number', '501234567'],
      ['New password', 'Draft1234'], ['Confirm password', 'Draft1234'],
    ]) await page.getByLabel(label, { exact: true }).fill(value);
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByLabel('Company name', { exact: true }).fill('Technology');
    await page.getByLabel('Trade license number', { exact: true }).fill('LICENSE-123');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Upload trade license', exact: true }).click();
    await (await chooser).setFiles({ name: 'draft.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 fixture') });
    await page.getByText('draft.pdf', { exact: true }).waitFor();
    await choose(page, 'ar');
    assert.equal(await page.getByLabel(translate('ar', 'Company name'), { exact: true }).inputValue(), 'Technology');
    assert.equal(await page.getByLabel(translate('ar', 'Trade license number'), { exact: true }).inputValue(), 'LICENSE-123');
    await page.getByText('draft.pdf', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    await guest.close();

    for (const role of ['CUSTOMER', 'FREELANCER']) {
      const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
      const workspace = await context.newPage();
      workspace.setDefaultTimeout(20000);
      workspace.setDefaultNavigationTimeout(90000);
      const writes = await fixture(workspace, { role, preferred: 'hi', failFirst: true });
      await workspace.goto(base + (role === 'CUSTOMER' ? '/customer/overview' : '/freelancer/discover'));
      await waitForStartup(workspace);
      const selector = workspace.getByTestId('language-selector').last();
      await selector.waitFor();
      assert.equal(await selector.getAttribute('aria-label'), translate('hi', 'Language'));
      await choose(workspace, 'ur', false);
      await workspace.getByRole('alert').filter({ hasText: translate('ur', 'Language selected. Account preference could not be saved.') }).waitFor();
      assert.deepEqual(writes, ['ur']);
      assert.equal(JSON.parse(await workspace.evaluate(key => localStorage.getItem(key), localeKey)).retry[7], 'ur');
      await workspace.getByRole('button', { name: translate('ur', 'Retry'), exact: true }).click();
      await workspace.getByRole('button', { name: translate('ur', 'Retry'), exact: true }).waitFor({ state: 'hidden' });
      assert.deepEqual(writes, ['ur', 'ur']);
      await workspace.reload();
      await waitForStartup(workspace);
      await workspace.getByTestId('language-selector').last().waitFor();
      assert.equal(await selector.getAttribute('aria-label'), translate('ur', 'Language'));
      await workspace.getByText(/Technology/).first().waitFor();
      assert.equal(await workspace.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await workspace.screenshot({ path: resolve(output, `${role.toLowerCase()}-ur.png`) });
      await context.close();
    }
    console.log('PASS language switching, RTL, persistence, preserved drafts and uploads, and account preference retry in both workspaces.');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
