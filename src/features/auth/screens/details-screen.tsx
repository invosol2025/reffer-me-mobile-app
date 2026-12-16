import { useCopy } from '@/i18n/provider';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { useAuthAction } from '../use-auth-action';
import { useAuthNavigation } from '../use-auth-navigation';
import { useAuth } from '../auth-context';
import { AuthScreen, Button, Copy, Field, FieldError, FormFields, SelectField } from '../components/ui';
import { DocumentUpload } from '../components/document-upload';
import { LocationFields } from '../components/location-fields';
import { PayoutFields } from '../components/payout-fields';
import { validCountryCity, regionOptions } from '../locations';
import { payoutErrors, type PayoutField } from '../payout-details';
import { colors } from '../theme';
import type { FormErrors } from '../validation';

export function BusinessDetailsScreen() {
  const t = useCopy();
  const { signupStarted, business, setBusiness, licenseFile, setLicenseFile, saveApplicationDetails, sendSignupOtp } = useAuth();
  const action = useAuthAction();
  const navigate = useAuthNavigation();
  const [errors, setErrors] = useState<FormErrors>({});
  if (!signupStarted) return <Redirect href="/auth/sign-up" />;
  function update(key: keyof typeof business, value: string) {
    setBusiness({ ...business, [key]: value, ...(key === 'country' ? { region: '', city: '' } : {}) });
    setErrors(current => ({ ...current, [key]: undefined }));
  }
  function submit() {
    const next: FormErrors = {};
    for (const key of ['company', 'license', 'country', 'region', 'city'] as const) if (!business[key].trim()) next[key] = 'Please complete this field.';
    if (!validCountryCity(business.country, business.city)) next.city = 'Choose a valid city for your country.';
    const regions = regionOptions(business.country);
    if (regions.length && !regions.some(option => option.value === business.region)) next.region = 'Choose a valid state or region.';
    if (!licenseFile) next.file = 'Add your trade license document to continue.';
    setErrors(next);
    if (!Object.values(next).some(Boolean)) void action.run(async () => { await saveApplicationDetails(); await sendSignupOtp(); }, () => navigate('/auth/verify-email'));
  }
  return <AuthScreen signupStep={2} layout="business" title={t("Business details")} onBack={() => router.replace('/auth/sign-up')}>
    <FormFields>
    <Field required editable={!action.busy} label={t("Company name")} placeholder={t("Registered company name")} autoCapitalize="words" value={business.company} onChangeText={v => update('company', v)} error={errors.company} maxLength={200} />
    <Field required editable={!action.busy} ltr label={t("Trade license number")} placeholder={t("Enter license number")} value={business.license} onChangeText={v => update('license', v)} error={errors.license} maxLength={150} />
    <LocationFields value={business} disabled={action.busy} errors={errors} onChange={value => {
      setBusiness({ ...business, country: value.country, region: value.region ?? '', city: value.city });
      setErrors(e => ({ ...e, country: undefined, region: undefined, city: undefined }));
    }} />
    <Field editable={!action.busy} ltr label={t("VAT number")} placeholder={t("Enter VAT number")} value={business.vat} onChangeText={v => update('vat', v)} maxLength={150} />
    <DocumentUpload required appearance="outlined" disabled={action.busy} label={t("Upload trade license")} value={licenseFile} onChange={file => { setLicenseFile(file); setErrors(e => ({ ...e, file: undefined })); }} error={errors.file} />
    </FormFields>
    <FieldError message={action.error} />
    <Button label={t("Continue")} loading={action.busy} onPress={submit} />
  </AuthScreen>;
}

