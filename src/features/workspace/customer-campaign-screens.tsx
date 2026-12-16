import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Copy, SelectField } from '../auth/components/ui';
import { colors } from '../auth/theme';
import { Empty, RequestError, Skeleton, Workspace, WorkspaceBanner, ContentSection, TextLink, go } from './components';
import { CampaignDeleteLink, CampaignConfirmation, CampaignEmpty, CampaignLead, CampaignCounts, CampaignMetric, CampaignSummary, CampaignTabs, campaignLocation, cs } from './customer-campaign-components';
import { command, useCollection, useCommand, useResource } from './data';
import { date, label, reward, stages, type Campaign, type Lead } from './domain';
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
  return <Workspace role="customer" title="Your campaigns" active="campaigns" campaignLayout footerDivider={false} onBack={() => router.replace('/customer/overview')} onRefresh={() => { void campaigns.reload(); }} refreshing={campaigns.loading && ready} footer={<Button compact variant="primary" label={empty ? 'Create your first campaign' : 'Create campaign'} onPress={() => go('/customer/campaigns/new')} />}>
    <RequestError message={campaigns.error} onRetry={() => { void campaigns.reload(); }} />
    {!ready ? (campaigns.loading ? <Skeleton /> : null) : empty ? <CampaignEmpty /> : <>
      <CampaignCounts><CampaignMetric label="Active campaigns" value={activeCount} hint="Open for introductions" icon="briefcase" /><CampaignMetric label="Leads introduced" value={data.reduce((n, c) => n + (c.leadCount ?? 0), 0)} hint="Across your campaigns" icon="users" /></CampaignCounts>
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
  return <Workspace role="customer" title="Campaign details" active="campaigns" campaignLayout onBack={() => router.replace('/customer/campaigns')} onRefresh={reload} refreshing={resource.loading && Boolean(c)}>
    <RequestError message={resource.error || (!confirm ? action.error : '')} onRetry={reload} />
    {!c ? (resource.loading ? <Skeleton /> : null) : <>
      <>
        <WorkspaceBanner compact eyebrow={[c.lifecycle === 'INACTIVE' ? 'PAUSED' : c.lifecycle, ...(c.lifecycle === 'ACTIVE' ? [c.isFeatured ? 'FEATURED' : 'STANDARD'] : []), c.companyName?.toUpperCase()].filter(Boolean).join(' · ')} title={c.name || 'Untitled campaign'} subtitle={`${campaignDates(c)}${campaignLocation(c) ? ` · ${campaignLocation(c)}` : ''}`} />
        <CampaignCounts compact><CampaignMetric label="Introduced leads" value={c.leadCount ?? 0} icon="users" /><CampaignMetric label="Closed leads" value={c.wonCount ?? 0} icon="check" /></CampaignCounts>
      </>
      <CampaignTabs value={tab} onChange={setTab} options={[{ value: 'overview', label: 'Overview' }, { value: 'leads', label: `Leads · ${c.leadCount ?? 0}` }]} />
      {showLeads ? <>
        <SelectField label="Status" compact hideLabel value={stage} options={[{ value: '', label: 'All statuses' }, ...stages]} onChange={setStage} />
        <RequestError message={leads.error} onRetry={() => { void leads.reload(); }} />
        {!leads.data ? (leads.loading ? <Skeleton /> : null) : leads.data.filter(l => !stage || l.stage === stage).length ? leads.data.filter(l => !stage || l.stage === stage).map(l => <CampaignLead key={l.id} lead={l} onPress={() => go(`/customer/leads/${l.id}`)} />) : <Empty title={stage ? 'No introductions with this status.' : 'No introductions yet.'} />}
      </> : <>

        <ContentSection title="Referral Reward"><Copy weight="bold" style={{ fontSize: 24, lineHeight: 32, color: colors.brand }}>{reward(c)}</Copy><Copy tone="muted" style={cs.body}>Per successfully closed referral</Copy></ContentSection>
        <ContentSection title="Who to Refer"><Copy style={{ fontSize: 14, lineHeight: 22 }}>{c.qualificationCriteria || c.eligibilityTerms || 'The business has not added lead requirements.'}</Copy></ContentSection>
        <ContentSection title="About This Campaign"><Copy style={{ fontSize: 14, lineHeight: 22 }}>{c.productBrief || 'No campaign description provided.'}</Copy></ContentSection>
        <ContentSection title="Product Details"><Copy style={{ fontSize: 14, lineHeight: 22 }}>{c.productLine || label(c.category)}</Copy></ContentSection>
        <ContentSection title="Product Guide">{c.guides?.length ? c.guides.map(g => <TextLink key={g.id} icon="file" onPress={() => { void action.run(() => openResource(g.id, g.originalName)); }}>{g.originalName}</TextLink>) : <Copy tone="muted" style={cs.body}>No product guide added.</Copy>}</ContentSection>
        {(c.termsText || c.eligibilityTerms) && <ContentSection title="Eligibility & Terms"><Copy style={{ fontSize: 14, lineHeight: 22 }}>{c.termsText || c.eligibilityTerms}</Copy></ContentSection>}
        <ContentSection title="Campaign Status"><Copy style={{ fontSize: 14, lineHeight: 22 }}>{c.lifecycle === 'ACTIVE' ? 'Active — accepting new introductions.' : c.lifecycle === 'INACTIVE' ? 'Paused — new introductions are stopped.' : c.lifecycle === 'CLOSED' ? 'Closed — new introductions are stopped.' : 'Draft — not published.'}</Copy></ContentSection>
        <View style={cs.actionRow}>
          {c.capabilities?.changeStatus !== false && (c.lifecycle === 'ACTIVE' || c.lifecycle === 'INACTIVE') && <View style={cs.actionCell}><Button compact smallLabel label={c.lifecycle === 'ACTIVE' ? 'Pause' : 'Activate'} accessibilityLabel={c.lifecycle === 'ACTIVE' ? 'Pause campaign' : 'Activate campaign'} variant="secondary" loading={action.busy} onPress={() => { action.setError(''); if (c.lifecycle === 'ACTIVE') setConfirm('pause'); else updateStatus(); }} /></View>}
          {c.capabilities?.delete !== false && <View style={cs.actionCell}><CampaignDeleteLink busy={action.busy} onPress={() => { action.setError(''); setConfirm('delete'); }} /></View>}
        </View>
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
