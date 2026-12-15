import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, spacing } from '../theme';

export type SignupStep = 1 | 2 | 3;

/** The screen heading names the current stage; this compact row shows progress. */
export function SignupProgress({ step }: { step: SignupStep }) {
  return <View style={styles.progress} accessibilityRole="progressbar" accessibilityLabel="Create account progress" accessibilityValue={{ min: 1, max: 3, now: step, text: `Step ${step} of 3` }} aria-valuemin={1} aria-valuemax={3} aria-valuenow={step} aria-valuetext={`Step ${step} of 3`}>
    <View style={styles.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {([1, 2, 3] as const).map(index => <View key={index} style={[styles.segment, index <= step && styles.filled]} />)}
    </View>
    <View style={styles.row}>
      <Text style={styles.label}>Create account</Text>
      <View style={styles.badge}><Text style={styles.count}>{step} of 3</Text></View>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  progress: { gap: spacing.md, marginBottom: spacing.lg },
  track: { flexDirection: 'row', gap: spacing.sm },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.border },
  filled: { backgroundColor: colors.brand },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 18, color: colors.muted },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, backgroundColor: colors.soft },
  count: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 16, color: colors.brand },
});
