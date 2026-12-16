import { LanguageSelector } from '../../../i18n/language-selector';
import { useCopy, useLanguage } from '../../../i18n/provider';
import { localeFont } from '../../../i18n/typography';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type PropsWithChildren, type ReactNode } from 'react';
import {
  ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
  type TextInputProps, type TextProps, type PressableProps,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AccountRole } from '../auth-context';
import { colors, fonts, screenLayout, compactFieldLayout } from '../theme';
import { Icon, type IconName } from './icon';
import { AuthBrandBackground } from './auth-brand-background';
import { BackButton } from './back-button';
import { SelectionSheet } from './selection-sheet';
import { SignupProgress, type SignupStep } from './signup-progress';

export function Copy({ tone = 'ink', weight = 'regular', style, ...props }: TextProps & {
  tone?: keyof typeof colors; weight?: keyof typeof fonts;
}) {
  const { direction, locale } = useLanguage();
  return <Text {...props} lang={Platform.OS === 'web' ? locale : undefined} accessibilityLanguage={locale}
    style={[styles.copy, { fontFamily: fonts[weight], color: colors[tone], writingDirection: direction, textAlign: direction === 'rtl' ? 'right' : undefined }, style,
      locale !== 'en' && { fontFamily: localeFont(locale, weight) }]} />;
}

export function RequiredMark() {
  return <Copy tone="error" weight="semibold" testID="required-field-marker"> *</Copy>;
}

export function RequiredLabel({ label, required = false }: { label: string; required?: boolean }) {
  const marked = required || /\*\s*$/.test(label);
  return <>{label.replace(/\s*\*+\s*$/, '')}{marked && <RequiredMark />}</>;
}

export function FieldLabel({ label, required = false }: { label: string; required?: boolean }) {
  return <Copy weight="semibold" style={styles.label}><RequiredLabel label={label} required={required} /></Copy>;
}

export function Brand({ inverse = false, compact = false }: { inverse?: boolean; compact?: boolean } = {}) {
  return <Image source={inverse ? require('../../../../assets/brand/reffer-me-light.svg') : require('../../../../assets/brand/reffer-me.svg')} style={[styles.logo, compact && styles.compactLogo]} contentFit="contain" accessibilityLabel="Reffer Me" />;
}

export function AuthBackground({ onReady }: { onReady?: () => void } = {}) {
  return <Image source={require('../../../../assets/brand/auth-background.svg')} style={StyleSheet.absoluteFill} contentFit="fill" pointerEvents="none" accessible={false} onLoad={onReady} onError={onReady} />;
}

type AuthLayout = 'sign-in' | 'sign-up' | 'business' | 'identity' | 'verification' | 'forgot' | 'reset';
const centeredHeight: Partial<Record<AuthLayout, number>> = { verification: 315, forgot: 304, reset: 396 };

/** Coordinates follow the 402 × 874 auth frames. The OS renders its own status bar. */
export function AuthScreen({ children, title, subtitle, layout = 'sign-up', back = true, onBack, backLabel = 'Back', footer, signupStep }: PropsWithChildren<{
  title?: string; subtitle?: string; layout?: AuthLayout; back?: boolean;
  onBack?: () => void; backLabel?: string; footer?: ReactNode;
  signupStep?: SignupStep;
}>) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const statusArea = Math.max(insets.top, 62);
  const signIn = layout === 'sign-in';
  const signUp = layout === 'sign-up';
  const signupFlow = Boolean(signupStep) || signUp || layout === 'business' || layout === 'identity';
  const headerHeight = statusArea + (signupFlow ? 70 : 90);
  const goBack = onBack ?? (() => router.canGoBack() ? router.back() : router.replace('/'));
  const baseHeight = signupStep ? undefined : centeredHeight[layout];
  const contentTop = baseHeight
    ? Math.max(8, (height - baseHeight) / 2 - headerHeight)
    : signIn ? 0 : 8;

  return <View style={styles.screen}>
    <StatusBar style="dark" />
    <AuthBrandBackground />
    <View style={styles.shell}>
      <View style={{ height: headerHeight, paddingTop: statusArea + 12, paddingHorizontal: screenLayout.horizontalPadding }}>{back ? <View style={styles.signInHeader}><BackAction iconOnly label={backLabel} onPress={goBack} /><View pointerEvents="none" style={styles.signInBrand}><Brand compact /></View></View> : <Brand />}<LanguageSelector style={{ position: 'absolute', end: screenLayout.horizontalPadding, top: statusArea + 12 }} /></View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView style={styles.flex} contentContainerStyle={[{ paddingTop: contentTop, paddingHorizontal: screenLayout.horizontalPadding, paddingBottom: Math.max(insets.bottom, signIn ? 112 : 32) }, signIn && styles.signInContent]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          {signupStep && <SignupProgress step={signupStep} />}
          {title && <View style={[styles.heading, styles.signInHeading]}>
            <Copy accessibilityRole="header" weight="bold" style={[styles.title, signIn && styles.signInTitle]}>{title}</Copy>
            {subtitle && <Copy tone="muted" weight="medium" style={signIn ? styles.signInSubtitle : styles.subtitle}>{subtitle}</Copy>}
          </View>}
          <View style={{ gap: signIn ? 18 : 20 }}>{children}</View>
          {footer && <View style={styles.footer}>{footer}</View>}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  </View>;
}

