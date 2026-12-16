import { formatLocale, translate } from './messages';
import type { Locale } from './preference';

const stageNames = {
  submitted: 'Submitted', verified: 'Verified', in_process: 'In process',
  closed: 'Closed', lead_commission_added_in_wallet: 'Wallet credited',
} as const;

const staticBodies = new Set([
  'New introduction', 'Referral reward recorded', 'Commission added to wallet',
  'Reward payment scheduled', 'Reward payment recorded',
]);

export function notificationCopy(locale: Locale, notification: { title: string; body: string }) {
  const { title } = notification;
  let { body } = notification;
  const stage = title === 'Lead status updated' && /^Your introduction is now (submitted|verified|in_process|closed|lead_commission_added_in_wallet)\.$/.exec(body);
  const requested = title === 'Withdrawal requested' && /^([A-Z]{3}) ([0-9]+\.[0-9]{2}) is awaiting payment review\.$/.exec(body);
  const paid = title === 'Withdrawal paid' && /^Your ([A-Z]{3}) ([0-9]+\.[0-9]{2}) withdrawal has been marked paid\. Reference: (.*)$/.exec(body);
  const amount = (input: string) => new Intl.NumberFormat(formatLocale(locale), { minimumFractionDigits: 2 }).format(Number(input));

  if (stage) body = translate(locale, 'Your introduction is now {stage}.', { stage: translate(locale, stageNames[stage[1] as keyof typeof stageNames]) });
  else if (requested) body = translate(locale, '{currency} {amount} is awaiting payment review.', { currency: requested[1], amount: amount(requested[2]) });
  else if (paid) body = translate(locale, 'Your {currency} {amount} withdrawal has been marked paid. Reference: {reference}', { currency: paid[1], amount: amount(paid[2]), reference: paid[3] });
  else if (staticBodies.has(title)) body = translate(locale, body);
  return { title: translate(locale, title), body };
}
