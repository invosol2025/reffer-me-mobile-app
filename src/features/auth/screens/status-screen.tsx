import { Redirect, router } from 'expo-router';
import { useAuth } from '../auth-context';
import { StatusScreen } from '../components/status-dialog';

export function ApplicationSubmittedScreen() {
  const { clearDraft, submission } = useAuth();
  if (!submission) return <Redirect href="/auth/sign-up" />;
  return <StatusScreen title="Application submitted" message={'An admin will review your application.\nWe’ll email you when there’s an update.'} action="Back to sign in" onAction={() => { clearDraft(); router.replace('/auth/sign-in'); }} />;
}

export function PasswordUpdatedScreen() {
  return <StatusScreen title="Password updated" message="Sign in again with your new password." action="Back to sign in" onAction={() => router.replace('/auth/sign-in')} />;
}
