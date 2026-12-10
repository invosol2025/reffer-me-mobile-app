import { normalizedPayout, type PayoutDetails } from './payout-details';

export function paymentPayload(skip: boolean, accounts: PayoutDetails[]) {
  if (skip) return { payoutDetails: null, secondaryPayoutDetails: null, additionalPayoutDetails: null };
  return {
    payoutDetails: normalizedPayout(accounts[0]),
    secondaryPayoutDetails: accounts[1] ? normalizedPayout(accounts[1]) : null,
    additionalPayoutDetails: accounts.slice(2).map(normalizedPayout),
  };
}