export function IdentityScreen() {
  const t = useCopy();
  const { signupStarted, documentType, setDocumentType, documentNumber, setDocumentNumber, identityFile, setIdentityFile, contact, skipPayout, setSkipPayout, payoutAccounts, addPayout, updatePayout, removePayout, saveApplicationDetails, sendSignupOtp } = useAuth();
  const action = useAuthAction();
  const navigate = useAuthNavigation();
  const [paymentErrors, setPaymentErrors] = useState<Record<number, Partial<Record<PayoutField, string>>>>({});
  const [errors, setErrors] = useState<FormErrors>({});
  if (!signupStarted) return <Redirect href="/auth/sign-up" />;
  function submit() {
    const next = { type: documentType ? undefined : 'Choose your document type.', number: documentNumber.trim() ? undefined : 'Enter your ID or passport number.', file: identityFile ? undefined : 'Add your identity document to continue.' };
    const payments = Object.fromEntries(payoutAccounts.map(account => [account.id, skipPayout ? {} : payoutErrors(account.details)]));
    setPaymentErrors(payments);
    setErrors(next);
    if (Object.values(payments).some(value => Object.values(value).some(Boolean))) return;
    if (!validCountryCity(contact.countryCode, contact.city)) { setErrors(e => ({ ...e, location: 'Return to Create account and choose your country and city.' })); return; }
    if (!Object.values(next).some(Boolean)) void action.run(async () => { await saveApplicationDetails(); await sendSignupOtp(); }, () => navigate('/auth/verify-email'));
  }
  return <AuthScreen signupStep={2} layout="identity" title={t("Identity details")} subtitle={t("Share your details for admin review.")} onBack={() => router.replace('/auth/sign-up')}>
    <FormFields>
    <SelectField required disabled={action.busy} label={t("Document type")} placeholder={t("Passport or Emirates ID")} value={documentType} options={['Emirates ID', 'Passport'].map(value => ({ value, label: t(value) }))} onChange={value => { if (value !== documentType) { setDocumentType(value); setDocumentNumber(''); setIdentityFile(null); } setErrors(e => ({ ...e, type: undefined, number: undefined, file: undefined })); }} error={errors.type} />
    <Field required editable={!action.busy} ltr label={t("Document number")} placeholder={t("Enter your ID or passport number")} value={documentNumber} onChangeText={value => { setDocumentNumber(value); setErrors(e => ({ ...e, number: undefined })); }} error={errors.number} maxLength={150} />
    <DocumentUpload required appearance="outlined" disabled={action.busy} label={t("Upload identity document")} value={identityFile} onChange={file => { setIdentityFile(file); setErrors(e => ({ ...e, file: undefined })); }} error={errors.file} />
    <Copy weight="bold" style={{ fontSize: 18, marginTop: 8 }}>{t("Payment details")}</Copy>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <Copy style={{ flex: 1 }}>{t("Add payment details later")}</Copy>
      <Switch accessibilityLabel={t("Add payment details later")} value={skipPayout} disabled={action.busy} trackColor={{ true: colors.brand, false: colors.border }} onValueChange={value => { setSkipPayout(value); setPaymentErrors({}); }} />
    </View>
    {!skipPayout && <View style={{ gap: 24 }}>
      {payoutAccounts.map((account, index) => <View key={account.id} style={{ gap: 12 }}>
        {(payoutAccounts.length > 1 || index > 0) && <Copy weight="semibold">{t("Payment account ")}{index + 1}</Copy>}
        <PayoutFields value={account.details} disabled={action.busy} errors={paymentErrors[account.id]} onChange={details => { updatePayout(account.id, details); setPaymentErrors(current => ({ ...current, [account.id]: {} })); }} />
        {index > 0 && <Button variant="secondary" label={t('Remove payment account {number}', { number: index + 1 })} disabled={action.busy} onPress={() => { removePayout(account.id); setPaymentErrors({}); }} />}
      </View>)}
      <Button variant="secondary" label={t("Add another payment method")} disabled={action.busy} onPress={addPayout} />
    </View>}
    <FieldError message={errors.location} />
    </FormFields>
    <FieldError message={action.error} />
    <Button label={t("Continue")} loading={action.busy} onPress={submit} />
  </AuthScreen>;
}
