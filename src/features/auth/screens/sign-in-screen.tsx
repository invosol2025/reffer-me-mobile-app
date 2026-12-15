import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '../auth-context';
import { AuthScreen, Button, Copy, Field, FieldError, FormFields, TextAction } from '../components/ui';
import { api } from '../api';
import { useAuthAction } from '../use-auth-action';
import { useAuthNavigation } from '../use-auth-navigation';
import { isEmail, type FormErrors } from '../validation';

export default function SignInScreen() {
  const { role, chooseRole, session } = useAuth();
  const { accountRole } = useLocalSearchParams<{ accountRole?: string }>();
  const loginRole = accountRole === 'freelancer' || accountRole === 'customer' ? accountRole : role;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const action = useAuthAction();
  const busy = action.busy;
  const navigate = useAuthNavigation();
  if (session) return <Redirect href="/account" />;

  function submit() {
    if (busy) return;
    const next = { email: isEmail(email) ? undefined : 'Enter a valid email address.', password: password ? undefined : 'Enter your password.' };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    chooseRole(loginRole);
    void action.run(() => api.login(email, password, loginRole), () => { setPassword(''); router.replace('/account'); });
  }

  return <AuthScreen layout="sign-in" title="Welcome back" subtitle={`Sign in to your ${loginRole} account.`} onBack={() => router.replace('/')} footer={
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
      <Copy weight="medium" tone="muted">New to Reffer Me?</Copy>
      <TextAction onPress={() => navigate('/auth/sign-up', () => chooseRole(loginRole))}>Create account</TextAction>
    </View>
  }>
    <FormFields gap={16}>
      <Field required editable={!busy} label="Email address" placeholder="Enter your email" value={email} onChangeText={value => { setEmail(value); setErrors(e => ({ ...e, email: undefined })); }} keyboardType="email-address" autoComplete="email" textContentType="username" returnKeyType="next" error={errors.email} />
      <Field required editable={!busy} label="Password" placeholder="Enter your password" value={password} onChangeText={value => { setPassword(value); setErrors(e => ({ ...e, password: undefined })); }} password autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={submit} error={errors.password} />
    </FormFields>
    <View style={{ alignSelf: 'flex-end' }}><TextAction onPress={() => navigate('/auth/forgot-password')}>Forgot password?</TextAction></View>
    <FieldError message={action.error} />
    <Button label="Sign in" loading={action.busy} onPress={submit} />
  </AuthScreen>;
}
