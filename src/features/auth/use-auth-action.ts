import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/i18n/provider';

export function useAuthAction() {
  const [busy, setBusy] = useState(false);
  const { errorCopy } = useLanguage();
  const [error, setError] = useState<Error | null>(null);
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  async function run<T>(action: () => Promise<T>, success?: (value: T) => void) {
    if (running.current) return;
    running.current = true; setBusy(true); setError(null);
    try { const value = await action(); if (mounted.current) success?.(value); }
    catch (cause) { if (mounted.current) setError(cause instanceof Error ? cause : new Error('Something went wrong. Please try again.')); }
    finally { running.current = false; if (mounted.current) setBusy(false); }
  }
  return { busy, error: error ? errorCopy(error) : '', run };
}
