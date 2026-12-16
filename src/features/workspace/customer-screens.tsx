import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '../auth/auth-context';
import { Button, Copy, Field, FieldError } from '../auth/components/ui';
import { colors } from '../auth/theme';
import { Icon } from '../auth/components/icon';
import { errorMessage } from '../auth/api-client';
import { notificationTarget, percentageReward, type CustomerSearch } from './customer-api';
import { CampaignCounts, CampaignMetric, CampaignPaymentRow, CampaignSummary } from './customer-campaign-components';
import { ActionRow, ActivityEntry, Badge, BannerAction, BannerActionSkeleton, Card, Check, ContactActions, ContentSection, DetailRow, Dialog, Empty, WorkspaceBanner, Metric, MetricSkeleton, Muted, RequestError, Search, Section, Skeleton, Success, TextLink, Workspace, go, s } from './components';
import { command, requestKey, useCollection, useCommand, useResource } from './data';
import { compactMoney, date, label, money, stageLabel, stages, type Activity, type Campaign, type Dashboard, type Lead, type Notification, type Payment, type Profile, type Reward, type Role, type Stage } from './domain';
import { DateField } from './date-field';
import { parseCalendarDate } from './calendar';
import { openResource } from './freelancer-screens';

export function OverviewScreen() {
  const { session } = useAuth();
  const dashboard = useResource<Dashboard>('/customer/dashboard');
  const campaigns = useCollection<Campaign>('/customer/campaigns');
  const profile = useResource<Profile>('/me/profile');
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const visibleCampaigns = term ? (campaigns.data ?? []).filter(c => [c.name, c.companyName, c.category, c.productLine].some(value => value?.toLowerCase().includes(term))) : (campaigns.data ?? []).slice(0, 2);
  const d = dashboard.data;
  const m = d?.metrics;
  const dealCurrency = m?.wonDealValue[0]?.currency || 'AED';
  const reload = () => { void dashboard.reload(); void campaigns.reload(); void profile.reload(); };
  return <Workspace role="customer" title={`Hello, ${session?.profile.fullName.split(' ')[0] ?? ''}`} greeting active="overview" onRefresh={reload} refreshing={(dashboard.loading || campaigns.loading) && Boolean(d || campaigns.data)}>
    <Search value={query} onChange={setQuery} placeholder="Search campaigns" />
    <WorkspaceBanner eyebrow={profile.data?.companyName?.toUpperCase() || 'BUSINESS OVERVIEW'} title="This month" footerAction={m ? <BannerAction title={`${m.openLeads} open leads`} label="View leads" accessibilityLabel={`View leads · ${m.openLeads}`} onPress={() => go('/customer/leads')} /> : dashboard.loading ? <BannerActionSkeleton /> : undefined}>
      {m ? <View style={s.metricsRow}><Metric compact plain inverse prominent valueFirst label="Introduced leads" value={m.leadsInPeriod} hint={`${m.activeCampaigns} active campaigns`} /><Metric compact plain inverse prominent valueFirst unitBefore label="Closed deal value" value={compactMoney(m.wonDealValue[0]?.currentValue, dealCurrency).replace(dealCurrency + ' ', '')} unit={dealCurrency} hint={`${m.wonInPeriod} closed deals`} /></View> : dashboard.loading ? <View style={s.metricsRow}><MetricSkeleton compact /><MetricSkeleton compact /></View> : null}
    </WorkspaceBanner>
    <RequestError message={dashboard.error || campaigns.error || profile.error} onRetry={reload} />
    <Section title={term ? 'Campaign results' : 'Your campaigns'} action={<TextLink icon="plus" onPress={() => go('/customer/campaigns/new')}>New campaign</TextLink>}>
      {campaigns.loading && !campaigns.data ? <Skeleton cards={2} /> : visibleCampaigns.length ? visibleCampaigns.map(c => <CampaignSummary compact key={c.id} campaign={c} onPress={() => go(c.lifecycle === 'DRAFT' ? `/customer/campaigns/new?draft=${c.id}` : `/customer/campaigns/${c.id}`)} />) : !campaigns.error && <Empty title={term ? 'No matching campaigns.' : 'No campaigns yet.'} detail={term ? 'Try another campaign name or company.' : 'Create your first campaign to receive introductions.'} />}
      <Button compact variant="secondary" label="View all campaigns" icon="arrow-right" onPress={() => go('/customer/campaigns')} />
    </Section>

  </Workspace>;
}
export { CustomerCampaignsScreen, CustomerCampaignDetailScreen } from './customer-campaign-screens';

