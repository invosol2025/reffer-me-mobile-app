import { useCopy } from '@/i18n/provider';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { AuthBackground } from '../components/ui';
import { SplashBrand } from '../components/splash-brand';
import { colors } from '../theme';
import { startLaunchMotion } from '../launch-lifecycle';

/** Three original splash frames, followed by the existing account-type welcome. */
export default function LaunchScreen({ ready, onComplete }: { ready: boolean; onComplete: () => void }) {
  const t = useCopy();
  const [motionReady, setMotionReady] = useState(false);
  const [brandReady, setBrandReady] = useState(false);
  const [backgroundReady, setBackgroundReady] = useState(false);
  const onBrandReady = useCallback(() => setBrandReady(true), []);
  const onBackgroundReady = useCallback(() => setBackgroundReady(true), []);
  const assetsReady = brandReady && backgroundReady;
  const [growth] = useState(() => new Animated.Value(0));
  const [reveal] = useState(() => new Animated.Value(0));
  const [splash] = useState(() => new Animated.Value(1));
  useEffect(() => {
    // A missing image event must not prevent reaching Welcome.
    const timeout = setTimeout(() => { setBrandReady(true); setBackgroundReady(true); }, 3000);
    return () => clearTimeout(timeout);
  }, []);
  useEffect(() => {
    if (!assetsReady) return;
    return startLaunchMotion({
      reducedMotion: () => AccessibilityInfo.isReduceMotionEnabled(),
      animate: complete => {
      const timing = (value: Animated.Value) => Animated.timing(value, { toValue: 1, duration: 600, easing: Easing.bezier(0.42, 0, 0.58, 1), useNativeDriver: Platform.OS !== 'web' });
      const animation = Animated.sequence([Animated.delay(150), timing(growth), Animated.delay(150), timing(reveal), Animated.delay(900)]);
      animation.start(complete);
      return () => animation.stop();
      },
      onReady: () => { growth.setValue(1); reveal.setValue(1); setMotionReady(true); },
    });
  }, [assetsReady, growth, reveal]);
  useEffect(() => {
    if (!ready || !motionReady) return;
    // The visual transition is optional; leaving startup must not depend on it.
    let active = true;
    const complete = () => { if (active) onComplete(); };
    const deadline = setTimeout(complete, 450);
    const animation = Animated.timing(splash, { toValue: 0, duration: 400, useNativeDriver: Platform.OS !== 'web' });
    animation.start(complete);
    return () => { active = false; clearTimeout(deadline); animation.stop(); };
  }, [motionReady, onComplete, ready, splash]);
  return <View style={styles.screen} accessibilityLabel={t("Starting Reffer Me")} accessibilityState={{ busy: !assetsReady }}><Animated.View style={[StyleSheet.absoluteFill, { opacity: splash }]}><AuthBackground onReady={onBackgroundReady} /><SplashBrand growth={growth} reveal={reveal} onReady={onBrandReady} /></Animated.View></View>;
}
const styles = StyleSheet.create({ screen: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.background, zIndex: 1 } });
