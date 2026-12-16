const assert = require('node:assert/strict');
const test = require('node:test');
const { resolve } = require('node:path');
const compile = require('./load-typescript.cjs');
const load = path => compile(resolve(__dirname, path));
const { stages, campaignDate } = load('../src/features/workspace/domain.ts');
const { STAGES } = load('../../refferme-backend/src/customer/customer.helpers.ts');
const { searchCustomer, readRewardStatement, percentageReward, notificationTarget } = load('../src/features/workspace/customer-api.ts');

test('mobile lead filters use the actual backend stage contract', () => {
  assert.deepEqual(stages.map(stage => stage.value), STAGES);
});
test('server search reads later pages independently for campaigns and leads', async () => {
  const calls = [];
  const result = await searchCustomer(async path => {
    calls.push(path);
    const page = Number(new URL('http://test' + path).searchParams.get('page'));
    return { campaigns: page === 1 ? [{ id: 1, name: 'Found', lifecycle: 'DRAFT' }] : [], leads: [{ id: page, fullName: `Lead ${page}`, stage: 'SUBMITTED', campaignId: 1 }], navigation: [], pagination: { campaigns: { hasMore: false }, leads: { hasMore: page < 2 } } };
  }, 'A & B');
  assert.equal(result.campaigns.length, 1);
  assert.equal(result.leads.length, 2);
  assert.equal(calls.length, 2);
  assert(calls[0].includes('q=A%20%26%20B'));
});
test('reward statement retains activity from every backend page', async () => {
  const statement = await readRewardStatement(async path => {
    const page = Number(new URL('http://test' + path).searchParams.get('page'));
    return { id: 5, version: 2, amount: '750', currency: 'AED', status: 'APPROVED', events: [{ id: page, eventType: 'REWARD_APPROVED', createdAt: '2026-12-15' }], eventsPage: { hasMore: page === 1 } };
  }, '/rewards/5/statement');
  assert.deepEqual(statement.events.map(event => event.id), [1, 2]);
  assert.equal(statement.version, 2);
});
test('percentage commissions use the accepted reward snapshot rather than current campaign terms', () => {
  assert.equal(percentageReward({ acceptedTermsSnapshot: { reward: { kind: 'FIXED', currency: 'AED' } } }), undefined);
  assert.deepEqual(percentageReward({ acceptedTermsSnapshot: { reward: { kind: 'PERCENTAGE', currency: 'AED', percentageRate: '10' } } }), { kind: 'PERCENTAGE', currency: 'AED', percentageRate: '10' });
});

test('notification links only open supported customer destinations', () => {
  assert.equal(notificationTarget('/me/profile'),'/customer/profile');
  assert.equal(notificationTarget('/customer/leads/12'),'/customer/leads/12');
  assert.equal(notificationTarget('/customer/rewards/4'),'/customer/rewards/4');
  assert.equal(notificationTarget('/customer/support/5'),undefined);
  assert.equal(notificationTarget('https://example.com/customer/leads/12'),undefined);
});

test('campaign calendar dates survive UTC API serialization at the UAE midnight boundary', () => {
  assert.equal(campaignDate('2026-12-14T20:00:00.000Z'),'2026-12-15');
  assert.equal(campaignDate('2026-12-15T22:00:00.000Z'),'2026-12-16');
  assert.equal(campaignDate('2026-12-15'),'2026-12-15');
  assert.equal(campaignDate(null),'');
});
