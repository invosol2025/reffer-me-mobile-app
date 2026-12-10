import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Upload } from '../auth-context';
import { colors } from '../theme';
import { Copy, FieldError, RequiredMark } from './ui';

export function DocumentUpload({ label, value, onChange, error, disabled = false, required = false }: { disabled?: boolean; required?: boolean; label: string; value: Upload | null; onChange: (file: Upload | null) => void; error?: string }) {
  const [localError, setLocalError] = useState('');
  const [busy, setBusy] = useState(false);
  async function choose() {
    setLocalError(''); setBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/png', 'image/jpeg'], copyToCacheDirectory: true, multiple: false, base64: false });
      if (result.canceled) return;
      const file = result.assets[0];
      if (!file || !/\.(pdf|png|jpe?g)$/i.test(file.name)) { setLocalError('Choose a PDF, PNG or JPG file.'); return; }
      if (file.size !== undefined && file.size > 10 * 1024 * 1024) { setLocalError('Choose a file smaller than 10 MB.'); return; }
      onChange({ uri: file.uri, name: file.name, mimeType: file.mimeType, size: file.size });
    } catch { setLocalError('Couldn’t open your files. Please try again.'); }
    finally { setBusy(false); }
  }
  return <View style={{ gap: 8 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={value ? 'Change ' + value.name : label} accessibilityState={{ disabled: busy || disabled, busy }} aria-disabled={busy || disabled} aria-busy={busy} disabled={busy || disabled} onPress={choose} style={({ pressed }) => [styles.upload, (error || localError) && { borderWidth: 1, borderColor: colors.error }, pressed && { opacity: 0.7 }]}>
      <Copy weight="semibold" style={styles.prompt} numberOfLines={2}>{busy ? 'Opening your files…' : value ? value.name : label}{required && !value && <RequiredMark />}</Copy>
      <Copy tone="muted" style={styles.formats}>{value ? 'Selected · Tap to replace' : 'PDF, PNG or JPG · Up to 10 MB'}</Copy>
    </Pressable>
    {value && <Pressable accessibilityRole="button" accessibilityLabel="Remove document" disabled={disabled} onPress={() => onChange(null)} style={styles.remove}><Copy tone="error" weight="semibold" style={{ fontSize: 12 }}>Remove document</Copy></Pressable>}
    <FieldError message={localError || error} />
  </View>;
}

const styles = StyleSheet.create({
  upload: { minHeight: 66, backgroundColor: colors.surface, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 16, gap: 4 },
  prompt: { fontSize: 15, lineHeight: 20 }, formats: { fontSize: 13, lineHeight: 18 },
  remove: { alignSelf: 'flex-end', minHeight: 36, justifyContent: 'center' },
});
