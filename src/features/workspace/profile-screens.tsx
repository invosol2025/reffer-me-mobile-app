import { City } from 'country-state-city';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../auth/api';
import { PayoutFields } from '../auth/components/payout-fields';
import { Button, Copy, Field, FieldError } from '../auth/components/ui';
import { PhoneField } from '../auth/components/phone-field';
import { colors } from '../auth/theme';
import { emptyPayout, normalizedPayout, payoutErrors, type PayoutAccount, type PayoutDetails } from '../auth/payout-details';
import { Card, Dialog, Empty, Muted, RequestError, Section, Skeleton, Success, Tag, TextLink, Workspace, s } from './components';
import { command, useCommand, useResource } from './data';
import { initials, type Profile, type Reference, type Role } from './domain';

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
      <Section title="Preferred industries" compact><View style={s.tags}>{reference.data?.categories.map(c => <Tag key={c.code} label={c.label} selected={Boolean(preferences.data?.preferredCategories.includes(c.code))} onPress={() => toggle('preferredCategories', c.code)} />)}</View></Section>
      <Section title="Preferred cities" compact><View style={s.tags}>{cities.map(city => <Tag key={city} label={city} selected={Boolean(preferences.data?.preferredCities.includes(city))} onPress={() => toggle('preferredCities', city)} />)}</View>{!cities.length && <Muted>Set your country in your account to choose cities.</Muted>}</Section>
      <Section title="Payment methods" action={<TextLink onPress={() => { setEditingSlot(undefined); setPayout(emptyPayout(profile.data?.fullName)); paymentAction.setError(''); setPaymentOpen(true); }}>＋</TextLink>}>
        {accounts.data?.map(a => <Card key={a.id} onPress={() => { setEditingSlot(a.id); setPayout(a.details); paymentAction.setError(''); setPaymentOpen(true); }}><Copy weight="bold">{a.details.bankName || a.details.walletProvider || 'Bank account'} · {(a.details.iban || a.details.accountNumber || a.details.walletNumber || '').slice(-4)}</Copy><Muted>Saved payment method</Muted></Card>)}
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
  const [notifications, setNotifications] = useState<boolean>();
  const [saved, setSaved] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photo, setPhoto] = useState<string>();
  const p = resource.data;
  function save() {
    const fullName = (name ?? p?.fullName ?? '').trim();
    if (!fullName) { action.setError('Enter your full name.'); return; }
    void action.run(() => command<Profile>('/me/profile', 'PATCH', { fullName, emailNotifications: notifications ?? p?.emailNotifications ?? true }), value => { resource.setData(value); setSaved(true); });
  }
  return <Workspace role={role} title={role === 'customer' ? 'Your profile' : 'Profile'} active={role === 'customer' ? 'overview' : 'settings'} action={role === 'freelancer' ? <TextLink onPress={save}>{action.busy ? 'Saving…' : 'Save'}</TextLink> : undefined} footer={role === 'customer' && <Button label="Save changes" compact loading={action.busy} onPress={save} />}>
    <RequestError message={resource.error || action.error} onRetry={() => { void resource.reload(); }} />
    {!p ? <Skeleton /> : <>
      {role === 'customer' ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' }}><Copy weight="bold" style={{ fontSize: 13 }}>{initials(name ?? p.fullName)}</Copy></View><View style={{ gap: 4 }}><Copy weight="bold" style={{ fontSize: 20, lineHeight: 28 }}>{name ?? p.fullName}</Copy><Muted>{p.companyName} · Customer</Muted></View></View> : <Pressable accessibilityRole="button" accessibilityLabel="Update profile photo" onPress={() => setPhotoOpen(true)} style={{ width: 88, height: 88, borderRadius: 44, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft, overflow: 'hidden' }}>{photo ? <Image source={{ uri: photo }} style={{ width: 88, height: 88 }} contentFit="cover" /> : <Copy weight="bold" style={{ fontSize: 28 }}>{initials(name ?? p.fullName)}</Copy>}</Pressable>}
      <Field label={role === 'customer' ? 'Full name *' : 'Full name'} value={name ?? p.fullName} onChangeText={setName} />
      {role === 'customer' ? <><Card><Muted>Email</Muted><Copy weight="semibold" style={{ fontSize: 14 }}>{p.email}</Copy></Card><PhoneField label="Mobile number" required value={p.mobile} onChange={() => {}} disabled /><Card><Muted>Company</Muted><Copy weight="semibold" style={{ fontSize: 14 }}>{p.companyName}</Copy></Card><Card style={{ gap: 12 }}><View style={s.row}><Copy weight="semibold" style={{ fontSize: 14 }}>Email notifications</Copy><Pressable accessibilityRole="switch" accessibilityLabel="Email notifications" accessibilityState={{ checked: notifications ?? p.emailNotifications ?? true }} onPress={() => setNotifications(v => !(v ?? p.emailNotifications ?? true))} style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 5, backgroundColor: colors.soft }}><Copy weight="semibold" style={{ fontSize: 10, color: colors.brand }}>{notifications ?? p.emailNotifications ?? true ? 'Enabled' : 'Disabled'}</Copy></Pressable></View><Muted>Receive updates about campaigns and new introductions.</Muted></Card></> : <><Field label="Email address" value={p.email} editable={false} /><Field label="Mobile number" value={p.mobile} editable={false} /><Field label="City" value={p.city ?? ''} editable={false} /><Button label="Sign out" compact variant="secondary" loading={action.busy} onPress={() => { void action.run(() => api.logout(), () => router.replace('/')); }} /></>}
    </>}
    <Dialog visible={photoOpen} title="Update photo" onClose={() => setPhotoOpen(false)}><Muted>Choose a profile photo from your device.</Muted><TextLink onPress={() => { void action.run(async () => { const result = await DocumentPicker.getDocumentAsync({ type: ['image/jpeg', 'image/png'], copyToCacheDirectory: true }); if (!result.canceled && result.assets[0]) { setPhoto(result.assets[0].uri); } }); }}>Choose a JPG or PNG</TextLink><Muted>Photo preview is available on this screen. Account photo syncing is not available yet.</Muted><FieldError message={action.error} /></Dialog>
    <Success customer={role === 'customer'} visible={saved} title="Profile saved" message={role === 'customer' ? 'Your name and email notification preference have been updated.' : 'Your profile details have been updated.'} action={role === 'customer' ? 'Back to profile' : 'Done'} onClose={() => setSaved(false)} />
  </Workspace>;
}