export function LeadDetailScreen({ role }: { role: Role }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lead = useResource<Lead>(id ? `/${role}/leads/${id}` : null);
  const history = useCollection<Activity>(id ? `/leads/${id}/activities` : null);
  const l = lead.data;
  const percentage = percentageReward(l);
  const [dialog, setDialog] = useState<'followup' | 'confirmReward' | 'approve' | 'close' | null>(null);
  const [eligibility, setEligibility] = useState(false);
  const [success, setSuccess] = useState('');
  const [note, setNote] = useState('');
  const [followAt, setFollowAt] = useState('');
  const [dealValue, setDealValue] = useState('');
  const [outcomeReference, setOutcomeReference] = useState('');
  const [outcomeDescription, setOutcomeDescription] = useState('');
  const [calculationBase, setCalculationBase] = useState('');
  const action = useCommand();
  const approvalKey = useRef(requestKey());
  const rewardKey = useRef(requestKey());
  const index = stages.findIndex(s => s.value === l?.stage);
  const progressIndex = index;
  const hasLeadAction = role === 'customer' && Boolean(l && (l.capabilities?.changeStage || l.stage === 'CLOSED' || l.stage === 'LEAD_COMMISSION_ADDED_IN_WALLET'));
  const canFollowUp = role === 'customer' && Boolean(l?.capabilities?.followUp);
  const hasLeadFooter = hasLeadAction || canFollowUp;
  const openFollowUp = () => { action.setError(''); setNote(''); setFollowAt(''); setDialog('followup'); };
  const closed = l?.stage === 'CLOSED' || l?.stage === 'LEAD_COMMISSION_ADDED_IN_WALLET';
  const nextLabel = l?.stage === 'SUBMITTED' ? 'Mark verified' : l?.stage === 'VERIFIED' ? 'Move to in process' : l?.stage === 'IN_PROCESS' ? 'Close lead' : l?.stage === 'CLOSED' && !l.reward ? 'Confirm referral reward' : l?.reward?.status === 'PENDING_APPROVAL' ? 'Review & approve reward' : 'View reward statement';
  const rowActionLabel = l?.stage === 'SUBMITTED' ? 'Verify lead' : l?.stage === 'VERIFIED' ? 'In process' : l?.stage === 'IN_PROCESS' ? 'Close lead' : l?.stage === 'CLOSED' && !l.reward ? 'Confirm reward' : l?.reward?.status === 'PENDING_APPROVAL' ? 'Review reward' : 'View statement';
  const reload = () => { void lead.reload(); void history.reload(); };
  function stage(target: Stage) {
    if (!l) return;
    void action.run(() => command(`/customer/leads/${id}/stage`, 'PATCH', { version: l.version, stage: target, ...(target === 'CLOSED' && dealValue ? { dealValue, dealCurrency: 'AED' } : {}) }), () => { setDialog(null); reload(); });
  }
  function primary() {
    if (!l) return;
    if (l.stage === 'SUBMITTED') stage('VERIFIED');
    else if (l.stage === 'VERIFIED') stage('IN_PROCESS');
    else if (l.stage === 'IN_PROCESS') setDialog('close');
    else if (l.stage === 'CLOSED' && !l.reward) { setOutcomeReference(''); setOutcomeDescription(''); setCalculationBase(l.dealCurrency === percentage?.currency ? l.dealValue ?? '' : ''); setDialog('confirmReward'); }
    else if (l.reward?.status === 'PENDING_APPROVAL') { setEligibility(false); setDialog('approve'); }
    else if (l.reward) go(`/customer/rewards/${l.reward.id}`);
  }
  return <Workspace role={role} title="Lead details" active="leads" footerDivider={false} onRefresh={reload} refreshing={lead.loading && Boolean(l)} footer={hasLeadFooter && l && <>{!dialog && <FieldError message={action.error} />}<ActionRow testID="lead-actions-row">{canFollowUp && <Button label="Log follow-up" compact row variant="secondary" icon="plus" disabled={action.busy} onPress={openFollowUp} />}{hasLeadAction && <Button compact row variant="primary" label={canFollowUp ? rowActionLabel : nextLabel} accessibilityLabel={nextLabel} loading={action.busy} onPress={primary} />}</ActionRow></>}>
    <RequestError message={lead.error || history.error || (!dialog && !hasLeadFooter ? action.error : '')} onRetry={reload} />
    {!l ? (lead.loading ? <Skeleton /> : null) : <>
      <WorkspaceBanner compact eyebrow={l.companyName || 'REFERRAL DETAILS'} title={l.fullName} subtitle={l.campaignName} subtitleActionLabel="View campaign" onSubtitlePress={() => go(`/${role}/campaigns/${l.campaignId}`)} />
      <View style={s.row}><Muted>Current status</Muted><Badge>{l.stage === 'CLOSED' && l.reward?.status === 'APPROVED' ? 'Wallet credited' : stageLabel(l.stage)}</Badge></View>
      {role === 'customer' && <View style={{ gap: 8 }}><View style={{ flexDirection: 'row', gap: 4 }}>{stages.map((stage, i) => <View key={stage.value} style={[s.progress, { flex: 1, backgroundColor: i <= progressIndex ? colors.brand : colors.soft }]} />)}</View>{l.freelancerName && <Muted>Referred by {l.freelancerName}</Muted>}</View>}
      <ContentSection title="Contact Information"><View style={{ gap: 16 }}>
        <DetailRow label="Phone number" action={<ContactActions onCall={() => { void action.run(() => Linking.openURL(`tel:${l.phone}`)); }} onWhatsApp={() => { void action.run(() => Linking.openURL(`https://wa.me/${(l.whatsapp || l.phone).replace(/\D/g, '')}`)); }} />}>{l.phone}</DetailRow>
        {l.email && <DetailRow label="Email address">{l.email}</DetailRow>}
        {role === 'customer' && <><DetailRow label="Company & interest">{[l.companyName, l.interestedIn].filter(Boolean).join(' · ') || 'Not provided'}</DetailRow><DetailRow label="Contact permission">{l.contactConsent ? 'Confirmed by the referring freelancer.' : 'Not confirmed'}</DetailRow></>}
      </View></ContentSection>
      {l.introductionNotes && <ContentSection title="Introduction Notes"><Copy style={s.contentSectionBody}>{l.introductionNotes}</Copy></ContentSection>}
      {Boolean(l.attachments?.length) && <ContentSection title="Documents">{l.attachments?.map(a => <TextLink key={a.id} onPress={() => { void action.run(() => openResource(a.id, a.originalName)); }}>{a.originalName}</TextLink>)}</ContentSection>}
      {role === 'customer' && closed && <ContentSection title="Referral Reward"><DetailRow label="Accepted campaign reward">{l.reward ? money(l.reward.amount, l.reward.currency) : 'Campaign reward'} · {l.reward?.status === 'APPROVED' ? 'Approved — wallet credited' : l.reward ? 'Pending your approval' : 'Confirm the outcome'}</DetailRow>{l.reward?.status === 'PENDING_APPROVAL' && <Muted>Confirm the campaign eligibility criteria are met and the deal is closed. Approval credits the freelancer’s wallet.</Muted>}</ContentSection>}
      <ContentSection title={role === 'customer' ? 'Follow-up & Activity' : 'Activity'}>{history.data?.map(a => <ActivityEntry key={a.id} activity={a} />)}{!history.loading && !history.error && !history.data?.length && <Empty title="No activity yet." />}</ContentSection>
    </>}
    <Dialog customer={role === 'customer'} visible={dialog === 'followup'} title="Log follow-up" onClose={() => setDialog(null)} footer={<View style={{ gap: 16 }}><FieldError message={action.error} /><ActionRow testID="follow-up-actions-row"><Button compact row variant="secondary" label="Cancel" disabled={action.busy} onPress={() => setDialog(null)} /><Button compact row variant="primary" label="Save" accessibilityLabel="Save follow-up" loading={action.busy} onPress={() => { if (!note.trim()) { action.setError('Enter follow-up notes.'); return; } if (followAt && !parseCalendarDate(followAt)) { action.setError('Choose a valid follow-up date.'); return; } void action.run(() => command(`/leads/${id}/follow-ups`, 'POST', { note: note.trim(), ...(followAt ? { followUpAt: followAt } : {}) }), () => { setDialog(null); setSuccess('Follow-up saved'); reload(); }); }} /></ActionRow></View>}><Muted>{l?.fullName} · {l?.campaignName}</Muted><Field compact label="Follow-up notes *" multiline value={note} onChangeText={setNote} /><DateField compact allowClear label="Follow-up date (optional)" value={followAt} onChange={setFollowAt} /></Dialog>
    <Dialog customer={role === 'customer'} visible={dialog === 'confirmReward'} title="Confirm referral reward" onClose={() => setDialog(null)} footer={<View style={{ gap: 16 }}><FieldError message={action.error} /><Button compact variant="brand" label="Confirm outcome" loading={action.busy} onPress={() => { if (!outcomeReference.trim() || !outcomeDescription.trim()) { action.setError('Enter an outcome reference and description.'); return; } if (percentage && (!/^\d{1,16}(\.\d{1,2})?$/.test(calculationBase) || Number(calculationBase) <= 0)) { action.setError('Enter the amount used to calculate the referral reward.'); return; } void action.run(() => command(`/customer/leads/${id}/rewards`, 'POST', { ...(percentage ? { calculationBase, calculationBaseCurrency: percentage.currency } : {}), outcomeReference: outcomeReference.trim(), outcomeDescription: outcomeDescription.trim() }, rewardKey.current), () => { setDialog(null); setSuccess('Reward recorded'); reload(); rewardKey.current = requestKey(); }); }} /><Button compact variant="secondary" label="Cancel" onPress={() => setDialog(null)} /></View>}><Muted>Record the completed outcome before approving the freelancer’s reward.</Muted><Field compact label="Outcome reference *" value={outcomeReference} onChangeText={setOutcomeReference} /><Field compact label="Outcome description *" multiline value={outcomeDescription} onChangeText={setOutcomeDescription} />{percentage && <Field compact label={`Calculation amount (${percentage.currency}) *`} keyboardType="decimal-pad" value={calculationBase} onChangeText={setCalculationBase} />}</Dialog>
    <Dialog customer={role === 'customer'} visible={dialog === 'approve'} title="Approve referral reward" onClose={() => setDialog(null)} footer={<View style={{ gap: 16 }}><FieldError message={action.error} /><Button compact variant="brand" label="Yes, approve reward" disabled={!eligibility} loading={action.busy} onPress={() => { if (!l?.reward) return; void action.run(() => command(`/customer/rewards/${l.reward!.id}/approve`, 'POST', { version: l.reward!.version, eligibilityConfirmed: eligibility }, approvalKey.current), () => { setDialog(null); setSuccess('Reward approved'); reload(); approvalKey.current = requestKey(); }); }} /><Button compact variant="secondary" label="Cancel" onPress={() => setDialog(null)} /></View>}><Copy weight="bold" style={{ fontSize: 26, color: colors.brand }}>{l?.reward ? money(l.reward.amount, l.reward.currency) : 'Accepted campaign reward'}</Copy><Muted>{l?.fullName} · Referred by {l?.freelancerName}</Muted><Check label="I confirm that this introduction meets the campaign eligibility criteria and the deal is closed." checked={eligibility} onChange={setEligibility} /><Copy weight="bold" style={{ fontSize: 12, color: colors.brand }}>Approval credits the freelancer’s wallet.</Copy></Dialog>
    <Dialog customer={role === 'customer'} visible={dialog === 'close'} title="Close lead" onClose={() => setDialog(null)} footer={<View style={{ gap: 16 }}><FieldError message={action.error} /><Button compact variant="brand" label="Confirm successful close" loading={action.busy} onPress={() => { if (dealValue && !/^\d+(\.\d{1,2})?$/.test(dealValue)) { action.setError('Enter a valid deal value.'); return; } stage('CLOSED'); }} /><Button compact variant="secondary" label="Cancel" onPress={() => setDialog(null)} /></View>}><Muted>Confirm that this introduction resulted in a successful deal.</Muted><Field compact label="Deal value in AED (optional)" keyboardType="decimal-pad" value={dealValue} onChangeText={setDealValue} /></Dialog>
    <Success customer={role === 'customer'} visible={Boolean(success)} title={success} message={success === 'Reward approved' ? `${l?.reward ? money(l.reward.amount, l.reward.currency) : 'The referral reward'} has been credited to ${l?.freelancerName ?? 'the referring freelancer'}’s wallet.` : success === 'Reward recorded' ? 'The outcome is recorded. Review and approve the reward when ready.' : `Your note and next follow-up date were added to ${l?.fullName}’s activity.`} action="Back to lead" onClose={() => setSuccess('')} secondaryAction={success === 'Reward approved' && l?.reward ? 'View statement' : undefined} onSecondary={() => { if (l?.reward) { setSuccess(''); go(`/customer/rewards/${l.reward.id}`); } }} />
  </Workspace>;
}

