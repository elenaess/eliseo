import React from 'react';
import {AccessibilityInfo} from 'react-native';
export function useStill() {
  const [still, set] = React.useState(false);
  React.useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(set)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', set);
    return () => sub.remove();
  }, []);
  return still;
}
