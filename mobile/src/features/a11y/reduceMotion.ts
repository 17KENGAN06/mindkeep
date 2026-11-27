import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * The phone's "Reduce Motion" setting (iOS Accessibility → Motion, Android "Remove animations").
 * When it is on, things that slide, scale or spring appear in place instead; plain fades stay,
 * as Apple's guidance allows.
 */
let reduceMotion = false;
const listeners = new Set<(value: boolean) => void>();

function set(value: boolean) {
  if (value === reduceMotion) return;
  reduceMotion = value;
  listeners.forEach((listener) => listener(value));
}

void AccessibilityInfo.isReduceMotionEnabled()
  .then(set)
  .catch(() => undefined);
AccessibilityInfo.addEventListener('reduceMotionChanged', set);

/** Current value, for code outside React render (e.g. before a LayoutAnimation). */
export function isReduceMotion(): boolean {
  return reduceMotion;
}

/** Re-renders when the setting changes. */
export function useReduceMotion(): boolean {
  const [value, setValue] = useState(reduceMotion);
  useEffect(() => {
    setValue(reduceMotion);
    listeners.add(setValue);
    return () => {
      listeners.delete(setValue);
    };
  }, []);
  return value;
}
