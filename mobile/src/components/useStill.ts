import React from 'react';
import {AccessibilityInfo, AppState} from 'react-native';
import {useIsFocused} from '@react-navigation/native';

function sharedFlag(initial: boolean, start: (set: (v: boolean) => void) => () => void) {
  const listeners = new Set<() => void>();
  let value = initial,
    stop: (() => void) | undefined;
  function update(next: boolean) {
    if (next === value) return;
    value = next;
    listeners.forEach((fn) => fn());
  }
  function subscribe(listener: () => void) {
    listeners.add(listener);
    if (listeners.size === 1) stop = start(update);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) stop?.();
    };
  }
  const current = () => value;
  return () => React.useSyncExternalStore(subscribe, current, current);
}
export const useStill = sharedFlag(false, (set) => {
  let alive = true;
  const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (next) => {
    alive = false;
    set(next);
  });
  AccessibilityInfo.isReduceMotionEnabled()
    .then((next) => {
      if (alive) set(next);
    })
    .catch(() => {});
  return () => {
    alive = false;
    sub.remove();
  };
});
export const useForeground = sharedFlag(AppState.currentState !== 'background', (set) => {
  set(AppState.currentState !== 'background');
  const sub = AppState.addEventListener('change', (state) => set(state === 'active'));
  return () => sub.remove();
});
export function useLiveScreen() {
  const active = useForeground(),
    focused = useIsFocused();
  return active && focused;
}

// A short blur should not tear down and recreate the same query mid-transition.
export function usePageActivity(
  ref: React.RefObject<{active: (enabled: boolean) => void} | null>,
  live: boolean,
  scope: unknown
) {
  const foreground = useForeground();
  React.useEffect(() => {
    const source = ref.current;
    if (!source) return;
    if (!foreground) {
      source.active(false);
      return;
    }
    if (live) {
      source.active(true);
      return;
    }
    const timer = setTimeout(() => source.active(false), 2200);
    return () => clearTimeout(timer);
  }, [ref, foreground, live, scope]);
}

// Keep the first preloaded snapshot and short tab hops warm. Longer absences release
// subscriptions but leave the screen's data, text and scroll offsets in memory.
export function useWarmSubscription() {
  const live = useLiveScreen(),
    foreground = useForeground();
  const [retained, retain] = React.useState(true);
  React.useEffect(() => {
    if (live) {
      retain(true);
      return;
    }
    if (!foreground) {
      retain(false);
      return;
    }
    const timer = setTimeout(() => retain(false), 2200);
    return () => clearTimeout(timer);
  }, [live, foreground]);
  return foreground && (live || retained);
}