export function BackAction({ label = 'Back', onPress, iconOnly = false }: { label?: string; onPress: () => void; iconOnly?: boolean }) {
  const t = useCopy();
  if (iconOnly) return <BackButton label={label === 'Back' ? t("Go back") : label} onPress={onPress} />;
  return <Pressable accessibilityRole="button" accessibilityLabel={label === 'Back' ? t("Go back") : label} onPress={onPress} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
    <Image source={require('../../../../assets/brand/auth-back.svg')} style={{ width: 18, height: 18 }} accessible={false} />
    <Copy weight="bold">{t(label)}</Copy>
  </Pressable>;
}

export function FormFields({ children, gap = 12 }: PropsWithChildren<{ gap?: number }>) {
  return <View style={{ gap }}>{children}</View>;
}

export function Button({ label, onPress, variant = 'primary', disabled = false, loading = false, icon, testID, compact = false, accessibilityLabel, smallLabel = false, utility = false, row = false }: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'brand' | 'danger';
  disabled?: boolean; loading?: boolean; icon?: IconName; testID?: string; compact?: boolean; accessibilityLabel?: string; smallLabel?: boolean; utility?: boolean; row?: boolean;
}) {
  const dark = variant === 'brand';
  const inactive = disabled && !loading;
  const foreground = inactive ? colors.disabledButtonText : variant === 'danger' ? colors.error : dark ? colors.surface : colors.ink;
  const pressedColor = variant === 'danger' ? colors.errorSurface : dark ? '#214B3E' : variant === 'secondary' ? '#DBE9DF' : '#C9E35E';
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled: disabled || loading, busy: loading }} aria-disabled={disabled || loading} aria-busy={loading} disabled={disabled || loading} onPress={onPress} style={({ pressed }) => [styles.button, variant === 'secondary' && styles.secondaryButton, dark && styles.brandButton, variant === 'danger' && styles.dangerButton, compact && { minHeight: 50, height: undefined, paddingVertical: 10 }, utility && { minHeight: 44, paddingVertical: 7 }, row && { paddingHorizontal: 10, gap: 4, flexGrow: 1 }, pressed && !disabled && !loading && { backgroundColor: pressedColor }, inactive && { backgroundColor: colors.disabledButton, borderColor: colors.border }]}>
    {loading ? <ActivityIndicator color={foreground} /> : <>
      <Copy weight="bold" style={[styles.buttonLabel, { color: foreground, flexShrink: 1, textAlign: 'center' }, (smallLabel || utility || row) && { fontSize: row ? 13 : utility ? 14 : 13, lineHeight: 18 }]}>{label}</Copy>
      {icon && <Icon name={icon} size={row ? 16 : 20} color={foreground} />}
    </>}
  </Pressable>;
}

export function TextAction({ children, onPress, disabled = false, label, underline = false, tone = 'ink' }: PropsWithChildren<{
  onPress: () => void; disabled?: boolean; label?: string; underline?: boolean; tone?: keyof typeof colors;
}>) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} aria-disabled={disabled} disabled={disabled} onPress={onPress} hitSlop={{ top: 12, bottom: 12, left: 4, right: 4 }} style={({ pressed }) => [styles.textAction, pressed && styles.pressed]}>
    <Copy weight="bold" tone={disabled ? 'muted' : tone} style={underline && { textDecorationLine: 'underline' }}>{children}</Copy>
  </Pressable>;
}

