// Tests silent startup restoration against the local preview; APIs are mocked.
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { chromium } = createRequire(resolve(__dirname, '../../reffer-me/package.json'))('playwright');
const base = process.env.MOBILE_TEST_URL || 'http://localhost:8081';
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  try {
    for (const kind of ['network', 'server', 'rejected', 'expired', 'restored', 'runtime-expired']) {
      const context = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      let refreshes = 0;
      let logins = 0;
      await page.route('**/api/v1/**', async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/auth/refresh')) {
          refreshes++;
          if (kind === 'network') return route.abort('connectionfailed');
          if (!['restored', 'runtime-expired'].includes(kind)) return route.fulfill({ status: { server: 503, rejected: 403, expired: 401 }[kind], json: { error: { message: 'Unavailable' } } });
          return route.fulfill({ json: { data: { accessToken: 'mock-token', expiresIn: 604800, profile: { id: 1, fullName: 'Restore Test', email: 'restore@example.com', role: 'FREELANCER', approvalStatus: 'APPROVED' } } } });
        }
        if (path.endsWith('/auth/login')) { logins++; return route.abort('connectionfailed'); }
        if (kind === 'runtime-expired') return route.fulfill({ status: 401, json: { error: { message: 'Expired credential' } } });
        return route.fulfill({ json: { data: [] } });
      });
      await page.goto(`${base}${kind === 'runtime-expired' ? '/freelancer/discover' : '/auth/sign-in'}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
      if (kind === 'restored') {
        await page.waitForURL(/\/freelancer\/discover/);
      } else {
        await page.getByRole('heading', { name: 'Welcome back' }).waitFor();
        await page.getByLabel('Starting Reffer Me', { exact: true }).waitFor({ state: 'detached' });
        if (kind === 'runtime-expired') assert.ok(page.url().includes('/auth/sign-in'), 'API rejection must return to login');
        assert.equal(await page.getByRole('alert').count(), 0, 'Automatic restore failure must be silent');
        assert.equal(await page.getByRole('button', { name: 'Retry', exact: true }).count(), 0);
        assert.equal(await page.getByText(/restore your login|session could not be restored/).count(), 0);
        if (kind === 'network') {
          await page.getByLabel('Email address', { exact: true }).fill('test@example.com');
          await page.getByLabel('Password', { exact: true }).fill('Example123!');
          await page.getByRole('button', { name: 'Sign in', exact: true }).click();
          await page.getByRole('alert').waitFor();
          assert.equal(logins, 1, 'Explicit sign-in failures still provide feedback');
        }
      }
      assert.equal(refreshes, 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await context.close();
      console.log(`PASS: ${kind}`);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
