import { useLanguage } from '@/i18n/provider';
import type { CSSProperties } from 'react';
import { View } from 'react-native';
import { FieldError, FieldLabel } from '../auth/components/ui';
import { colors } from '../auth/theme';

type Props = { label: string; value: string; onChange: (value: string) => void; error?: string; minimumDate?: string; maximumDate?: string };
export function DateField({ label, value, onChange, error, minimumDate, maximumDate }: Props) {
  const { locale } = useLanguage();
  const style: CSSProperties = { width: '100%', height: 52, boxSizing: 'border-box', border: `1px solid ${error ? colors.error : colors.border}`, borderRadius: 12, background: colors.surface, color: colors.ink, fontSize: 16, padding: '0 16px', fontFamily: 'Manrope, sans-serif' };
  return <View style={{ gap: 6 }}><FieldLabel label={label} /><input lang={locale} dir="ltr" aria-label={label} aria-invalid={Boolean(error)} type="date" value={value} min={minimumDate} max={maximumDate} onChange={event => onChange(event.target.value)} style={style} /><FieldError message={error} /></View>;
}
