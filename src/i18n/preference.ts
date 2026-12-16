export const locales = ['en', 'ar', 'hi', 'ur'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

export function isLocale(value: unknown): value is Locale {
  return locales.some(locale => locale === value);
}

export function directionFor(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'ar' || locale === 'ur' ? 'rtl' : 'ltr';
}

type Account = { id: number; preferredLocale?: Locale | null };
type Stored = { locale: Locale; retry: Record<number, Locale> };
type Storage = { read: () => Promise<string | null>; write: (value: string) => Promise<void> };

export function createPreference(storage: Storage) {
  let state: Stored = { locale: defaultLocale, retry: {} };
  let writes = Promise.resolve();

  function update(next: Stored) {
    state = next;
    writes = writes.catch(() => {}).then(() => storage.write(JSON.stringify(next)));
    return writes;
  }

  return {
    async restore() {
      try {
        const raw = await storage.read();
        const saved = JSON.parse(raw ?? 'null');
        if (isLocale(saved?.locale)) {
          const retry = Object.fromEntries(Object.entries(saved.retry ?? {})
            .filter(([id, value]) => /^\d+$/.test(id) && isLocale(value))) as Record<number, Locale>;
          state = { locale: saved.locale, retry };
        }
      } catch {
        // Invalid or unavailable storage falls back to English.
      }
      return state.locale;
    },
    locale: () => state.locale,
    pending: (account: Account | null) => account ? state.retry[account.id] : undefined,
    adopt(account: Account | null) {
      const next = account && (state.retry[account.id] ?? account.preferredLocale);
      if (isLocale(next) && next !== state.locale) return update({ ...state, locale: next });
    },
    select(locale: Locale, account: Account | null = null) {
      return update({ locale, retry: account ? { ...state.retry, [account.id]: locale } : state.retry });
    },
    async sync(account: Account, save: (locale: Locale) => Promise<unknown>) {
      const locale = state.retry[account.id];
      if (!locale) return;
      await save(locale);
      if (state.retry[account.id] !== locale) return;
      const retry = { ...state.retry };
      delete retry[account.id];
      return update({ ...state, retry });
    },
  };
}