export function Field({ label, error, hint, password = false, hideLabel = false, embedded = false, required = false, compact = false, ltr = false, style, ...props }: TextInputProps & {
  label: string; error?: string; hint?: string; password?: boolean; hideLabel?: boolean; embedded?: boolean; required?: boolean; compact?: boolean; ltr?: boolean;
}) {
  const { direction, locale, copy } = useLanguage();
  const inputDirection = ltr || password || ['email-address', 'phone-pad', 'numeric', 'number-pad', 'decimal-pad', 'url'].some(type => type === props.keyboardType) ? 'ltr' : direction;
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return <View style={[styles.field, compact && { gap: compactFieldLayout.labelGap }]}>
    {!hideLabel && <FieldLabel label={label} required={required} />}
    <View style={[styles.inputWrap, compact && styles.compactFieldWrap, compact && props.multiline && { height: undefined, minHeight: 88 }, embedded && styles.embeddedInput, focused && styles.focused, error && styles.invalid]}>
      <TextInput {...(Platform.OS === 'web' ? { dir: inputDirection } : {})} aria-required={required || undefined} accessibilityLabel={label} accessibilityHint={copy(error ?? hint)} placeholderTextColor={password ? colors.fieldInk : colors.placeholder} selectionColor={colors.ink} autoCapitalize="none" autoCorrect={false} {...props} secureTextEntry={password && !visible} onFocus={event => { setFocused(true); props.onFocus?.(event); }} onBlur={event => { setFocused(false); props.onBlur?.(event); }} style={[styles.input, compact && styles.compactFieldInput, compact && props.multiline && { minHeight: 88, height: undefined, textAlignVertical: 'top' }, password && { paddingEnd: 12 }, style, { ...(Platform.OS !== 'web' ? { direction: inputDirection } : {}), writingDirection: inputDirection, textAlign: inputDirection === 'rtl' ? 'right' : 'left', ...(locale === 'en' ? {} : { fontFamily: localeFont(locale) }) }]} />
      {password && <Pressable accessibilityRole="button" accessibilityLabel={locale === 'en' ? (visible ? 'Hide ' : 'Show ') + label.toLowerCase() : copy(visible ? 'Hide password' : 'Show password')} onPress={() => setVisible(!visible)} style={styles.eye}>
        {visible ? <Icon name="eye-off" size={20} color={colors.placeholder} strokeWidth={1.4} /> : <Image source={require('../../../../assets/brand/auth-eye.svg')} style={{ width: 44, height: 44 }} accessible={false} />}
      </Pressable>}
    </View>
    {error ? <FieldError message={error} /> : hint ? <Copy tone="muted" style={styles.hint}>{hint}</Copy> : null}
  </View>;
}

export function FieldError({ message }: { message?: string }) {
  const t = useCopy();
  return message ? <Copy accessibilityRole="alert" tone="error" style={styles.hint}>{t(message)}</Copy> : null;
}

export function AccountSwitch({ value, onChange }: { value: AccountRole; onChange: (value: AccountRole) => void }) {
  const t = useCopy();
  return <View style={styles.roleSwitch} accessibilityRole="tablist" accessibilityLabel={t("Account type")}>
    {(['customer', 'freelancer'] as const).map(role => <Pressable key={role} accessibilityRole="tab" accessibilityState={{ selected: value === role }} aria-selected={value === role} onPress={() => onChange(role)} style={({ pressed }) => [styles.roleTab, value === role && styles.roleSelected, pressed && styles.pressed]}>
      <Copy weight="bold" style={{ color: value === role ? colors.surface : colors.ink }}>{role === 'customer' ? t("Customer") : t("Freelancer")}</Copy>
    </Pressable>)}
  </View>;
}

export function FieldButton({ compact = false, invalid = false, style, ...props }: PressableProps & { compact?: boolean; invalid?: boolean }) {
  return <Pressable {...props} style={state => [styles.inputWrap, compact && styles.compactFieldWrap, invalid && styles.invalid, typeof style === 'function' ? style(state) : style]} />;
}

