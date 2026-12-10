import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { api, uploadDocument } from '../auth/api';
import { type Upload } from '../auth/auth-context';
import { Button, Copy, Field, FieldError, SelectField } from '../auth/components/ui';
import { DocumentUpload } from '../auth/components/document-upload';
import { cityOptions, countryOptions } from '../auth/locations';
import { isEmail } from '../auth/validation';
import { colors } from '../auth/theme';
import { CampaignCard, Card, Detail, Dialog, Muted, Notice, RequestError, Section, Skeleton, Success, Tabs, TextLink, Workspace, go, s } from './components';
import { command, requestKey, useCommand, useResource } from './data';
import { date, money, type Campaign, type Plan, type Profile, type Reference } from './domain';

type Form = { name: string; category: string; productLine: string; productBrief: string; qualificationCriteria: string; country: string; city: string; startsAt: string; closesAt: string; target: string; currency: string; amount: string; termsText: string };
const today = () => new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 10);
const validDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;
const stepTitles = ['Campaign details', 'Goals & rewards', 'Review campaign', 'Payment details'];
export function CampaignFormScreen() {
  const { draft } = useLocalSearchParams<{ draft?: string }>();
  const existing = useResource<Campaign>(draft ? `/customer/campaigns/${draft}` : null);
  const reference = useResource<Reference>('/reference-data');
  const profile = useResource<Profile>('/me/profile');
  const standardPlan = useResource<Plan>('/customer/standard-plan');
  const featuredPlan = useResource<Plan>('/customer/featured-plan');
  const [form, setForm] = useState<Form>({ name: '', category: '', productLine: '', productBrief: '', qualificationCriteria: '', country: 'AE', city: '', startsAt: today(), closesAt: '', target: '', currency: 'AED', amount: '', termsText: '' });
  const [step, setStep] = useState(0);
  const [featured, setFeatured] = useState(false);
  const [featureStart, setFeatureStart] = useState('');
  const [featureEnd, setFeatureEnd] = useState('');
  const [method, setMethod] = useState('DEMO');
  const [billingName, setBillingName] = useState<string>();
  const [billingEmail, setBillingEmail] = useState<string>();
  const [billingAddress, setBillingAddress] = useState('');
  const [card, setCard] = useState({ holder: '', number: '', expiry: '', cvv: '' });
  const [guide, setGuide] = useState<Upload | null>(null);
  const [savedDialog, setSavedDialog] = useState(false);
  const [published, setPublished] = useState<Campaign>();
  const [record, setRecord] = useState<Campaign>();
  const hydrated = useRef<number | undefined>(undefined);
  const guideUpload = useRef<{ uri: string; id: number } | null>(null);
  const publishKey = useRef(requestKey());
  const pendingPublish = useRef<{ campaign: Campaign; body: Record<string, unknown> } | null>(null);
  const action = useCommand();
  useEffect(() => {
    const c = existing.data;
    if (!c || hydrated.current === c.id) return;
    let active = true;
    void Promise.resolve().then(() => {
    if (!active) return;
    hydrated.current = c.id; setRecord(c);
    setForm({ name: c.name || '', category: c.category || '', productLine: c.productLine || '', productBrief: c.productBrief || '', qualificationCriteria: c.qualificationCriteria || '', country: c.countryCodes?.[0] || 'AE', city: c.region || '', startsAt: c.startsAt?.slice(0, 10) || today(), closesAt: c.closesAt?.slice(0, 10) || '', target: c.monthlyQualifiedLeadTarget?.toString() || '', currency: c.currency || 'AED', amount: c.fixedAmount || '', termsText: c.termsText || '' });
    });
    return () => { active = false; };
  }, [existing.data]);
  const set = (key: keyof Form, value: string) => { setForm(f => ({ ...f, [key]: value })); pendingPublish.current = null; publishKey.current = requestKey(); };
  const c: Campaign = { id: record?.id ?? 0, name: form.name, lifecycle: 'DRAFT', version: record?.version ?? 1, productBrief: form.productBrief, category: form.category, region: form.city, closesAt: form.closesAt, currency: form.currency, fixedAmount: form.amount, monthlyQualifiedLeadTarget: Number(form.target), isFeatured: featured, rewardKind: 'FIXED' };
  function validateDetails() {
    if (![form.name, form.category, form.productLine, form.productBrief, form.country, form.city].every(v => v.trim())) return 'Complete all required campaign details.';
    if (!validDay(form.startsAt) || !validDay(form.closesAt)) return 'Enter valid start and closing dates in YYYY-MM-DD format.';
    if (form.startsAt < today() || form.closesAt < form.startsAt) return 'Start date must be today or later, and closing date must not be before the start date.';
    return '';
  }
  function validateReward() {
    if (!/^\d+$/.test(form.target) || Number(form.target) <= 0 || Number(form.target) > 1000000) return 'Enter a monthly lead target between 1 and 1,000,000.';
    if (!/^\d{1,16}(\.\d{1,2})?$/.test(form.amount) || Number(form.amount) <= 0) return 'Enter a positive reward amount with up to two decimal places.';
    return '';
  }
  async function saveDraft() {
    if (!form.name.trim()) throw new Error('Enter a campaign name before saving your draft.');
    let guideId: number | undefined;
    if (guide) {
      if (guideUpload.current?.uri !== guide.uri) {
        const token = api.current()?.accessToken;
        if (!token) throw new Error('Please sign in again.');
        guideUpload.current = { uri: guide.uri, id: await uploadDocument(guide, 'PRODUCT_GUIDE', token) };
      }
      guideId = guideUpload.current.id;
    }
    const body = {
      name: form.name.trim(), ...(form.category ? { category: form.category } : {}), ...(form.productLine ? { productLine: form.productLine.trim() } : {}),
      ...(form.productBrief ? { productBrief: form.productBrief.trim() } : {}), qualificationCriteria: form.qualificationCriteria.trim(),
      countryCodes: [form.country], region: form.city, remote: false,
      ...(form.startsAt && validDay(form.startsAt) ? { startsAt: `${form.startsAt}T00:00:00+04:00` } : {}),
      ...(form.closesAt && validDay(form.closesAt) ? { closesAt: `${form.closesAt}T23:59:59.999+04:00` } : {}),
      rewardKind: 'FIXED', currency: form.currency,
      ...(form.amount && /^\d+(\.\d{1,2})?$/.test(form.amount) && Number(form.amount) > 0 ? { fixedAmount: form.amount } : {}),
      ...(form.target && Number.isInteger(Number(form.target)) && Number(form.target) > 0 ? { monthlyQualifiedLeadTarget: Number(form.target) } : {}),
      calculationBasis: 'Closed referral', eligibilityTerms: 'The referred lead reaches the Closed stage.',
      termsText: form.termsText || form.qualificationCriteria || 'The referred lead reaches the Closed stage. Rewards are approved after checking eligibility.',
      ...(guideId ? { guideFileIds: [...(record?.guides?.map(g => g.id) ?? []), guideId] } : {}),
    };
    const saved = record
      ? await command<Campaign>(`/customer/campaigns/${record.id}`, 'PATCH', { ...body, version: record.version })
      : await command<Campaign>('/customer/campaigns', 'POST', body);
    setRecord(saved);
    return saved;
  }
  async function next() {
    action.setError('');
    if (step === 0) { const error = validateDetails(); if (error) { action.setError(error); return; } }
    if (step === 1) { const error = validateReward(); if (error) { action.setError(error); return; } }
    if (step === 2 && featured && (!validDay(featureStart || form.startsAt) || !validDay(featureEnd || form.closesAt) || (featureStart || form.startsAt) < form.startsAt || (featureEnd || form.closesAt) > form.closesAt || (featureEnd || form.closesAt) < (featureStart || form.startsAt))) { action.setError('Featured dates must be within the campaign dates.'); return; }
    if (step < 3) { setStep(n => n + 1); return; }
    const fullName = (billingName ?? profile.data?.fullName ?? '').trim();
    const email = (billingEmail ?? profile.data?.email ?? '').trim();
    if (!fullName || !isEmail(email) || !billingAddress.trim()) { action.setError('Complete your billing name, email and address.'); return; }
    if (method === 'CARD_DEMO' && (!card.holder.trim() || !/^\d{16}$/.test(card.number.replace(/\s/g, '')) || !/^(0[1-9]|1[0-2])\/\d{2}$/.test(card.expiry) || !/^\d{3,4}$/.test(card.cvv))) { action.setError('Enter valid dummy card details. No charge will be made.'); return; }
    if (!standardPlan.data || (featured && !featuredPlan.data)) { action.setError('Publishing prices are unavailable. Retry after the plans load.'); return; }
    const error = validateDetails() || validateReward(); if (error) { action.setError(error); return; }
    await action.run(async () => {
      if (!pendingPublish.current) {
        const saved = await saveDraft();
        pendingPublish.current = { campaign: saved, body: { version: saved.version, isFeatured: featured, standardPlanVersion: standardPlan.data!.version,
          ...(featured ? { featuredPlanVersion: featuredPlan.data!.version, featuredStartsAt: `${featureStart || form.startsAt}T00:00:00+04:00`, featuredEndsAt: `${featureEnd || form.closesAt}T23:59:59.999+04:00` } : {}),
          demoPaymentConfirmed: true, paymentDetails: { method, billingName: fullName, billingEmail: email, billingAddress: billingAddress.trim() } } };
      }
      const pending = pendingPublish.current;
      return command<Campaign>(`/customer/campaigns/${pending.campaign.id}/publish`, 'POST', pending.body, publishKey.current);
    }, setPublished);
    setCard({ holder: '', number: '', expiry: '', cvv: '' });
  }
  const price = featured ? featuredPlan.data?.monthlyAmount : standardPlan.data?.amount;
  return <Workspace role="customer" title={step === 0 ? 'Create campaign' : stepTitles[step]} active="campaigns" onBack={() => step > 0 ? setStep(n => n - 1) : router.back()} footer={<><FieldError message={action.error} /><Button compact variant="brand" label={['Continue to goals & rewards', 'Review campaign', 'Continue to payment details', 'Publish campaign'][step]} loading={action.busy} disabled={Boolean(draft && !existing.data)} onPress={() => { void next(); }} /></>}>
    <RequestError message={existing.error || reference.error || profile.error || standardPlan.error || featuredPlan.error} onRetry={() => { void existing.reload(); void reference.reload(); void standardPlan.reload(); void featuredPlan.reload(); }} />
    {draft && existing.loading && !existing.data ? <Skeleton /> : <>
      <View style={s.row}><Copy weight="bold" style={{ fontSize: 10 }}>STEP {step + 1} OF 4</Copy><Copy weight="semibold" style={s.small}>{stepTitles[step]}</Copy></View><View style={{ flexDirection: 'row', gap: 8 }}>{stepTitles.map((_, i) => <View key={i} style={[s.progress, { flex: 1, backgroundColor: i <= step ? colors.brand : colors.soft }]} />)}</View>
      {step === 0 && <>
        <View style={s.row}><Muted>{record ? 'Your draft is saved' : 'Your draft is not saved yet'}</Muted><TextLink onPress={() => { void action.run(saveDraft, () => setSavedDialog(true)); }}>Save draft</TextLink></View>
        <Field label="Campaign name *" value={form.name} onChangeText={v => set('name', v)} maxLength={200} />
        <SelectField label="Category *" value={form.category} options={reference.data?.categories.map(c => ({ value: c.code, label: c.label })) ?? []} onChange={v => set('category', v)} />
        <Field label="Company" value={`${profile.data?.companyName ?? ''} · From your account`} editable={false} />
        <Field label="Product line *" value={form.productLine} onChangeText={v => set('productLine', v)} maxLength={300} />
        <Field label="Product brief *" multiline style={{ minHeight: 100, textAlignVertical: 'top' }} value={form.productBrief} onChangeText={v => set('productBrief', v)} maxLength={10000} />
        <Field label="Eligibility criteria" multiline value={form.qualificationCriteria} onChangeText={v => set('qualificationCriteria', v)} maxLength={5000} />
        <SelectField searchable label="Country *" value={form.country} options={countryOptions} onChange={v => { set('country', v); set('city', ''); }} />
        <SelectField searchable label="City *" value={form.city} options={cityOptions(form.country)} onChange={v => set('city', v)} />
        <Field label="Start date *" placeholder="YYYY-MM-DD" value={form.startsAt} onChangeText={v => set('startsAt', v)} /><Field label="Campaign closes *" placeholder="YYYY-MM-DD" value={form.closesAt} onChangeText={v => set('closesAt', v)} />
        <Section title="Supporting resources (optional)"><DocumentUpload label="Add a brochure or product guide · Up to 10 MB" value={guide} onChange={setGuide} disabled={action.busy} /></Section>
      </>}
      {step === 1 && <>
        <Section title="Set a meaningful target"><Muted>Give freelancers a clear goal and reward for a successful introduction.</Muted></Section>
        <Field label="Leads per month *" keyboardType="number-pad" value={form.target} onChangeText={v => set('target', v)} />
        <SelectField label="Currency *" value={form.currency} options={['AED', 'SAR', 'USD', 'EUR', 'GBP']} onChange={v => set('currency', v)} />
        <Field label="Reward per closed referral *" keyboardType="decimal-pad" value={form.amount} onChangeText={v => set('amount', v)} />
        <Notice title="Reward follows a successful close">A reward becomes due when a referred lead reaches the Closed stage. Approve the reward after checking eligibility.</Notice>
        <TextLink onPress={() => { void action.run(saveDraft, () => setSavedDialog(true)); }}>Save draft</TextLink>
      </>}
      {step === 2 && <>
        <CampaignCard campaign={c} customer onPress={() => setStep(0)} />
        <Section title="Campaign summary" action={<TextLink onPress={() => setStep(0)}>Edit details</TextLink>}><Detail title="Company & product">{profile.data?.companyName} · {form.productLine}</Detail><Detail title="Location & dates">{form.city} · {date(form.startsAt)}–{date(form.closesAt)}</Detail><Detail title="Eligibility">{form.qualificationCriteria || 'New business contacts, shared with permission.'}</Detail></Section>
        <Section title="Publishing option"><Tabs value={featured ? 'featured' : 'standard'} onChange={v => { setFeatured(v === 'featured'); pendingPublish.current = null; }} options={[{ value: 'standard', label: 'Standard' }, { value: 'featured', label: 'Featured' }]} /><Muted>{featured ? 'A Featured badge highlights your campaign during the selected dates.' : 'Publish a standard campaign and start receiving introductions.'}</Muted>{featured && <><Field label="Featured start date *" placeholder="YYYY-MM-DD" value={featureStart || form.startsAt} onChangeText={setFeatureStart} /><Field label="Featured end date *" placeholder="YYYY-MM-DD" value={featureEnd || form.closesAt} onChangeText={setFeatureEnd} /></>}<Muted>Your plan price is confirmed at checkout. Demo mode is active; no money is collected.</Muted></Section>
      </>}
      {step === 3 && <>
        <Card><Copy weight="bold">{form.name}</Copy><Muted>{featured ? 'Featured' : 'Standard'} campaign · {form.city}</Muted><View style={s.row}><Muted>Due today</Muted><Copy weight="bold" style={{ fontSize: 24 }}>{price === undefined ? '—' : money(price, featured ? featuredPlan.data?.currency : standardPlan.data?.currency, true)}</Copy></View><Copy style={{ fontSize: 11 }}>Demo checkout · No money collected</Copy>{featured && <Detail title="Featured placement">{date(featureStart || form.startsAt)}–{date(featureEnd || form.closesAt)}</Detail>}</Card>
        <Section title="Billing information"><Field label="Billing name *" value={billingName ?? profile.data?.fullName ?? ''} onChangeText={setBillingName} /><Field label="Billing email *" keyboardType="email-address" value={billingEmail ?? profile.data?.email ?? ''} onChangeText={setBillingEmail} /><Field label="Billing address *" value={billingAddress} onChangeText={setBillingAddress} /></Section>
        <Section title="Payment method"><Tabs value={method} onChange={v => { setMethod(v); pendingPublish.current = null; publishKey.current = requestKey(); }} options={[{ value: 'DEMO', label: 'Demo payment' }, { value: 'CARD_DEMO', label: 'Card · demo' }]} />{method === 'DEMO' ? <Muted>Complete checkout without a charge. Your campaign will be published after this demo checkout.</Muted> : <><Muted>Use dummy card details only. No charge will be made.</Muted><Field label="Cardholder name *" value={card.holder} onChangeText={holder => setCard(c => ({ ...c, holder }))} /><Field label="Card number *" placeholder="4242 4242 4242 4242" keyboardType="number-pad" value={card.number} onChangeText={number => setCard(c => ({ ...c, number }))} /><View style={s.row}><View style={s.flex}><Field label="Expiry date *" placeholder="MM/YY" value={card.expiry} onChangeText={expiry => setCard(c => ({ ...c, expiry }))} /></View><View style={s.flex}><Field label="CVV *" secureTextEntry keyboardType="number-pad" value={card.cvv} onChangeText={cvv => setCard(c => ({ ...c, cvv }))} /></View></View></>}</Section>
      </>}
    </>}
    <Dialog visible={savedDialog} title="Draft saved" onClose={() => setSavedDialog(false)} footer={<><Button compact variant="brand" label="Continue editing" onPress={() => setSavedDialog(false)} /><TextLink onPress={() => { setSavedDialog(false); router.replace('/customer/campaigns'); }}>Back to campaigns</TextLink></>}><Muted>Your campaign is saved. Continue whenever you are ready.</Muted></Dialog>
    <Success visible={Boolean(published)} title="Your campaign is live" message={`${form.name} is ready for introductions. Demo checkout completed; no money was collected.`} action="View campaign" onClose={() => { if (published) { const id = published.id; setPublished(undefined); go(`/customer/campaigns/${id}`); } }} />
  </Workspace>;
}
