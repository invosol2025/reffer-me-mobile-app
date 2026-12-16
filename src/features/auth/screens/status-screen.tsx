import { useCopy } from '@/i18n/provider';
import { Redirect, router } from 'expo-router';
import { useAuth } from '../auth-context';
import { StatusScreen } from '../components/status-dialog';

export function ApplicationSubmittedScreen() {
  const t = useCopy();
  const { clearDraft, submission } = useAuth();
  if (!submission) return <Redirect href="/auth/sign-up" />;
  return <StatusScreen title={t("Application submitted")} message={t("An admin will review your application.\nWe’ll email you when there’s an update.")} action={t("Back to sign in")} onAction={() => { clearDraft(); router.replace('/auth/sign-in'); }} />;
}

export function PasswordUpdatedScreen() {
  const t = useCopy();
  return <StatusScreen title={t("Password updated")} message={t("Sign in again with your new password.")} action={t("Back to sign in")} onAction={() => router.replace('/auth/sign-in')} />;
}
