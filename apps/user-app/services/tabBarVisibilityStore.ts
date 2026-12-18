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

// Defaults to true because Explore launches in PEEK mode ("Loading...") so there is no frame-1 hairline flash
let exploreTabBarBorderHidden = true;
const borderListeners = new Set<() => void>();

function emitBorder(): void {
  borderListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

function subscribeBorder(listener: () => void): () => void {
  borderListeners.add(listener);
  return () => {
    borderListeners.delete(listener);
  };
}

function getBorderSnapshot(): boolean {
  return exploreTabBarBorderHidden;
}

/**
 * Controls whether the bottom tab bar's top hairline is hidden on Explore
 * (hidden in PEEK/MINI_PEEK for a seamless merge; visible in DUAL/FULL/list mode).
 */
export function setExploreTabBarBorderHidden(hidden: boolean): void {
  if (exploreTabBarBorderHidden === hidden) return;
  exploreTabBarBorderHidden = hidden;
  emitBorder();
}

export function useIsExploreTabBarBorderHidden(): boolean {
  const sub = useCallback(subscribeBorder, []);
  return useSyncExternalStore(sub, getBorderSnapshot, getBorderSnapshot);
}
