import { useCopy } from '@/i18n/provider';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useAuthAction } from '../use-auth-action';
import { useAuthNavigation } from '../use-auth-navigation';
import { useAuth } from '../auth-context';
import { AuthScreen, Button, Field, FieldError, FormFields } from '../components/ui';
import { isEmail, validatePasswords, type FormErrors } from '../validation';

export function ForgotPasswordScreen() {
  const t = useCopy();
  const { resetEmail, setResetEmail, sendResetOtp } = useAuth();
  const action = useAuthAction();
  const navigate = useAuthNavigation();
  const [error, setError] = useState('');
  function submit() {
    if (!isEmail(resetEmail)) { setError('Enter a valid email address.'); return; }
    void action.run(sendResetOtp, () => navigate({ pathname: '/auth/verify-email', params: { purpose: 'reset' } }));
  }
  return <AuthScreen layout="forgot" title={t("Forgot password?")} subtitle={t("Enter your email to receive a reset code.")} backLabel={t("Back to sign in")} onBack={() => router.replace('/auth/sign-in')}>
    <Field required editable={!action.busy} label={t("Email address")} placeholder={t("Enter your email")} value={resetEmail} onChangeText={value => { setResetEmail(value); setError(''); }} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" error={error || action.error} onSubmitEditing={submit} returnKeyType="go" />
    <Button loading={action.busy} label={t("Send code")} onPress={submit} />
  </AuthScreen>;
}

export function ResetPasswordScreen() {
  const t = useCopy();
  const { resetVerified, resetPassword } = useAuth();
  const action = useAuthAction();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  if (!resetVerified) return <Redirect href="/auth/forgot-password" />;
  function submit() {
    const next = validatePasswords(password, confirmation);
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    void action.run(() => resetPassword(password), () => {
      setPassword(''); setConfirmation('');
      router.replace('/auth/password-updated');
    });
  }
  return <AuthScreen layout="reset" title={t("Set a new password")} subtitle={t("Enter and confirm your new password.")} onBack={() => router.replace('/auth/forgot-password')}>
    <FormFields>
    <Field required editable={!action.busy} label={t("New password")} placeholder={t("Enter new password")} password autoComplete="new-password" textContentType="newPassword" value={password} onChangeText={v => { setPassword(v); setErrors(e => ({ ...e, password: undefined })); }} error={errors.password} />
    <Field required editable={!action.busy} label={t("Confirm password")} placeholder={t("Enter confirm password")} password autoComplete="new-password" textContentType="newPassword" value={confirmation} onChangeText={v => { setConfirmation(v); setErrors(e => ({ ...e, confirmation: undefined })); }} error={errors.confirmation} onSubmitEditing={submit} returnKeyType="go" />
    </FormFields>
    <FieldError message={action.error} />
    <Button loading={action.busy} label={t("Update password")} onPress={submit} />
  </AuthScreen>;
}
