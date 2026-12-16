import { useCopy } from '@/i18n/provider';
import { useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, fonts } from '../theme';
import { Copy, FieldError } from './ui';

export function CodeInput({ value, onChange, error, onSubmit, disabled = false, appearance = 'surface' }: { disabled?: boolean; value: string; onChange: (value: string) => void; error?: string; onSubmit: () => void; appearance?: 'surface' | 'outlined' }) {
  const t = useCopy();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  return <View style={{ gap: 8 }}>
    <Pressable onPress={() => input.current?.focus()} style={styles.wrap} accessible={false}>
      <View pointerEvents="none" {...(Platform.OS === 'web' ? { dir: 'ltr' } : {})} style={[styles.cells, Platform.OS !== 'web' && { direction: 'ltr' }]}>
        {Array.from({ length: 6 }, (_, i) => <View key={i} style={[styles.cell, appearance === 'outlined' && styles.outlined, value[i] && appearance === 'outlined' && styles.filled, focused && i === Math.min(value.length, 5) && styles.active, error && styles.invalid]}>
          <Copy weight="medium" tone={value[i] ? 'ink' : 'muted'} style={styles.digit}>{value[i] ?? '–'}</Copy>
        </View>)}
      </View>
      <TextInput {...(Platform.OS === 'web' ? { dir: 'ltr' } : {})} editable={!disabled} ref={input} accessibilityLabel={t("Verification code")} accessibilityHint={t(error ?? 'Enter six digits. Use the code sent to your email.')} value={value} onChangeText={next => onChange(next.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" inputMode="numeric" textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={6} caretHidden selectionColor="transparent" onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onSubmitEditing={onSubmit} returnKeyType="done" style={[styles.input, { ...(Platform.OS !== 'web' ? { direction: 'ltr' } : {}), writingDirection: 'ltr' }]} />
    </Pressable>
    <FieldError message={error} />
  </View>;
}

const styles = StyleSheet.create({
  wrap: { position: 'relative', height: 56 }, cells: { flexDirection: 'row', gap: 8, height: 56 },
  cell: { flex: 1, maxWidth: 50, minWidth: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderRadius: 12 },
  active: { borderColor: colors.brand, borderWidth: 1 }, invalid: { borderWidth: 1, borderColor: colors.error }, digit: { fontSize: 18, lineHeight: 25 },
  outlined: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, borderRadius: 10 },
  filled: { borderColor: colors.brand, backgroundColor: colors.soft },
  input: { ...StyleSheet.absoluteFill, color: 'transparent', backgroundColor: 'transparent', fontFamily: fonts.regular, opacity: 0.01, fontSize: 16 },
});
