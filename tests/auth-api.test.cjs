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

test('missing routes show readable feedback without internal HTTP methods or paths', async () => {
  for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']) {
    const { client } = fixture(async () => Response.json({ error: { code: 'NOT_FOUND', message: `Cannot ${method} /api/v1/auth/mobile/login` } }, { status: 404 }));
    await assert.rejects(client.login(profile.email, 'Secret123!', 'freelancer'), error =>
      error instanceof ApiError && error.status === 404 && error.code === 'NOT_FOUND' &&
      error.message === 'We could not sign you in. Please try again shortly.');
  }
});

test('malformed error and success responses use readable fallback messages', async () => {
  for (const response of [
    () => new Response('<html>Cannot POST /api/v1/auth/mobile/login</html>', { status: 404 }),
    () => Response.json({ error: { message: { path: '/api/v1/auth/mobile/login' } } }, { status: 400 }),
  ]) {
    const { client } = fixture(async () => response());
    await assert.rejects(client.request('/example'), error => error.message === 'We could not complete this request. Please try again shortly.');
  }
  for (const body of [null, 'unexpected', {}]) {
    const { client } = fixture(async () => Response.json(body));
    await assert.rejects(client.request('/example'), error => error.code === 'INVALID_RESPONSE' && error.message === 'We could not load this information. Please try again.');
  }
});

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

test('rejected protected requests end the login without refreshing or retrying', async () => {
  let refreshCount = 0;
  const { client, saves } = fixture(async url => {
    if (url.endsWith('/login')) return ok(session());
    if (url.endsWith('/refresh')) { refreshCount++; return ok(session('new')); }
    return expired();
  });
  await client.login(profile.email, 'Secret123!', 'freelancer');
  const changes = [];
  client.subscribe(value => changes.push(value));
  const results = await Promise.allSettled([client.authenticated('/auth/me'), client.authenticated('/auth/me')]);
  assert.ok(results.every(result => result.status === 'rejected'));
  assert.equal(refreshCount, 0);
  assert.equal(client.current(), null);
  assert.deepEqual(changes, [null]);
  assert.deepEqual(saves, ['old-refresh-token', null]);
});

test('expired startup refresh clears stored credentials and does not loop', async () => {
  let count = 0;
  const { client, saves } = fixture(async () => { count++; return expired(); }, true, 'expired-refresh-token');
  assert.equal(await client.refresh(), null);
  assert.equal(count, 1);
  assert.equal(client.current(), null);
  assert.deepEqual(saves, [null]);
});

test('account rejection ends login but a resource permission denial does not', async () => {
  for (const code of ['ACCOUNT_IS_UNAVAILABLE', 'RESOURCE_FORBIDDEN']) {
    const { client } = fixture(async url => url.endsWith('/login') ? ok(session()) : Response.json({ error: { code, message: 'Unavailable' } }, { status: 403 }));
    await client.login(profile.email, 'Secret123!', 'freelancer');
    await assert.rejects(client.authenticated('/protected'));
    assert.equal(client.current() === null, code === 'ACCOUNT_IS_UNAVAILABLE');
  }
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


test('network failures describe the user task without server jargon or repeated retry instructions', async () => {
  for (const [route, method, expected] of [
    ['/auth/mobile/login','POST','Sign in is unavailable right now.'],
    ['/freelancer/campaigns','GET','Campaigns could not be loaded.'],
    ['/freelancer/leads?limit=100','GET','Your leads could not be loaded.'],
    ['/me/profile','PATCH','We could not complete this action.'],
  ]) {
    const { client } = fixture(async () => { throw new TypeError('Failed to fetch'); });
    await assert.rejects(client.request(route, {method}), e => e instanceof ApiError && e.code === 'NETWORK_ERROR' && e.message === expected && !/server|connection|try again/i.test(e.message));
  }
});


test('wrong sign-in credentials show only incorrect email or password and preserve error metadata', async () => {
  for (const native of [true, false]) {
    const { client, saves } = fixture(async () => Response.json({error:{code:'INVALID_CREDENTIALS_OR_ACCOUNT_UNAVAILABLE',message:'Invalid credentials or account unavailable'}},{status:401}), native);
    await assert.rejects(client.login('wrong@example.com','WrongPassword!','freelancer'), e => e instanceof ApiError && e.status === 401 && e.code === 'INVALID_CREDENTIALS_OR_ACCOUNT_UNAVAILABLE' && e.message === 'Incorrect email or password.');
    assert.equal(client.current(),null);assert.deepEqual(saves,[]);
  }
  const pending='Your account is awaiting admin approval.';
  const { client }=fixture(async()=>Response.json({error:{code:'ACCOUNT_PENDING_APPROVAL',message:pending}},{status:403}));
  await assert.rejects(client.login('pending@example.com','ExamplePassword!','freelancer'), e=>e.message===pending && e.code==='ACCOUNT_PENDING_APPROVAL');
});


test('profile responses update displayed account fields without changing authority or reviving stale sessions', async () => {
  let resolveProfile;
  let pending = false;
  const { client } = fixture(async url => {
    if (url.endsWith('/auth/mobile/login')) return ok(session());
    if (url.endsWith('/auth/mobile/logout')) return new Response(null, {status:204});
    if (pending) return new Promise(resolve => {resolveProfile=resolve;});
    return ok({...profile, fullName:'Updated Customer', mobile:'+971501234567',role:'ADMIN'});
  });
  await client.login(profile.email,'Secret123!','freelancer');
  await client.authenticated('/me/profile');
  assert.equal(client.current().profile.fullName,'Updated Customer');
  assert.equal(client.current().profile.mobile,'+971501234567');
  assert.equal(client.current().profile.role,'FREELANCER');
  pending = true;
  const late = client.authenticated('/me/profile');await tick();await client.logout();
  resolveProfile(ok({...profile,fullName:'Stale',mobile:'+971501234568'}));await late;
  assert.equal(client.current(),null);
});


test('private downloads keep bytes and MIME while rejected downloads end the session', async () => {
  let reject = false;
  const {client}=fixture(async url=>url.endsWith('/auth/mobile/login')?ok(session()):reject?expired():new Response('%PDF-file',{headers:{'content-type':'application/pdf'}}));
  await client.login(profile.email,'Secret123!','freelancer');
  const file=await client.download('/files/1/download');assert.equal(file.mime,'application/pdf');assert.equal(new TextDecoder().decode(file.bytes),'%PDF-file');
  reject=true;await assert.rejects(client.download('/files/1/download'), e=>e.status===401);assert.equal(client.current(),null);
});
