import { useEffect, useRef, useState } from 'react';
import { errorMessage } from './api-client';

export function useAuthAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  async function run<T>(action: () => Promise<T>, success?: (value: T) => void) {
    if (running.current) return;
    running.current = true; setBusy(true); setError('');
    try { const value = await action(); if (mounted.current) success?.(value); }
    catch (cause) { if (mounted.current) setError(errorMessage(cause)); }
    finally { running.current = false; if (mounted.current) setBusy(false); }
  }
  return { busy, error, run };
}
