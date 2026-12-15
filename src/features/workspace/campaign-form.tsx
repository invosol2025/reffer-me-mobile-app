import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { api, uploadDocument } from '../auth/api';
import { type Upload } from '../auth/auth-context';
import { Button, Copy, Field, FieldError, SelectField } from '../auth/components/ui';
import { DocumentUpload } from '../auth/components/document-upload';
import { cityOptions, countryOptions } from '../auth/locations';
import { DateField } from './date-field';
import { isEmail } from '../auth/validation';
import { colors } from '../auth/theme';
import { Card, Detail, Muted, Notice, RequestError, Section, Skeleton, Success, Tabs, TextLink, Workspace, go, s } from './components';
import { cs } from './customer-campaign-components';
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
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof Form | 'billingName' | 'billingEmail' | 'billingAddress', string>>>({});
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
  const set = (key: keyof Form, value: string) => { setForm(f => ({ ...f, [key]: value })); setFieldErrors(errors => ({ ...errors, [key]: undefined })); pendingPublish.current = null; publishKey.current = requestKey(); };
  function validateDetails() {
    const errors: typeof fieldErrors = {};
    if (!form.name.trim()) errors.name = 'Enter a campaign name.';
    if (!form.category.trim()) errors.category = 'Choose a category.';
    if (!form.productLine.trim()) errors.productLine = 'Enter a product line.';
    if (!form.productBrief.trim()) errors.productBrief = 'Enter a product brief.';
    if (!form.country.trim()) errors.country = 'Choose a country.';
    if (!form.city.trim()) errors.city = 'Choose a city.';
    if (!form.startsAt) errors.startsAt = 'Choose a start date.';
    else if (!validDay(form.startsAt)) errors.startsAt = 'Choose a valid start date.';
    else if (form.startsAt < today()) errors.startsAt = 'Start date must be today or later.';
    if (!form.closesAt) errors.closesAt = 'Choose a closing date.';
    else if (!validDay(form.closesAt)) errors.closesAt = 'Choose a valid closing date.';
    else if (form.startsAt && form.closesAt < form.startsAt) errors.closesAt = 'Closing date must be on or after the start date.';
    setFieldErrors(previous => ({ ...previous, ...errors }));
    return Object.values(errors)[0] || '';
  }
  function validateReward() {
    const errors: typeof fieldErrors = {};
    if (!/^\d+$/.test(form.target) || Number(form.target) <= 0 || Number(form.target) > 1000000) errors.target = 'Enter a monthly lead target between 1 and 1,000,000.';
    if (!/^\d{1,16}(\.\d{1,2})?$/.test(form.amount) || Number(form.amount) <= 0) errors.amount = 'Enter a positive reward amount with up to two decimal places.';
    setFieldErrors(previous => ({ ...previous, ...errors }));
    return Object.values(errors)[0] || '';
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
    if (step === 0) { const error = validateDetails(); if (error) return; }
    if (step === 1) { const error = validateReward(); if (error) return; }
    if (step === 2 && featured && (!validDay(featureStart || form.startsAt) || !validDay(featureEnd || form.closesAt) || (featureStart || form.startsAt) < form.startsAt || (featureEnd || form.closesAt) > form.closesAt || (featureEnd || form.closesAt) < (featureStart || form.startsAt))) { action.setError('Featured dates must be within the campaign dates.'); return; }
    if (step < 3) { setStep(n => n + 1); return; }
    const fullName = (billingName ?? profile.data?.fullName ?? '').trim();
    const email = (billingEmail ?? profile.data?.email ?? '').trim();
    if (!fullName || !isEmail(email) || !billingAddress.trim()) { setFieldErrors(previous => ({ ...previous, billingName: !fullName ? 'Enter a billing name.' : undefined, billingEmail: !isEmail(email) ? 'Enter a valid billing email.' : undefined, billingAddress: !billingAddress.trim() ? 'Enter a billing address.' : undefined })); return; }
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
        <Field label="Campaign name *" value={form.name} error={fieldErrors.name} onChangeText={v => set('name', v)} maxLength={200} />
        <SelectField label="Category *" value={form.category} error={fieldErrors.category} options={reference.data?.categories.map(c => ({ value: c.code, label: c.label })) ?? []} onChange={v => set('category', v)} />
        <Field label="Company" value={`${profile.data?.companyName ?? ''} · From your account`} editable={false} />
        <Field label="Product line *" value={form.productLine} error={fieldErrors.productLine} onChangeText={v => set('productLine', v)} maxLength={300} />
        <Field label="Product brief *" multiline style={{ minHeight: 100, textAlignVertical: 'top' }} value={form.productBrief} error={fieldErrors.productBrief} onChangeText={v => set('productBrief', v)} maxLength={10000} />
        <Field label="Eligibility criteria" multiline value={form.qualificationCriteria} onChangeText={v => set('qualificationCriteria', v)} maxLength={5000} />
        <SelectField searchable label="Country *" value={form.country} error={fieldErrors.country} options={countryOptions} onChange={v => { set('country', v); set('city', ''); }} />
        <SelectField searchable label="City *" value={form.city} error={fieldErrors.city} options={cityOptions(form.country)} onChange={v => set('city', v)} />
        <DateField label="Start date *" value={form.startsAt} error={fieldErrors.startsAt} minimumDate={today()} onChange={v => set('startsAt', v)} /><DateField label="Campaign closes *" value={form.closesAt} error={fieldErrors.closesAt} minimumDate={form.startsAt || today()} onChange={v => set('closesAt', v)} />
        <Section title="Supporting resources (optional)"><DocumentUpload label="Add a brochure or product guide · Up to 10 MB" value={guide} onChange={setGuide} disabled={action.busy} /></Section>
      </>}
      {step === 1 && <>
        <Section title="Set a meaningful target"><Muted>Give freelancers a clear goal and reward for a successful introduction.</Muted></Section>
        <Field label="Leads per month *" keyboardType="number-pad" value={form.target} error={fieldErrors.target} onChangeText={v => set('target', v)} />
        <SelectField label="Currency *" value={form.currency} options={['AED', 'SAR', 'USD', 'EUR', 'GBP']} onChange={v => set('currency', v)} />
        <Field label="Reward per closed referral *" keyboardType="decimal-pad" value={form.amount} error={fieldErrors.amount} onChangeText={v => set('amount', v)} />
        <Notice title="Reward follows a successful close">A reward becomes due when a referred lead reaches the Closed stage. Approve the reward after checking eligibility.</Notice>
        <TextLink onPress={() => { void action.run(saveDraft, () => setSavedDialog(true)); }}>Save draft</TextLink>
      </>}
      {step === 2 && <>
        <Card onPress={() => setStep(0)} style={cs.summary}><View style={s.row}><Copy weight="bold" style={{ fontSize: 10, color: colors.brand, flex: 1 }}>READY FOR REVIEW</Copy><Copy tone="muted" weight="medium" style={{ fontSize: 10 }}>{date(form.closesAt)}</Copy></View><Copy weight="bold" style={{ fontSize: 18, lineHeight: 26 }}>{form.name || 'Untitled campaign'}</Copy><Muted>{form.category ? reference.data?.categories.find(item => item.code === form.category)?.label || form.category : ''} · {form.city}, {form.country === 'AE' ? 'UAE' : form.country}</Muted><View style={s.row}><Copy weight="bold" style={{ fontSize: 12 }}>{form.target} leads / month</Copy><Muted>Fixed reward</Muted></View><View style={s.progress}><View style={[s.progressFill, { width: '60%' }]} /></View><View style={s.row}><Copy tone="muted" weight="medium" style={{ fontSize: 10, flex: 1 }}>Paid on a closed referral</Copy><Copy weight="bold" style={{ fontSize: 10, color: colors.brand }}>{money(form.amount, form.currency)} per referral</Copy></View></Card>
        <Section title="Campaign summary" action={<TextLink onPress={() => setStep(0)}>Edit details</TextLink>}><Detail title="Company & product">{profile.data?.companyName} · {form.productLine}</Detail><Detail title="Location & dates">{form.city} · {date(form.startsAt)}–{date(form.closesAt)}</Detail><Detail title="Eligibility">{form.qualificationCriteria || 'New business contacts, shared with permission.'}</Detail></Section>
        <Section title="Publishing option"><Tabs value={featured ? 'featured' : 'standard'} onChange={v => { setFeatured(v === 'featured'); pendingPublish.current = null; }} options={[{ value: 'standard', label: 'Standard' }, { value: 'featured', label: 'Featured' }]} /><Muted>{featured ? 'A Featured badge highlights your campaign during the selected dates.' : 'Publish a standard campaign and start receiving introductions.'}</Muted>{featured && <><DateField label="Featured start date *" value={featureStart || form.startsAt} minimumDate={form.startsAt} maximumDate={form.closesAt} onChange={setFeatureStart} /><DateField label="Featured end date *" value={featureEnd || form.closesAt} minimumDate={featureStart || form.startsAt} maximumDate={form.closesAt} onChange={setFeatureEnd} /></>}<Muted>Your plan price is confirmed at checkout. Demo mode is active; no money is collected.</Muted></Section>
      </>}
      {step === 3 && <>
        <Card style={{ padding: 16, gap: 12 }}><Copy weight="bold" style={{ fontSize: 18, lineHeight: 26 }}>{form.name}</Copy><Muted>{featured ? 'Featured' : 'Standard'} campaign · {form.city}, {form.country === 'AE' ? 'UAE' : form.country}</Muted><View style={s.row}><Muted>Due today</Muted><Copy weight="bold" style={{ fontSize: 22, color: colors.brand }}>{price === undefined ? '—' : money(price, featured ? featuredPlan.data?.currency : standardPlan.data?.currency, true)}</Copy></View><Copy weight="bold" style={{ fontSize: 11, color: colors.brand }}>Demo checkout · No money collected</Copy>{featured && <Detail title="Featured placement">{date(featureStart || form.startsAt)}–{date(featureEnd || form.closesAt)}</Detail>}</Card>
        <Section title="Billing information"><Field label="Billing name *" value={billingName ?? profile.data?.fullName ?? ''} error={fieldErrors.billingName} onChangeText={v => { setBillingName(v); setFieldErrors(errors => ({ ...errors, billingName: undefined })); }} /><Field label="Billing email *" keyboardType="email-address" value={billingEmail ?? profile.data?.email ?? ''} error={fieldErrors.billingEmail} onChangeText={v => { setBillingEmail(v); setFieldErrors(errors => ({ ...errors, billingEmail: undefined })); }} /><Field label="Billing address *" value={billingAddress} error={fieldErrors.billingAddress} onChangeText={v => { setBillingAddress(v); setFieldErrors(errors => ({ ...errors, billingAddress: undefined })); }} /></Section>
        <Section title="Payment method"><Tabs value={method} onChange={v => { setMethod(v); pendingPublish.current = null; publishKey.current = requestKey(); }} options={[{ value: 'DEMO', label: 'Demo payment' }, { value: 'CARD_DEMO', label: 'Card · demo' }]} />{method === 'DEMO' ? <Muted>Complete checkout without a charge. Your campaign will be published after this demo checkout.</Muted> : <><Muted>Use dummy card details only. No charge will be made.</Muted><Field label="Cardholder name *" value={card.holder} onChangeText={holder => setCard(c => ({ ...c, holder }))} /><Field label="Card number *" placeholder="4242 4242 4242 4242" keyboardType="number-pad" value={card.number} onChangeText={number => setCard(c => ({ ...c, number }))} /><View style={s.row}><View style={s.flex}><Field label="Expiry date *" placeholder="MM/YY" value={card.expiry} onChangeText={expiry => setCard(c => ({ ...c, expiry }))} /></View><View style={s.flex}><Field label="CVV *" secureTextEntry keyboardType="number-pad" value={card.cvv} onChangeText={cvv => setCard(c => ({ ...c, cvv }))} /></View></View></>}</Section>
      </>}
    </>}
    <Success customer visible={savedDialog} title="Draft saved" message="Your campaign is saved. Continue whenever you are ready." action="Continue editing" onClose={() => setSavedDialog(false)} secondaryAction="Back to campaigns" onSecondary={() => { setSavedDialog(false); router.replace('/customer/campaigns'); }} />
    <Success customer visible={Boolean(published)} title="Your campaign is live" message={`${form.name} is ready for introductions. Demo checkout completed; no money was collected.`} action="View campaign" onClose={() => { if (published) { const id = published.id; setPublished(undefined); go(`/customer/campaigns/${id}`); } }} />
  </Workspace>;
}
