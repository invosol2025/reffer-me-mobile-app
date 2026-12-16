import { date } from './domain';
import { LocalizedView } from '@/i18n/localized-view';
import { useLanguage } from '@/i18n/provider';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, View } from 'react-native';
import { Copy, FieldError, FieldLabel } from '../auth/components/ui';
import { colors } from '../auth/theme';

type Props = { label: string; value: string; onChange: (value: string) => void; error?: string; minimumDate?: string; maximumDate?: string };
const localDate = (value: string) => {
  const [year, month, day] = value.split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day, 12) : new Date();
};
const dayString = (value: Date) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;

export function DateField({ label, value, onChange, error, minimumDate, maximumDate }: Props) {
  const { copy: t, locale } = useLanguage();
  const display = value ? (locale === 'en' ? value : date(value, locale)) : t('Choose a date');
  const [open, setOpen] = useState(false);
  const select = (selected?: Date) => { if (selected) onChange(dayString(selected)); };
  const show = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: localDate(value), mode: 'date', positiveButton: { label: t('OK') }, negativeButton: { label: t('Cancel') }, minimumDate: minimumDate ? localDate(minimumDate) : undefined, maximumDate: maximumDate ? localDate(maximumDate) : undefined, onChange: (event, selected) => { if (event.type === 'set') select(selected); } });
    } else setOpen(true);
  };
  return <View style={{ gap: 6 }}><FieldLabel label={label} /><Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${display}`} onPress={show} style={{ height: 52, borderWidth: 1, borderColor: error ? colors.error : colors.border, borderRadius: 12, backgroundColor: colors.surface, paddingHorizontal: 16, justifyContent: 'center' }}><Copy style={{ color: value ? colors.ink : colors.placeholder }}>{display}</Copy></Pressable><FieldError message={error} />{Platform.OS === 'ios' && <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}><LocalizedView style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0006' }}><View style={{ backgroundColor: colors.surface, padding: 20, gap: 12 }}><Pressable accessibilityRole="button" accessibilityLabel={t("Done choosing date")} onPress={() => setOpen(false)} style={{ alignSelf: 'flex-end' }}><Copy weight="bold">{t("Done")}</Copy></Pressable><DateTimePicker value={localDate(value)} mode="date" display="spinner" locale={locale} minimumDate={minimumDate ? localDate(minimumDate) : undefined} maximumDate={maximumDate ? localDate(maximumDate) : undefined} onChange={(_, selected) => select(selected)} /></View></LocalizedView></Modal>}</View>;
}
