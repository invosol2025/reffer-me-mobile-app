export type Role = 'freelancer' | 'customer';
export type Stage = 'SUBMITTED' | 'VERIFIED' | 'IN_PROCESS' | 'CLOSED' | 'LEAD_COMMISSION_ADDED_IN_WALLET';
export const stages: { value: Stage; label: string }[] = [
  { value: 'SUBMITTED', label: 'Submitted' }, { value: 'VERIFIED', label: 'Verified' },
  { value: 'IN_PROCESS', label: 'In process' }, { value: 'CLOSED', label: 'Closed' },
  { value: 'LEAD_COMMISSION_ADDED_IN_WALLET', label: 'Wallet credited' },
];
export const stageLabel = (stage: string) => stages.find(s => s.value === stage)?.label ?? label(stage);
export const label = (value?: string | null) => (value ?? '').replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
export function activityLabel(event: string) {
  const names: Record<string, string> = { INTRODUCED: 'Introduction submitted', STAGE_CHANGED: 'Status updated', FOLLOW_UP: 'Follow-up added', REWARD_APPROVED: 'Reward approved' };
  return names[event] ?? event.toLowerCase().replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
}
export const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase();
export const money = (value?: string | number | null, currency = 'AED', decimals = false) => `${currency} ${Number(value ?? 0).toLocaleString('en-AE', { minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: 2 })}`;
export const compactMoney = (value?: string | number | null, currency = 'AED') => `${currency} ${new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(value ?? 0))}`;
export function campaignDate(value?: string | null) {
  if (!value || Number.isNaN(Date.parse(value))) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Dubai' }).format(new Date(value));
}
export function date(value?: string | null) {
  if (!value || Number.isNaN(Date.parse(value))) return 'Not set';
  return new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Dubai' });
}
export type Resource = { id: number; originalName: string; mimeType?: string };
export type CustomField = { fieldKey: string; label: string; fieldType: 'TEXT' | 'NUMBER' | 'DATE' | 'BOOLEAN' | 'SELECT'; required: boolean; choices?: string[] };
export type Campaign = {
  id: number; name: string | null; companyName?: string; category?: string; productLine?: string; productBrief?: string;
  qualificationCriteria?: string; region?: string; countryCodes?: string[]; startsAt?: string | null; closesAt?: string | null;
  lifecycle: 'DRAFT' | 'ACTIVE' | 'INACTIVE' | 'CLOSED'; restrictionStatus?: string; isFeatured?: boolean;
  rewardKind?: 'FIXED' | 'PERCENTAGE'; currency?: string; fixedAmount?: string | null; percentageRate?: string;
  calculationBasis?: string; eligibilityTerms?: string; termsText?: string; termsRevision?: number; version: number;
  monthlyQualifiedLeadTarget?: number; leadCount?: number; wonCount?: number; isFavourite?: boolean; applied?: boolean;
  unavailable?: boolean; restricted?: boolean; guides?: Resource[]; customLeadFields?: CustomField[];
  capabilities?: { introduceLead?: boolean; edit?: boolean; changeStatus?: boolean; delete?: boolean };
};
export const reward = (c: Campaign) => c.rewardKind === 'PERCENTAGE' ? `${c.percentageRate}%` : money(c.fixedAmount, c.currency);
export type Activity = { id: number; eventType: string; note?: string | null; createdAt: string; followUpAt?: string; details?: Record<string, unknown> };
export type Reward = { id: number; version: number; amount: string; currency: string; status: string; walletCreditedAt?: string; statementReference?: string; campaignName?: string; freelancerName?: string; leadName?: string; createdAt?: string; events?: Activity[]; leadId?: number };
export type Lead = {
  id: number; fullName: string; email?: string | null; phone: string; whatsapp?: string; address?: string; companyName?: string;
  campaignId: number; campaignName?: string; freelancerName?: string; stage: Stage; introductionNotes?: string;
  wonAt?: string; interestedIn?: string; contactConsent?: boolean; createdAt: string; version: number; reward?: Reward | null; dealValue?: string; dealCurrency?: string;
  acceptedTermsSnapshot?: { reward?: { kind?: string; rewardKind?: string; currency?: string; percentageRate?: string } };
  attachments?: Resource[]; capabilities?: { changeStage?: boolean; followUp?: boolean }; restrictionStatus?: string; deletedAt?: string;
};
export type Profile = { id: number; role: string; fullName: string; email: string; mobile: string; city?: string; countryCode?: string; companyName?: string; emailNotifications?: boolean; photoFileId?: number | null; bio?: string };
export type Wallet = { currency: string; available: string; pending: string; reserved: string; paid: string };
export type Withdrawal = { id: number; amount: string; currency: string; status: string; createdAt: string; paidAt?: string; accountLastFour?: string; paymentReference?: string; rejectionReason?: string };
export type Payment = { id: number; campaignId: number; campaignName: string; campaignType: string; paymentMethod: string; createdAt: string; campaignClosesAt?: string; campaignAvailable?: boolean; amount?: string; currency?: string };
export type Notification = { id: number; title: string; body: string; createdAt: string; readAt?: string; deepLink?: string };
export type Reference = { categories: { code: string; label: string }[]; currencies: string[] };
export type Dashboard = { metrics: { activeCampaigns: number; leadsInPeriod: number; openLeads: number; wonInPeriod: number; wonDealValue: { currency: string; currentValue: string }[] }; series: { date: string; introduced: number; won: number }[] };
export type Plan = { amount?: string; monthlyAmount?: string; currency: string; version: number };
