import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../theme';
import { Copy } from './ui';

export function VerificationCard({ title, children }: PropsWithChildren<{ title?: string }>) {
  return <View style={styles.card}>
    {title && <Copy accessibilityRole="header" weight="semibold" style={styles.title}>{title}</Copy>}
    {children}
  </View>;
}

const styles = StyleSheet.create({
  card: { padding: 18, gap: spacing.lg, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  title: { fontSize: 15, lineHeight: 21 },
});
