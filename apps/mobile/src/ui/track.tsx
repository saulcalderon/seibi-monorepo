import { View } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { StyleSheet } from 'react-native-unistyles';

import { motion } from '@/theme/tokens';

/**
 * A thin bar filled to `value` (0 to 1). What it says is written beside it,
 * so it is hidden from VoiceOver and TalkBack. A new value slides there.
 */
export function Track({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const width: `${number}%` = `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`;
  return (
    <View style={styles.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.fill, { width }, !reduced && GLIDE]} />
    </View>
  );
}

const GLIDE = {
  transitionProperty: 'width',
  transitionDuration: motion.progress.duration,
  transitionTimingFunction: cubicBezier(...motion.curve.smooth),
} as const;

const styles = StyleSheet.create((theme) => ({
  track: {
    height: theme.size.track,
    overflow: 'hidden',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.scene.track,
  },
  fill: {
    height: theme.size.track,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.inverse,
  },
}));
