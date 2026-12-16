import { useCopy } from '@/i18n/provider';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { colors, spacing } from '../theme';
import { Icon, type IconName } from './icon';
import { Copy } from './ui';

export const referralSteps: { label: string; title: string; description: string; icon: IconName }[] = [
  { label: 'Share', title: 'Pass on an opportunity', description: 'Share a campaign with your network.', icon: 'briefcase' },
  { label: 'Connect', title: 'Make the right connection', description: 'Refer someone who needs it.', icon: 'users' },
  { label: 'Earn', title: 'Turn referrals into rewards', description: 'Earn when your referral succeeds.', icon: 'check' },
];

function StoryStep({ label, active, index }: { label: string; active: boolean; index: number }) {
  return <View style={styles.step}><View style={[styles.number, active && styles.activeNumber]}><Copy weight="bold" style={[styles.numberText, active && styles.activeText]}>{index + 1}</Copy></View><Copy weight="semibold" style={[styles.stepText, active && styles.activeLabel]}>{label}</Copy></View>;
}

/** Marketing story only; no live sales, leads or reward amounts are simulated. */
export function CardReferralIllustration() {
  const t = useCopy();
  const [stage, setStage] = useState(0);
  const [motion] = useState(() => new Animated.Value(1));
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let transition: Animated.CompositeAnimation | undefined;
    const stop = () => { if (timer) clearTimeout(timer); transition?.stop(); motion.setValue(1); };
    const schedule = () => { timer = setTimeout(() => {
      transition = Animated.timing(motion, { toValue: 0, duration: 200, useNativeDriver: Platform.OS !== 'web' });
      transition.start(({ finished }) => {
        if (!alive || !finished) return;
        setStage(value => (value + 1) % referralSteps.length);
        transition = Animated.timing(motion, { toValue: 1, duration: 350, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
        transition.start(({ finished: entered }) => { if (alive && entered) schedule(); });
      });
    }, 1800); };
    const applyPreference = (reduce: boolean) => { stop(); if (alive && !reduce) schedule(); };
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (alive) applyPreference(value); }).catch(() => {});
    const preference = AccessibilityInfo.addEventListener('reduceMotionChanged', applyPreference);
    return () => { alive = false; preference.remove(); stop(); };
  }, [motion]);
  const current = referralSteps[stage];
  return <View style={styles.scene} accessibilityLabel={t("Share a campaign, connect people and earn when your referral succeeds.")}>
    <View style={styles.topline}><Copy weight="bold" style={styles.eyebrow}>{t("THE REFERRAL EFFECT")}</Copy><View style={styles.spark}><Icon name="arrow-right" color={colors.accent} size={18} /></View></View>
    <View style={styles.story} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <View style={styles.backCard} />
      <Animated.View style={[styles.paper, { opacity: motion, transform: [{ translateY: motion.interpolate({ inputRange: [0, 1], outputRange: [9, 0] }) }] }]}>
        <View style={styles.symbol}><Icon name={current.icon} size={24} /></View>
        <View style={styles.message}><Copy weight="bold" style={styles.paperTitle}>{current.title}</Copy><Copy tone="muted" style={styles.description}>{current.description}</Copy></View>
      </Animated.View>
    </View>
    <View style={styles.steps} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>{referralSteps.map((step, index) => <StoryStep key={step.label} label={step.label} active={stage === index} index={index} />)}</View>
  </View>;
}

const styles = StyleSheet.create({
  scene: { width: '100%', maxWidth: 354, alignSelf: 'center', borderRadius: 24, padding: spacing.lg, backgroundColor: colors.brand, gap: spacing.lg },
  topline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, eyebrow: { fontSize: 10, lineHeight: 16, letterSpacing: 2, color: colors.surface }, spark: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.dark, alignItems: 'center', justifyContent: 'center' },
  story: { paddingVertical: spacing.sm, minHeight: 112, justifyContent: 'center' }, backCard: { position: 'absolute', top: 7, left: 6, right: 6, bottom: 7, backgroundColor: colors.accent, borderRadius: 16, transform: [{ rotate: '-3deg' }] },
  paper: { minHeight: 96, padding: spacing.lg, backgroundColor: colors.background, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: spacing.md }, symbol: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' }, message: { flex: 1, gap: spacing.xs }, paperTitle: { fontSize: 15, lineHeight: 21 }, description: { fontSize: 11, lineHeight: 17 },
  steps: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }, step: { flexDirection: 'row', alignItems: 'center', gap: 6 }, number: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: colors.muted, alignItems: 'center', justifyContent: 'center' }, activeNumber: { backgroundColor: colors.accent, borderColor: colors.accent }, numberText: { fontSize: 10, lineHeight: 14, color: colors.surface }, activeText: { color: colors.brand }, stepText: { fontSize: 11, lineHeight: 17, color: colors.border }, activeLabel: { color: colors.accent },
});
