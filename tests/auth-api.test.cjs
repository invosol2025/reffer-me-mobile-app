const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const source = path.join(__dirname, '../src/features/auth/api-client.ts');
const compiled = new Module(source, module);
compiled.filename = source;
compiled.paths = module.paths;
compiled._compile(ts.transpileModule(fs.readFileSync(source, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, source);
const { createAuthClient, ApiError } = compiled.exports;
const profile = { id: 1, fullName: 'Test User', email: 'test@example.com', role: 'FREELANCER', approvalStatus: 'APPROVED' };
const session = (name = 'old') => ({ accessToken: name, refreshToken: `${name}-refresh-token`, expiresIn: 900, profile });
const ok = data => Response.json({ data });
const expired = () => Response.json({ error: { code: 'UNAUTHORIZED', message: 'Session expired' } }, { status: 401 });
function fixture(fetcher, native = true, stored = null) {
  const saves = [];
  const client = createAuthClient({ baseUrl: 'https://api.example.com/api/v1', native, fetcher, loadRefresh: async () => stored, saveRefresh: async token => { stored = token; saves.push(token); } });
  return { client, saves };
}
const tick = () => new Promise(resolve => setImmediate(resolve));

test('a startup refresh timeout preserves the saved login for a later retry', async () => {
  let attempts = 0;
  const { client, saves } = fixture(async (url, options) => {
    attempts++;
    if (attempts > 1) return ok(session('retried'));
    return new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('Aborted')), { once: true });
    });
  }, true, 'saved-token');
  await assert.rejects(client.refresh({ timeoutMs: 5 }), error => error instanceof ApiError && error.status === 0);
  assert.equal(client.current(), null);
  assert.deepEqual(saves, []);
  assert.equal((await client.refresh()).accessToken, 'retried');
  assert.deepEqual(saves, ['retried-refresh-token']);
});

test('native sign in sends normalized credentials and persists only the refresh token', async () => {
  const { client, saves } = fixture(async (url, options) => {
    assert.ok(url.endsWith('/auth/mobile/login'));
    assert.equal(options.credentials, 'omit');
    assert.deepEqual(JSON.parse(options.body), { email: 'test@example.com', password: 'Secret123!', role: 'FREELANCER' });
    return ok(session());
  });
  await client.login(' TEST@example.com ', 'Secret123!', 'freelancer');
  assert.deepEqual(saves, ['old-refresh-token']);
  assert.deepEqual(client.current().profile, profile);
});

test('concurrent protected requests rotate refresh token once and retry with the new access token', async () => {
  let refreshCount = 0;
  const { client, saves } = fixture(async (url, options) => {
    if (url.endsWith('/login')) return ok(session());
    if (url.endsWith('/refresh')) { refreshCount++; await tick(); return ok(session('new')); }
    return options.headers.get('Authorization') === 'Bearer old' ? expired() : ok(profile);
  });
  await client.login(profile.email, 'Secret123!', 'freelancer');
  assert.deepEqual(await Promise.all([client.authenticated('/auth/me'), client.authenticated('/auth/me')]), [profile, profile]);
  assert.equal(refreshCount, 1);
  assert.deepEqual(saves, ['old-refresh-token', 'new-refresh-token']);
});

test('expired refresh clears stored credentials and does not loop', async () => {
  let count = 0;
  const { client, saves } = fixture(async url => { count++; return url.endsWith('/login') ? ok(session()) : expired(); });
  await client.login(profile.email, 'Secret123!', 'freelancer');
  await assert.rejects(client.authenticated('/auth/me'), error => error instanceof ApiError && error.code === 'SESSION_EXPIRED');
  assert.equal(count, 3);
  assert.equal(client.current(), null);
  assert.equal(saves.at(-1), null);
});

