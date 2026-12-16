import { useWorkspaceFormat } from './use-workspace-format';
import { useCopy } from '@/i18n/provider';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useAuth, type Upload } from '../auth/auth-context';
import { api, apiBaseUrl, uploadDocument } from '../auth/api';
import { campaignChoices, filterCampaign, filterStage, LeadFilters } from './lead-filters';
import { saveDownload } from './downloads';
import { Copy, Button, Field, SelectField, FieldError } from '../auth/components/ui';
import { DocumentUpload } from '../auth/components/document-upload';
import { SelectionSheet } from '../auth/components/selection-sheet';
import { Icon } from '../auth/components/icon';
import { colors } from '../auth/theme';
import { isEmail } from '../auth/validation';
import { ActionIcon, Badge, CampaignCard, Card, ContentSection, Check, Dialog, Empty, WorkspaceBanner, LeadRow, Metric, Muted, RequestError, Search, Section, Skeleton, Success, TextLink, Workspace, go, s } from './components';
import { command, requestKey, useCollection, useCommand, useResource } from './data';
import { label, stages, type Campaign, type CustomField, type Lead, type Reward, type Wallet, type Withdrawal } from './domain';
import type { PayoutAccount } from '../auth/payout-details';

export function FreelancerCampaignsScreen({ saved = false }: { saved?: boolean }) {
  const t = useCopy();
  const { session } = useAuth();
  const campaigns = useCollection<Campaign>(saved ? '/freelancer/my-campaigns?collection=favourites' : '/freelancer/campaigns');
  const [search, setSearch] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [category, setCategory] = useState('');
  const [city, setCity] = useState('');
  const action = useCommand();
  const rows = (campaigns.data ?? []).filter(c => (!category || c.category === category) && (!city || c.region === city) && `${c.name} ${c.companyName} ${c.productBrief}`.toLowerCase().includes(search.toLowerCase()));
  return <Workspace role="freelancer" active={saved ? 'saved' : 'discover'} title={saved ? t("My campaigns") : t("Hello, {value1}", { value1: session?.profile.fullName.split(' ')[0] ?? '' })} greeting={!saved} refreshing={campaigns.loading && Boolean(campaigns.data)} onRefresh={() => { void campaigns.reload(); }}>
    {!saved && <Search value={search} onChange={setSearch} placeholder={t("Search campaigns or companies")} onFilter={() => setFilterOpen(true)} />}
    <WorkspaceBanner accentLastLine={!saved} eyebrow={saved ? t("YOUR COLLECTION") : t("EXPLORE CAMPAIGNS")} title={saved ? t("Saved campaigns") : t("Find your next\nreferral")} subtitle={saved ? t("Revisit the campaigns you want to refer to.") : t("Browse campaigns from verified businesses.")} />
    <RequestError message={campaigns.error || action.error} onRetry={() => { void campaigns.reload(); }} />
    {campaigns.loading && !campaigns.data ? <Skeleton /> : <Section title={saved ? t("Favourites") : t("Available campaigns")} action={!saved && <Muted>{t("{count, plural, one {# result} other {# results}}", { count: rows.length })}</Muted>}>
      {rows.map(c => <CampaignCard key={c.id} campaign={c} onPress={() => go(`/freelancer/campaigns/${c.id}`)} onFavourite={() => { void action.run(() => command(`/freelancer/campaigns/${c.id}/favourite`, c.isFavourite ? 'DELETE' : 'PUT'), () => { void campaigns.reload(); }); }} />)}
      {!rows.length && <Empty title={saved ? t("No saved campaigns yet.") : t("No campaigns found.")} detail={saved ? t("Save a campaign from Discover to revisit it here.") : t("Try a different search or update your preferences in Settings.")} />}
    </Section>}
    <SelectionSheet visible={filterOpen} onClose={() => setFilterOpen(false)}>
      <View style={[s.row, { marginBottom: 20 }]}><Copy accessibilityRole="header" weight="bold" style={{ flex: 1, fontSize: 22, lineHeight: 30 }}>{t("Filter campaigns")}</Copy><ActionIcon label={t("Close filters")} onPress={() => setFilterOpen(false)}><Icon name="close" /></ActionIcon></View>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 18 }}>
      <SelectField presentation="inline" searchable={new Set(campaigns.data?.map(c => c.category)).size > 5} label={t("Industry")} value={category} options={[{ value: '', label: t("All industries") }, ...Array.from(new Set(campaigns.data?.map(c => c.category).filter(Boolean) ?? [])).map(c => ({ value: c!, label: label(c) }))]} onChange={setCategory} />
      <SelectField presentation="inline" searchable={new Set(campaigns.data?.map(c => c.region)).size > 5} label={t("City")} value={city} options={[{ value: '', label: t("All cities") }, ...Array.from(new Set(campaigns.data?.map(c => c.region).filter(Boolean) ?? [])).map(c => ({ value: c!, label: c! }))]} onChange={setCity} />
      </ScrollView>
      <View style={[s.row, { marginTop: 20 }]}><TextLink onPress={() => { setCategory(''); setCity(''); setSearch(''); }}>{t("Clear filters")}</TextLink><View style={{ flex: 1 }}><Button label={t("Show campaigns")} compact variant="primary" onPress={() => setFilterOpen(false)} /></View></View>
    </SelectionSheet>
  </Workspace>;
}

