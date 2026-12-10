import { Pressable, StyleSheet } from 'react-native';
import { colors } from '../theme';
import { Icon } from './icon';

export function BackButton({ onPress, label = 'Go back' }: { onPress: () => void; label?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
    <Icon name="arrow-left" size={22} />
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  pressed: { opacity: 0.75 },
});
