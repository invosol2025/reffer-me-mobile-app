const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { startLaunchMotion } = require('./load-typescript.cjs')(path.join(__dirname, '../src/features/auth/launch-lifecycle.ts'));
const settle = () => new Promise(resolve => setImmediate(resolve));

test('normal animation releases startup once and cancels its deadline', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let complete;
  let ready = 0;
  const cleanup = startLaunchMotion({ reducedMotion: async () => false, animate: done => { complete = done; return () => {}; }, onReady: () => ready++ });
  await settle();
  assert.equal(ready, 0);
  complete(); complete();
  t.mock.timers.tick(5000);
  assert.equal(ready, 1);
  cleanup();
});

test('a missing native accessibility response cannot hold startup forever', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let resolveAccessibility;
  let animated = false;
  let ready = 0;
  const cleanup = startLaunchMotion({ reducedMotion: () => new Promise(resolve => { resolveAccessibility = resolve; }), animate: () => { animated = true; return () => {}; }, onReady: () => ready++ });
  await settle();
  t.mock.timers.tick(3000);
  assert.equal(ready, 1);
  resolveAccessibility(false);
  await settle();
  assert.equal(animated, false);
  assert.equal(ready, 1);
  cleanup();
});

test('a native animation that never reports completion has a bounded wait', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let ready = 0;
  let stopped = false;
  const cleanup = startLaunchMotion({ reducedMotion: async () => false, animate: () => () => { stopped = true; }, onReady: () => ready++ });
  await settle();
  t.mock.timers.tick(2999);
  assert.equal(ready, 0);
  t.mock.timers.tick(1);
  assert.equal(ready, 1);
  cleanup();
  assert.equal(stopped, true);
});

test('reduced motion skips the animation and unmount ignores late callbacks', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let ready = 0;
  const cleanup = startLaunchMotion({ reducedMotion: async () => true, animate: () => { throw Error('Animation must be skipped'); }, onReady: () => ready++ });
  await settle();
  assert.equal(ready, 1);
  cleanup();
  const cancel = startLaunchMotion({ reducedMotion: async () => false, animate: () => { throw Error('Unmounted animation must not start'); }, onReady: () => ready++ });
  cancel();
  await settle();
  t.mock.timers.tick(5000);
  assert.equal(ready, 1);
});

test('an unavailable accessibility API falls through to the app', async () => {
  let ready = 0;
  const cleanup = startLaunchMotion({ reducedMotion: async () => { throw Error('Native accessibility unavailable'); }, animate: () => () => {}, onReady: () => ready++ });
  await settle();
  assert.equal(ready, 1);
  cleanup();
});
