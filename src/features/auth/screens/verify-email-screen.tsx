import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useAuthAction } from '../use-auth-action';
import { useAuth } from '../auth-context';
import { AuthScreen, Button, TextAction } from '../components/ui';
import { CodeInput } from '../components/code-input';

export default function VerifyEmailScreen() {
  const { purpose } = useLocalSearchParams<{ purpose?: string }>();
  const reset = purpose === 'reset';
  const { contact, resetEmail, role, verifySignup, verifyReset, sendResetOtp, sendSignupOtp, resendAt } = useAuth();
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
    if (code.length !== 6) { setError('Enter all 6 digits to continue.'); return; }
    void action.run(() => reset ? verifyReset(code) : verifySignup(code), () => {
      router.replace(reset ? '/auth/reset-password' : role === 'customer' ? '/auth/business-details' : '/auth/identity');
    });
  }

  if (!email) return <Redirect href={reset ? '/auth/forgot-password' : '/auth/sign-up'} />;
  return <AuthScreen layout="verification" title={reset ? 'Enter reset code' : 'Verification'} subtitle="Enter the 6-digit code sent to your email." onBack={() => router.replace(reset ? '/auth/forgot-password' : '/auth/sign-up')}>
    <CodeInput value={code} onChange={value => { setCode(value); setError(''); }} disabled={action.busy} onSubmit={verify} error={error || action.error} />
    <View style={{ gap: 16 }}>
      <Button label={reset ? 'Verify code' : 'Continue'} loading={action.busy} onPress={verify} />
      <TextAction disabled={remaining > 0 || action.busy} onPress={() => { setError(''); void action.run(async () => { if (reset) await sendResetOtp(); else await sendSignupOtp(); }, () => setCode('')); }}>{remaining > 0 ? 'Resend code (' + remaining + 's)' : 'Resend code'}</TextAction>
    </View>
  </AuthScreen>;
}
