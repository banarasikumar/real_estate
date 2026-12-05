import type { useRouter } from 'expo-router';
import type { Conversation } from '@repo/api';
import { primePropertyPreview } from '../services/propertyPreviewCache';
import { primeChatThread } from '../services/chatThreadCache';

export type UserTabRouteName =
  | 'index'
  | 'foryou'
  | 'saved'
  | 'messages'
  | 'profile'
  | 'enquiries';

/**
 * Synchronously pushes the property details route onto the root stack via `dispatchSync`
 * (bypassing Expo Router's 2-render async queue), falling back to `router.push` if unavailable.
 */
export function pushPropertyRouteSync(
  navigation: any,
  router: ReturnType<typeof useRouter>,
  id: string
): void {
  let stackNav: any = navigation;
  while (stackNav) {
    const routeNames = stackNav.getState?.()?.routeNames;
    if (Array.isArray(routeNames) && routeNames.includes('property/[id]')) {
      break;
    }
    stackNav = stackNav.getParent?.();
  }

  if (typeof stackNav?.dispatchSync === 'function') {
    stackNav.dispatchSync({
      type: 'PUSH',
      payload: {
        name: 'property/[id]',
        params: { id },
      },
    });
  } else if (typeof stackNav?.dispatch === 'function') {
    stackNav.dispatch({
      type: 'PUSH',
      payload: {
        name: 'property/[id]',
        params: { id },
      },
    });
  } else {
    router.push(`/property/${id}` as any);
  }
}

/**
 * Primes Frame-1 preview data and opens Property Details synchronously via `dispatchSync`.
 */
export function openPropertyInstant(
  navigation: any,
  router: ReturnType<typeof useRouter>,
  property: Record<string, any> | null | undefined
): void {
  if (!property?.id) return;
  primePropertyPreview(property);
  pushPropertyRouteSync(navigation, router, String(property.id));
}

/**
 * Synchronously pushes the full-screen chat thread route onto the root stack.
 */
export function pushChatRouteSync(
  navigation: any,
  router: ReturnType<typeof useRouter>,
  id: string
): void {
  let stackNav: any = navigation;
  while (stackNav) {
    const routeNames = stackNav.getState?.()?.routeNames;
    if (Array.isArray(routeNames) && routeNames.includes('chat/[id]')) {
      break;
    }
    stackNav = stackNav.getParent?.();
  }

  if (typeof stackNav?.dispatchSync === 'function') {
    stackNav.dispatchSync({
      type: 'PUSH',
      payload: {
        name: 'chat/[id]',
        params: { id },
      },
    });
  } else if (typeof stackNav?.dispatch === 'function') {
    stackNav.dispatch({
      type: 'PUSH',
      payload: {
        name: 'chat/[id]',
        params: { id },
      },
    });
  } else {
    router.push(`/chat/${id}` as any);
  }
}

/**
 * Primes Frame-1 thread data and pushes `app/chat/[id]` synchronously.
 */
export function openChatInstant(
  navigation: any,
  router: ReturnType<typeof useRouter>,
  thread: Conversation | null | undefined
): void {
  if (!thread?.id) return;
  primeChatThread(thread);
  pushChatRouteSync(navigation, router, String(thread.id));
}

/**
 * Synchronously pops the top stack screen via `dispatchSync` (bypassing Expo Router's
 * multi-render async queue), falling back to `router.back()`.
 */
export function popRouteSync(
  navigation: any,
  router: ReturnType<typeof useRouter>
): void {
  let stackNav: any = navigation;
  while (stackNav) {
    const routeNames = stackNav.getState?.()?.routeNames;
    if (
      Array.isArray(routeNames) &&
      (routeNames.includes('chat/[id]') || routeNames.includes('property/[id]'))
    ) {
      break;
    }
    stackNav = stackNav.getParent?.();
  }

  const stackIndex = stackNav?.getState?.()?.index ?? 0;
  if (typeof stackNav?.dispatchSync === 'function' && stackIndex > 0) {
    stackNav.dispatchSync({
      type: 'POP',
      payload: { count: 1 },
    });
  } else if (typeof stackNav?.dispatch === 'function' && stackIndex > 0) {
    stackNav.dispatch({
      type: 'POP',
      payload: { count: 1 },
    });
  } else if (typeof router.canGoBack === 'function' ? router.canGoBack() : true) {
    router.back();
  } else {
    router.navigate('/(tabs)/messages' as any);
  }
}

/**
 * Jumps synchronously to any keep-alive tab in `expo-router/ui` `TabSlot`.
 */
export function jumpToTabSync(
  navigation: any,
  router: ReturnType<typeof useRouter>,
  tabName: UserTabRouteName
): void {
  let tabNav: any = navigation;
  while (tabNav) {
    const routeNames = tabNav.getState?.()?.routeNames;
    if (Array.isArray(routeNames) && routeNames.includes(tabName)) {
      break;
    }
    tabNav = tabNav.getParent?.();
  }

  const action = {
    type: 'JUMP_TO' as const,
    payload: { name: tabName },
  };

  if (typeof tabNav?.dispatchSync === 'function') {
    tabNav.dispatchSync(action);
  } else if (typeof tabNav?.dispatch === 'function') {
    tabNav.dispatch(action);
  } else {
    router.navigate((tabName === 'index' ? '/(tabs)' : `/(tabs)/${tabName}`) as any);
  }
}
