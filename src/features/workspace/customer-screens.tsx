import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '../auth/auth-context';
import { Button, Copy, Field, FieldError } from '../auth/components/ui';
import { colors } from '../auth/theme';
import { Badge, CampaignCard, Card, Check, ContactActions, ContentSection, Detail, DetailRow, Dialog, Empty, WorkspaceBanner, LeadRow, Metric, Muted, Notice, RequestError, Search, Section, Skeleton, Success, Tabs, TextLink, Workspace, go, s } from './components';
import { command, requestKey, useCollection, useCommand, useResource } from './data';
import { activityLabel, compactMoney, date, label, money, reward, stageLabel, stages, type Activity, type Campaign, type Dashboard, type Lead, type Notification, type Payment, type Profile, type Reward, type Role } from './domain';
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
    <Muted>{profile.data?.companyName} · Customer workspace</Muted>
    <WorkspaceBanner eyebrow="BUSINESS OVERVIEW" title={'Good connections.\nReal growth.'} subtitle={`${m?.activeCampaigns ?? 0} active campaigns · ${m?.wonInPeriod ?? 0} closed deals`} />
    <RequestError message={dashboard.error || campaigns.error || profile.error} onRetry={reload} />
    {!d && dashboard.loading ? <Skeleton /> : <>
      <View style={s.metricsRow}><Metric label="Introduced leads" value={m?.leadsInPeriod ?? 0} hint="This month" /><Metric label="Closed deal value" value={compactMoney(m?.wonDealValue[0]?.currentValue, m?.wonDealValue[0]?.currency)} hint={`${m?.wonInPeriod ?? 0} confirmed outcomes`} /></View>
      <Card><View style={s.row}><Copy weight="bold" style={{ fontSize: 14 }}>Connections into customers</Copy><Muted>This month</Muted></View><View style={{ height: 100, flexDirection: 'row', alignItems: 'flex-end', gap: 22, paddingHorizontal: 12 }}>{values.map((n, i) => <View key={i} style={{ flex: 1, alignItems: 'center', gap: 8 }}><Copy weight="semibold" style={{ fontSize: 11 }}>{n}</Copy><View style={{ width: '100%', height: 10 + n / max * 66, backgroundColor: i === 3 ? colors.brand : colors.soft, borderRadius: 5 }} /><Muted>W{i + 1}</Muted></View>)}</View></Card>
      <Card><Copy weight="bold" style={{ fontSize: 14 }}>{m?.openLeads ?? 0} introductions need a review</Copy><Muted>Verify new contacts and move your pipeline forward.</Muted><TextLink onPress={() => go('/customer/leads')}>Your next action →</TextLink></Card>
      <Section title="Your campaigns" action={<TextLink onPress={() => go('/customer/campaigns')}>View all</TextLink>}>{campaigns.data?.slice(0, 2).map(c => <CampaignCard key={c.id} campaign={c} customer onPress={() => go(`/customer/campaigns/${c.id}`)} />)}{!campaigns.data?.length && <Empty title="No campaigns yet." detail="Create your first campaign to receive introductions." />}</Section>
    </>}
  </Workspace>;
}
export function CustomerCampaignsScreen() {
  const campaigns = useCollection<Campaign>('/customer/campaigns');
  const [tab, setTab] = useState('ALL');
  const data = campaigns.data ?? [];
  const filtered = data.filter(c => tab === 'ALL' || c.lifecycle === tab);
  return <Workspace role="customer" title="Your campaigns" active="campaigns" onRefresh={() => { void campaigns.reload(); }} refreshing={campaigns.loading && Boolean(campaigns.data)} footer={<Button compact variant="brand" label="Create campaign" onPress={() => go('/customer/campaigns/new')} />}>
    <View style={s.metricsRow}><Metric label="Active campaigns" value={String(data.filter(c => c.lifecycle === 'ACTIVE').length).padStart(2, '0')} hint="Open for introductions" /><Metric label="Leads introduced" value={data.reduce((n, c) => n + (c.leadCount ?? 0), 0)} hint="Across your campaigns" /></View>
    <Tabs value={tab} onChange={setTab} options={[{ value: 'ALL', label: `All · ${data.length}` }, { value: 'ACTIVE', label: `Active · ${data.filter(c => c.lifecycle === 'ACTIVE').length}` }, { value: 'DRAFT', label: `Draft · ${data.filter(c => c.lifecycle === 'DRAFT').length}` }]} />
    <RequestError message={campaigns.error} onRetry={() => { void campaigns.reload(); }} />
    {campaigns.loading && !campaigns.data ? <Skeleton /> : filtered.length ? filtered.map(c => <CampaignCard key={c.id} campaign={c} customer onPress={() => go(c.lifecycle === 'DRAFT' ? `/customer/campaigns/new?draft=${c.id}` : `/customer/campaigns/${c.id}`)} />) : <Empty title="No campaigns yet." detail="Create a campaign and start receiving introductions." />}
  </Workspace>;
}
export function CustomerCampaignDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const resource = useResource<Campaign>(id ? `/customer/campaigns/${id}` : null);
  const leads = useCollection<Lead>(id ? `/customer/campaigns/${id}/leads` : null);
  const c = resource.data;
  const [tab, setTab] = useState('overview');
  const [confirm, setConfirm] = useState<'pause' | 'delete' | null>(null);
  const action = useCommand();
  function updateStatus() {
    if (!c) return;
    void action.run(() => command(`/customer/campaigns/${id}/status`, 'PATCH', { version: c.version, lifecycle: c.lifecycle === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }), () => { setConfirm(null); void resource.reload(); });
  }
  return <Workspace role="customer" title="Campaign details" active="campaigns">
    <RequestError message={resource.error || action.error} onRetry={() => { void resource.reload(); }} />
    {!c ? <Skeleton /> : <>
      <WorkspaceBanner eyebrow={`${c.lifecycle} · ${c.isFeatured ? 'FEATURED' : 'STANDARD'} · ${c.companyName ?? ''}`} title={c.name ?? 'Untitled campaign'} subtitle={`${date(c.startsAt)}–${date(c.closesAt)} · ${c.region || 'UAE'}`} />
      <View style={s.metricsRow}><Metric label="Introduced leads" value={c.leadCount ?? 0} hint="All introductions" /><Metric label="Closed leads" value={c.wonCount ?? 0} hint="Confirmed outcomes" /></View>
      <Tabs value={tab} onChange={setTab} options={[{ value: 'overview', label: 'Overview' }, { value: 'leads', label: `Leads · ${c.leadCount ?? 0}` }]} />
      {tab === 'overview' ? <>
        <Section title="About this campaign"><Muted>{c.productBrief}</Muted></Section><Detail title="Referral reward">{reward(c)} per closed referral</Detail>
        <Detail title="Eligibility criteria">{c.qualificationCriteria || c.eligibilityTerms}</Detail><Detail title="Product line">{c.productLine}</Detail>
        <Section title="Product guide">{c.guides?.length ? c.guides.map(g => <TextLink key={g.id} onPress={() => { void action.run(() => openResource(g.id, g.originalName)); }}>{g.originalName}</TextLink>) : <Muted>No product guide added.</Muted>}</Section>
        <Detail title="Campaign status">{c.lifecycle === 'ACTIVE' ? 'Active — accepting new introductions.' : 'Paused — new introductions are stopped.'}</Detail>
        {c.capabilities?.changeStatus !== false && <Button label={c.lifecycle === 'ACTIVE' ? 'Pause campaign' : 'Activate campaign'} variant="secondary" compact loading={action.busy} onPress={() => c.lifecycle === 'ACTIVE' ? setConfirm('pause') : updateStatus()} />}
        {c.capabilities?.delete !== false && <TextLink onPress={() => setConfirm('delete')}>Delete campaign</TextLink>}
      </> : <><RequestError message={leads.error} onRetry={() => { void leads.reload(); }} />{leads.loading && !leads.data ? <Skeleton /> : leads.data?.length ? leads.data.map(l => <LeadRow key={l.id} lead={l} customer onPress={() => go(`/customer/leads/${l.id}`)} />) : <Empty title="No introductions yet." />}</>}
    </>}
    <Dialog visible={Boolean(confirm)} title={confirm === 'delete' ? 'Delete this campaign?' : 'Pause this campaign?'} onClose={() => setConfirm(null)} footer={<><FieldError message={action.error} /><Button compact variant="brand" label={confirm === 'delete' ? 'Delete campaign' : 'Pause campaign'} loading={action.busy} onPress={() => { if (!c) return; if (confirm === 'pause') updateStatus(); else void action.run(() => command(`/customer/campaigns/${id}`, 'DELETE', { version: c.version }), () => { setConfirm(null); router.replace('/customer/campaigns'); }); }} /><TextLink onPress={() => setConfirm(null)}>Cancel</TextLink></>}><Muted>{confirm === 'delete' ? `${c?.name} will be removed from your campaign list. Review this action before continuing.` : `New introductions will stop while ${c?.name} is paused. You can activate it again later.`}</Muted></Dialog>
  </Workspace>;
}