export type SelectOption = { value: string; label: string; icon?: ReactNode };
export function SelectField({ label, value, options, onChange, error, placeholder = 'Select an option', valueTone = 'fieldInk', disabled = false, searchable = false, hideLabel = false, displayValue, embedded = false, showSelectedIcon = true, required = false, variant = 'field', presentation = 'sheet', compact = false }: {
  compact?: boolean; presentation?: 'sheet' | 'inline'; variant?: 'field' | 'filter'; disabled?: boolean; label: string; value: string; options: (string | SelectOption)[]; onChange: (value: string) => void; error?: string; placeholder?: string; valueTone?: 'fieldInk' | 'placeholder'; searchable?: boolean; hideLabel?: boolean; displayValue?: string; embedded?: boolean; showSelectedIcon?: boolean; required?: boolean;
}) {
  const t = useCopy();
  placeholder = t(placeholder);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const choices: SelectOption[] = options.map(option => typeof option === 'string' ? { value: option, label: option } : option);
  const selected = choices.find(option => option.value === value);
  const filtered = choices.filter(option => `${option.label} ${option.value}`.toLowerCase().includes(search.trim().toLowerCase()));
  return <View style={[styles.field, compact && { gap: compactFieldLayout.labelGap }]}>
    {!hideLabel && variant !== 'filter' && <FieldLabel label={label} required={required} />}
    <FieldButton compact invalid={Boolean(error)} accessibilityRole="button" accessibilityLabel={label + ': ' + (selected?.label || value || placeholder)} aria-required={required || undefined} disabled={disabled} accessibilityState={{ disabled, expanded: open }} aria-expanded={open} onPress={() => { setSearch(''); setOpen(presentation === 'inline' ? !open : true); }} style={[styles.select, compact && { paddingHorizontal: compactFieldLayout.paddingHorizontal }, variant === 'filter' && styles.filterSelect, variant === 'filter' && Boolean(value) && { borderColor: colors.brand }, embedded && styles.embeddedInput, embedded && { paddingLeft: 10, paddingRight: 6 }, error && styles.invalid]}>
      {showSelectedIcon && selected?.icon && <View style={{ marginRight: embedded ? 4 : 6 }}>{selected.icon}</View>}
      <Copy numberOfLines={1} style={{ ...(embedded ? { flexShrink: 1 } : { flex: 1 }), fontSize: variant === 'filter' ? 13 : 15, lineHeight: variant === 'filter' ? 20 : 22, color: variant === 'filter' ? colors.brand : value ? colors[valueTone] : colors.placeholder }}>{displayValue ?? selected?.label ?? (value || placeholder)}</Copy>
      <View testID="dropdown-chevron" style={{ marginLeft: embedded ? 4 : 8 }}><Icon name="chevron-down" size={variant === 'filter' ? 16 : 18} color={variant === 'filter' ? colors.brand : colors.placeholder} /></View>
    </FieldButton>
    <FieldError message={error} />
    {presentation === 'inline' && open && <View testID="inline-choices" accessibilityRole="radiogroup" accessibilityLabel={label + ' choices'} style={styles.inlineChoices}>
      {searchable && <View style={{ padding: 8 }}><Field label={t('Search choices')} hideLabel placeholder={t("Search")} value={search} onChangeText={setSearch} /></View>}
      <ScrollView testID="inline-options" nestedScrollEnabled keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} style={{ maxHeight: 180 }}>
        {!filtered.length && <Copy tone="muted" style={{ padding: 12, textAlign: 'center' }}>{t("No matches found.")}</Copy>}
        {filtered.map(item => <Pressable key={item.value} accessibilityRole="radio" accessibilityLabel={item.label} accessibilityState={{ checked: item.value === value }} aria-checked={item.value === value} disabled={disabled} onPress={() => { onChange(item.value); setOpen(false); }} style={styles.inlineOption}><Copy weight={item.value === value ? 'bold' : 'regular'} style={{ flex: 1 }}>{item.label}</Copy>{item.value === value && <Icon name="check" size={18} />}</Pressable>)}
      </ScrollView>
    </View>}
    <SelectionSheet visible={presentation === 'sheet' && open} searchable={searchable} onClose={() => setOpen(false)}>
          <View style={styles.sheetHeader}><Copy weight="bold" style={{ flex: 1, fontSize: 18, lineHeight: 26 }}>{label}</Copy><Pressable accessibilityRole="button" accessibilityLabel={t("Close choices")} onPress={() => setOpen(false)} style={styles.close}><Icon name="close" /></Pressable></View>
          {searchable && <Field label={t('Search choices')} hideLabel placeholder={t("Search")} value={search} onChangeText={setSearch} autoComplete="off" />}
          <FlatList testID="select-options" showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} data={filtered} keyExtractor={option => option.value} extraData={value} keyboardShouldPersistTaps="handled" initialNumToRender={12} style={{ flexGrow: 0, marginTop: searchable ? 8 : 0 }}
            ListEmptyComponent={<Copy tone="muted" style={{ paddingVertical: 20, textAlign: 'center' }}>{t("No matches found.")}</Copy>}
            renderItem={({ item }) => <Pressable accessibilityRole="radio" accessibilityState={{ checked: item.value === value }} aria-checked={item.value === value} disabled={disabled} onPress={() => { onChange(item.value); setOpen(false); }} style={styles.option}>
              {item.icon}
              <Copy weight={item.value === value ? 'semibold' : 'regular'} style={[styles.flex, { fontSize: 14, lineHeight: 20 }]}>{item.label}</Copy>{item.value === value && <Icon name="check" size={18} />}
            </Pressable>} />
    </SelectionSheet>
  </View>;
}

