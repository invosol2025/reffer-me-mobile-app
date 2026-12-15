import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Copy, SelectField } from '../auth/components/ui';
import { colors } from '../auth/theme';
import { Empty, RequestError, Skeleton, Workspace, go, s } from './components';
import { CampaignAction, CampaignDeleteLink, CampaignConfirmation, CampaignEmpty, CampaignInformation, CampaignLead, CampaignMetric, CampaignSummary, CampaignTabs, campaignLocation, cs } from './customer-campaign-components';
import { command, useCollection, useCommand, useResource } from './data';
import { date, reward, stages, type Campaign, type Lead } from './domain';
import { openResource } from './freelancer-screens';

export function CustomerCampaignsScreen() {
  const campaigns = useCollection<Campaign>('/customer/campaigns');
  const [tab, setTab] = useState('ALL');
  const data = campaigns.data ?? [];
  const ready = Boolean(campaigns.data);
  const empty = ready && data.length === 0;
  const activeCount = data.filter(c => c.lifecycle === 'ACTIVE').length;
  const draftCount = data.filter(c => c.lifecycle === 'DRAFT').length;
  const filtered = data.filter(c => tab === 'ALL' || c.lifecycle === tab);
  return <Workspace role="customer" title="Your campaigns" active="campaigns" campaignLayout onBack={() => router.replace('/customer/overview')} onRefresh={() => { void campaigns.reload(); }} refreshing={campaigns.loading && ready} footer={<CampaignAction label={empty ? 'Create your first campaign' : 'Create campaign'} onPress={() => go('/customer/campaigns/new')} />}>
    <RequestError message={campaigns.error} onRetry={() => { void campaigns.reload(); }} />
    {!ready ? (campaigns.loading ? <Skeleton /> : null) : empty ? <CampaignEmpty /> : <>
      {tab === 'ALL' && <View style={s.metricsRow}><CampaignMetric label="Active campaigns" value={activeCount} hint="Open for introductions" /><CampaignMetric label="Leads introduced" value={data.reduce((n, c) => n + (c.leadCount ?? 0), 0)} hint="Across your campaigns" /></View>}
      <CampaignTabs value={tab} onChange={setTab} options={[{ value: 'ALL', label: `All · ${data.length}` }, { value: 'ACTIVE', label: `Active · ${activeCount}` }, { value: 'DRAFT', label: `Draft · ${draftCount}` }]} />
      {filtered.length ? filtered.map(c => <CampaignSummary key={c.id} campaign={c} onPress={() => go(c.lifecycle === 'DRAFT' ? `/customer/campaigns/new?draft=${c.id}` : `/customer/campaigns/${c.id}`)} />) : <Empty title={tab === 'ACTIVE' ? 'No active campaigns.' : 'No drafts yet.'} />}
      {tab === 'DRAFT' && filtered.length > 0 && <Copy weight="medium" tone="muted" style={cs.body}>Your draft is private until you complete checkout and publish.</Copy>}
    </>}
  </Workspace>;
}

