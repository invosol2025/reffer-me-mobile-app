import { Redirect, Slot } from 'expo-router';
import { useAuth } from '../auth/auth-context';
import { AuthSkeleton } from '../auth/components/ui';
import type { Role } from './domain';

export function WorkspaceGuard({ role }: { role: Role }) {
  const { session, restoring } = useAuth();
  if (restoring) return <AuthSkeleton />;
  if (!session) return <Redirect href={{ pathname: '/auth/sign-in', params: { accountRole: role } }} />;
  if (session.profile.role !== role.toUpperCase()) return <Redirect href="/account" />;
  return <Slot />;
}