export function FreelancerCampaignDetailScreen() {
  const { reward } = useWorkspaceFormat();
  const t = useCopy();
  const { id } = useLocalSearchParams<{ id: string }>();
  const resource = useResource<Campaign>(id ? `/freelancer/campaigns/${id}` : null);
  const c = resource.data;
  const action = useCommand();
  return <Workspace role="freelancer" title={t("Campaign details")} active="discover" footerDivider={false} footer={c && !c.restricted && <Button compact variant="primary" label={t("Add a lead")} disabled={c.unavailable || c.capabilities?.introduceLead === false} onPress={() => go(`/freelancer/campaigns/${id}/add-lead`)} />}>
    <RequestError message={resource.error || action.error} onRetry={() => { void resource.reload(); }} />
    {!c && resource.loading ? <Skeleton /> : c && <>
      <WorkspaceBanner eyebrow={`${c.companyName ?? ''} / ${label(c.category)}`.toUpperCase()} title={c.name ?? t('Campaign unavailable')} subtitle={`${c.region || 'UAE'} · ${label(c.category)}`} />
      {c.restricted || c.unavailable ? <Empty title={t("This campaign is currently unavailable.")} /> : <>
        <View style={s.detailSections}>
          <ContentSection title={t("Referral Reward")}><Copy weight="bold" style={{ fontSize: 24, lineHeight: 32, color: colors.brand }}>{reward(c)}</Copy><Muted>{c.calculationBasis || t("Per successfully closed referral")}</Muted></ContentSection>
          <ContentSection title={t("Who to Refer")}><Copy style={s.contentSectionBody}>{c.qualificationCriteria || c.productBrief || t("The business has not added lead requirements.")}</Copy></ContentSection>
          <ContentSection title={t("Product Guide")}><Copy style={s.contentSectionBody}>{c.productLine || t("No product details provided.")}</Copy>{c.guides?.map(g => <TextLink key={g.id} onPress={() => { void action.run(() => openResource(g.id, g.originalName)); }}>{g.originalName}</TextLink>)}</ContentSection>
          <ContentSection title={t("Eligibility & Terms")}><Copy style={s.contentSectionBody}>{c.termsText || c.eligibilityTerms || t("No additional terms provided.")}</Copy></ContentSection>
        </View>
      </>}
    </>}
  </Workspace>;
}
export async function openResource(id: number, name = `document-${id}.pdf`) {
  const result = await api.authenticated<{ url?: string; downloadUrl?: string }>(`/files/${id}/access`);
  const url = result.url || result.downloadUrl;
  if (!url) throw new Error('The file link is unavailable.');
  if (!url.startsWith('/api/v1/files/')) throw new Error('The server returned an invalid file link.');
  const downloadUrl = apiBaseUrl.replace(/\/api\/v1$/, '') + url;
  const fetchFile = () => fetch(downloadUrl, { headers: { Authorization: `Bearer ${api.current()?.accessToken ?? ''}` }, credentials: 'include' });
  let response = await fetchFile();
  if (response.status === 401) { await api.refresh(); response = await fetchFile(); }
  if (!response.ok) throw new Error('The document could not be downloaded. Please try again.');
  await saveDownload(new Uint8Array(await response.arrayBuffer()), response.headers.get('content-type') || 'application/pdf', name);
}
function CustomAnswer({ field, value, onChange, compact = false }: { field: CustomField; value: unknown; onChange: (value: unknown) => void; compact?: boolean }) {
  if (field.fieldType === 'BOOLEAN') return <Check label={field.label + (field.required ? ' *' : '')} checked={value === true} onChange={onChange} />;
  if (field.fieldType === 'SELECT') return <SelectField compact={compact} required={field.required} label={field.label + (field.required ? ' *' : '')} value={String(value ?? '')} options={field.choices ?? []} onChange={onChange} />;
  return <Field compact={compact} ltr={field.fieldType === 'DATE'} required={field.required} label={field.label + (field.required ? ' *' : '')} value={String(value ?? '')} placeholder={field.fieldType === 'DATE' ? "YYYY-MM-DD" : field.label} keyboardType={field.fieldType === 'NUMBER' ? 'decimal-pad' : 'default'} onChangeText={v => onChange(field.fieldType === 'NUMBER' && v !== '' ? Number(v) : v)} />;
}
export function AddLeadScreen() {
  const t = useCopy();
  const { id } = useLocalSearchParams<{ id: string }>();
  const resource = useResource<Campaign>(id ? `/freelancer/campaigns/${id}` : null);
  const c = resource.data;
  const [form, setForm] = useState({ fullName: '', phone: '', whatsapp: '', email: '', address: '', introductionNotes: '' });
  const [same, setSame] = useState(false);
  const [consent, setConsent] = useState(false);
  const [terms, setTerms] = useState(false);
  const [attachment, setAttachment] = useState<Upload | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [created, setCreated] = useState<Lead>();
  const action = useCommand();
  const key = useRef(requestKey());
  const uploaded = useRef<{ uri: string; id: number } | null>(null);
  const update = (name: keyof typeof form, value: string) => setForm(f => ({ ...f, [name]: value }));
  async function submit() {
    if (!c || c.unavailable || c.restricted) return;
    if (!form.fullName.trim() || !/^\+[1-9]\d{6,14}$/.test(form.phone.replace(/[\s()-]/g, ''))) { action.setError('Enter the lead name and a valid phone number including country code.'); return; }
    if (form.email && !isEmail(form.email)) { action.setError('Enter a valid email address.'); return; }
    if (!consent || !terms) { action.setError('Confirm contact permission and accept the campaign terms.'); return; }
    if (c.customLeadFields?.some(f => f.required && (answers[f.fieldKey] === undefined || answers[f.fieldKey] === ''))) { action.setError('Complete all required campaign fields.'); return; }
    await action.run(async () => {
      if (attachment && uploaded.current?.uri !== attachment.uri) {
        const token = api.current()?.accessToken;
        if (!token) throw new Error('Please sign in again.');
        uploaded.current = { uri: attachment.uri, id: await uploadDocument(attachment, 'LEAD_ATTACHMENT', token) };
      }
      return command<Lead>('/freelancer/leads', 'POST', { ...form, fullName: form.fullName.trim(), phone: form.phone.replace(/[\s()-]/g, ''), email: form.email.trim() || null, whatsapp: (same ? form.phone : form.whatsapp).replace(/[\s()-]/g, '') || undefined, campaignId: c.id, acceptedTermsRevision: c.termsRevision, contactConsent: true, consentAt: new Date().toISOString(), consentMethod: 'Confirmed by freelancer in the mobile introduction form', customAnswers: answers, ...(attachment && uploaded.current ? { attachmentIds: [uploaded.current.id] } : {}) }, key.current);
    }, setCreated);
  }
  return <Workspace role="freelancer" title={t("Add a lead")} active="leads" footerDivider={false} footer={c && <View style={{ gap: 8 }}><FieldError message={action.error} /><Button label={t("Submit lead")} compact variant="primary" loading={action.busy} disabled={c.unavailable || c.restricted} onPress={() => { void submit(); }} /></View>}>
    <RequestError message={resource.error} onRetry={() => { void resource.reload(); }} />
    {!c ? <Skeleton /> : <><Muted>{c.name} · {c.companyName}</Muted>
      <Field compact required label={t("Lead name *")} placeholder={t("Enter lead name")} value={form.fullName} onChangeText={v => update('fullName', v)} />
      <Field compact required label={t("Phone number *")} placeholder="+971 50 000 0000" keyboardType="phone-pad" value={form.phone} onChangeText={v => update('phone', v)} />
      {c.customLeadFields?.filter(f => f.required).map(f => <CustomAnswer compact key={f.fieldKey} field={f} value={answers[f.fieldKey]} onChange={v => setAnswers(a => ({ ...a, [f.fieldKey]: v }))} />)}
        <Check label={t("Same as phone number")} checked={same} onChange={setSame} />
        <Field compact label={t("WhatsApp number")} placeholder={t("Enter WhatsApp number")} keyboardType="phone-pad" editable={!same} value={same ? form.phone : form.whatsapp} onChangeText={v => update('whatsapp', v)} />
        <Field compact label={t("Email address · optional")} placeholder={t("Enter email address")} keyboardType="email-address" value={form.email} onChangeText={v => update('email', v)} />
        <Field compact label={t("Address")} placeholder={t("Enter address")} value={form.address} onChangeText={v => update('address', v)} />
        <Field compact label={t("Introduction notes")} placeholder={t("Add context that helps the business.")} multiline value={form.introductionNotes} onChangeText={v => update('introductionNotes', v)} />
        {c.customLeadFields?.filter(f => !f.required).map(f => <CustomAnswer compact key={f.fieldKey} field={f} value={answers[f.fieldKey]} onChange={v => setAnswers(a => ({ ...a, [f.fieldKey]: v }))} />)}
        <Section title={t("Attachment · optional")} compact><DocumentUpload appearance="compact" label={t("Choose a document")} value={attachment} onChange={setAttachment} disabled={action.busy} /></Section>
      <Check label={t("I have permission to share this contact’s details.")} checked={consent} onChange={setConsent} />
      <View style={{ gap: 10 }}><Muted>{c.termsText || c.eligibilityTerms}</Muted><Check label={t("I accept the campaign eligibility and terms.")} checked={terms} onChange={setTerms} /></View>
    </>}
    <Success visible={Boolean(created)} title={t("Lead submitted")} message={t("Your introduction has been sent to {value1}.", { value1: c?.companyName ?? 'the business' })} action={t("View lead")} onClose={() => { if (created) go(`/freelancer/leads/${created.id}`); setCreated(undefined); }} />
  </Workspace>;
}

