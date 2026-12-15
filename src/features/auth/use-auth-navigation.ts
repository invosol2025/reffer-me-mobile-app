import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useRef } from 'react';

/** Accept one navigation per focus, including taps queued before a rerender. */
export function useAuthNavigation() {
  const leaving = useRef(false);
  useFocusEffect(useCallback(() => { leaving.current = false; }, []));

  return useCallback((href: Href, beforeNavigate?: () => void) => {
    if (leaving.current) return;
    leaving.current = true;
    try {
      beforeNavigate?.();
      router.navigate(href);
    } catch (error) {
      leaving.current = false;
      throw error;
    }
  }, []);
}
