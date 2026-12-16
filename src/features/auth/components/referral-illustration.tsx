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

function StoryStep({ label, icon, active }: { label: string; icon: IconName; active: boolean }) {
  return <View style={styles.step}><View style={[styles.symbol, active && styles.activeSymbol]}><Icon name={icon} size={24} color={active ? colors.brand : colors.muted} /></View><Copy weight="semibold" style={[styles.stepText, active && styles.activeLabel]}>{label}</Copy><View style={[styles.indicator, active && styles.activeIndicator]} /></View>;
}

/** Marketing story only; no live sales, leads or reward amounts are simulated. */
export function ReferralIllustration() {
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
    <View style={styles.steps} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>{referralSteps.map((step, index) => <StoryStep key={step.label} label={step.label} icon={step.icon} active={stage === index} />)}</View>
    <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[styles.message, { opacity: motion, transform: [{ translateY: motion.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] }]}><Copy weight="bold" style={styles.title}>{current.title}</Copy><Copy tone="muted" style={styles.description}>{current.description}</Copy></Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  scene: { width: '100%', gap: spacing.xl },
  steps: { flexDirection: 'row', gap: spacing.lg }, step: { flex: 1, alignItems: 'flex-start', gap: spacing.sm },
  symbol: { width: 56, height: 56, borderRadius: 18, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' }, activeSymbol: { backgroundColor: colors.accent },
  stepText: { fontSize: 13, lineHeight: 20, color: colors.muted }, activeLabel: { color: colors.brand },
  indicator: { width: '100%', height: 3, borderRadius: 2, backgroundColor: colors.border }, activeIndicator: { backgroundColor: colors.brand },
  message: { gap: spacing.xs, minHeight: 49 }, title: { fontSize: 16, lineHeight: 23 }, description: { fontSize: 13, lineHeight: 22 },
});
