import { useCopy } from '@/i18n/provider';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { useAuthAction } from '../use-auth-action';
import { useAuthNavigation } from '../use-auth-navigation';
import { useAuth } from '../auth-context';
import { AuthScreen, Button, Field, FieldError, FormFields } from '../components/ui';
import { LocationFields } from '../components/location-fields';
import { PhoneField } from '../components/phone-field';
import { validCountryCity } from '../locations';
import { isEmail, isPhone, validatePasswords, type FormErrors } from '../validation';

export default function SignUpScreen() {
  const t = useCopy();
  const { role, contact, setContact, startSignup, session } = useAuth();
  const action = useAuthAction();
  const navigate = useAuthNavigation();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  if (session) return <Redirect href="/account" />;
  function update(key: keyof typeof contact, value: string) {
    setContact({ ...contact, [key]: value });
    setErrors(current => ({ ...current, [key]: undefined }));
  }
  function submit() {
    const next: FormErrors = {
      name: contact.name.trim().length > 0 && contact.name.trim().length <= 150 ? undefined : 'Enter your full name (up to 150 characters).',
      email: isEmail(contact.email) ? undefined : 'Enter a valid email address.',
      mobile: isPhone(contact.mobile) ? undefined : 'Include your country code, for example +971 50 123 4567.',
      whatsapp: !contact.whatsapp || isPhone(contact.whatsapp) ? undefined : 'Enter a valid number including the country code.',
      ...(role === 'freelancer' && !validCountryCity(contact.countryCode, contact.city) ? { city: 'Choose a valid country and city.' } : {}),
      ...validatePasswords(password, confirmation),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    void action.run(() => startSignup(password), () => {
      setPassword(''); setConfirmation('');
      navigate(role === 'customer' ? '/auth/business-details' : '/auth/identity');
    });
  }
  return <AuthScreen signupStep={1} layout="sign-up" title={t("Your details")} subtitle={role === 'customer' ? t("Enter your details to get started.") : t("Start your freelancer application.")}>
    <FormFields>
    <Field required editable={!action.busy} label={t("Full name")} placeholder={t("Enter full name")} autoCapitalize="words" autoComplete="name" value={contact.name} onChangeText={v => update('name', v)} error={errors.name} maxLength={150} />
    <Field required editable={!action.busy} label={t("Email address")} placeholder={t("Enter your email")} keyboardType="email-address" autoComplete="email" value={contact.email} onChangeText={v => update('email', v)} error={errors.email} maxLength={254} />
    <PhoneField required label={t("Mobile number")} value={contact.mobile} onChange={v => update('mobile', v)} error={errors.mobile} disabled={action.busy} />
    <PhoneField label={t("WhatsApp number")} value={contact.whatsapp} onChange={v => update('whatsapp', v)} error={errors.whatsapp} disabled={action.busy} />
    {role === 'freelancer' && <LocationFields value={{ country: contact.countryCode, city: contact.city }} disabled={action.busy} errors={errors}
      onChange={value => { setContact({ ...contact, countryCode: value.country, city: value.city }); setErrors(e => ({ ...e, city: undefined, country: undefined })); }} />}
    <Field required editable={!action.busy} label={t("New password")} placeholder={t("Enter new password")} password autoComplete="new-password" textContentType="newPassword" value={password} onChangeText={v => { setPassword(v); setErrors(e => ({ ...e, password: undefined })); }} error={errors.password} />
    <Field required editable={!action.busy} label={t("Confirm password")} placeholder={t("Enter confirm password")} password autoComplete="new-password" textContentType="newPassword" value={confirmation} onChangeText={v => { setConfirmation(v); setErrors(e => ({ ...e, confirmation: undefined })); }} error={errors.confirmation} onSubmitEditing={submit} returnKeyType="go" />
    </FormFields>
    <FieldError message={action.error} />
    <Button label={t("Continue")} loading={action.busy} onPress={submit} />
  </AuthScreen>;
}
