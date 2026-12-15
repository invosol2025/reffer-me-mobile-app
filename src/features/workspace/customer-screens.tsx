import * as Linking from 'expo-linking';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useAuth } from '../auth/auth-context';
import { Button, Copy, Field, FieldError } from '../auth/components/ui';
import { colors } from '../auth/theme';
import { CampaignSummary } from './customer-campaign-components';
import { Badge, Card, Detail, Dialog, Empty, Hero, LeadCard, Metric, Muted, Notice, RequestError, Search, Section, Skeleton, Success, TextLink, Workspace, go, s } from './components';
import { command, requestKey, useCollection, useCommand, useResource } from './data';
import { compactMoney, date, label, money, stageLabel, stages, type Activity, type Campaign, type Dashboard, type Lead, type Notification, type Payment, type Profile, type Reward, type Role, type Stage } from './domain';
import { openResource } from './freelancer-screens';

export function OverviewScreen() {
  const { session } = useAuth();
  const dashboard = useResource<Dashboard>('/customer/dashboard');
  const campaigns = useCollection<Campaign>('/customer/campaigns');
  const profile = useResource<Profile>('/me/profile');
  const d = dashboard.data;
  const m = d?.metrics;
  const values = Array.from({ length: 4 }, (_, week) => (d?.series ?? []).slice(week * 7, week === 3 ? undefined : week * 7 + 7).reduce((n, day) => n + day.introduced, 0));
  const max = Math.max(1, ...values);
  const reload = () => { void dashboard.reload(); void campaigns.reload(); };
  return <Workspace role="customer" title={`Hello, ${session?.profile.fullName.split(' ')[0] ?? ''}`} greeting active="overview" onRefresh={reload} refreshing={dashboard.loading && Boolean(d)}>
    <Search value="" onChange={query => go(`/customer/search?q=${encodeURIComponent(query)}`)} placeholder="Search campaigns or leads" />
    <Muted>{profile.data?.companyName ? `${profile.data.companyName} · Customer workspace` : 'Customer workspace'}</Muted>
    <Hero eyebrow="BUSINESS OVERVIEW" compact title={'Good connections.\nReal growth.'} subtitle={`${m?.activeCampaigns ?? 0} active campaigns · ${m?.wonInPeriod ?? 0} closed deals`} link={false} />
    <RequestError message={dashboard.error || campaigns.error || profile.error} onRetry={reload} />
    {!d && dashboard.loading ? <Skeleton /> : <>
      <View style={s.metricsRow}><Metric label="Introduced leads" value={m?.leadsInPeriod ?? 0} hint="This month" /><Metric label="Closed deal value" value={compactMoney(m?.wonDealValue[0]?.currentValue, m?.wonDealValue[0]?.currency)} hint={`${m?.wonInPeriod ?? 0} confirmed outcomes`} /></View>
      <Card style={{ padding: 16, gap: 12 }}><View style={s.row}><Copy weight="bold" style={{ fontSize: 15, lineHeight: 21, flex: 1 }}>Connections into customers</Copy><Copy tone="muted" weight="medium" style={{ fontSize: 10 }}>This month</Copy></View><View style={{ height: 96, flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>{values.map((n, i) => <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}><Copy weight="bold" style={{ fontSize: 10, lineHeight: 14, color: colors.brand }}>{n}</Copy><View style={{ width: 60, maxWidth: '100%', height: 60, justifyContent: 'flex-end', alignItems: 'center' }}><View style={{ width: 34, height: Math.max(12, n / max * 60), backgroundColor: i === 3 ? colors.brand : colors.soft, borderRadius: 5 }} /></View><Copy tone="muted" weight="medium" style={{ fontSize: 10, lineHeight: 14 }}>W{i + 1}</Copy></View>)}</View></Card>
      <Card onPress={() => go('/customer/leads')} style={{ gap: 8 }}><Copy weight="bold" style={{ fontSize: 14, lineHeight: 20 }}>{m?.openLeads ?? 0} introductions need a review</Copy><Muted>Verify new contacts and move your pipeline forward.</Muted><Copy tone="muted" weight="medium" style={{ fontSize: 10, lineHeight: 14 }}>Your next action</Copy></Card>
      <Section title="Your campaigns" action={<TextLink onPress={() => go('/customer/campaigns')}>View all</TextLink>}>{campaigns.data?.slice(0, 2).map(c => <CampaignSummary key={c.id} campaign={c} onPress={() => go(`/customer/campaigns/${c.id}`)} />)}{!campaigns.data?.length && <Empty title="No campaigns yet." detail="Create your first campaign to receive introductions." />}</Section>
    </>}
  </Workspace>;
}
export { CustomerCampaignsScreen, CustomerCampaignDetailScreen } from './customer-campaign-screens';

export function LeadDetailScreen({ role }: { role: Role }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lead = useResource<Lead>(id ? `/${role}/leads/${id}` : null);
  const history = useCollection<Activity>(id ? `/leads/${id}/activities` : null);
  const l = lead.data;
  const [dialog, setDialog] = useState<'followup' | 'confirmReward' | 'approve' | 'close' | null>(null);
  const [success, setSuccess] = useState('');
  const [note, setNote] = useState('');
  const [followAt, setFollowAt] = useState('');
  const [dealValue, setDealValue] = useState('');
  const [outcomeReference, setOutcomeReference] = useState('');
  const [outcomeDescription, setOutcomeDescription] = useState('');
  const action = useCommand();
  const approvalKey = useRef(requestKey());
  const rewardKey = useRef(requestKey());
  const index = stages.findIndex(s => s.value === l?.stage);
  const progressIndex = l?.stage === 'LOST' ? 0 : l?.stage === 'WON' && l.reward?.status === 'APPROVED' ? 4 : index;
  const nextLabel = l?.stage === 'NEW' ? 'Mark verified' : l?.stage === 'QUALIFIED' ? 'Move to in process' : l?.stage === 'PROPOSITION' ? 'Close lead' : l?.stage === 'WON' && !l.reward ? 'Confirm referral reward' : l?.reward?.status === 'PENDING_APPROVAL' ? 'Review & approve reward' : 'View reward statement';
  const reload = () => { void lead.reload(); void history.reload(); };
  function stage(target: Stage) {
    if (!l) return;
    void action.run(() => command(`/customer/leads/${id}/stage`, 'PATCH', { version: l.version, stage: target, ...(target === 'WON' && dealValue ? { dealValue, dealCurrency: 'AED' } : {}) }), () => { setDialog(null); reload(); });
  }
  function primary() {
    if (!l) return;
    if (l.stage === 'NEW') stage('QUALIFIED');
    else if (l.stage === 'QUALIFIED') stage('PROPOSITION');
    else if (l.stage === 'PROPOSITION') setDialog('close');
    else if (l.stage === 'WON' && !l.reward) setDialog('confirmReward');
    else if (l.reward?.status === 'PENDING_APPROVAL') setDialog('approve');
    else if (l.reward) go(`/customer/rewards/${l.reward.id}`);
  }
  return <Workspace role={role} title="Lead details" active="leads" onRefresh={reload} refreshing={lead.loading && Boolean(l)} footer={role === 'customer' && l && l.stage !== 'LOST' && (l.capabilities?.changeStage || l.stage === 'WON') && <><FieldError message={action.error} /><Button compact variant="brand" label={nextLabel} loading={action.busy} onPress={primary} /></>}>
    <RequestError message={lead.error || history.error || action.error} onRetry={reload} />
    {!l ? <Skeleton /> : <>
      {role === 'freelancer' ? <><Hero eyebrow={l.companyName || ''} title={l.fullName} subtitle={l.campaignName} /><Badge>{stageLabel(l.stage)}</Badge></> : <><Card onPress={() => go(`/customer/campaigns/${l.campaignId}`)} style={{ gap: 8, minHeight: 134 }}><View style={s.row}><Copy weight="bold" style={{ fontSize: 16, lineHeight: 23, flex: 1 }}>{l.fullName}</Copy><Copy weight="bold" style={{ fontSize: 10, color: colors.brand }}>{stageLabel(l.stage)}</Copy></View><Muted>{l.email || l.phone}</Muted><Copy weight="medium" style={{ fontSize: 12 }}>{l.campaignName}</Copy><View style={s.row}><Copy tone="muted" weight="medium" style={{ fontSize: 10, flex: 1 }}>Introduced by {l.freelancerName || 'a freelancer'}</Copy><Image source={require('../../../assets/workspace/campaign-chevron.svg')} style={{ width: 20, height: 20 }} accessible={false} /></View></Card><Card style={{ gap: 16 }}><View style={{ flexDirection: 'row', gap: 4 }}>{[0, 1, 2, 3, 4].map(i => <View key={i} style={[s.progress, { flex: 1, backgroundColor: i <= progressIndex ? colors.brand : colors.soft }]} />)}</View><View style={s.row}><Copy tone="muted" weight="medium" style={{ fontSize: 10 }}>CURRENT STAGE</Copy><Copy weight="semibold" style={{ fontSize: 12 }}>{l.stage === 'WON' && l.reward?.status === 'APPROVED' ? 'Wallet credited' : stageLabel(l.stage)}</Copy></View></Card></>}
      <Section title={role === 'customer' ? 'Contact information' : 'Contact'}><Card style={{ gap: 8 }}><Muted>Phone number</Muted><View style={s.row}><Copy weight="semibold" style={{ flex: 1, fontSize: 14 }}>{l.phone}</Copy><Pressable accessibilityRole="button" accessibilityLabel="Call" onPress={() => { void action.run(() => Linking.openURL(`tel:${l.phone}`)); }} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' }}><Image source={require('../../../assets/workspace/phone.svg')} style={{ width: 24, height: 24 }} accessible={false} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="WhatsApp" onPress={() => { void action.run(() => Linking.openURL(`https://wa.me/${(l.whatsapp || l.phone).replace(/\D/g, '')}`)); }} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' }}><Image source={require('../../../assets/workspace/whatsapp.svg')} style={{ width: 24, height: 24 }} accessible={false} /></Pressable></View></Card>{l.email && <Detail title="Email">{l.email}</Detail>}{role === 'customer' && <><Detail title="Company & interest">{[l.companyName, l.interestedIn].filter(Boolean).join(' · ') || 'Not provided'}</Detail><Detail title="Contact permission">{l.contactConsent ? 'Confirmed by the referring freelancer.' : 'Not confirmed'}</Detail></>}</Section>
      {l.introductionNotes && <Detail title="Introduction notes">{l.introductionNotes}</Detail>}
      {l.attachments?.map(a => <TextLink key={a.id} onPress={() => { void action.run(() => openResource(a.id, a.originalName)); }}>{a.originalName}</TextLink>)}
      {role === 'customer' && l.stage === 'WON' && <Section title="Referral reward"><Detail title="Accepted campaign reward">{l.reward ? money(l.reward.amount, l.reward.currency) : 'Campaign reward'} · {l.reward?.status === 'APPROVED' ? 'Approved — wallet credited' : l.reward ? 'Pending your approval' : 'Confirm the outcome'}</Detail>{l.reward?.status === 'PENDING_APPROVAL' && <Notice title="Review before approving">Confirm the campaign eligibility criteria have been fulfilled and this deal is closed. Approval credits the freelancer’s wallet.</Notice>}</Section>}
      <Section title={role === 'customer' ? 'Follow-up & activity' : 'Activity'}>{history.data?.map(a => <Card key={a.id}><Copy weight="bold" style={{ fontSize: 14 }}>{label(a.eventType)}</Copy>{a.note && <Muted>{a.note}</Muted>}<Muted>{date(a.createdAt)}</Muted>{a.followUpAt && <Muted>Next follow-up · {date(a.followUpAt)}</Muted>}</Card>)}{!history.data?.length && <Empty title="No activity yet." />}</Section>
      {role === 'customer' && l.capabilities?.followUp && <TextLink onPress={() => { action.setError(''); setNote(''); setFollowAt(''); setDialog('followup'); }}>Log follow-up</TextLink>}
      <TextLink onPress={() => go(`/${role}/campaigns/${l.campaignId}`)}>View campaign →</TextLink>
    </>}
    <Dialog customer={role === 'customer'} visible={dialog === 'followup'} title="Log follow-up" onClose={() => setDialog(null)} footer={<View style={{ gap: 16 }}><FieldError message={action.error} /><Button compact variant="brand" label="Save follow-up" loading={action.busy} onPress={() => { if (!note.trim()) { action.setError('Enter follow-up notes.'); return; } if (followAt && Number.isNaN(Date.parse(followAt))) { action.setError('Enter a valid date and time.'); return; } void action.run(() => command(`/leads/${id}/follow-ups`, 'POST', { note: note.trim(), ...(followAt ? { followUpAt: new Date(followAt).toISOString() } : {}) }), () => { setDialog(null); setSuccess('Follow-up saved'); reload(); }); }} /><Button compact variant="secondary" label="Cancel" onPress={() => setDialog(null)} /></View>}><Muted>{l?.fullName} · {l?.campaignName}</Muted><Field label="Follow-up notes *" multiline style={{ minHeight: 100, textAlignVertical: 'top' }} value={note} onChangeText={setNote} /><Field label="Follow-up date and time (optional)" placeholder="YYYY-MM-DD HH:MM" value={followAt} onChangeText={setFollowAt} /></Dialog>
    <Dialog customer={role === 'customer'} visible={dialog === 'confirmReward'} title="Confirm referral reward" onClose={() => setDialog(null)} footer={<View style={{ gap: 16 }}><FieldError message={action.error} /><Button compact variant="brand" label="Confirm outcome" loading={action.busy} onPress={() => { if (!outcomeReference.trim() || !outcomeDescription.trim()) { action.setError('Enter an outcome reference and description.'); return; } void action.run(() => command(`/customer/leads/${id}/rewards`, 'POST', { outcomeReference: outcomeReference.trim(), outcomeDescription: outcomeDescription.trim() }, rewardKey.current), () => { setDialog(null); setSuccess('Reward recorded'); reload(); rewardKey.current = requestKey(); }); }} /><Button compact variant="secondary" label="Cancel" onPress={() => setDialog(null)} /></View>}><Muted>Record the completed outcome before approving the freelancer’s reward.</Muted><Field label="Outcome reference *" value={outcomeReference} onChangeText={setOutcomeReference} /><Field label="Outcome description *" multiline style={{ minHeight: 90, textAlignVertical: 'top' }} value={outcomeDescription} onChangeText={setOutcomeDescription} /></Dialog>
    <Dialog customer={role === 'customer'} visible={dialog === 'approve'} title="Approve referral reward" onClose={() => setDialog(null)} footer={<View style={{ gap: 16 }}><FieldError message={action.error} /><Button compact variant="brand" label="Yes, approve reward" loading={action.busy} onPress={() => { if (!l?.reward) return; void action.run(() => command(`/customer/rewards/${l.reward!.id}/approve`, 'POST', { version: l.reward!.version }, approvalKey.current), () => { setDialog(null); setSuccess('Reward approved'); reload(); approvalKey.current = requestKey(); }); }} /><Button compact variant="secondary" label="Cancel" onPress={() => setDialog(null)} /></View>}><Copy weight="bold" style={{ fontSize: 26, color: colors.brand }}>{l?.reward ? money(l.reward.amount, l.reward.currency) : 'Accepted campaign reward'}</Copy><Muted>{l?.fullName} · Referred by {l?.freelancerName}</Muted><Muted>Confirm that this introduction meets the campaign eligibility criteria and the deal is closed.</Muted><Copy weight="bold" style={{ fontSize: 12, color: colors.brand }}>Approval credits the freelancer’s wallet.</Copy></Dialog>
    <Dialog customer={role === 'customer'} visible={dialog === 'close'} title="Close lead" onClose={() => setDialog(null)} footer={<View style={{ gap: 16 }}><FieldError message={action.error} /><Button compact variant="brand" label="Confirm successful close" loading={action.busy} onPress={() => { if (dealValue && !/^\d+(\.\d{1,2})?$/.test(dealValue)) { action.setError('Enter a valid deal value.'); return; } stage('WON'); }} /><Button compact variant="secondary" label="Cancel" onPress={() => setDialog(null)} /></View>}><Muted>Confirm that this introduction resulted in a successful deal.</Muted><Field label="Deal value in AED (optional)" keyboardType="decimal-pad" value={dealValue} onChangeText={setDealValue} /></Dialog>
    <Success customer={role === 'customer'} visible={Boolean(success)} title={success} message={success === 'Reward approved' ? `${l?.reward ? money(l.reward.amount, l.reward.currency) : 'The referral reward'} has been credited to ${l?.freelancerName ?? 'the referring freelancer'}’s wallet.` : success === 'Reward recorded' ? 'The outcome is recorded. Review and approve the reward when ready.' : `Your note and next follow-up date were added to ${l?.fullName}’s activity.`} action="Back to lead" onClose={() => setSuccess('')} secondaryAction={success === 'Reward approved' && l?.reward ? 'View statement' : undefined} onSecondary={() => { if (l?.reward) { setSuccess(''); go(`/customer/rewards/${l.reward.id}`); } }} />
  </Workspace>;
}

