import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';
import { api } from '../features/auth/api';
import { useAuth } from '../features/auth/auth-context';
import { translate, translateError, type Values } from './messages';
import { createPreference, defaultLocale, directionFor, type Locale } from './preference';

const key = 'refferme.language.v1';
const storage = {
  read: async () => Platform.OS === 'web' ? globalThis.localStorage?.getItem(key) ?? null : SecureStore.getItemAsync(key),
  write: async (value: string) => {
    if (Platform.OS === 'web') globalThis.localStorage.setItem(key, value);
    else await SecureStore.setItemAsync(key, value);
  },
};

function usePreference() {
  const { session, restoring } = useAuth();
  const account = session?.profile ?? null;
  const [preference] = useState(() => createPreference(storage));
  const [locale, setLocale] = useState<Locale>(defaultLocale);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localFailure, setLocalFailure] = useState(false);
  const [pending, setPending] = useState(false);
  const saving = useRef(false);

  useEffect(() => {
    let active = true;
    void preference.restore().then(value => {
      if (active) { setLocale(value); setLoaded(true); }
    });
    return () => { active = false; };
  }, [preference]);

  useEffect(() => {
    if (!loaded || restoring) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const write = preference.adopt(account);
      setLocale(preference.locale());
      setPending(Boolean(preference.pending(account)));
      void write?.catch(() => { if (active) setLocalFailure(true); });
    });
    return () => { active = false; };
  }, [account, loaded, preference, restoring]);

  async function change(next: Locale) {
    if (!loaded || restoring || saving.current) return false;
    saving.current = true;
    setBusy(true);
    setLocale(next);
    try {
      let savedOnDevice = true;
      try { await preference.select(next, account); setLocalFailure(false); }
      catch { setLocalFailure(true); savedOnDevice = false; }
      if (account) await preference.sync(account, selected => api.saveLanguage(selected, account.id));
      return savedOnDevice;
    } catch {
      // A rejected account save leaves its pending value available for retry.
      if (!preference.pending(account)) setLocalFailure(true);
      return false;
    } finally {
      setPending(Boolean(preference.pending(api.current()?.profile ?? null)));
      saving.current = false;
      setBusy(false);
    }
  }

  const copy = useMemo(() => (source?: string | null, values?: Values) => translate(locale, source, values), [locale]);
  const errorCopy = useMemo(() => (error: unknown) => translateError(locale, error), [locale]);

  return {
    locale, loaded, direction: directionFor(locale), copy, errorCopy,
    change, retry: () => change(preference.pending(account) ?? locale),
    busy, pending, localFailure,
  };
}

const fallback = {
  locale: defaultLocale, loaded: true, direction: directionFor(defaultLocale),
  copy: (source?: string | null, values?: Values) => translate(defaultLocale, source, values),
  errorCopy: (error: unknown) => translateError(defaultLocale, error),
  change: async () => false, retry: async () => false, busy: false, pending: false, localFailure: false,
};
const LanguageContext = createContext<ReturnType<typeof usePreference>>(fallback);
export function LanguageProvider({ children }: PropsWithChildren) {
  return <LanguageContext.Provider value={usePreference()}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
export const useCopy = () => useLanguage().copy;
