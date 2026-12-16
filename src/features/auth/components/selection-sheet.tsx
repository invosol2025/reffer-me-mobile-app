import { LocalizedView } from '@/i18n/localized-view';
import { useCopy } from '@/i18n/provider';
import { useEffect, useState, type PropsWithChildren } from 'react';
import { AccessibilityInfo, Animated, Modal, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, screenLayout } from '../theme';

const AnimatedSafeAreaView = Animated.createAnimatedComponent(SafeAreaView);

export function SelectionSheet({ visible, onClose, searchable = false, sheetHeight, children }: PropsWithChildren<{ visible: boolean; onClose: () => void; searchable?: boolean; sheetHeight?: number }>) {
  const t = useCopy();
  const [mounted, setMounted] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));
  const [layoutHeight] = useState(() => new Animated.Value(sheetHeight ?? 0));
  const { height } = useWindowDimensions();
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);
  // Height and translation share one animated view, so keep both on the JS driver.
  useEffect(() => {
    const animation = Animated.timing(progress, { toValue: visible ? 1 : 0, duration: reduceMotion ? 0 : visible ? 220 : 160, useNativeDriver: false });
    animation.start(({ finished }) => { if (finished && !visible) setMounted(false); });
    return () => animation.stop();
  }, [visible, progress, reduceMotion]);
  useEffect(() => {
    if (sheetHeight === undefined) return;
    const animation = Animated.timing(layoutHeight, { toValue: sheetHeight, duration: reduceMotion ? 0 : 180, useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [sheetHeight, layoutHeight, reduceMotion]);
  return <Modal visible={visible || mounted} onShow={() => { if (visible) setMounted(true); }} transparent statusBarTranslucent animationType="none" onRequestClose={onClose}>
    <LocalizedView style={styles.overlay}>
      <Animated.View testID="select-sheet-backdrop" pointerEvents="none" style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]} />
      <Pressable accessibilityLabel={t("Close choices")} accessibilityRole="button" style={StyleSheet.absoluteFill} onPress={onClose} />
      <AnimatedSafeAreaView testID="select-sheet" edges={['bottom']} accessibilityViewIsModal style={[styles.sheet, searchable && { height: '75%' }, sheetHeight !== undefined && { height: layoutHeight }, { transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [height * 0.75, 0] }) }] }]}>{children}</AnimatedSafeAreaView>
    </LocalizedView>
  </Modal>;
}
const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.18)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingHorizontal: screenLayout.horizontalPadding, maxHeight: '75%', width: '100%', maxWidth: 480, alignSelf: 'center' },
});
