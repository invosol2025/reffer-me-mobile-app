import { fonts } from '../features/auth/theme';
import { type Locale } from './preference';

const families = { ar: 'NotoSansArabic', hi: 'NotoSansDevanagari', ur: 'NotoSansArabic' } as const;

export function localeFont(locale: Locale, weight: keyof typeof fonts = 'regular') {
  return locale === 'en' ? fonts[weight] : families[locale] + (weight === 'bold' || weight === 'semibold' ? 'Bold' : 'Regular');
}
