import { useCopy } from '@/i18n/provider';
import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../theme';
import { Button, Copy, FieldError, TextAction } from './ui';
import { CodeInput } from './code-input';
import { Icon } from './icon';
import { VerificationCard } from './verification-card';

type Props = {
  email: string;
  code: string;
  onChange: (value: string) => void;
  onVerify: () => void;
  onResend: () => void;
  onChangeEmail: () => void;
  remaining: number;
  verified: boolean;
  busy: boolean;
  error?: string;
  verifyLabel?: string;
};

export function EmailVerificationForm({ email, code, onChange, onVerify, onResend, onChangeEmail, remaining, verified, busy, error, verifyLabel }: Props) {
  const t = useCopy();
  return <View style={styles.form}>
    <View style={styles.recipient}>
      <View style={styles.mailIcon}><Icon name="mail" size={22} /></View>
      <View style={styles.recipientText}>
        <Copy tone="muted" style={styles.caption}>{t("Enter the 6-digit code sent to")}</Copy>
        <Copy weight="semibold" style={styles.email}>{email || t("your email")}</Copy>
      </View>
    </View>
    <VerificationCard title={verified ? undefined : t("Verification code")}>
      {verified ? <View style={styles.success}>
        <View style={styles.mailIcon}><Icon name="check" size={22} /></View>
        <Copy weight="semibold">{t("Your email is verified.")}</Copy>
      </View> : <CodeInput appearance="outlined" value={code} onChange={onChange} onSubmit={onVerify} disabled={busy} error={error} />}
      {verified && <FieldError message={error} />}
      <View style={styles.actions}>
        <TextAction disabled={busy} onPress={onChangeEmail}>{t("Change email")}</TextAction>
        {!verified && <TextAction disabled={remaining > 0 || busy} onPress={onResend}>{remaining > 0 ? t("Resend code ({value1}s)", { value1: remaining }) : t("Resend code")}</TextAction>}
      </View>
      <Button label={t(verifyLabel ?? (verified ? 'Submit for approval' : 'Verify and submit'))} loading={busy} onPress={onVerify} />
    </VerificationCard>
  </View>;
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl },
  recipient: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  recipientText: { flex: 1, gap: spacing.xs },
  caption: { fontSize: 13, lineHeight: 19 },
  email: { fontSize: 14, lineHeight: 20, writingDirection: 'ltr' },
  mailIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.soft, justifyContent: 'center', alignItems: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.lg, paddingVertical: spacing.sm },
  success: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
