import { City } from 'country-state-city';
import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { PayoutFields } from '../auth/components/payout-fields';
import { PhoneField } from '../auth/components/phone-field';
import { isPhone, type FormErrors } from '../auth/validation';
import { Button, Copy, Field, FieldError } from '../auth/components/ui';
import { colors } from '../auth/theme';
import { emptyPayout, normalizedPayout, payoutErrors, type PayoutAccount, type PayoutDetails } from '../auth/payout-details';
import { AddAction, Card, Dialog, Glyph, Empty, Muted, RequestError, Section, Skeleton, Success, Tag, TextLink, Workspace, s } from './components';
import { command, useCommand, useResource } from './data';
import { ProfilePhoto } from './profile-photo';
import { api, uploadDocument } from '../auth/api';
import { type Profile, type Reference, type Role } from './domain';

type Preferences = { preferredCategories: string[]; preferredCities: string[]; countryCode?: string };
export function SettingsScreen() {
  const preferences = useResource<Preferences>('/freelancer/settings');
  const reference = useResource<Reference>('/reference-data');
  const profile = useResource<Profile>('/me/profile');
  const accounts = useResource<PayoutAccount[]>('/freelancer/payout-accounts');
  const action = useCommand();
  const paymentAction = useCommand();
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [payout, setPayout] = useState<PayoutDetails>(emptyPayout());
  const [saved, setSaved] = useState(false);
  const [editingSlot, setEditingSlot] = useState<number>();
  const country = preferences.data?.countryCode || profile.data?.countryCode;
  const availableCities = country ? Array.from(new Set(City.getCitiesOfCountry(country)?.map(c => c.name) ?? [])) : [];
  const popularCities = ['Dubai', 'Abu Dhabi', 'Sharjah'].filter(c => availableCities.includes(c) || preferences.data?.preferredCities.includes(c));
  const cities = Array.from(new Set([...popularCities, ...(preferences.data?.preferredCities ?? []), ...(popularCities.length ? [] : availableCities.slice(0, 3))]));
  function toggle(key: 'preferredCategories' | 'preferredCities', value: string) {
    if (action.busy || !preferences.data) return;
    const existing = preferences.data[key];
    const next = existing.includes(value) ? existing.filter(v => v !== value) : [...existing, value];
    void action.run(() => command<Preferences>('/freelancer/settings', 'PUT', { [key]: next }), data => preferences.setData(data));
  }
  function saveAccount() {
    const errors = Object.values(payoutErrors(payout));
    if (errors.length) { paymentAction.setError(errors.join(' ')); return; }
    const slot = editingSlot ?? Math.max(0, ...(accounts.data ?? []).map(a => a.id)) + 1;
    void paymentAction.run(() => command(`/freelancer/payout-accounts/${slot}`, 'PUT', normalizedPayout(payout)), () => { setPaymentOpen(false); setSaved(true); void accounts.reload(); });
  }
  return <Workspace role="freelancer" title="Settings" active="settings">
    <RequestError message={preferences.error || reference.error || profile.error || accounts.error || action.error} onRetry={() => { void preferences.reload(); void reference.reload(); void accounts.reload(); }} />
    {preferences.loading && !preferences.data ? <Skeleton /> : <>
      <Section title="Preferred industries"><View style={s.tags}>{reference.data?.categories.map(c => <Tag key={c.code} label={c.label} selected={Boolean(preferences.data?.preferredCategories.includes(c.code))} onPress={() => toggle('preferredCategories', c.code)} />)}</View></Section>
      <Section title="Preferred cities"><View style={s.tags}>{cities.map(city => <Tag key={city} label={city} selected={Boolean(preferences.data?.preferredCities.includes(city))} onPress={() => toggle('preferredCities', city)} />)}</View>{!cities.length && <Muted>Set your country in your account to choose cities.</Muted>}</Section>
      <Section title="Payment methods" action={<AddAction accessibilityLabel="Add payment method" onPress={() => { setEditingSlot(undefined); setPayout(emptyPayout(profile.data?.fullName)); paymentAction.setError(''); setPaymentOpen(true); }} />}>
        {accounts.data?.map(a => <Card key={a.id} onPress={() => { setEditingSlot(a.id); setPayout(a.details); paymentAction.setError(''); setPaymentOpen(true); }}><View style={s.row}><Glyph name="wallet" size={22} /><View style={{ flex: 1, gap: 4 }}><Copy weight="bold" style={{ fontSize: 14, lineHeight: 20 }}>{a.details.bankName || a.details.walletProvider || 'Bank account'}</Copy><Muted>Ending in {(a.details.iban || a.details.accountNumber || a.details.walletNumber || '').slice(-4)}</Muted></View><Copy tone="muted" style={{ fontSize: 12 }}>Edit</Copy></View></Card>)}
        {!accounts.data?.length && <Empty title="No payment methods yet." />}
      </Section>
    </>}
    <Dialog title={editingSlot ? 'Edit payment method' : 'Add payment method'} visible={paymentOpen} onClose={() => setPaymentOpen(false)} footer={<><FieldError message={paymentAction.error} /><View style={s.row}><TextLink onPress={() => setPaymentOpen(false)}>Cancel</TextLink><Button label={editingSlot ? 'Save account' : 'Add account'} compact variant="brand" loading={paymentAction.busy} onPress={saveAccount} /></View></>}>
      {payout.method === 'LOCAL_WALLET' ? <PayoutFields value={payout} onChange={setPayout} disabled={paymentAction.busy} /> : <>
      <Field label="Bank name" value={payout.bankName ?? ''} onChangeText={bankName => setPayout(p => ({ ...p, bankName }))} />
      <Field label="Account holder" value={payout.holderName} onChangeText={holderName => setPayout(p => ({ ...p, holderName }))} />
      <Field label={payout.accountNumber !== undefined ? 'Account / IBAN' : 'IBAN'} value={payout.accountNumber ?? payout.iban ?? ''} autoCapitalize="characters" onChangeText={v => setPayout(p => p.accountNumber !== undefined ? { ...p, accountNumber: v } : { ...p, iban: v })} />
      </>}
    </Dialog>
    <Success visible={saved} title="Payment method saved" message="Your payment account has been updated." onClose={() => setSaved(false)} />
  </Workspace>;
}