export function RewardStatementScreen({ role }: { role: Role }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const resource = useResource<Reward>(id ? `/rewards/${id}/statement` : null);
  const r = resource.data;
  return <Workspace role={role} title="Reward statement" active={role === 'customer' ? 'leads' : 'wallet'} onRefresh={() => { void resource.reload(); }} refreshing={resource.loading && Boolean(r)}>
    <RequestError message={resource.error} onRetry={() => { void resource.reload(); }} />
    {!r ? (resource.loading ? <Skeleton /> : null) : <>
      <WorkspaceBanner compact eyebrow="REFERRAL REWARD" title={money(r.amount, r.currency)} subtitle={`${label(r.status.toLowerCase())}${r.walletCreditedAt ? ' · Wallet credited' : ''}`} />
      <ContentSection title="Statement Details"><View style={{ gap: 16 }}>
        <DetailRow label="Statement reference">{r.statementReference || 'Not available'}</DetailRow>
        <DetailRow label="Campaign">{r.campaignName || 'Not available'}</DetailRow>
        {r.leadName && <DetailRow label="Lead">{r.leadName}</DetailRow>}
        {r.freelancerName && <DetailRow label="Referred by">{r.freelancerName}</DetailRow>}
        {r.walletCreditedAt && <DetailRow label="Wallet credited on">{date(r.walletCreditedAt)}</DetailRow>}
      </View></ContentSection>
      <ContentSection title="Statement Activity">{r.events?.length ? r.events.map(a => <ActivityEntry key={a.id} activity={a} />) : <Empty title="No statement activity yet." />}</ContentSection>
    </>}
  </Workspace>;
}
export function PaymentsScreen() {
  const resource = useCollection<Payment>('/customer/campaign-payments');
  const rows = resource.data ?? [];
  return <Workspace role="customer" title="Campaign payments" active="payments" onRefresh={() => { void resource.reload(); }} refreshing={resource.loading && Boolean(resource.data)}>
    {resource.data && <CampaignCounts><CampaignMetric icon="check" label="Completed checkouts" value={rows.length} hint="Campaign publishing" /><CampaignMetric icon="briefcase" label="Publishing plans" value={`${rows.filter(p => p.campaignType === 'STANDARD').length} + ${rows.filter(p => p.campaignType === 'FEATURED').length}`} hint="Standard + Featured" /></CampaignCounts>}
    <Muted>These are test checkouts. No money has been charged.</Muted><RequestError message={resource.error} onRetry={() => { void resource.reload(); }} />
    {resource.loading && !resource.data ? <Skeleton /> : <><Section title="Payment history">{rows.map(p => <CampaignPaymentRow key={p.id} payment={p} onPress={() => go(`/customer/campaigns/${p.campaignId}`)} />)}{!resource.error && !rows.length && <Empty title="No payment history yet." />}</Section></>}
  </Workspace>;
}
export function NotificationsScreen() {
  const resource = useCollection<Notification>('/notifications');
  const [readError, setReadError] = useState('');
  const { data, setData } = resource;
  useEffect(() => {
    if (!data?.some(n => !n.readAt)) return;
    let active = true;
    const before = data.reduce((latest, n) => n.createdAt > latest ? n.createdAt : latest, data[0].createdAt);
    void command('/notifications/read-all', 'POST', { before }).then(() => {
      if (!active) return;
      setReadError('');
      setData(data.map(n => !n.readAt && n.createdAt <= before ? { ...n, readAt: new Date().toISOString() } : n));
    }).catch(error => { if (active) setReadError(errorMessage(error)); });
    return () => { active = false; };
  }, [data, setData]);
  return <Workspace role="customer" title="Notifications" active="overview"><RequestError message={resource.error || readError} onRetry={() => { void resource.reload(); }} /><Section title="Latest updates">{resource.loading && !resource.data ? <Skeleton /> : resource.data?.length ? resource.data.map(n => <Card key={n.id} onPress={notificationTarget(n.deepLink) ? () => go(notificationTarget(n.deepLink)!) : undefined} style={{ minHeight: 100, padding: 16, gap: 8 }}><Copy weight="bold" style={{ fontSize: 14, lineHeight: 20 }}>{n.title}</Copy><Muted>{n.body}</Muted><Copy tone="muted" weight="medium" style={{ fontSize: 10, lineHeight: 14 }}>{date(n.createdAt)}</Copy></Card>) : !resource.error && <Empty title="No updates yet." detail="New campaign and lead updates will appear here." />}</Section></Workspace>;
}
function SearchResult({ title, detail, onPress }: { title: string; detail: string; onPress: () => void }) {
  return <Card label={`View ${title}`} onPress={onPress}><View style={s.row}><View style={{ flex: 1, gap: 4 }}><Copy weight="semibold">{title}</Copy><Muted>{detail}</Muted></View><Icon name="arrow-right" size={18} /></View></Card>;
}
export function SearchScreen() {
  const { q = '' } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(q);
  const [term, setTerm] = useState(q.trim());
  useEffect(() => { const timer = setTimeout(() => setTerm(query.trim()), 250); return () => clearTimeout(timer); }, [query]);
  const result = useResource<CustomerSearch>(term ? `/workspace/search?q=${encodeURIComponent(term)}` : null);
  const campaigns = result.data?.campaigns ?? [];
  const leads = result.data?.leads ?? [];
  return <Workspace role="customer" title="Search" active="overview"><Search value={query} onChange={setQuery} placeholder="Search campaigns or leads" /><RequestError message={result.error} onRetry={() => { void result.reload(); }} />{term && <>{result.loading && !result.data ? <Skeleton /> : result.data && <><Muted>Results for “{term}”</Muted><Section title={`Campaigns · ${campaigns.length}`}>{campaigns.map(c => <SearchResult key={c.id} title={c.name || 'Untitled campaign'} detail={label(c.lifecycle.toLowerCase())} onPress={() => go(c.lifecycle === 'DRAFT' ? `/customer/campaigns/new?draft=${c.id}` : `/customer/campaigns/${c.id}`)} />)}</Section><Section title={`Leads · ${leads.length}`}>{leads.map(l => <SearchResult key={l.id} title={l.fullName} detail={stageLabel(l.stage)} onPress={() => go(`/customer/leads/${l.id}`)} />)}</Section>{!campaigns.length && !leads.length && <Empty title="No results found." />}</>}</>}</Workspace>;
}
