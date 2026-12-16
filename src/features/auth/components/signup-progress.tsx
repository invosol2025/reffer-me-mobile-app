import { useLanguage } from '@/i18n/provider';
import { StyleSheet, Text, View } from 'react-native';
import { localeFont } from '@/i18n/typography';
import { colors, spacing } from '../theme';

export type SignupStep = 1 | 2 | 3;

/** The screen heading names the current stage; this compact row shows progress. */
export function SignupProgress({ step }: { step: SignupStep }) {
  const { copy: t, locale } = useLanguage();
  const progress = t("Step {value1} of 3", { value1: step });
  return <View style={styles.progress} accessibilityRole="progressbar" accessibilityLabel={t("Create account progress")} accessibilityValue={{ min: 1, max: 3, now: step, text: progress }} aria-valuemin={1} aria-valuemax={3} aria-valuenow={step} aria-valuetext={progress}>
    <View style={styles.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {([1, 2, 3] as const).map(index => <View key={index} style={[styles.segment, index <= step && styles.filled]} />)}
    </View>
    <View style={styles.row}>
      <Text style={[styles.label, { fontFamily: localeFont(locale, 'medium') }]}>{t("Create account")}</Text>
      <View style={styles.badge}><Text style={[styles.count, { fontFamily: localeFont(locale, 'bold') }]}>{locale === 'en' ? `${step} of 3` : progress}</Text></View>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  progress: { gap: spacing.md, marginBottom: spacing.lg },
  track: { flexDirection: 'row', gap: spacing.sm },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.border },
  filled: { backgroundColor: colors.brand },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 12, lineHeight: 18, color: colors.muted },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, backgroundColor: colors.soft },
  count: { fontSize: 11, lineHeight: 16, color: colors.brand },
});