export function AuthSkeleton() {
  const t = useCopy();
  return <View style={styles.screen} accessibilityLabel={t("Preparing your screen")} accessibilityState={{ busy: true }} aria-busy>
    <SafeAreaView style={styles.skeletonWrap}>
      <View style={[styles.skeleton, { width: 189, height: 44, marginBottom: 72 }]} />
      <View style={[styles.skeleton, { width: '80%', height: 41 }]} />
      <View style={[styles.skeleton, { width: '95%', height: 19, marginBottom: 20 }]} />
      {[0, 1].map(i => <View key={i} style={{ gap: 8 }}><View style={[styles.skeleton, { width: 90, height: 20 }]} /><View style={[styles.skeleton, { height: 52 }]} /></View>)}
      <View style={[styles.skeleton, { height: 52, marginTop: 20 }]} />
    </SafeAreaView>
  </View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, screen: { flex: 1, backgroundColor: colors.background }, shell: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  copy: { fontSize: 14, lineHeight: 19, includeFontPadding: false }, logo: { width: 189, height: 44 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', height: 44, paddingRight: 12 },
  heading: { gap: 8, marginTop: 20, marginBottom: 20 }, title: { fontSize: 30, lineHeight: 41 }, subtitle: { fontSize: 14, lineHeight: 19 },
  signInHeader: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 12 }, signInBrand: { height: 44, justifyContent: 'center' }, compactLogo: { width: 158, height: 37 },
  signInContent: { flexGrow: 1, justifyContent: 'center', paddingTop: 32 }, signInHeading: { marginTop: 0, marginBottom: 20 }, signInTitle: { fontSize: 30, lineHeight: 41 }, signInSubtitle: { fontSize: 15, lineHeight: 20 }, footer: { marginTop: 22 },
  button: { minHeight: 52, paddingHorizontal: 16, borderRadius: 14, backgroundColor: colors.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  buttonLabel: { fontSize: 16, lineHeight: 22 }, secondaryButton: { backgroundColor: colors.soft }, brandButton: { backgroundColor: colors.dark }, dangerButton: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.error }, pressed: { opacity: 0.75 },
  textAction: { alignSelf: 'flex-start' }, field: { gap: 8 }, label: { fontSize: 14, lineHeight: 20, color: colors.fieldInk },
  inputWrap: { flexDirection: 'row', alignItems: 'center', minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: colors.fieldBorder, backgroundColor: colors.surface },
  embeddedInput: { height: 50, borderWidth: 0, borderRadius: 0, backgroundColor: 'transparent' },
  input: { flex: 1, minWidth: 0, minHeight: 50, paddingHorizontal: 16, paddingVertical: 13, color: colors.fieldInk, fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, includeFontPadding: false, borderRadius: 12, ...Platform.select({ web: { outlineWidth: 0 } as object }) },
  focused: { borderColor: colors.brand }, invalid: { borderColor: colors.error }, eye: { width: 44, height: 44, marginRight: 4, alignItems: 'center', justifyContent: 'center' }, hint: { fontSize: 12, lineHeight: 18 },
  roleSwitch: { height: 52, padding: 5, backgroundColor: colors.soft, borderRadius: 16, flexDirection: 'row', gap: 2 }, roleTab: { flex: 1, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, roleSelected: { backgroundColor: colors.dark },
  compactFieldWrap: { minHeight: compactFieldLayout.height, borderRadius: compactFieldLayout.radius, borderColor: compactFieldLayout.borderColor },
  compactFieldInput: { minHeight: compactFieldLayout.height - 2, paddingHorizontal: compactFieldLayout.paddingHorizontal, paddingVertical: 11, fontSize: compactFieldLayout.fontSize, lineHeight: compactFieldLayout.lineHeight, borderRadius: compactFieldLayout.radius },
  inlineChoices: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.surface },
  inlineOption: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  filterSelect: { height: 44, paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.surface },
  select: { paddingHorizontal: 16, overflow: 'hidden' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }, close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, option: { flexDirection: 'row', alignItems: 'center', minHeight: 48, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12 },
  skeletonWrap: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center', padding: 30, paddingHorizontal: screenLayout.horizontalPadding, paddingTop: 83, gap: 16 }, skeleton: { backgroundColor: colors.soft, borderRadius: 12 },
});
