const assert = require('node:assert/strict');
const { mkdir, readFile } = require('node:fs/promises');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { chromium } = createRequire(resolve(__dirname, '../../reffer-me/package.json'))('playwright');
const base = process.env.MOBILE_STARTUP_TEST_URL || 'http://localhost:8082';
const output = '/tmp/reffer-splash-parity';

async function main() {
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: 'no-preference' });
    const page = await context.newPage();
    const errors = [];
    let hydrated = false;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/v1/auth/refresh', async route => { hydrated = true; await route.fulfill({ status: 401, json: { error: { message: 'Not signed in' } } }); });
    const time = new Date('2026-12-09T10:00:00Z');
    await page.clock.install({ time });
    await page.clock.pauseAt(time);
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
    for (let attempt = 0; !hydrated && attempt < 200; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert(hydrated, 'The browser must hydrate before sampling the animation');
    let imagesLoaded = false;
    for (let attempt = 0; !imagesLoaded && attempt < 200; attempt++) {
      await page.clock.runFor(16);
      imagesLoaded = await page.evaluate(() => document.images.length >= 5 && Array.from(document.images).every(img => img.complete && img.naturalWidth > 0) && document.querySelector('[aria-label="Starting Reffer Me"]')?.getAttribute('aria-busy') !== 'true');
      if (!imagesLoaded) await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert(imagesLoaded, 'All original splash assets must be decoded before sampling');
    await page.evaluate(() => Promise.resolve());
    const geometry = async id => page.getByTestId(id).evaluate(el => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height, opacity: Number(getComputedStyle(el).opacity) };
    });
    function near(actual, expected) { for (const key of Object.keys(expected)) assert(Math.abs(actual[key] - expected[key]) < 0.6, `${key}: expected ${expected[key]}, received ${actual[key]}`); }
    near(await geometry('splash-symbol-small'), { x: 177, y: 413, width: 48, height: 48, opacity: 1 });
    near(await geometry('splash-symbol-duotone'), { opacity: 0 });
    await page.screenshot({ path: resolve(output, 'splash-1.png') });
    await page.clock.runFor(800);
    near(await geometry('splash-symbol-white'), { x: 165, y: 401, width: 72, height: 72, opacity: 1 });
    near(await geometry('splash-symbol-duotone'), { opacity: 0 });
    await page.screenshot({ path: resolve(output, 'splash-2.png') });
    await page.clock.runFor(800);
    near(await geometry('splash-symbol-duotone'), { x: 91, y: 401, width: 72, height: 72, opacity: 1 });
    near(await geometry('splash-wordmark'), { x: 175.1, y: 425.95, width: 130, height: 23, opacity: 1 });
    await page.screenshot({ path: resolve(output, 'splash-3.png') });
    const small = await readFile(resolve(__dirname, '../assets/brand/splash-symbol-small.svg'), 'utf8');
    const white = await readFile(resolve(__dirname, '../assets/brand/splash-symbol.svg'), 'utf8');
    const duotone = await readFile(resolve(__dirname, '../assets/brand/splash-symbol-duotone.svg'), 'utf8');
    assert(small.includes('opacity="0.2"'));
    assert(!white.includes('#D8F36A'));
    assert(duotone.includes('stroke="#D8F36A"') && duotone.includes('stroke="white"'));
    await page.clock.runFor(1300);
    await page.evaluate(() => Promise.resolve());
    await page.clock.runFor(500);
    await page.getByLabel('Starting Reffer Me', { exact: true }).waitFor({ state: 'detached' });
    await page.getByRole('heading', { name: 'Welcome to Reffer Me', exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS: all three splash assets, icon colours, Figma positions/sizes, wordmark and automatic exit.');
    console.log(`Reference screenshots: ${output}`);
    await context.close();
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
