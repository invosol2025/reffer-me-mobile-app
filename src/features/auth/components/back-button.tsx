import { useCopy } from '@/i18n/provider';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { Icon } from './icon';

export function BackButton({ onPress, label = 'Go back' }: { onPress: () => void; label?: string }) {
  const t = useCopy();
  return <Pressable accessibilityRole="button" accessibilityLabel={t(label)} onPress={onPress} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
    <View style={styles.circle}><Icon name="arrow-left" size={20} /></View>
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  pressed: { opacity: 0.75 },
});