test('late refresh response cannot restore a signed-out session or rewrite credentials', async () => {
  let finish;
  const { client, saves } = fixture(async url => {
    if (url.endsWith('/login')) return ok(session());
    if (url.endsWith('/logout')) return new Response(null, { status: 204 });
    return new Promise(resolve => { finish = () => resolve(ok(session('late'))); });
  });
  await client.login(profile.email, 'Secret123!', 'freelancer');
  const pending = client.refresh();
  await tick();
  await client.logout();
  finish();
  assert.equal(await pending, null);
  assert.equal(client.current(), null);
  assert.deepEqual(saves, ['old-refresh-token', null]);
});

test('browser sessions use httpOnly cookie endpoints without exposing refresh tokens', async () => {
  const { client, saves } = fixture(async (url, options) => {
    assert.equal(options.credentials, 'include');
    assert.ok(!url.includes('/mobile/'));
    if (url.endsWith('/refresh')) assert.equal(options.body, undefined);
    return ok({ accessToken: 'cookie-session', expiresIn: 900, profile });
  }, false);
  await client.login(profile.email, 'Secret123!', 'freelancer');
  await client.refresh();
  assert.deepEqual(saves, []);
  assert.equal(client.current().refreshToken, undefined);
});

test('restores native sessions using SecureStore adapter and rotates persisted token', async () => {
  const { client, saves } = fixture(async (url, options) => {
    assert.ok(url.endsWith('/auth/mobile/refresh'));
    assert.deepEqual(JSON.parse(options.body), { refreshToken: 'saved-token' });
    return ok(session('restored'));
  }, true, 'saved-token');
  assert.equal((await client.refresh()).accessToken, 'restored');
  assert.deepEqual(saves, ['restored-refresh-token']);
});

test('signup and reset scoped credentials are sent separately from login sessions', async () => {
  const { client } = fixture(async (url, options) => {
    assert.ok(url.endsWith('/auth/signup/42/verify-email'));
    assert.equal(options.headers.get('Authorization'), 'Bearer draft-token');
    assert.deepEqual(JSON.parse(options.body), { otp: '738291' });
    return ok({ verified: true });
  });
  assert.deepEqual(await client.request('/auth/signup/42/verify-email', client.json('POST', { otp: '738291' }), 'draft-token'), { verified: true });
  assert.equal(client.current(), null);
});

test('multipart requests let the runtime set the boundary and preserve API errors', async () => {
  let count = 0;
  const { client } = fixture(async (url, options) => {
    count++;
    if (count === 1) { assert.equal(options.headers.has('Content-Type'), false); return ok({ id: 9 }); }
    return Response.json({ error: { code: 'ACCOUNT_PENDING_APPROVAL', message: 'Your application is awaiting approval.' } }, { status: 403 });
  });
  const form = new FormData(); form.append('file', new Blob(['%PDF']), 'test.pdf');
  await client.request('/uploads/9/content', { method: 'PUT', body: form }, 'draft');
  await assert.rejects(client.login(profile.email, 'Secret123!', 'freelancer'), error => error.code === 'ACCOUNT_PENDING_APPROVAL' && error.message === 'Your application is awaiting approval.');
});

test('failed browser logout keeps the cookie session visible for retry', async () => {
  const { client } = fixture(async url => {
    if (url.endsWith('/login')) return ok(session());
    throw new Error('Connection lost');
  }, false);
  await client.login(profile.email, 'Secret123!', 'freelancer');
  await assert.rejects(client.logout(), error => error instanceof ApiError && error.code === 'NETWORK_ERROR');
  assert.equal(client.current().accessToken, 'old');
});

test('native logout deletes local credentials even when the device is offline', async () => {
  const { client, saves } = fixture(async url => {
    if (url.endsWith('/login')) return ok(session());
    throw new Error('Connection lost');
  });
  await client.login(profile.email, 'Secret123!', 'freelancer');
  await client.logout();
  assert.equal(client.current(), null);
  assert.equal(saves.at(-1), null);
});
