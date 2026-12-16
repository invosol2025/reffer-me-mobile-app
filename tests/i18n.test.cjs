const assert = require('node:assert/strict');
const test = require('node:test');
const load = require('./load-typescript.cjs');

test('locale defaults to English and persists across restarts', async () => {
  const { createPreference, directionFor } = load('src/i18n/preference.ts');
  let stored = null;
  const storage = { read: async () => stored, write: async value => { stored = value; } };
  const first = createPreference(storage);
  assert.equal(await first.restore(), 'en');
  await first.select('ur');
  const restored = await createPreference(storage).restore();
  assert.equal(restored, 'ur');
  assert.equal(directionFor(restored), 'rtl');
  assert.equal(directionFor('hi'), 'ltr');
});

test('shared catalog formats authored copy and parameterized notifications', () => {
  const { translate } = load('src/i18n/messages.ts');
  assert.equal(translate('ur', 'Language'), 'زبان');
  assert.equal(translate('hi', 'Email Address'), 'ईमेल पता');
  assert.match(translate('ar', 'Your introduction is now {stage}.', { stage: 'TEST' }), /TEST/);
});

test('switching locale preserves the live navigation tree', () => {
  const source = require('node:fs').readFileSync('src/app/_layout.tsx', 'utf8');
  assert.match(source, /<LocaleProvider direction=\{direction\}>/);
  assert.doesNotMatch(source, /key=\{(?:locale|direction)\}|reloadAsync\(/);
});

test('a rejected account preference survives refresh and retries only for its account', async () => {
  const { createPreference } = load('src/i18n/preference.ts');
  let stored = null;
  const storage = { read: async () => stored, write: async value => { stored = value; } };
  const preference = createPreference(storage);
  const account = { id: 4, preferredLocale: 'hi' };
  await preference.adopt(account);
  assert.equal(preference.locale(), 'hi');
  await preference.select('ur', account);
  await assert.rejects(preference.sync(account, async () => { throw new Error('offline'); }), /offline/);

  const restarted = createPreference(storage);
  assert.equal(await restarted.restore(), 'ur');
  assert.equal(restarted.pending({ id: 5 }), undefined);
  await restarted.adopt(account);
  assert.equal(restarted.locale(), 'ur');
  await restarted.sync(account, async locale => assert.equal(locale, 'ur'));
  assert.equal(restarted.pending(account), undefined);
  assert.equal(JSON.parse(stored).locale, 'ur');
  assert.deepEqual(JSON.parse(stored).retry, {});
});

test('native session adopts login and refresh preferences and writes the web contract', async () => {
  const { createAuthClient } = load('src/features/auth/api-client.ts');
  const seen = [];
  const profile = { id: 4, role: 'CUSTOMER', fullName: 'Technology', preferredLocale: 'hi' };
  const api = createAuthClient({
    native: true,
    baseUrl: 'https://example.test/api/v1',
    loadRefresh: async () => 'previous',
    saveRefresh: async () => {},
    fetcher: async (url, request) => {
      seen.push([new URL(url).pathname, request.method, request.body && JSON.parse(request.body)]);
      let data = { accessToken: 'test', refreshToken: 'new', profile, expiresIn: 900 };
      if (url.endsWith('/preferences')) {
        assert.equal(request.headers.get('Authorization'), 'Bearer test');
        profile.preferredLocale = JSON.parse(request.body).preferredLocale;
        data = { preferredLocale: profile.preferredLocale };
      }
      return Response.json({ data });
    },
  });
  assert.equal((await api.login('test@example.com', 'test', 'CUSTOMER')).profile.preferredLocale, 'hi');
  await api.saveLanguage('ar', 4);
  await assert.rejects(api.saveLanguage('ur', 9), /sign in again/);
  assert.equal(api.current().profile.preferredLocale, 'ar');
  assert.equal((await api.refresh()).profile.preferredLocale, 'ar');
  assert.deepEqual(seen.map(([path, method]) => [path, method]), [
    ['/api/v1/auth/mobile/login', 'POST'], ['/api/v1/auth/preferences', 'PATCH'], ['/api/v1/auth/mobile/refresh', 'POST'],
  ]);
  assert.deepEqual(seen[1][2], { preferredLocale: 'ar' });
});

test('localized headings preserve names, notifications preserve references, and dates use the selected locale', () => {
  const { translate, translateError } = load('src/i18n/messages.ts');
  const { notificationCopy } = load('src/i18n/notifications.ts');
  const { date, money } = load('src/features/workspace/domain.ts');
  assert.match(translate('ar', 'Hello, {value1}', { value1: 'Technology' }), /Technology/);
  assert.equal(translateError('ur', Object.assign(new Error('Incorrect email or password.'), { code: 'INVALID_CREDENTIALS_OR_ACCOUNT_UNAVAILABLE' })),
    'ای میل یا پاس ورڈ درست نہیں، یا اکاؤنٹ فی الحال دستیاب نہیں ہے۔');
  const body = notificationCopy('ur', { title: 'Withdrawal paid', body: 'Your AED 12.34 withdrawal has been marked paid. Reference: Technology-123' }).body;
  assert.match(body, /Technology-123/);
  assert.doesNotMatch(body, /withdrawal has been/);
  const admin = { title: 'Custom notification', body: 'User-entered Technology' };
  assert.deepEqual(notificationCopy('ar', admin), admin);
  assert.match(date('2026-12-15', 'hi'), /दिस/);
  assert.match(money('123456.78', 'AED', true, 'hi'), /1,23,456\.78/);
});
