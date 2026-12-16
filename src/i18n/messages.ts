import { IntlMessageFormat } from 'intl-messageformat';
import en from './generated/en.json';
import ar from './generated/ar.json';
import hi from './generated/hi.json';
import ur from './generated/ur.json';
import sourceIndex from './generated/source-index.json';
import mobileAr from './mobile/ar.json';
import mobileHi from './mobile/hi.json';
import mobileUr from './mobile/ur.json';
import errorCodes from './generated/error-codes.json';
import { defaultLocale, type Locale } from './preference';

type Catalog = { [key: string]: string | Catalog };
export type Values = Record<string, string | number | null | undefined>;
const mobileCopy: Record<Locale, Record<string, string>> = { en: {}, ar: mobileAr, hi: mobileHi, ur: mobileUr };
const catalogs: Record<Locale, Catalog> = { en, ar, hi, ur };
const index: Record<string, string> = sourceIndex;
const knownErrors: Record<string, string> = errorCodes;
const cache = new Map<string, IntlMessageFormat>();

export function normalizeSource(value: string) {
  return value.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

function lookup(locale: Locale, key: string) {
  let value: string | Catalog | undefined = catalogs[locale];
  for (const segment of key.split('.')) value = typeof value === 'object' ? value[segment] : undefined;
  return typeof value === 'string' ? value : undefined;
}

export function formatLocale(locale: Locale) {
  return `${locale === 'en' ? 'en-AE' : locale}-u-ca-gregory-nu-latn`;
}

function format(locale: Locale, key: string, message: string, values?: Values) {
  const id = locale + ':' + key;
  try {
    let formatter = cache.get(id);
    if (!formatter) {
      formatter = new IntlMessageFormat(message, formatLocale(locale), undefined, { ignoreTag: true });
      cache.set(id, formatter);
    }
    const argumentsForMessage = values && Object.fromEntries(Object.entries(values).map(([name, value]) => [name, value ?? '']));
    return String(formatter.format(argumentsForMessage));
  } catch {
    return undefined;
  }
}

/** Call only at authored copy sites. Values are interpolated without translation. */
export function translate(locale: Locale, source?: string | null, values?: Values): string {
  if (!source) return '';
  const fallback = source.replace(/&amp;/g, '&').replace(/&nbsp;/g, '\u00a0');
  if (locale === defaultLocale) return (values && format(locale, source, fallback, values)) || fallback;

  const trimmed = fallback.trim();
  const marked = /\s*\*+$/.exec(trimmed);
  const unmarked = marked ? trimmed.slice(0, marked.index) : trimmed;
  const exact = index[normalizeSource(trimmed)];
  const sourceKey = exact || index[normalizeSource(unmarked)];
  const mobile = mobileCopy[locale];
  const mobileKey = Object.hasOwn(mobile, trimmed) ? trimmed : Object.hasOwn(mobile, unmarked) ? unmarked : undefined;
  const key = sourceKey || (!mobileKey ? index[normalizeSource(unmarked.replace(/[.!?]$/, ''))] : undefined);
  const translation = key ? lookup(locale, key) : mobileKey ? mobile[mobileKey] : undefined;
  const formatted = translation && format(locale, key || 'mobile:' + mobileKey, translation, values);
  if (!formatted) return (values && format(defaultLocale, source, fallback, values)) || fallback;
  const marker = marked && trimmed !== mobileKey && !exact ? marked[0] : '';
  return (fallback.match(/^\s*/)?.[0] ?? '') + formatted + marker + (fallback.match(/\s*$/)?.[0] ?? '');
}

const standardErrors: Record<string, string> = {
  INVALID_CREDENTIALS: 'Invalid credentials or account unavailable',
  UNAUTHORIZED: 'Your session has expired. Please sign in again.',
  FORBIDDEN: 'You do not have permission to do this.',
  NOT_FOUND: 'The requested item could not be found.',
  VALIDATION_ERROR: 'Please check the form details and try again.',
  INVALID_INPUT: 'Please check the form details and try again.',
  TOO_MANY_REQUESTS: 'Too many attempts. Please wait a moment and try again.',
  INVALID_RESET_OTP: 'The code is invalid or expired. Try again or request a new code.',
  DUPLICATE_RECORD: 'A record with these details already exists',
};

export function translateError(locale: Locale, error: unknown) {
  const message = error instanceof Error ? error.message : 'Something went wrong. Please try again.';
  if (locale === 'en') return message;
  const code = error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : '';
  const status = error instanceof Error && 'status' in error && typeof error.status === 'number' ? error.status : 0;
  const source = status >= 500 ? 'Something went wrong. Please try again shortly.'
    : knownErrors[code] ?? standardErrors[code] ?? message;
  return translate(locale, source);
}
