import { Redirect, router } from 'expo-router';
import { useAuth } from '@/features/auth/auth-context';
import { api } from '@/features/auth/api';
import { useAuthAction } from '@/features/auth/use-auth-action';
import { AuthScreen, Button, Copy, FieldError, FormFields } from '@/features/auth/components/ui';

export default function AccountScreen() {
  const { session } = useAuth();
  const action = useAuthAction();
  if (!session) return <Redirect href="/auth/sign-in" />;
  if (session.profile.role === 'FREELANCER') return <Redirect href="/freelancer/discover" />;
  if (session.profile.role === 'CUSTOMER') return <Redirect href="/customer/overview" />;
  return <AuthScreen layout="sign-in" back={false} title={`Hello, ${session.profile.fullName}`} subtitle="You’re signed in to Reffer Me.">
    <FormFields>
      <Copy weight="semibold">{session.profile.email}</Copy>
      <Copy>Administrator · {session.profile.approvalStatus}</Copy>
    </FormFields>
    <FieldError message={action.error} />
    <Button label="Sign out" loading={action.busy} onPress={() => { void action.run(() => api.logout(), () => router.replace('/auth/sign-in')); }} />
  </AuthScreen>;
}
