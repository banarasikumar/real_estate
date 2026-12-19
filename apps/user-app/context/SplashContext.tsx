import { createContext, useContext } from 'react';

export interface SplashContextValue {
  isSplashVisible: boolean;
  isSplashExiting: boolean;
}

const DEFAULT_SPLASH_CONTEXT: SplashContextValue = {
  isSplashVisible: false,
  isSplashExiting: false,
};

export const SplashContext = createContext<SplashContextValue>(DEFAULT_SPLASH_CONTEXT);

export function useSplashState(): SplashContextValue {
  return useContext(SplashContext);
}
