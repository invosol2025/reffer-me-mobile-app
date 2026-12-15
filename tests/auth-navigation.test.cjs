const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

const source = readFileSync(resolve(__dirname, '../src/features/auth/use-auth-navigation.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const calls = [];
const focusEffects = [];
let fail = false;
const hookExports = {};
runInNewContext(compiled, {
  exports: hookExports,
  require(name) {
    if (name === 'react') return { useRef: value => ({ current: value }), useCallback: fn => fn };
    if (name === 'expo-router') return {
      useFocusEffect: effect => { focusEffects.push(effect); effect(); },
      router: { navigate: href => { if (fail) throw new Error('Navigation failed'); calls.push(href); } },
    };
    throw new Error(`Unexpected import ${name}`);
  },
});
const navigate = hookExports.useAuthNavigation();
let roleUpdates = 0;
navigate('/auth/sign-up', () => roleUpdates++);
navigate('/auth/sign-up', () => roleUpdates++);
navigate('/auth/forgot-password');
assert.deepEqual(calls, ['/auth/sign-up']);
assert.equal(roleUpdates, 1);

// Returning to login permits another navigation without a timer.
focusEffects[0]();
navigate('/auth/sign-up');
assert.deepEqual(calls, ['/auth/sign-up', '/auth/sign-up']);

// A synchronous navigation failure must not permanently lock the link.
focusEffects[0]();
fail = true;
assert.throws(() => navigate('/auth/forgot-password'), /Navigation failed/);
fail = false;
navigate('/auth/forgot-password');
assert.equal(calls.at(-1), '/auth/forgot-password');
console.log('Auth navigation: rapid taps blocked, return navigation and failure recovery passed.');

// Exercise the actual Welcome handlers so guarding only Login cannot pass.
for (const filename of ['welcome-screen.tsx', 'welcome-screen-classic.tsx']) {
  const screenSource = readFileSync(resolve(__dirname, '../src/features/auth/screens', filename), 'utf8');
  const screenCode = ts.transpileModule(screenSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const screenExports = {};
  runInNewContext(screenCode, {
    exports: screenExports,
    require(name) {
      if (name === 'react/jsx-runtime') return require(name);
      if (name === 'react-native') return { View: 'View', ScrollView: 'ScrollView', StyleSheet: { create: x => x, absoluteFill: {} }, useWindowDimensions: () => ({ height: 874 }) };
      if (name === 'expo-router') return { Redirect: 'Redirect', router: { push: () => assert.fail('Welcome must not push unguarded routes') } };
      if (name === 'react-native-safe-area-context') return { useSafeAreaInsets: () => ({ top: 24, bottom: 24 }) };
      if (name === 'expo-status-bar') return { StatusBar: 'StatusBar' };
      if (name === 'expo-image') return { Image: 'Image' };
      if (name === '../auth-context') return { useAuth: () => ({ role: 'freelancer', chooseRole() {}, session: null }) };
      if (name === '../use-auth-navigation') return hookExports;
      if (name === '../theme') return { colors: {}, spacing: {}, screenLayout: { horizontalPadding: 20 } };
      if (name === '../components/ui') return { Brand: 'Brand', Button: 'Button', Copy: 'Copy', TextAction: 'TextAction', AccountSwitch: 'AccountSwitch' };
      if (name === '../components/account-role-card') return { AccountRoleCard: 'AccountRoleCard' };
      if (name === '../components/welcome-video-background') return { WelcomeVideoBackground: 'WelcomeVideoBackground' };
      if (name.endsWith('.png')) return 1;
      throw new Error(`Unexpected screen import ${name}`);
    },
  });
  const tree = screenExports.default();
  const controls = [];
  function visit(node) {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== 'object') return;
    if (node.type === 'Button' || node.type === 'TextAction') controls.push(node.props);
    visit(node.props?.children);
  }
  visit(tree);
  const login = controls.find(p => p.label === 'Log in');
  const signup = controls.find(p => p.children === 'Create account');
  assert.ok(login && signup);
  const refocus = focusEffects.at(-1);
  for (const [control, href] of [[login, '/auth/sign-in'], [signup, '/auth/sign-up']]) {
    refocus();
    const before = calls.length;
    control.onPress();
    control.onPress();
    assert.equal(calls.length, before + 1, `${filename}: double tap must navigate once`);
    assert.equal(calls.at(-1), href);
  }
  refocus();
  const before = calls.length;
  login.onPress();
  signup.onPress();
  assert.equal(calls.length, before + 1, `${filename}: mixed rapid taps must navigate once`);
}
console.log('Both Welcome layouts: Login, Create account, mixed rapid taps and refocus passed.');
