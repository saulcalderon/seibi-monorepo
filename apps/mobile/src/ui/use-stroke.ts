import { useEffect } from 'react';
import { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion } from '@/theme/tokens';

/**
 * A line that draws itself the first time it shows, and moves to a new
 * length after. `length` is the whole line's, `share` how much of it is
 * drawn (0 to 1). With Reduce Motion on it is simply there.
 */
export function useStroke(length: number, share: number) {
  const reduced = useReducedMotion();
  const to = length * (1 - Math.min(1, Math.max(0, share)));
  const offset = useSharedValue(reduced ? to : length);
  useEffect(() => {
    offset.value = reduced ? to : withTiming(to, { duration: motion.ring.fill, easing: Easing.bezier(...motion.curve.glide) });
  }, [offset, to, reduced]);
  return useAnimatedProps(() => ({ strokeDashoffset: offset.value }));
}
