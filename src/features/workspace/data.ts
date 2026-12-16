import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../auth/api';
import { readRewardStatement, searchCustomer } from './customer-api';
import { useLanguage } from '@/i18n/provider';

/** Read through the auth client; isolate stale responses when the route changes. */
const loadResource = <T,>(path: string): Promise<T> => {
  if (/^\/rewards\/\d+\/statement$/.test(path)) return readRewardStatement(api.authenticated, path) as Promise<T>;
  if (path.startsWith('/workspace/search?q=')) return searchCustomer(api.authenticated, new URLSearchParams(path.split('?')[1]).get('q') ?? '') as Promise<T>;
  return api.authenticated<T>(path);
};
function useRemote<T>(path: string | null, load: (path: string) => Promise<T>) {
  const { errorCopy } = useLanguage();
  const [state, setState] = useState<{ path: string | null; data?: T; error: unknown; loading: boolean }>({ path, error: '', loading: Boolean(path) });
  const epoch = useRef(0);
  const reload = useCallback(async () => {
    const current = ++epoch.current;
    setState(previous => ({ path, data: previous.path === path ? previous.data : undefined, error: '', loading: Boolean(path) }));
    if (!path) return;
    try {
      const value = await load(path);
      if (current === epoch.current) setState({ path, data: value, loading: false, error: '' });
    } catch (error) {
      if (current === epoch.current) setState(previous => ({ ...previous, path, loading: false, error }));
    }
  }, [path, load]);
  const cancel = useCallback(() => { epoch.current++; }, []);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) void reload(); });
    return () => { active = false; cancel(); };
  }, [reload, cancel]);
  const setData = useCallback((data: T) => setState({ path, data, error: '', loading: false }), [path]);
  return { data: state.path === path ? state.data : undefined, error: state.path === path && state.error ? errorCopy(state.error) : '', loading: Boolean(path) && (state.path !== path || state.loading), reload, setData };
}
export function useResource<T>(path: string | null) { return useRemote<T>(path, loadResource<T>); }

/** Fetch every page so filters and counts never silently omit later records. */
export async function collection<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const rows = await api.authenticated<T[]>(`${path}${path.includes('?') ? '&' : '?'}limit=100&page=${page}`);
    items.push(...rows);
    if (rows.length < 100) return items;
  }
}
export function useCollection<T>(path: string | null) { return useRemote<T[]>(path, collection<T>); }
export function useCommand() {
  const [busy, setBusy] = useState(false);
  const { copy, errorCopy } = useLanguage();
  const [error, setError] = useState<unknown>('');
  const lock = useRef(false);
  async function run<T>(job: () => Promise<T>, success?: (value: T) => void) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { const value = await job(); success?.(value); return value; }
    catch (e) { setError(e); }
    finally { lock.current = false; setBusy(false); }
  }
  return { busy, error: typeof error === 'string' ? copy(error) : error ? errorCopy(error) : '', setError, run };
}
export const command = <T,>(path: string, method: string, body?: unknown, key?: string) => api.authenticated<T>(path, { ...api.json(method, body), ...(key ? { headers: { 'Idempotency-Key': key } } : {}) });
export const requestKey = () => `mobile-${Date.now()}-${Math.random().toString(36).slice(2)}`;