export function LeadsScreen({ role = 'freelancer', campaignId }: { role?: 'customer' | 'freelancer'; campaignId?: string }) {
  const t = useCopy();
  const leads = useCollection<Lead>(`/${role}/leads${campaignId ? `?campaignId=${campaignId}` : ''}`);
  const params = useLocalSearchParams<{ stage?: string; campaign?: string; filters?: string }>();
  const [localStage, setStage] = useState('');
  const [localCampaign, setCampaign] = useState(campaignId ?? '');
  const stage = role === 'freelancer' ? filterStage(params.stage) : localStage;
  const campaign = role === 'freelancer' ? filterCampaign(params.campaign) : localCampaign;
  const rows = (leads.data ?? []).filter(l => !l.deletedAt && (!stage || stage === l.stage) && (!campaign || String(l.campaignId) === campaign));
  const campaignOptions = Array.from(new Map((leads.data ?? []).map(l => [l.campaignId, { value: String(l.campaignId), label: l.campaignName || t("Campaign {value1}", { value1: l.campaignId }) }])).values());
  return <Workspace role={role} title={role === 'customer' ? t("Lead pipeline") : t("My leads")} active="leads" onRefresh={() => { void leads.reload(); }} refreshing={leads.loading && Boolean(leads.data)}>
    {role === 'freelancer' ? <WorkspaceBanner eyebrow={t("REFERRAL ACTIVITY")} title={t("{value1} introductions", { value1: leads.data?.filter(l => !l.deletedAt).length ?? 0 })} subtitle={t("Track the progress of each referral.")} /> : <View style={s.metricsRow}><Metric label={t("Open leads")} value={String((leads.data ?? []).filter(l => !l.deletedAt && !['WON', 'LOST'].includes(l.stage)).length).padStart(2, '0')} hint={t("Across your campaigns")} /><Metric label={t("Closed this month")} value={String((leads.data ?? []).filter(l => !l.deletedAt && l.stage === 'WON' && l.wonAt && new Date(l.wonAt).toLocaleDateString('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'Asia/Dubai' }) === new Date().toLocaleDateString('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'Asia/Dubai' })).length).padStart(2, '0')} hint={t("Successful introductions")} /></View>}
    {role === 'freelancer' ? <LeadFilters stage={stage} campaign={campaign} campaigns={campaignChoices(leads.data ?? [])} loading={!leads.data} error={leads.error} onRetry={() => { void leads.reload(); }} initiallyOpen={params.filters === 'open'} onClose={() => router.setParams({ filters: undefined })} onApply={(stage, campaign) => router.setParams({ stage, campaign })} /> : <><View style={[s.row, { alignItems: 'flex-start' }]}><View style={s.flex}><SelectField label={t("Status")} hideLabel={role === 'customer'} value={stage} options={[{ value: '', label: t("All statuses") }, ...stages.map(stage => ({ ...stage, label: t(stage.label) }))]} onChange={setStage} /></View><View style={s.flex}><SelectField label={t("Campaign")} hideLabel={role === 'customer'} value={campaign} options={[{ value: '', label: t("All campaigns") }, ...campaignOptions]} onChange={setCampaign} /></View></View></>}
    <RequestError message={leads.error} onRetry={() => { void leads.reload(); }} />
    {leads.loading && !leads.data ? <Skeleton /> : <View style={{ gap: 0 }}>{role === 'customer' && <Copy accessibilityRole="header" weight="bold" style={s.sectionTitle}>{t("Recent introductions")}</Copy>}{rows.map(l => <LeadRow key={l.id} lead={l} customer={role === 'customer'} onPress={() => go(`/${role}/leads/${l.id}`)} />)}{!rows.length && <Empty title={stage || campaign ? t("No matching leads.") : t("No introductions yet.")} detail={stage || campaign ? t("Try a different status or campaign.") : t("Matching leads will appear here.")} />}</View>}
  </Workspace>;
}
export function EarningsScreen() {
  const { money, date } = useWorkspaceFormat();
  const t = useCopy();
  const wallet = useResource<Wallet[]>('/freelancer/wallet');
  const withdrawals = useCollection<Withdrawal>('/freelancer/withdrawals');
  const earnings = useCollection<Reward>('/freelancer/earnings');
  const history = useCollection<Withdrawal>('/freelancer/payment-history');
  const accounts = useResource<PayoutAccount[]>('/freelancer/payout-accounts');
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [currency, setCurrency] = useState('AED');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const action = useCommand();
  const key = useRef(requestKey());
  const balance = wallet.data?.find(w => w.currency === currency);
  const account = accounts.data?.find(a => String(a.id) === accountId) ?? accounts.data?.[0];
  const reload = () => { void wallet.reload(); void withdrawals.reload(); void earnings.reload(); void history.reload(); };
  const withdraw = () => {
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0 || Number(amount) > Number(balance?.available ?? 0)) { action.setError('Enter a positive amount within your available balance.'); return; }
    if (!account) { action.setError('Add a payment method in Settings first.'); return; }
    void action.run(() => command('/freelancer/withdrawals', 'POST', { amount, currency, payoutDetails: account.details }, key.current), () => { setOpen(false); setSent(true); reload(); key.current = requestKey(); });
  };
  const busy = wallet.loading || withdrawals.loading || earnings.loading || history.loading;
  return <Workspace role="freelancer" title={t("Earnings")} active="wallet" footerDivider={false} onRefresh={reload} refreshing={busy && Boolean(wallet.data)} footer={<Button label={t("Withdraw funds")} compact variant="primary" disabled={!wallet.data?.some(w => Number(w.available) > 0)} onPress={() => { action.setError(''); setOpen(true); }} />}>
    <WorkspaceBanner eyebrow={t("AVAILABLE BALANCE")} title={money(balance?.available, currency, true)} subtitle={t("Wallet balance available for withdrawal")} />
    {wallet.data && wallet.data.length > 1 && <SelectField label={t("Currency")} value={currency} options={wallet.data.map(w => w.currency)} onChange={setCurrency} />}
    <RequestError message={wallet.error || withdrawals.error || earnings.error || history.error || accounts.error} onRetry={reload} />
    {busy && !wallet.data ? <Skeleton /> : <>
      <Section title={t("Withdrawal requests")}>{withdrawals.data?.map(w => <Card key={w.id}><View style={s.row}><Copy weight="bold">{money(w.amount, w.currency, true)}</Copy><Badge>{w.status === 'PAID' ? t("Completed") : t(label(w.status))}</Badge></View><Muted>{t("Withdrawal requested · ")}{date(w.createdAt)}</Muted>{w.rejectionReason && <Copy accessibilityRole="alert" tone="error">{w.rejectionReason}</Copy>}</Card>)}{!withdrawals.data?.length && <Empty title={t("No withdrawal requests yet.")} />}</Section>
      <Section title={t("Campaign earnings")}>{earnings.data?.map(r => <Card key={r.id} onPress={() => go(`/freelancer/rewards/${r.id}`)}><View style={s.row}><Copy weight="bold">+ {money(r.amount, r.currency, true)}</Copy><Badge>{r.walletCreditedAt ? t("Credited") : t(label(r.status))}</Badge></View><Muted>{r.campaignName}{t(" · Reward")}</Muted></Card>)}{!earnings.data?.length && <Empty title={t("No campaign earnings yet.")} />}</Section>
      <Section title={t("Payment history")}>{history.data?.map(p => <Card key={p.id}><View style={s.row}><Copy weight="bold">{money(p.amount, p.currency, true)}</Copy><Badge>{t("Paid")}</Badge></View><Muted>{t("Bank transfer · ")}{date(p.paidAt || p.createdAt)}</Muted></Card>)}{!history.data?.length && <Empty title={t("No payments yet.")} />}</Section>
    </>}
    <Dialog visible={open} title={t("Withdraw funds")} onClose={() => setOpen(false)} footer={<><FieldError message={action.error} /><View style={s.row}><TextLink onPress={() => setOpen(false)}>{t("Cancel")}</TextLink><View style={s.flex}><Button label={t("Send request")} compact variant="brand" loading={action.busy} onPress={withdraw} /></View></View></>}>
      {accounts.data?.length === 1 ? <Muted>{t("Bank account ending in ")}{(account?.details.accountNumber || account?.details.iban || account?.details.walletNumber || '').slice(-4)}</Muted> : accounts.data?.length ? <SelectField label={t("Payment method")} value={String(account?.id ?? '')} options={accounts.data.map(a => ({ value: String(a.id), label: `${a.details.bankName || a.details.walletProvider || t("Bank account")} · ${(a.details.accountNumber || a.details.iban || a.details.walletNumber || '').slice(-4)}` }))} onChange={setAccountId} /> : <TextLink onPress={() => { setOpen(false); go('/freelancer/settings'); }}>{t("Add a payment method")}</TextLink>}
      <Field label={t("Amount ({value1})", { value1: currency })} value={amount} placeholder="0.00" keyboardType="decimal-pad" onChangeText={setAmount} /><Muted>{t("Available balance · ")}{money(balance?.available, currency, true)}</Muted>
    </Dialog>
    <Success visible={sent} title={t("Withdrawal requested")} message={t("Your {value1} request is being reviewed. Track its progress in Wallet.", { value1: money(amount, currency) })} action={t("View wallet")} onClose={() => setSent(false)} />
  </Workspace>;
}
