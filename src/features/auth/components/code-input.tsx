import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, fonts } from '../theme';
import { Copy, FieldError } from './ui';

export function CodeInput({ value, onChange, error, onSubmit, disabled = false }: { disabled?: boolean; value: string; onChange: (value: string) => void; error?: string; onSubmit: () => void }) {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  return <View style={{ gap: 8 }}>
    <Pressable onPress={() => input.current?.focus()} style={styles.wrap} accessible={false}>
      <View pointerEvents="none" style={styles.cells}>
        {Array.from({ length: 6 }, (_, i) => <View key={i} style={[styles.cell, error && styles.invalid, focused && i === Math.min(value.length, 5) && styles.active]}>
          <Copy weight="medium" tone="muted" style={styles.digit}>{value[i] ?? '–'}</Copy>
        </View>)}
      </View>
      <TextInput editable={!disabled} ref={input} accessibilityLabel="Verification code" accessibilityHint={error ?? 'Enter six digits. Use the code sent to your email.'} value={value} onChangeText={next => onChange(next.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" inputMode="numeric" textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={6} caretHidden selectionColor="transparent" onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onSubmitEditing={onSubmit} returnKeyType="done" style={styles.input} />
    </Pressable>
    <FieldError message={error} />
  </View>;
}

const styles = StyleSheet.create({
  wrap: { position: 'relative', height: 56 }, cells: { flexDirection: 'row', gap: 8, height: 56 },
  cell: { flex: 1, maxWidth: 50, minWidth: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderRadius: 12 },
  active: { borderColor: colors.brand, borderWidth: 1 }, invalid: { borderWidth: 1, borderColor: colors.error }, digit: { fontSize: 18, lineHeight: 25 },
  input: { ...StyleSheet.absoluteFill, color: 'transparent', backgroundColor: 'transparent', fontFamily: fonts.regular, opacity: 0.01, fontSize: 16 },
});