export function LeadDetailScreen({ role }: { role: Role }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lead = useResource<Lead>(id ? `/${role}/leads/${id}` : null);
  const history = useCollection<Activity>(id ? `/leads/${id}/activities` : null);
  const l = lead.data;
  const [dialog, setDialog] = useState<'followup' | 'approve' | 'close' | null>(null);
  const [success, setSuccess] = useState('');
  const [note, setNote] = useState('');
  const [followAt, setFollowAt] = useState('');
  const [dealValue, setDealValue] = useState('');
  const [eligibility, setEligibility] = useState(false);
  const action = useCommand();
  const approvalKey = useRef(requestKey());
  const index = stages.findIndex(s => s.value === l?.stage);
  const nextLabel = index === 0 ? 'Mark verified' : index === 1 ? 'Move to in process' : index === 2 ? 'Close lead' : index === 3 ? 'Review & approve reward' : 'View reward statement';
  const reload = () => { void lead.reload(); void history.reload(); };
  function stage() {
    if (!l || !stages[index + 1]) return;
    void action.run(() => command(`/customer/leads/${id}/stage`, 'PATCH', { version: l.version, stage: stages[index + 1].value, ...(index === 2 && dealValue ? { dealValue, dealCurrency: 'AED' } : {}) }), () => { setDialog(null); reload(); });
  }
  function primary() {
    if (!l) return;
    if (index <= 1) stage();
    else if (index === 2) setDialog('close');
    else if (index === 3) { setEligibility(false); setDialog('approve'); }
    else if (l.reward) go(`/customer/rewards/${l.reward.id}`);
  }
  return <Workspace role={role} title="Lead details" active="leads" footerDivider={false} onRefresh={reload} refreshing={lead.loading && Boolean(l)} footer={role === 'customer' && l && (l.capabilities?.changeStage || index >= 3) && <><FieldError message={action.error} /><Button compact variant="primary" label={nextLabel} loading={action.busy} disabled={index === 4 && !l.reward} onPress={primary} /></>}>
    <RequestError message={lead.error || history.error || action.error} onRetry={reload} />
    {!l ? <Skeleton /> : <>
      <WorkspaceBanner eyebrow={l.companyName || 'REFERRAL DETAILS'} title={l.fullName} subtitle={l.campaignName} />
      <View style={s.row}><Muted>Current status</Muted><Badge>{stageLabel(l.stage)}</Badge></View>
      {role === 'customer' && <View style={{ gap: 8 }}><View style={{ flexDirection: 'row', gap: 4 }}>{stages.map((stage, i) => <View key={stage.value} style={[s.progress, { flex: 1, backgroundColor: i <= index ? colors.brand : colors.soft }]} />)}</View>{l.freelancerName && <Muted>Referred by {l.freelancerName}</Muted>}</View>}
      <ContentSection title="Contact Information"><View style={{ gap: 16 }}>
        <DetailRow label="Phone number" action={<ContactActions onCall={() => { void action.run(() => Linking.openURL(`tel:${l.phone}`)); }} onWhatsApp={() => { void action.run(() => Linking.openURL(`https://wa.me/${(l.whatsapp || l.phone).replace(/\D/g, '')}`)); }} />}>{l.phone}</DetailRow>
        {l.email && <DetailRow label="Email address">{l.email}</DetailRow>}
        {role === 'customer' && <><DetailRow label="Company & interest">{[l.companyName, l.interestedIn].filter(Boolean).join(' · ') || 'Not provided'}</DetailRow><DetailRow label="Contact permission">{l.contactConsent ? 'Confirmed by the referring freelancer.' : 'Not confirmed'}</DetailRow></>}
      </View></ContentSection>
      {l.introductionNotes && <ContentSection title="Introduction Notes"><Copy style={s.contentSectionBody}>{l.introductionNotes}</Copy></ContentSection>}
      {Boolean(l.attachments?.length) && <ContentSection title="Documents">{l.attachments?.map(a => <TextLink key={a.id} onPress={() => { void action.run(() => openResource(a.id, a.originalName)); }}>{a.originalName}</TextLink>)}</ContentSection>}
      {role === 'customer' && index >= 3 && <ContentSection title="Referral Reward"><DetailRow label="Accepted campaign reward">{l.reward ? money(l.reward.amount, l.reward.currency) : 'Campaign reward'} · {index === 4 ? 'Approved — wallet credited' : 'Pending your approval'}</DetailRow>{index === 3 && <Muted>Confirm the campaign eligibility criteria are met and the deal is closed. Approval credits the freelancer’s wallet.</Muted>}</ContentSection>}
      <ContentSection title={role === 'customer' ? 'Follow-up & Activity' : 'Activity'}>{history.data?.map(a => <View key={a.id} style={{ gap: 6, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}><Copy weight="semibold" style={{ fontSize: 14, lineHeight: 20 }}>{activityLabel(a.eventType)}</Copy>{a.note && <Copy style={s.contentSectionBody}>{a.note}</Copy>}<Muted>{date(a.createdAt)}</Muted>{a.followUpAt && <Muted>Next follow-up · {date(a.followUpAt)}</Muted>}</View>)}{!history.loading && !history.error && !history.data?.length && <Empty title="No activity yet." />}</ContentSection>
      {role === 'customer' && l.capabilities?.followUp && <TextLink onPress={() => { action.setError(''); setNote(''); setFollowAt(''); setDialog('followup'); }}>Log follow-up</TextLink>}
      <Button label="View campaign" compact variant="secondary" icon="arrow-right" onPress={() => go(`/${role}/campaigns/${l.campaignId}`)} />
    </>}
    <Dialog visible={dialog === 'followup'} title="Log follow-up" onClose={() => setDialog(null)} footer={<><FieldError message={action.error} /><Button compact variant="brand" label="Save follow-up" loading={action.busy} onPress={() => { if (!note.trim()) { action.setError('Enter follow-up notes.'); return; } if (followAt && Number.isNaN(Date.parse(followAt))) { action.setError('Enter a valid date and time.'); return; } void action.run(() => command(`/leads/${id}/follow-ups`, 'POST', { note: note.trim(), ...(followAt ? { followUpAt: new Date(followAt).toISOString() } : {}) }), () => { setDialog(null); setSuccess('Follow-up saved'); reload(); }); }} /><TextLink onPress={() => setDialog(null)}>Cancel</TextLink></>}><Muted>{l?.fullName} · {l?.campaignName}</Muted><Field label="Follow-up notes *" multiline value={note} onChangeText={setNote} /><Field label="Follow-up date and time (optional)" placeholder="2026-12-10T10:00:00+04:00" value={followAt} onChangeText={setFollowAt} /></Dialog>
    <Dialog visible={dialog === 'approve'} title="Approve referral reward" onClose={() => setDialog(null)} footer={<><FieldError message={action.error} /><Button compact variant="brand" label="Yes, approve reward" disabled={!eligibility} loading={action.busy} onPress={() => { if (!l) return; void action.run(() => command(`/customer/leads/${id}/rewards/approve`, 'POST', { version: l.version, eligibilityConfirmed: true }, approvalKey.current), () => { setDialog(null); setSuccess('Reward approved'); reload(); approvalKey.current = requestKey(); }); }} /><TextLink onPress={() => setDialog(null)}>Cancel</TextLink></>}><Copy weight="bold" style={{ fontSize: 26 }}>{l?.reward ? money(l.reward.amount, l.reward.currency) : 'Accepted campaign reward'}</Copy><Muted>{l?.fullName} · Referred by {l?.freelancerName}</Muted><Check label="I confirm that this introduction meets the campaign eligibility criteria and the deal is closed." checked={eligibility} onChange={setEligibility} /><Muted>Approval credits the freelancer’s wallet.</Muted></Dialog>
    <Dialog visible={dialog === 'close'} title="Close lead" onClose={() => setDialog(null)} footer={<><FieldError message={action.error} /><Button compact variant="brand" label="Confirm successful close" loading={action.busy} onPress={() => { if (dealValue && !/^\d+(\.\d{1,2})?$/.test(dealValue)) { action.setError('Enter a valid deal value.'); return; } stage(); }} /></>}><Muted>Confirm that this introduction resulted in a successful deal.</Muted><Field label="Deal value in AED (optional)" keyboardType="decimal-pad" value={dealValue} onChangeText={setDealValue} /></Dialog>
    <Success visible={Boolean(success)} title={success} message={success === 'Reward approved' ? 'The referral reward has been credited to the freelancer’s wallet.' : `Your note and next follow-up date were added to ${l?.fullName}’s activity.`} action={success === 'Reward approved' ? 'View lead' : 'Back to lead'} onClose={() => setSuccess('')} />
  </Workspace>;
}

export function RewardStatementScreen({ role }: { role: Role }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const resource = useResource<Reward>(id ? `/rewards/${id}/statement` : null);
  const r = resource.data;
  return <Workspace role={role} title="Reward statement" active={role === 'customer' ? 'leads' : 'wallet'}><RequestError message={resource.error} onRetry={() => { void resource.reload(); }} />{!r ? <Skeleton /> : <><WorkspaceBanner eyebrow={`REFERRAL REWARD · ${r.status}`} title={money(r.amount, r.currency)} subtitle={`${r.freelancerName ?? ''} · ${r.leadName ?? ''}`} /><Detail title="Campaign">{r.campaignName}</Detail><Detail title="Statement reference">{r.statementReference}</Detail><Detail title="Reward status">{label(r.status)}{r.walletCreditedAt ? ' · Wallet credited' : ''}</Detail><Section title="Statement activity">{r.events?.map(a => <Card key={a.id}><Copy weight="bold">{activityLabel(a.eventType)}</Copy>{a.note && <Muted>{a.note}</Muted>}<Muted>{date(a.createdAt)}</Muted></Card>)}</Section></>}</Workspace>;
}
export function PaymentsScreen() {
  const resource = useCollection<Payment>('/customer/campaign-payments');
  const rows = resource.data ?? [];
  return <Workspace role="customer" title="Campaign payments" active="payments" onRefresh={() => { void resource.reload(); }} refreshing={resource.loading && Boolean(resource.data)}>
    <View style={s.metricsRow}><Metric label="Completed checkouts" value={String(rows.length).padStart(2, '0')} hint="Campaign publishing" /><Metric label="Publishing plans" value={`${rows.filter(p => p.campaignType === 'STANDARD').length} + ${rows.filter(p => p.campaignType === 'FEATURED').length}`} hint="Standard + Featured" /></View>
    <Notice title="Demo checkout is active">No money has been collected. These records show completed campaign publishing checkouts.</Notice><RequestError message={resource.error} onRetry={() => { void resource.reload(); }} />
    {resource.loading && !resource.data ? <Skeleton /> : <Section title="Payment history">{rows.map(p => <Card key={p.id} onPress={() => go(`/customer/campaigns/${p.campaignId}`)}><Copy weight="bold">{p.campaignName}</Copy><Muted>{label(p.campaignType)} campaign · {p.paymentMethod === 'CARD_DEMO' ? 'Card (demo)' : 'Demo payment'}</Muted><View style={s.row}><Muted>{date(p.createdAt)}</Muted><Copy weight="semibold" style={{ fontSize: 10 }}>Completed · Demo</Copy></View></Card>)}{!rows.length && <Empty title="No payment history yet." />}</Section>}
  </Workspace>;
}
export function NotificationsScreen() {
  const resource = useCollection<Notification>('/notifications');
  const action = useCommand();
  function open(n: Notification) {
    const lead = n.deepLink?.match(/leads\/(\d+)/);
    const campaign = n.deepLink?.match(/campaigns\/(\d+)/);
    if (lead) go(`/customer/leads/${lead[1]}`); else if (campaign) go(`/customer/campaigns/${campaign[1]}`); else if (n.deepLink?.includes('profile')) go('/customer/profile');
  }
  return <Workspace role="customer" title="Notifications" active="overview"><RequestError message={resource.error || action.error} onRetry={() => { void resource.reload(); }} /><Section title="Latest updates" action={<TextLink onPress={() => { void action.run(() => command('/notifications/read-all', 'POST', { before: new Date().toISOString() }), () => { void resource.reload(); }); }}>Mark all read</TextLink>}>{resource.loading && !resource.data ? <Skeleton /> : resource.data?.length ? resource.data.map(n => <Card key={n.id} onPress={() => open(n)}><Copy weight={n.readAt ? 'medium' : 'bold'} style={{ fontSize: 14 }}>{n.title}</Copy><Muted>{n.body}</Muted><Muted>{date(n.createdAt)}</Muted></Card>) : <Empty title="You’re all caught up." />}</Section></Workspace>;
}
export function SearchScreen() {
  const { q = '' } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(q);
  const campaigns = useCollection<Campaign>('/customer/campaigns');
  const leads = useCollection<Lead>('/customer/leads');
  const term = query.trim().toLowerCase();
  const cs = term ? (campaigns.data ?? []).filter(c => `${c.name} ${c.productBrief}`.toLowerCase().includes(term)) : [];
  const ls = term ? (leads.data ?? []).filter(l => `${l.fullName} ${l.email} ${l.campaignName}`.toLowerCase().includes(term)) : [];
  return <Workspace role="customer" title="Search" active="overview"><Search value={query} onChange={setQuery} placeholder="Search campaigns or leads" /><RequestError message={campaigns.error || leads.error} />{term && <><Muted>Results for “{query}”</Muted><Section title={`Campaigns · ${cs.length}`}>{cs.map(c => <CampaignCard key={c.id} campaign={c} customer onPress={() => go(`/customer/campaigns/${c.id}`)} />)}</Section><Section title={`Leads · ${ls.length}`}>{ls.map(l => <LeadRow key={l.id} lead={l} customer onPress={() => go(`/customer/leads/${l.id}`)} />)}</Section>{!cs.length && !ls.length && <Empty title="No results found." />}</>}</Workspace>;
}
