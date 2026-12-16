import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon } from '../features/auth/components/icon';
import { SelectionSheet } from '../features/auth/components/selection-sheet';
import { colors } from '../features/auth/theme';
import { useLanguage } from './provider';
import { directionFor, locales, type Locale } from './preference';
import { localeFont } from './typography';

const names: Record<Locale, string> = { en: 'English', ar: 'العربية', hi: 'हिन्दी', ur: 'اردو' };

export function LanguageSelector({ style, inverse = false }: { style?: StyleProp<ViewStyle>; inverse?: boolean }) {
  const { locale, copy, change, retry, busy, pending, localFailure } = useLanguage();
  const [open, setOpen] = useState(false);
  const failure = pending || localFailure;

  async function choose(option: Locale) {
    if (option === locale || await change(option)) setOpen(false);
  }
  const label = copy('Language');
  const heading = { ...styles.heading, fontFamily: localeFont(locale, 'bold') };

  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityHint={failure ? copy(pending ? 'Language selected. Account preference could not be saved.' : 'Language could not be saved on this device.') : names[locale]} accessibilityState={{ expanded: open, busy }}
      testID="language-selector" onPress={() => setOpen(true)}
      style={[styles.trigger, inverse && styles.inverse, style]}>
      <Icon name="globe" size={18} color={inverse ? colors.surface : colors.brand} />
      {failure && <View style={styles.indicator} />}
    </Pressable>
    <SelectionSheet visible={open} onClose={() => setOpen(false)}>
      <View style={{ gap: 8 }}>
        <View style={styles.row}>
          <Text accessibilityRole="header" style={heading}>{label}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={copy('Close')} onPress={() => setOpen(false)} style={styles.trigger}><Icon name="close" size={18} /></Pressable>
        </View>
        {locales.map(option => (
          <Pressable key={option} testID={`language-${option}`} accessibilityRole="radio"
            accessibilityLabel={names[option]} accessibilityState={{ checked: locale === option, disabled: busy }}
            disabled={busy} onPress={() => void choose(option)}
            style={[styles.row, styles.option, locale === option && styles.selected]}>
            <Text lang={Platform.OS === 'web' ? option : undefined} style={{ fontFamily: localeFont(option), writingDirection: directionFor(option), color: colors.ink, fontSize: 16, lineHeight: 30 }}>{names[option]}</Text>
            {locale === option && <Icon name="check" size={18} />}
          </Pressable>
        ))}
        {failure && <View style={styles.option}>
          <Text accessibilityRole="alert" style={{ color: colors.error, fontFamily: localeFont(locale), lineHeight: 27 }}>
            {copy(pending ? 'Language selected. Account preference could not be saved.' : 'Language could not be saved on this device.')}
          </Text>
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => void retry()} style={styles.retry}>
            <Text style={heading}>{copy('Retry')}</Text>
          </Pressable>
        </View>}
      </View>
    </SelectionSheet>
  </>;
}

const styles = StyleSheet.create({
  trigger: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  inverse: { backgroundColor: '#102F28B3' },
  indicator: { position: 'absolute', top: 8, end: 9, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.error },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { color: colors.brand, fontSize: 17, lineHeight: 30 },
  option: { minHeight: 48, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12, backgroundColor: colors.background },
  selected: { backgroundColor: colors.soft },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
