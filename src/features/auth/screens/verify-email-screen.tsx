import { useCopy } from '@/i18n/provider';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useAuthAction } from '../use-auth-action';
import { useAuth } from '../auth-context';
import { AuthScreen } from '../components/ui';
import { EmailVerificationForm } from '../components/email-verification-form';
import { maskEmail } from '../mask-email';

export default function VerifyEmailScreen() {
  const t = useCopy();
  const { purpose } = useLocalSearchParams<{ purpose?: string }>();
  const reset = purpose === 'reset';
  const { contact, resetEmail, role, signupStarted, maskedSignupEmail, emailVerified, verifySignup, verifyReset, sendResetOtp, sendSignupOtp, submitApplication, resendAt } = useAuth();
  const email = reset ? resetEmail : contact.email;
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState(() => Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
  const action = useAuthAction();

  useEffect(() => {
    const update = () => setRemaining(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  function verify() {
    if ((reset || !emailVerified) && !/^\d{6}$/.test(code)) { setError('Enter all 6 digits to continue.'); return; }
    void action.run(async () => {
      if (reset) await verifyReset(code);
      else { if (!emailVerified) await verifySignup(code); await submitApplication(); }
    }, () => {
      router.replace(reset ? '/auth/reset-password' : '/auth/application-submitted');
    });
  }
  function resend() {
    setError('');
    void action.run(async () => { if (reset) await sendResetOtp(); else await sendSignupOtp(); }, () => setCode(''));
  }

  if (!email || (!reset && !signupStarted)) return <Redirect href={reset ? '/auth/forgot-password' : '/auth/sign-up'} />;
  return <AuthScreen signupStep={reset ? undefined : 3} layout="verification" title={reset ? t("Enter reset code") : t("Verification")} onBack={() => router.replace(reset ? '/auth/forgot-password' : role === 'customer' ? '/auth/business-details' : '/auth/identity')}>
    <EmailVerificationForm email={reset ? maskEmail(resetEmail) : maskedSignupEmail || maskEmail(contact.email)} code={code} onChange={value => { setCode(value); setError(''); }} onVerify={verify} onResend={resend}
      onChangeEmail={() => router.replace(reset ? '/auth/forgot-password' : '/auth/sign-up')} remaining={remaining} verified={!reset && emailVerified} busy={action.busy} error={error || action.error} verifyLabel={reset ? 'Verify code' : undefined} />
  </AuthScreen>;
}
