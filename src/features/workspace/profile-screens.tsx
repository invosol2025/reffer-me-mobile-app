import { useCopy } from '@/i18n/provider';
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
  const t = useCopy();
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
  return <Workspace role="freelancer" title={t("Settings")} active="settings">
    <RequestError message={preferences.error || reference.error || profile.error || accounts.error || action.error} onRetry={() => { void preferences.reload(); void reference.reload(); void accounts.reload(); }} />
    {preferences.loading && !preferences.data ? <Skeleton /> : <>
      <Section title={t("Preferred industries")}><View style={s.tags}>{reference.data?.categories.map(c => <Tag key={c.code} label={c.label} selected={Boolean(preferences.data?.preferredCategories.includes(c.code))} onPress={() => toggle('preferredCategories', c.code)} />)}</View></Section>
      <Section title={t("Preferred cities")}><View style={s.tags}>{cities.map(city => <Tag key={city} label={city} selected={Boolean(preferences.data?.preferredCities.includes(city))} onPress={() => toggle('preferredCities', city)} />)}</View>{!cities.length && <Muted>{t("Set your country in your account to choose cities.")}</Muted>}</Section>
      <Section title={t("Payment methods")} action={<AddAction accessibilityLabel={t("Add payment method")} onPress={() => { setEditingSlot(undefined); setPayout(emptyPayout(profile.data?.fullName)); paymentAction.setError(''); setPaymentOpen(true); }} />}>
        {accounts.data?.map(a => <Card key={a.id} onPress={() => { setEditingSlot(a.id); setPayout(a.details); paymentAction.setError(''); setPaymentOpen(true); }}><View style={s.row}><Glyph name="wallet" size={22} /><View style={{ flex: 1, gap: 4 }}><Copy weight="bold" style={{ fontSize: 14, lineHeight: 20 }}>{a.details.bankName || a.details.walletProvider || t("Bank account")}</Copy><Muted>{t("Ending in ")}{(a.details.iban || a.details.accountNumber || a.details.walletNumber || '').slice(-4)}</Muted></View><Copy tone="muted" style={{ fontSize: 12 }}>{t("Edit")}</Copy></View></Card>)}
        {!accounts.data?.length && <Empty title={t("No payment methods yet.")} />}
      </Section>
    </>}
    <Dialog title={editingSlot ? t("Edit payment method") : t("Add payment method")} visible={paymentOpen} onClose={() => setPaymentOpen(false)} footer={<><FieldError message={paymentAction.error} /><View style={s.row}><TextLink onPress={() => setPaymentOpen(false)}>{t("Cancel")}</TextLink><Button label={editingSlot ? t("Save account") : t("Add account")} compact variant="brand" loading={paymentAction.busy} onPress={saveAccount} /></View></>}>
      {payout.method === 'LOCAL_WALLET' ? <PayoutFields value={payout} onChange={setPayout} disabled={paymentAction.busy} /> : <>
      <Field label={t("Bank name")} value={payout.bankName ?? ''} onChangeText={bankName => setPayout(p => ({ ...p, bankName }))} />
      <Field label={t("Account holder")} value={payout.holderName} onChangeText={holderName => setPayout(p => ({ ...p, holderName }))} />
      <Field label={payout.accountNumber !== undefined ? t("Account / IBAN") : t("IBAN")} value={payout.accountNumber ?? payout.iban ?? ''} autoCapitalize="characters" onChangeText={v => setPayout(p => p.accountNumber !== undefined ? { ...p, accountNumber: v } : { ...p, iban: v })} />
      </>}
    </Dialog>
    <Success visible={saved} title={t("Payment method saved")} message={t("Your payment account has been updated.")} onClose={() => setSaved(false)} />
  </Workspace>;
}

export function ProfileScreen({ role }: { role: Role }) {
  const t = useCopy();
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
  return <Workspace role={role} title={role === 'customer' ? t("Your profile") : t("Profile")} active={role === 'customer' ? 'overview' : 'settings'} footerDivider={false} footer={<Button label={t("Save changes")} compact variant="primary" disabled={!p || !dirty || busy} loading={action.busy} onPress={save} />}>
    <RequestError message={resource.error || action.error} onRetry={() => { void resource.reload(); }} />
    {!p ? (resource.loading ? <Skeleton /> : null) : <>
      <Pressable accessibilityRole="button" accessibilityLabel={t("Update profile photo")} disabled={busy} onPress={() => setPhotoOpen(true)} style={{ alignSelf: 'center' }}><ProfilePhoto name={name ?? p.fullName} fileId={p.photoFileId} /></Pressable>
      {role === 'customer' && <View style={{ alignItems: 'center', gap: 4 }}><Copy weight="bold">{p.fullName}</Copy><Muted>{p.companyName} {t(" · Customer")}</Muted></View>}
      <Field required label={t("Full name")} value={name ?? p.fullName} editable={!busy} maxLength={200} error={errors.name} onChangeText={value => { setName(value); setErrors(e => ({ ...e, name: undefined })); }} />
      <Field label={role === 'customer' ? t("Email") : t("Email address")} value={p.email} editable={false} />
      <PhoneField required label={t("Mobile number")} value={mobile ?? p.mobile} error={errors.mobile} disabled={busy} onChange={value => { setMobile(value); setErrors(e => ({ ...e, mobile: undefined })); }} />
      {role === 'customer' ? <><Field label={t("Company")} value={p.companyName ?? ''} editable={false} /><Card><View style={s.row}><Copy weight="semibold">{t("Email notifications")}</Copy><Switch accessibilityLabel={t("Email notifications")} value={notifications ?? p.emailNotifications ?? true} disabled={busy} onValueChange={setNotifications} trackColor={{ true: colors.brand }} /></View><Muted>{t("Receive updates about campaigns and new introductions.")}</Muted></Card></> : <><Field label={t("City")} value={p.city ?? ''} editable={false} /></>}
    </>}
    <Dialog visible={photoOpen} title={t("Update photo")} onClose={() => setPhotoOpen(false)}><Muted>{t("Choose a profile photo from your device.")}</Muted><TextLink onPress={() => { if (busy) return; void action.run(async () => { const result = await DocumentPicker.getDocumentAsync({ type: ['image/jpeg', 'image/png'], copyToCacheDirectory: true }); if (!result.canceled && result.assets[0]) { const file = result.assets[0]; if (!file.size || file.size > 2097152 || !['image/jpeg', 'image/png'].includes(file.mimeType ?? '')) throw new Error('Choose a JPG or PNG photo smaller than 2 MB.'); const token = api.current()?.accessToken; if (!token) throw new Error('Please sign in again.'); const id = await uploadDocument({ uri: file.uri, name: file.name, size: file.size, mimeType: file.mimeType }, 'PROFILE_PHOTO', token); resource.setData({ ...p!, photoFileId: id }); setPhotoOpen(false); setSaved(true); } }); }}>{t("Choose a JPG or PNG")}</TextLink><Muted>{t("JPG or PNG, up to 2 MB. Your photo is saved to your account.")}</Muted><FieldError message={action.error} /></Dialog>
    <Success customer={role === 'customer'} visible={saved} title={t("Profile saved")} message={t("Your profile details have been updated.")} action={role === 'customer' ? t("Back to profile") : t("Done")} onClose={() => setSaved(false)} />
  </Workspace>;
}