export function ProfileScreen({ role }: { role: Role }) {
  const resource = useResource<Profile>('/me/profile');
  const action = useCommand();
  const [name, setName] = useState<string>();
  const [mobile, setMobile] = useState<string>();
  const [errors, setErrors] = useState<FormErrors>({});
  const [notifications, setNotifications] = useState<boolean>();
  const [saved, setSaved] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const p = resource.data;
  const busy = action.busy;
  const normalizedMobile = (mobile ?? p?.mobile ?? '').replace(/[\s()-]/g, '');
  const dirty = Boolean(p && ((name ?? p.fullName).trim() !== p.fullName.trim() || normalizedMobile !== p.mobile.replace(/[\s()-]/g, '') || (notifications ?? p.emailNotifications ?? true) !== (p.emailNotifications ?? true)));
  function save() {
    if (!p || busy || !dirty) return;
    action.setError('');
    const fullName = (name ?? p.fullName).trim();
    const next = { name: fullName ? undefined : 'Enter your full name.', mobile: isPhone(normalizedMobile) ? undefined : 'Enter a valid mobile number including the country code.' };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    void action.run(() => command<Profile>('/me/profile', 'PATCH', { fullName, mobile: normalizedMobile, emailNotifications: notifications ?? p.emailNotifications ?? true }), value => { resource.setData(value); setSaved(true); });
  }
  return <Workspace role={role} title={role === 'customer' ? 'Your profile' : 'Profile'} active={role === 'customer' ? 'overview' : 'settings'} footerDivider={false} footer={<Button label="Save changes" compact variant="primary" disabled={!p || !dirty || busy} loading={action.busy} onPress={save} />}>
    <RequestError message={resource.error || action.error} onRetry={() => { void resource.reload(); }} />
    {!p ? (resource.loading ? <Skeleton /> : null) : <>
      <Pressable accessibilityRole="button" accessibilityLabel="Update profile photo" disabled={busy} onPress={() => setPhotoOpen(true)} style={{ alignSelf: 'center' }}><ProfilePhoto name={name ?? p.fullName} fileId={p.photoFileId} /></Pressable>
      {role === 'customer' && <View style={{ alignItems: 'center', gap: 4 }}><Copy weight="bold">{p.fullName}</Copy><Muted>{p.companyName} · Customer</Muted></View>}
      <Field required label="Full name" value={name ?? p.fullName} editable={!busy} maxLength={200} error={errors.name} onChangeText={value => { setName(value); setErrors(e => ({ ...e, name: undefined })); }} />
      <Field label={role === 'customer' ? 'Email' : 'Email address'} value={p.email} editable={false} />
      <PhoneField required label="Mobile number" value={mobile ?? p.mobile} error={errors.mobile} disabled={busy} onChange={value => { setMobile(value); setErrors(e => ({ ...e, mobile: undefined })); }} />
      {role === 'customer' ? <><Field label="Company" value={p.companyName ?? ''} editable={false} /><Card><View style={s.row}><Copy weight="semibold">Email notifications</Copy><Switch accessibilityLabel="Email notifications" value={notifications ?? p.emailNotifications ?? true} disabled={busy} onValueChange={setNotifications} trackColor={{ true: colors.brand }} /></View><Muted>Receive updates about campaigns and new introductions.</Muted></Card></> : <><Field label="City" value={p.city ?? ''} editable={false} /></>}
    </>}
    <Dialog visible={photoOpen} title="Update photo" onClose={() => setPhotoOpen(false)}><Muted>Choose a profile photo from your device.</Muted><TextLink onPress={() => { if (busy) return; void action.run(async () => { const result = await DocumentPicker.getDocumentAsync({ type: ['image/jpeg', 'image/png'], copyToCacheDirectory: true }); if (!result.canceled && result.assets[0]) { const file = result.assets[0]; if (!file.size || file.size > 2097152 || !['image/jpeg', 'image/png'].includes(file.mimeType ?? '')) throw new Error('Choose a JPG or PNG photo smaller than 2 MB.'); const token = api.current()?.accessToken; if (!token) throw new Error('Please sign in again.'); const id = await uploadDocument({ uri: file.uri, name: file.name, size: file.size, mimeType: file.mimeType }, 'PROFILE_PHOTO', token); resource.setData({ ...p!, photoFileId: id }); setPhotoOpen(false); setSaved(true); } }); }}>Choose a JPG or PNG</TextLink><Muted>JPG or PNG, up to 2 MB. Your photo is saved to your account.</Muted><FieldError message={action.error} /></Dialog>
    <Success customer={role === 'customer'} visible={saved} title="Profile saved" message="Your profile details have been updated." action={role === 'customer' ? 'Back to profile' : 'Done'} onClose={() => setSaved(false)} />
  </Workspace>;
}
