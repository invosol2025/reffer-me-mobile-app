import { useCopy } from '@/i18n/provider';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import { countryOptions } from '../locations';
import { FieldLabel, Field, FieldError, SelectField } from './ui';
import { colors } from '../theme';
import { CountryFlag } from './country-flag';

const phoneCountries = new Set<string>(getCountries());
const choices = countryOptions.filter(country => phoneCountries.has(country.value))
  .map(country => ({ value: country.value, label: `${country.label} (+${getCountryCallingCode(country.value as CountryCode)})`, icon: <CountryFlag country={country.value} /> }));

export function PhoneField({ label, value, onChange, error, disabled = false, required = false }: {
  label: string; value: string; onChange: (value: string) => void; error?: string; disabled?: boolean; required?: boolean;
}) {
  const t = useCopy();
  const [focused, setFocused] = useState(false);
  const [selected, setSelected] = useState<CountryCode>('AE');
  const parsed = parsePhoneNumberFromString(value);
  const country = parsed?.country ?? selected;
  const prefix = '+' + getCountryCallingCode(country);
  const local = parsed?.country === country ? parsed.nationalNumber : value.startsWith(prefix) ? value.slice(prefix.length) : value;
  return <View style={{ gap: 8 }}>
    <FieldLabel label={label} required={required} />
    <View {...(Platform.OS === 'web' ? { dir: 'ltr' } : {})} testID="phone-input-group" style={[styles.group, Platform.OS !== 'web' && { direction: 'ltr' }, focused && { borderColor: colors.brand }, error && { borderColor: colors.error }]}>
      <View style={{ flexShrink: 0 }}><SelectField embedded label={label + ' ' + t('Country code').toLowerCase()} hideLabel displayValue={prefix} searchable value={country} options={choices} disabled={disabled} onChange={code => {
        setSelected(code as CountryCode);
        onChange(local ? '+' + getCountryCallingCode(code as CountryCode) + local.replace(/\D/g, '').replace(/^0+/, '') : '');
      }} /></View>
      <View style={styles.divider} />
      <View style={{ flex: 1 }}><Field required={required} embedded label={label} hideLabel placeholder={t("Enter phone number")} keyboardType="phone-pad" autoComplete="tel-national" editable={!disabled} value={local} accessibilityHint={error} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onChangeText={text => {
        if (!text.trim()) { onChange(''); return; }
        if (text.trim().startsWith('+')) { const next = parsePhoneNumberFromString(text); if (next?.country) setSelected(next.country); onChange(next?.number ?? text.replace(/[\s()-]/g, '')); }
        else onChange(prefix + text.replace(/\D/g, '').replace(/^0+/, ''));
      }} /></View>
    </View>
    <FieldError message={error} />
  </View>;
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', alignItems: 'center', height: 52, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface, overflow: 'hidden' },
  divider: { width: 1, height: 24, backgroundColor: colors.border },
});
