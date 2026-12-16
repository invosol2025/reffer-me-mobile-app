const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('./load-typescript.cjs');
const root = path.resolve(__dirname, '..');
const mobile = name => load(path.join(root, 'src/features/auth', name + '.ts'));
const webRoot = process.env.MOBILE_WEB_PROJECT || [path.resolve(root, '../reffer-me/refferme-frontend'), path.resolve(root, '../reffer-me')].find(dir => require('node:fs').existsSync(path.join(dir, 'src/lib/locations.ts')));
const web = name => load(path.join(webRoot, 'src', name + '.ts'));
const payments = mobile('payout-details');
const webPayments = web('features/freelancer/payout-details');
const { paymentPayload } = mobile('signup-payload');
const locations = mobile('locations');
const webLocations = web('lib/locations');

const bank = { method: 'BANK_TRANSFER', paymentMethod: 'Bank Transfer', holderName: ' Mobile User ', bankName: ' Example Bank ', accountNumber: ' AE070331234567890123456 ' };
const wallet = provider => ({ method: 'LOCAL_WALLET', holderName: ' Mobile User ', walletProvider: provider, walletNumber: '+971 50 123 4567' });

test('all web signup country and region options are available on mobile', () => {
  assert.deepEqual(locations.countryOptions, webLocations.countryOptions.map(({ value, label }) => ({ value, label })));
  assert.ok(locations.countryOptions.length > 200);
  for (const country of ['AE', 'PK', 'GB', 'US', 'AQ']) assert.deepEqual(locations.regionOptions(country), webLocations.regionOptions(country));
});

test('mobile cities match web countries and allow free text only when the dataset is empty', () => {
  for (const country of ['AE', 'PK', 'GB', 'US', 'AQ']) assert.deepEqual(locations.cityOptions(country), webLocations.cityOptions(country));
  assert.equal(locations.validCountryCity('AE', 'Dubai'), true);
  assert.equal(locations.validCountryCity('AE', 'Karachi'), false);
  assert.equal(locations.validCountryCity('XX', 'Dubai'), false);
  assert.equal(locations.validCountryCity('AQ', 'Research Station'), true);
  assert.equal(locations.validCountryCity('AQ', ''), false);
});

test('bank and all three wallet options normalize and validate exactly like web signup', () => {
  assert.deepEqual(payments.UAE_WALLETS, webPayments.UAE_WALLETS);
  for (const details of [bank, ...payments.UAE_WALLETS.map(option => wallet(option.value))]) {
    assert.deepEqual(payments.normalizedPayout(details), webPayments.normalizedPayout(details));
    assert.deepEqual(payments.payoutErrors(details), {});
    assert.deepEqual(payments.payoutErrors(details), webPayments.payoutErrors(details));
  }
});

test('missing bank/wallet fields have the same validation errors as web signup', () => {
  for (const details of [payments.bankDetailsPayout(payments.emptyPayout()), { ...bank, bankName: '' }, { ...bank, accountNumber: '' }, { ...wallet('PAYIT'), holderName: '' }, { ...wallet('DU_PAY'), walletNumber: '+971123' }, wallet('UNKNOWN')]) {
    assert.ok(Object.keys(payments.payoutErrors(details)).length);
    assert.deepEqual(payments.payoutErrors(details), webPayments.payoutErrors(details));
  }
});

test('submission includes primary, secondary and every additional payment account', () => {
  const accounts = [bank, wallet('PAYIT'), wallet('DU_PAY'), bank];
  const body = paymentPayload(false, accounts);
  assert.deepEqual(body.payoutDetails, webPayments.normalizedPayout(accounts[0]));
  assert.deepEqual(body.secondaryPayoutDetails, webPayments.normalizedPayout(accounts[1]));
  assert.deepEqual(body.additionalPayoutDetails, accounts.slice(2).map(webPayments.normalizedPayout));
  assert.deepEqual(paymentPayload(false, [bank]).additionalPayoutDetails, []);
  assert.equal(paymentPayload(false, [bank]).secondaryPayoutDetails, null);
});

test('add payment details later explicitly clears every payout slot in the API payload', () => {
  assert.deepEqual(paymentPayload(true, [bank, wallet('PAYIT'), bank]), { payoutDetails: null, secondaryPayoutDetails: null, additionalPayoutDetails: null });
});

test('phone and password validation match web auth rules', () => {
  const validation = mobile('validation');
  const webPhone = web('lib/phone');
  for (const value of ['+971501234567', '+923001234567', '+442079460123', '+14155552671', '+971123', '123456', '']) {
    assert.equal(validation.isPhone(value), webPhone.isInternationalPhoneNumber(value));
  }
  assert.equal(validation.isEmail('a'.repeat(255) + '@example.com'), false);
  for (const password of ['1234567', '12345678', '123456789012', '1234567890123']) {
    assert.equal(Boolean(validation.validatePasswords(password, password).password), password.length < 8 || password.length > 12);
  }
});