export function RewardStatementScreen({ role }: { role: Role }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const resource = useResource<Reward>(id ? `/rewards/${id}/statement` : null);
  const r = resource.data;
  return <Workspace role={role} title="Reward statement" active={role === 'customer' ? 'leads' : 'wallet'}><RequestError message={resource.error} onRetry={() => { void resource.reload(); }} />{!r ? <Skeleton /> : <><Hero eyebrow={`REFERRAL REWARD · ${r.status}`} title={money(r.amount, r.currency)} subtitle={`${r.freelancerName ?? ''} · ${r.leadName ?? ''}`} link={false} /><Detail title="Campaign">{r.campaignName}</Detail><Detail title="Statement reference">{r.statementReference}</Detail><Detail title="Reward status">{label(r.status)}{r.walletCreditedAt ? ' · Wallet credited' : ''}</Detail><Section title="Statement activity">{r.events?.map(a => <Card key={a.id}><Copy weight="bold">{label(a.eventType)}</Copy>{a.note && <Muted>{a.note}</Muted>}<Muted>{date(a.createdAt)}</Muted></Card>)}</Section></>}</Workspace>;
}
export function PaymentsScreen() {
  const resource = useCollection<Payment>('/customer/campaign-payments');
  const rows = resource.data ?? [];
  return <Workspace role="customer" title="Campaign payments" active="payments" onRefresh={() => { void resource.reload(); }} refreshing={resource.loading && Boolean(resource.data)}>
    <View style={s.metricsRow}><Metric label="Completed checkouts" value={String(rows.length).padStart(2, '0')} hint="Campaign publishing" /><Metric label="Publishing plans" value={`${rows.filter(p => p.campaignType === 'STANDARD').length} + ${rows.filter(p => p.campaignType === 'FEATURED').length}`} hint="Standard + Featured" /></View>
    <Notice title="Demo checkout is active">No money has been collected. These records show completed campaign publishing checkouts.</Notice><RequestError message={resource.error} onRetry={() => { void resource.reload(); }} />
    {resource.loading && !resource.data ? <Skeleton /> : <><Section title="Payment history">{rows.map(p => <Card key={p.id} onPress={() => go(`/customer/campaigns/${p.campaignId}`)} style={{ gap: 12, minHeight: 115 }}><View style={s.row}><Copy weight="bold" style={{ fontSize: 14, flex: 1 }}>{p.campaignName}</Copy><Image source={require('../../../assets/workspace/payment-check.svg')} style={{ width: 24, height: 24 }} accessible={false} /></View><Muted>{label(p.campaignType)} campaign · {p.paymentMethod === 'CARD_DEMO' ? 'Card (demo)' : 'Demo payment'}</Muted><View style={s.row}><Copy tone="muted" weight="medium" style={{ fontSize: 10 }}>{date(p.createdAt)}</Copy><Copy weight="semibold" style={{ fontSize: 10, color: colors.brand }}>Completed · Demo</Copy></View></Card>)}{!rows.length && <Empty title="No payment history yet." />}</Section>{rows.find(p => p.campaignClosesAt) && <Detail title="Campaign closing date">{date(rows.find(p => p.campaignClosesAt)?.campaignClosesAt)} · {rows.find(p => p.campaignClosesAt)?.campaignName}</Detail>}</>}
  </Workspace>;
}
export function NotificationsScreen() {
  const resource = useCollection<Notification>('/notifications');
  function open(n: Notification) {
    const lead = n.deepLink?.match(/leads\/(\d+)/);
    const campaign = n.deepLink?.match(/campaigns\/(\d+)/);
    if (lead) go(`/customer/leads/${lead[1]}`); else if (campaign) go(`/customer/campaigns/${campaign[1]}`); else if (n.deepLink?.includes('profile')) go('/customer/profile');
  }
  return <Workspace role="customer" title="Notifications" active="overview"><RequestError message={resource.error} onRetry={() => { void resource.reload(); }} /><Section title="Latest updates">{resource.loading && !resource.data ? <Skeleton /> : resource.data?.length ? resource.data.map(n => <Card key={n.id} onPress={() => open(n)} style={{ minHeight: 100, padding: 16, gap: 8 }}><Copy weight="bold" style={{ fontSize: 14, lineHeight: 20 }}>{n.title}</Copy><Muted>{n.body}</Muted><Copy tone="muted" weight="medium" style={{ fontSize: 10, lineHeight: 14 }}>{date(n.createdAt)}</Copy></Card>) : <Empty title="No updates yet." detail="New campaign and lead updates will appear here." />}</Section></Workspace>;
}
export function SearchScreen() {
  const { q = '' } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(q);
  const campaigns = useCollection<Campaign>('/customer/campaigns');
  const leads = useCollection<Lead>('/customer/leads');
  const term = query.trim().toLowerCase();
  const cs = term ? (campaigns.data ?? []).filter(c => `${c.name} ${c.productBrief}`.toLowerCase().includes(term)) : [];
  const ls = term ? (leads.data ?? []).filter(l => `${l.fullName} ${l.email} ${l.campaignName}`.toLowerCase().includes(term)) : [];
  return <Workspace role="customer" title="Search" active="overview"><Search value={query} onChange={setQuery} placeholder="Search campaigns or leads" /><RequestError message={campaigns.error || leads.error} />{term && <><Muted>Results for “{query}”</Muted><Section title={`Campaigns · ${cs.length}`}>{cs.map(c => <CampaignSummary key={c.id} campaign={c} onPress={() => go(`/customer/campaigns/${c.id}`)} />)}</Section><Section title={`Leads · ${ls.length}`}>{ls.map(l => <LeadCard key={l.id} lead={l} customer onPress={() => go(`/customer/leads/${l.id}`)} />)}</Section>{!cs.length && !ls.length && <Empty title="No results found." />}</>}</Workspace>;
}
