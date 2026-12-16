import { useCopy } from '@/i18n/provider';
import { router, type Href } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../auth/api';
import { useAuth } from '../auth/auth-context';
import { Icon } from '../auth/components/icon';
import { Copy, FieldError } from '../auth/components/ui';
import { colors, screenLayout } from '../auth/theme';
import { useCommand } from './data';
import { initials, type Role } from './domain';

function MenuItem({ label, onPress, disabled, busy = false, danger = false }: {
  label: string; onPress: () => void; disabled: boolean; busy?: boolean; danger?: boolean;
}) {
  const t = useCopy();
  return <Pressable accessibilityRole="menuitem" accessibilityLabel={label} accessibilityState={{ disabled, busy }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
    {busy ? <ActivityIndicator size="small" color={colors.error} /> : <Icon name={danger ? 'log-out' : 'user'} size={18} color={danger ? colors.error : colors.brand} />}
    <Copy weight="semibold" style={[styles.label, danger && { color: colors.error }]}>{busy ? t("Signing out…") : label}</Copy>
  </Pressable>;
}

export function ProfileMenu({ role }: { role: Role }) {
  const t = useCopy();
  const { session, chooseRole } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const overlay = useRef<ComponentRef<typeof View>>(null);
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState({ x: 0, y: 0, width: 44, height: 44 });
  const logout = useCommand();
  const menuWidth = Math.min(168, width - screenLayout.horizontalPadding * 2);
  const left = Math.max(screenLayout.horizontalPadding, Math.min(anchor.x - (origin?.x ?? 0) + anchor.width - menuWidth, width - screenLayout.horizontalPadding - menuWidth));
  const top = Math.max(8, anchor.y - (origin?.y ?? 0) + anchor.height + 8);
  function show() {
    if (logout.busy) return;
    logout.setError('');
    setOrigin(null);
    trigger.current?.measureInWindow((x, y, measuredWidth, measuredHeight) => {
      setAnchor({ x, y, width: measuredWidth, height: measuredHeight });
      setOpen(true);
    });
  }
  function signOut() {
    void logout.run(() => api.logout(), () => { chooseRole(role); setOpen(false); router.replace({ pathname: '/auth/sign-in', params: { accountRole: role } }); });
  }
  return <>
    <Pressable ref={trigger} collapsable={false} accessibilityRole="button" accessibilityLabel={t("Open profile menu")} accessibilityState={{ expanded: open, disabled: logout.busy }} aria-expanded={open} disabled={logout.busy} onPress={show} style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}>
      <Copy weight="bold" style={{ fontSize: 14 }}>{initials(session?.profile.fullName)}</Copy>
    </Pressable>
    <Modal visible={open} transparent statusBarTranslucent animationType="none" onRequestClose={() => setOpen(false)}>
      <View ref={overlay} collapsable={false} style={styles.overlay} onLayout={() => overlay.current?.measureInWindow((x, y) => setOrigin({ x, y }))}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Close profile menu")} style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
        {origin && <View accessibilityRole="menu" accessibilityLabel={t("Account menu")} accessibilityViewIsModal style={[styles.menu, { left, top, width: menuWidth, maxHeight: Math.max(110, height - top - insets.bottom - 20) }]}>
          <MenuItem label={t("My Profile")} disabled={logout.busy} onPress={() => { setOpen(false); router.navigate(`/${role}/profile` as Href); }} />
          <View style={styles.divider} />
          <MenuItem label={t("Sign Out")} disabled={logout.busy} busy={logout.busy} danger onPress={signOut} />
          {Boolean(logout.error) && <View style={styles.error}><FieldError message={logout.error} /></View>}
        </View>}
      </View>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  trigger: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  overlay: { flex: 1, backgroundColor: 'transparent' },
  menu: { position: 'absolute', borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 4, boxShadow: '0 4px 12px rgba(16,47,40,0.08)' },
  item: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 13, lineHeight: 20 },
  divider: { height: 1, marginHorizontal: 12, backgroundColor: colors.border },
  error: { paddingHorizontal: 12, paddingVertical: 8 },
});
