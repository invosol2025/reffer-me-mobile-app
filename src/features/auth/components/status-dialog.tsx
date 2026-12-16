import { LocalizedView } from '@/i18n/localized-view';
import { LanguageSelector } from '@/i18n/language-selector';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { Modal, StyleSheet, View } from 'react-native';
import { colors, screenLayout } from '../theme';
import { Button, Copy } from './ui';

type StatusProps = { title: string; message: string; action: string; onAction: () => void };

export function StatusPanel({ title, message, action, onAction }: StatusProps) {
  return <View style={styles.panel} accessibilityViewIsModal>
    <View style={styles.badge}>
      <Image source={require('../../../../assets/brand/auth-success.svg')} style={{ width: 34, height: 34 }} accessible={false} />
    </View>
    <Copy accessibilityRole="header" weight="bold" style={styles.title}>{title}</Copy>
    <Copy weight="medium" tone="muted" style={styles.message}>{message}</Copy>
    <Button compact label={action} variant="brand" onPress={onAction} />
  </View>;
}

export function StatusScreen(props: StatusProps) {
  return <View style={styles.screen}><StatusBar style="dark" /><LanguageSelector style={{ position: 'absolute', top: 62, end: 20 }} /><StatusPanel {...props} /></View>;
}

export function StatusDialog({ visible, onClose, ...props }: StatusProps & { visible: boolean; onClose: () => void }) {
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <LocalizedView style={styles.screen}><StatusPanel {...props} /></LocalizedView>
  </Modal>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#BFC2C0', alignItems: 'center', justifyContent: 'center', paddingHorizontal: screenLayout.horizontalPadding },
  panel: { backgroundColor: colors.surface, width: '100%', maxWidth: 324, borderRadius: 26, paddingTop: 28, paddingHorizontal: 22, paddingBottom: 22, gap: 12 },
  badge: { width: 64, height: 64, backgroundColor: colors.soft, borderRadius: 32, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  title: { fontSize: 22, lineHeight: 30, textAlign: 'center' }, message: { fontSize: 14, lineHeight: 19, textAlign: 'center' },
});
