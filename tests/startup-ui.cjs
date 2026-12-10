const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { chromium } = createRequire(resolve(__dirname, '../../reffer-me/package.json'))('playwright');
const base = process.env.MOBILE_STARTUP_TEST_URL || 'http://localhost:8082';

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: 'no-preference' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let releaseFonts;
    let fontRequests = 0;
    let authRequested = false;
    const fonts = new Promise(resolve => { releaseFonts = resolve; });
    await page.route(/manrope-[^/?]*\.ttf(?:\?|$)/, async route => { fontRequests++; await fonts; await route.continue(); });
    await page.route('**/api/v1/auth/refresh', async route => {
      authRequested = true;
      await route.fulfill({ status: 401, json: { error: { message: 'Not signed in' } } });
    });
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.getByLabel('Starting Reffer Me', { exact: true }).waitFor({ timeout: 30000 });
    for (let attempt = 0; !authRequested && attempt < 50; attempt++) await page.waitForTimeout(100);
    assert(authRequested, 'Session restoration should run while fonts are still loading');
    assert(fontRequests > 0, 'The delayed-font case must actually hold font requests');
    assert.equal(await page.getByRole('heading', { name: 'Welcome to Reffer Me', exact: true }).isVisible(), false);
    releaseFonts();
    await page.getByLabel('Starting Reffer Me', { exact: true }).waitFor({ state: 'detached', timeout: 10000 });
    await page.getByRole('heading', { name: 'Welcome to Reffer Me', exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: animation appears before fonts finish; auth and fonts load concurrently; Welcome follows.');
    await context.close();

    const restored = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: 'reduce' });
    const signedIn = await restored.newPage();
    signedIn.on('pageerror', error => errors.push(error.message));
    await signedIn.route('**/api/v1/**', async route => {
      const path = new URL(route.request().url()).pathname;
      const data = path.endsWith('/auth/refresh') ? { accessToken: 'test', expiresIn: 3600, profile: { id: 3, fullName: 'Startup Test', email: 'startup@example.com', role: 'FREELANCER', approvalStatus: 'APPROVED' } } : [];
      await route.fulfill({ json: { data } });
    });
    await signedIn.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await signedIn.getByLabel('Starting Reffer Me', { exact: true }).waitFor({ state: 'detached', timeout: 30000 });
    await signedIn.getByRole('heading', { name: 'Hello, Startup', exact: true }).waitFor({ timeout: 30000 });
    assert(!signedIn.url().includes('/auth/sign-in'), 'Restored sessions must not redirect to sign-in during startup');
    assert.deepEqual(errors, []);
    console.log('PASS: reduced motion and restored sessions reach the correct dashboard without a sign-in flash.');
    await restored.close();
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