export function CustomerCampaignDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // A route change remounts state so tabs/confirmations never carry to another campaign.
  return <CampaignDetail key={id} id={id} />;
}
function CampaignDetail({ id }: { id?: string }) {
  const resource = useResource<Campaign>(id ? `/customer/campaigns/${id}` : null);
  const [tab, setTab] = useState('overview');
  const leads = useCollection<Lead>(id && tab === 'leads' ? `/customer/campaigns/${id}/leads` : null);
  const [stage, setStage] = useState('');
  const [confirm, setConfirm] = useState<'pause' | 'delete' | null>(null);
  const action = useCommand();
  const c = resource.data;
  const showLeads = tab === 'leads';
  const reload = () => { void resource.reload(); if (showLeads) void leads.reload(); };
  const close = () => { if (!action.busy) { setConfirm(null); action.setError(''); } };
  function updateStatus() {
    if (!c || c.capabilities?.changeStatus === false || (c.lifecycle !== 'ACTIVE' && c.lifecycle !== 'INACTIVE')) return;
    void action.run(() => command(`/customer/campaigns/${id}/status`, 'PATCH', { version: c.version, lifecycle: c.lifecycle === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }), () => { setConfirm(null); void resource.reload(); });
  }
  function deleteCampaign() {
    if (!c || c.capabilities?.delete === false) return;
    void action.run(() => command(`/customer/campaigns/${id}`, 'DELETE', { version: c.version }), () => { setConfirm(null); router.replace('/customer/campaigns'); });
  }
  return <Workspace key={tab} role="customer" title={showLeads ? 'Campaign leads' : 'Campaign details'} active="campaigns" campaignLayout onBack={() => showLeads ? setTab('overview') : router.replace('/customer/campaigns')} onRefresh={reload} refreshing={resource.loading && Boolean(c)}>
    <RequestError message={resource.error || (!confirm ? action.error : '')} onRetry={reload} />
    {!c ? (resource.loading ? <Skeleton /> : null) : <>
      {showLeads ? <Copy weight="medium" tone="muted" style={cs.body}>{c.name} · {c.leadCount ?? 0} introductions</Copy> : <>
        <View style={cs.hero}><Copy weight="bold" style={{ fontSize: 10, lineHeight: 14, color: colors.accent }}>{[c.lifecycle === 'INACTIVE' ? 'PAUSED' : c.lifecycle, ...(c.lifecycle === 'ACTIVE' ? [c.isFeatured ? 'FEATURED' : 'STANDARD'] : []), c.companyName?.toUpperCase()].filter(Boolean).join(' · ')}</Copy><Copy weight="bold" style={{ fontSize: 22, lineHeight: 30, color: colors.surface, maxWidth: 270 }}>{c.name || 'Untitled campaign'}</Copy><Copy weight="medium" style={{ fontSize: 12, lineHeight: 18, color: colors.surface }}>{campaignDates(c)}{campaignLocation(c) ? ` · ${campaignLocation(c)}` : ''}</Copy></View>
        <View style={s.metricsRow}><CampaignMetric label="Introduced leads" value={c.leadCount ?? 0} hint="All introductions" /><CampaignMetric label="Closed leads" value={c.wonCount ?? 0} hint="Confirmed outcomes" /></View>
      </>}
      <CampaignTabs value={tab} onChange={setTab} options={[{ value: 'overview', label: 'Overview' }, { value: 'leads', label: `Leads · ${c.leadCount ?? 0}` }]} />
      {showLeads ? <>
        <SelectField label="Status" compact hideLabel value={stage} options={[{ value: '', label: 'All statuses' }, ...stages]} onChange={setStage} />
        <RequestError message={leads.error} onRetry={() => { void leads.reload(); }} />
        {!leads.data ? (leads.loading ? <Skeleton /> : null) : leads.data.filter(l => !stage || l.stage === stage).length ? leads.data.filter(l => !stage || l.stage === stage).map(l => <CampaignLead key={l.id} lead={l} onPress={() => go(`/customer/leads/${l.id}`)} />) : <Empty title={stage ? 'No introductions with this status.' : 'No introductions yet.'} />}
      </> : <>
        <Copy weight="bold" accessibilityRole="header" style={{ fontSize: 18, lineHeight: 26 }}>About this campaign</Copy><Copy weight="medium" tone="muted" style={cs.body}>{c.productBrief}</Copy>
        <CampaignInformation title="Referral reward">{reward(c)} per closed referral</CampaignInformation>
        <CampaignInformation title="Eligibility criteria">{c.qualificationCriteria || c.eligibilityTerms || 'Not provided'}</CampaignInformation>
        <CampaignInformation title="Product line">{c.productLine || 'Not provided'}</CampaignInformation>
        {c.guides?.length ? c.guides.map(g => <CampaignInformation key={g.id} title="Product guide" onPress={() => { void action.run(() => openResource(g.id, g.originalName)); }}>{g.originalName}</CampaignInformation>) : <CampaignInformation title="Product guide">No product guide added.</CampaignInformation>}
        <CampaignInformation title="Campaign status">{c.lifecycle === 'ACTIVE' ? 'Active — accepting new introductions.' : c.lifecycle === 'INACTIVE' ? 'Paused — new introductions are stopped.' : c.lifecycle === 'CLOSED' ? 'Closed — new introductions are stopped.' : 'Draft — not published.'}</CampaignInformation>
        {c.capabilities?.changeStatus !== false && (c.lifecycle === 'ACTIVE' || c.lifecycle === 'INACTIVE') && <CampaignAction label={c.lifecycle === 'ACTIVE' ? 'Pause campaign' : 'Activate campaign'} secondary busy={action.busy} onPress={() => { action.setError(''); if (c.lifecycle === 'ACTIVE') setConfirm('pause'); else updateStatus(); }} />}
        {c.capabilities?.delete !== false && <CampaignDeleteLink onPress={() => { action.setError(''); setConfirm('delete'); }} />}
      </>}
    </>}
    <CampaignConfirmation kind={confirm} name={c?.name} busy={action.busy} error={action.error} onClose={close} onConfirm={confirm === 'delete' ? deleteCampaign : updateStatus} />
  </Workspace>;
}
function campaignDates(c: Campaign) {
  if (!c.startsAt && !c.closesAt) return 'Dates not scheduled';
  if (!c.startsAt) return `Closes ${date(c.closesAt)}`;
  if (!c.closesAt) return `Starts ${date(c.startsAt)} · No closing date`;
  const start = date(c.startsAt); const end = date(c.closesAt);
  return start.slice(3) === end.slice(3) ? `${start.slice(0, 2)}–${end}` : `${start}–${end}`;
}
