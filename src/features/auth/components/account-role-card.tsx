import { useCopy } from '@/i18n/provider';
import { Pressable, StyleSheet, View } from 'react-native';
import type { AccountRole } from '../auth-context';
import { colors, spacing } from '../theme';
import { Icon } from './icon';
import { Copy } from './ui';

const roles = {
  freelancer: { title: 'Freelancer', description: 'Refer people. Earn rewards.', icon: 'users' },
  customer: { title: 'Customer', description: 'Launch campaigns. Grow your business.', icon: 'briefcase' },
} as const;

export function AccountRoleCard({ role, selected, onSelect }: { role: AccountRole; selected: boolean; onSelect: (role: AccountRole) => void }) {
  const t = useCopy();
  const option = roles[role];
  return <Pressable accessibilityRole="radio" accessibilityLabel={t(option.title)} accessibilityState={{ checked: selected }} aria-checked={selected} onPress={() => onSelect(role)} style={({ pressed }) => [styles.card, selected && styles.selected, pressed && styles.pressed]}>
    <View style={[styles.icon, selected && styles.selectedIcon]}><Icon name={option.icon} size={23} /></View>
    <View style={styles.text}><Copy weight="bold" style={styles.title}>{t(option.title)}</Copy><Copy tone="muted" style={styles.description}>{t(option.description)}</Copy></View>
  </Pressable>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, minHeight: 82, borderWidth: 2, borderColor: colors.border, borderRadius: 18, backgroundColor: colors.surface },
  selected: { borderColor: colors.brand, backgroundColor: colors.soft }, pressed: { opacity: 0.8 },
  icon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }, selectedIcon: { backgroundColor: colors.accent },
  text: { flex: 1, gap: spacing.xs }, title: { fontSize: 16, lineHeight: 22 }, description: { fontSize: 12, lineHeight: 18 },
});
