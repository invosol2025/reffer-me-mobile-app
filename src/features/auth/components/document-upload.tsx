import { useCopy } from '@/i18n/provider';
import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Upload } from '../auth-context';
import { colors } from '../theme';
import { Icon } from './icon';
import { Copy, FieldError, RequiredMark } from './ui';

export function DocumentUpload({ label, value, onChange, error, disabled = false, required = false, appearance = 'surface' }: { disabled?: boolean; required?: boolean; label: string; value: Upload | null; onChange: (file: Upload | null) => void; error?: string; appearance?: 'surface' | 'outlined' | 'compact' }) {
  const t = useCopy();
  const [localError, setLocalError] = useState('');
  const [busy, setBusy] = useState(false);
  const compact = appearance === 'compact';
  const size = value?.size;
  const fileSize = typeof size !== 'number' ? '' : size < 1024 ? `${size} B` : size < 1024 * 1024 ? `${Math.ceil(size / 1024)} KB` : `${(size / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
  const details = value ? [value.name.split('.').pop()?.toUpperCase() || 'File', fileSize].filter(Boolean).join(' · ') : t('PDF, PNG or JPG · Up to 10 MB');
  function remove() { setLocalError(''); onChange(null); }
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
  return <View style={{ gap: compact ? 6 : 8 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={value ? t('Change {file}', { file: value.name }) : label} accessibilityState={{ disabled: busy || disabled, busy }} aria-disabled={busy || disabled} aria-busy={busy} disabled={busy || disabled} onPress={choose} style={({ pressed }) => [styles.upload, appearance === 'outlined' && styles.outlined, compact && styles.compactUpload, (error || localError) && { borderWidth: 1, borderColor: colors.error }, pressed && { opacity: 0.7 }]}>
      {compact ? <><Icon name="file" size={18} /><Copy weight="medium" style={[styles.prompt, { flex: 1 }]} numberOfLines={1} ellipsizeMode="middle">{busy ? t("Opening files…") : value?.name || label}{required && !value && <RequiredMark />}</Copy><Copy weight="semibold" style={styles.browse}>{value ? t("Change") : t("Browse")}</Copy></> : <>
        <Copy weight="semibold" style={styles.prompt} numberOfLines={2}>{busy ? t("Opening your files…") : value ? value.name : label}{required && !value && <RequiredMark />}</Copy>
        <Copy tone="muted" style={styles.formats}>{value ? t("Selected · Tap to replace") : t("PDF, PNG or JPG · Up to 10 MB")}</Copy>
      </>}
    </Pressable>
    {compact && <View style={styles.details}><Copy tone="muted" style={{ flex: 1, fontSize: 12, lineHeight: 18 }}>{details}</Copy>{value && <Pressable accessibilityRole="button" accessibilityLabel={t("Remove document")} disabled={disabled} onPress={remove} style={styles.compactRemove}><Copy tone="error" weight="semibold" style={{ fontSize: 12, textDecorationLine: 'underline' }}>{t("Remove")}</Copy></Pressable>}</View>}
    {!compact && value && <Pressable accessibilityRole="button" accessibilityLabel={t("Remove document")} disabled={disabled} onPress={remove} style={styles.remove}><Copy tone="error" weight="semibold" style={{ fontSize: 12 }}>{t("Remove document")}</Copy></Pressable>}
    <FieldError message={localError || error} />
  </View>;
}

const styles = StyleSheet.create({
  upload: { minHeight: 66, backgroundColor: colors.surface, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 16, gap: 4 },
  compactUpload: { minHeight: 48, borderWidth: 1, borderColor: '#E5EEEA', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  browse: { fontSize: 12, lineHeight: 18, textDecorationLine: 'underline' },
  details: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  compactRemove: { minHeight: 36, justifyContent: 'center' },
  outlined: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, backgroundColor: colors.background, borderRadius: 12 },
  prompt: { fontSize: 15, lineHeight: 20 }, formats: { fontSize: 13, lineHeight: 18 },
  remove: { alignSelf: 'flex-end', minHeight: 36, justifyContent: 'center' },
});
