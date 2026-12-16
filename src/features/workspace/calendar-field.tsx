import { useLanguage } from '@/i18n/provider';
import { LocalizedView } from '@/i18n/localized-view';
import { formatLocale } from '@/i18n/messages';
import { useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Copy, FieldButton, FieldError, FieldLabel, TextAction } from '../auth/components/ui';
import { Icon } from '../auth/components/icon';
import { colors, compactFieldLayout } from '../auth/theme';
import { ActionRow } from './components';
import { calendarDateAllowed, calendarDays, calendarKey, calendarMonth, parseCalendarDate } from './calendar';

type Props = { label: string; value: string; onChange: (value: string) => void; error?: string; minimumDate?: string; maximumDate?: string; compact?: boolean; allowClear?: boolean };

export function DateField({ label, value, onChange, error, minimumDate, maximumDate, compact = false, allowClear = false }: Props) {
  const { copy: t, locale } = useLanguage();
  const dateLocale = locale === 'en' ? 'en-GB' : formatLocale(locale);
  const displayDate = (key: string) => { const date = parseCalendarDate(key); return date ? date.toLocaleDateString(dateLocale, { day: 'numeric', month: 'short', year: 'numeric' }) : t('Choose a date'); };
  const weekdays = Array.from({ length: 7 }, (_, day) => new Date(2026, 10, day + 1, 12).toLocaleDateString(dateLocale, { weekday: 'short' }));
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [month, setMonth] = useState(() => calendarMonth(new Date()));
  const today = calendarKey(new Date());
  const show = () => {
    Keyboard.dismiss();
    let initial = parseCalendarDate(value) || new Date();
    if (minimumDate && calendarKey(initial) < minimumDate) initial = parseCalendarDate(minimumDate) || initial;
    if (maximumDate && calendarKey(initial) > maximumDate) initial = parseCalendarDate(maximumDate) || initial;
    setDraft(calendarDateAllowed(value, minimumDate, maximumDate) ? value : '');
    setMonth(calendarMonth(initial));
    setOpen(true);
  };
  const days = calendarDays(month);
  const previousEnd = calendarKey(new Date(month.getFullYear(), month.getMonth(), 0, 12));
  const nextStart = calendarKey(calendarMonth(month, 1));
  const previousDisabled = Boolean(minimumDate && previousEnd < minimumDate);
  const nextDisabled = Boolean(maximumDate && nextStart > maximumDate);
  return <View style={{ gap: compact ? compactFieldLayout.labelGap : 8 }}>
    <FieldLabel label={label} />
    <FieldButton compact={compact} invalid={Boolean(error)} accessibilityRole="button" accessibilityLabel={`${label}: ${displayDate(value)}`} accessibilityHint={error || t("Opens calendar")} onPress={show} style={{ paddingHorizontal: compact ? compactFieldLayout.paddingHorizontal : 16, gap: 8 }}><Copy style={{ flex: 1, color: value ? colors.ink : colors.placeholder, fontSize: compact ? compactFieldLayout.fontSize : 16, lineHeight: compact ? compactFieldLayout.lineHeight : 24 }}>{displayDate(value)}</Copy><Icon name="calendar" size={18} /></FieldButton>
    <FieldError message={error} />
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <LocalizedView style={styles.backdrop}><View style={styles.panel} accessibilityViewIsModal testID="branded-calendar">
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body} style={{ flexGrow: 0, flexShrink: 1 }}>
          <View testID="calendar-header" style={styles.header}><View style={{ flex: 1, gap: 4 }}><Copy tone="accent" weight="bold" accessibilityRole="header" style={{ fontSize: 12, lineHeight: 18 }}>{t("SELECT DATE")}</Copy><Copy tone="surface" weight="bold" style={{ fontSize: 20, lineHeight: 28 }}>{draft ? displayDate(draft) : t("Choose a date")}</Copy></View><Icon name="calendar" size={24} color={colors.accent} /></View>
          <View style={styles.monthRow}><Pressable accessibilityRole="button" accessibilityLabel={t("Previous month")} disabled={previousDisabled} accessibilityState={{ disabled: previousDisabled }} onPress={() => setMonth(current => calendarMonth(current, -1))} style={styles.monthArrow}><Icon name="arrow-left" size={18} color={previousDisabled ? colors.muted : colors.brand} /></Pressable><Copy testID="calendar-month" weight="bold" accessibilityLiveRegion="polite" style={{ flex: 1, textAlign: 'center', fontSize: 16, lineHeight: 22 }}>{month.toLocaleDateString(dateLocale, { month: 'long', year: 'numeric' })}</Copy><Pressable accessibilityRole="button" accessibilityLabel={t("Next month")} disabled={nextDisabled} accessibilityState={{ disabled: nextDisabled }} onPress={() => setMonth(current => calendarMonth(current, 1))} style={styles.monthArrow}><Icon name="arrow-right" size={18} color={nextDisabled ? colors.muted : colors.brand} /></Pressable></View>
          <View style={styles.week}>{weekdays.map(day => <Copy key={day} tone="muted" style={styles.weekday}>{day}</Copy>)}</View>
          <View>{Array.from({ length: days.length / 7 }, (_, row) => <View key={row} style={styles.week}>{days.slice(row * 7, row * 7 + 7).map(day => {
            const key = calendarKey(day), selected = key === draft, disabled = !calendarDateAllowed(key, minimumDate, maximumDate);
            return <Pressable key={key} accessibilityRole="button" accessibilityLabel={day.toLocaleDateString(dateLocale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={() => { setDraft(key); if (day.getMonth() !== month.getMonth()) setMonth(calendarMonth(day)); }} style={({ pressed }) => [styles.day, selected && styles.selected, key === today && !selected && styles.today, pressed && !disabled && { backgroundColor: colors.soft }]}><Copy weight={selected ? 'bold' : 'medium'} tone={disabled || day.getMonth() !== month.getMonth() ? 'muted' : 'ink'} style={{ fontSize: 14, lineHeight: 20 }}>{day.getDate()}</Copy></Pressable>;
          })}</View>)}</View>
          {allowClear && value && <View style={styles.utilities}><TextAction underline label={t("Clear date")} onPress={() => { onChange(''); setOpen(false); }}>{t("Clear date")}</TextAction></View>}
        </ScrollView>
        <ActionRow testID="calendar-actions"><Button compact row variant="secondary" label={t("Cancel")} accessibilityLabel={t("Cancel date selection")} onPress={() => setOpen(false)} /><Button compact row variant="primary" label={t("Select date")} disabled={!calendarDateAllowed(draft, minimumDate, maximumDate)} onPress={() => { onChange(draft); setOpen(false); }} /></ActionRow>
      </View></LocalizedView>
    </Modal>
  </View>;
}
const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#BFC2C0', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 24 },
  panel: { width: '100%', maxWidth: 362, maxHeight: '90%', backgroundColor: colors.surface, padding: 16, borderRadius: 20, gap: 12 },
  body: { gap: 12 }, header: { backgroundColor: colors.brand, borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: 4 }, monthArrow: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row' }, weekday: { flex: 1, textAlign: 'center', fontSize: 12, lineHeight: 18 },
  day: { flex: 1, minWidth: 0, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: 'transparent', paddingVertical: 4 },
  selected: { backgroundColor: colors.accent }, today: { borderColor: colors.brand }, utilities: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
});
