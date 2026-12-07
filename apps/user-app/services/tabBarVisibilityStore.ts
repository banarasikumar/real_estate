import { useCallback, useSyncExternalStore } from 'react';

let tabBarHidden = false;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): boolean {
  return tabBarHidden;
}

/**
 * Controls bottom tab bar visibility across tabs (e.g. hiding the docked
 * navigation bar during Zillow-style full-screen custom boundary drawing).
 */
export function setTabBarHidden(hidden: boolean): void {
  if (tabBarHidden === hidden) return;
  tabBarHidden = hidden;
  emit();
}

export function useIsTabBarHidden(): boolean {
  const sub = useCallback(subscribe, []);
  return useSyncExternalStore(sub, getSnapshot, getSnapshot);
}
