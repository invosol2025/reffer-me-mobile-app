// Runs against the existing Expo web preview with mocked APIs; sends no emails.
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { mkdir } = require('node:fs/promises');
const webPackage = [resolve(__dirname, '../../reffer-me/refferme-frontend/package.json'), resolve(__dirname, '../../reffer-me/package.json')].find(file => require('node:fs').existsSync(file));
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || createRequire(webPackage).resolve('playwright'));
const base = process.env.MOBILE_TEST_URL || 'http://localhost:8081';
const output = '/tmp/reffer-mobile-signup';

(async () => {
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  try {
    for (const role of ['freelancer', 'customer']) {
      const context = await browser.newContext({ viewport: { width: role === 'customer' ? 360 : 402, height: 874 } });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const writes = [];
      let verified = false;
      let verificationAttempts = 0;
      let submissionAttempts = 0;
      let saved = {};
      await page.route('**/api/v1/**', async route => {
        const request = route.request();
        const path = new URL(request.url()).pathname.replace('/api/v1', '');
        if (path === '/auth/refresh') return route.fulfill({ status: 401, json: { error: { code: 'UNAUTHORIZED', message: 'No saved login.' } } });
        if (request.method() !== 'GET') writes.push(path);
        let data = {};
        if (path === '/auth/mobile/signup') data = { userId: 123, draftToken: 'test-draft', expiresAt: new Date(Date.now() + 3600000).toISOString() };
        else if (path === '/uploads') data = { id: 91 };
        else if (path === '/auth/signup/123') saved = request.postDataJSON();
        else if (path.endsWith('/email-otp')) {
          assert.ok(saved[role === 'customer' ? 'tradeLicenseFileIds' : 'emiratesIdFileIds']);
          data = { verified, maskedEmail: 's••••up@example.com', resendAfterSeconds: 60, expiresInSeconds: 600 };
        } else if (path.endsWith('/verify-email')) {
          verificationAttempts++;
          if (request.postDataJSON().otp !== '123456') return route.fulfill({ status: 400, json: { error: { code: 'INVALID_SIGNUP_OTP', message: 'The code is invalid or expired.' } } });
          verified = true; data = { verified: true };
        } else if (path.endsWith('/submit')) {
          assert.equal(verified, true);
          assert.deepEqual(request.postDataJSON(), {});
          submissionAttempts++;
          if (submissionAttempts === 1) return route.fulfill({ status: 503, json: { error: { code: 'INTERNAL_ERROR', message: 'Approval is temporarily unavailable.' } } });
          data = { userId: 123, statusToken: 'test-status', expiresAt: new Date(Date.now() + 3600000).toISOString() };
        }
        return route.fulfill({ json: { data } });
      });
      async function progress(step) {
        await page.getByText(`${step} of 3`, { exact: true }).waitFor();
        const value = await page.getByRole('progressbar', { name: 'Create account progress' }).getAttribute('aria-valuenow');
        assert.equal(value, String(step));
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      }
      async function choose(label, value) {
        await page.getByRole('button', { name: new RegExp('^' + label + ':') }).click();
        await page.getByRole('radio', { name: value, exact: true }).click();
      }
      await page.goto(base);
      if (role === 'customer') await page.getByRole('radio', { name: /Customer/ }).click();
      await page.getByRole('button', { name: 'Create account', exact: true }).click();
      await progress(1);
      await page.screenshot({ path: `${output}/${role}-1.png` });
      await page.getByLabel('Full name', { exact: true }).fill('Signup Test');
      await page.getByLabel('Email address', { exact: true }).fill('signup@example.com');
      await page.getByLabel('Mobile number', { exact: true }).fill('501234567');
      if (role === 'freelancer') await choose('City', 'Dubai');
      await page.getByLabel('New password', { exact: true }).fill('Signup123!');
      await page.getByLabel('Confirm password', { exact: true }).fill('Signup123!');
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await progress(2);
      assert.equal(writes.some(path => path.endsWith('/email-otp')), false);
      await page.screenshot({ path: `${output}/${role}-2.png` });
      if (role === 'customer') {
        await page.getByLabel('Company name', { exact: true }).fill('Test Business');
        await page.getByLabel('Trade license number', { exact: true }).fill('LICENSE-123');
        await choose('Emirate', 'Dubai');
        await choose('City', 'Dubai');
      } else {
        await page.getByLabel('Document number', { exact: true }).fill('ID-123');
        await page.getByRole('switch', { name: 'Add payment details later' }).click();
      }
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: role === 'customer' ? 'Upload trade license' : 'Upload identity document', exact: true }).click();
      await (await chooser).setFiles({ name: 'test-document.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test document') });
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await progress(3);
      assert.equal(writes.some(path => path.endsWith('/submit')), false);
      await page.getByText(/s••••up@example.com/).waitFor();
      await page.getByTestId('auth-brand-background').last().waitFor({ state: 'visible' });
      await page.getByTestId('login-large-chain').last().waitFor({ state: 'visible' });
      await page.getByRole('button', { name: 'Change email', exact: true }).waitFor();
      await page.screenshot({ path: `${output}/${role}-3.png` });
      await page.getByLabel('Verification code', { exact: true }).fill('111111');
      await page.getByRole('button', { name: 'Verify and submit', exact: true }).click();
      await page.getByText('The code is invalid or expired.', { exact: true }).waitFor();
      assert.equal(writes.some(path => path.endsWith('/submit')), false);
      await page.getByLabel('Verification code', { exact: true }).fill('123456');
      await page.getByRole('button', { name: 'Verify and submit', exact: true }).click();
      await page.getByRole('button', { name: 'Submit for approval', exact: true }).waitFor();
      await page.getByText('Approval is temporarily unavailable.', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Submit for approval', exact: true }).click();
      await page.getByText('Application submitted', { exact: true }).waitFor();
      assert.equal(writes.filter(path => path.endsWith('/submit')).length, 2);
      assert.equal(verificationAttempts, 2, 'submission retry must not re-verify a consumed OTP');
      console.log(`${role}: all three stages and OTP-gated submission passed`);
      await context.close();
    }
    const resetContext = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const resetPage = await resetContext.newPage();
    resetPage.setDefaultTimeout(15000);
    const resetWrites = [];
    await resetPage.route('**/api/v1/**', async route => {
      const path = new URL(route.request().url()).pathname.replace('/api/v1', '');
      if (path === '/auth/refresh') return route.fulfill({ status: 401, json: {} });
      resetWrites.push(path);
      let data = {};
      if (path === '/auth/forgot-password/otp') data = { resendAfterSeconds: 60, expiresInSeconds: 600 };
      if (path === '/auth/forgot-password/verify-otp') data = { token: 'test-reset', expiresAt: new Date(Date.now() + 3600000).toISOString() };
      return route.fulfill({ json: { data } });
    });
    await resetPage.goto(base + '/auth/forgot-password');
    await resetPage.getByLabel('Starting Reffer Me', { exact: true }).waitFor({ state: 'hidden' });
    await resetPage.getByLabel('Email address', { exact: true }).fill('signup@example.com');
    await resetPage.getByRole('button', { name: 'Send code', exact: true }).click();
    await resetPage.getByText('s••••up@example.com', { exact: true }).waitFor().catch(async error => {
      console.error('Reset route:', resetPage.url(), (await resetPage.locator('body').innerText()).slice(-1800));
      await resetPage.screenshot({ path: `${output}/reset-error.png` });
      throw error;
    });
    await resetPage.getByTestId('auth-brand-background').last().waitFor({ state: 'visible' });
    await resetPage.getByTestId('login-large-chain').last().waitFor({ state: 'visible' });
    assert.equal(await resetPage.getByRole('progressbar').count(), 0, 'password recovery is separate from signup progress');
    assert.equal(await resetPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await resetPage.screenshot({ path: `${output}/reset-otp.png` });
    await resetPage.getByLabel('Verification code', { exact: true }).fill('123456');
    await resetPage.getByRole('button', { name: 'Verify code', exact: true }).click();
    await resetPage.getByLabel('New password', { exact: true }).fill('Reset123!');
    await resetPage.getByLabel('Confirm password', { exact: true }).fill('Reset123!');
    await resetPage.getByRole('button', { name: 'Update password', exact: true }).click();
    await resetPage.getByText('Password updated', { exact: true }).waitFor();
    assert.deepEqual(resetWrites, ['/auth/forgot-password/otp', '/auth/forgot-password/verify-otp', '/auth/reset-password']);
    console.log('password reset: chain backdrop, shared masked OTP form and reset flow passed');
    await resetContext.close();
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
