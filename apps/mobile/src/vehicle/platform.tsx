import { useId } from 'react';
import Animated, { useAnimatedProps, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useUnistyles } from 'react-native-unistyles';
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import type { DueStatus } from '@/reminders/due';

import { PLATFORM, segmentPath } from './platform-logic';

/** A segment's status; `off` has nothing to say (an empty place, a car without data). */
export type SegmentStatus = DueStatus | 'off';

/** Six quiet segments: a platform with no car data yet. */
export const EMPTY_SEGMENTS: readonly SegmentStatus[] = ['off', 'off', 'off', 'off', 'off', 'off'];

export function useSegmentColor() {
  const { theme } = useUnistyles();
  return (status: SegmentStatus) =>
    ({
      overdue: theme.colors.overdue,
      soon: theme.colors.soon,
      ok: theme.colors.ok,
      personal: theme.colors.accent,
      unknown: theme.scene.segUnknown,
      off: theme.scene.segOff,
    })[status];
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** One segment of the rim. It follows `turn` on the UI thread, so it keeps up with the finger. */
function Segment({ index, count, color, turn }: { index: number; count: number; color: string; turn: SharedValue<number> }) {
  const props = useAnimatedProps(() => ({ d: segmentPath(index, count, turn.value) }));
  return <AnimatedPath animatedProps={props} d={segmentPath(index, count, 0)} stroke={color} strokeWidth={6} strokeLinecap="round" fill="none" />;
}

/**
 * The platform the car stands on, `width` points wide. Its rim has one
 * segment per thing the car has coming up, in the status's colour. It is
 * drawing: what it says is always written beside it, so VoiceOver and
 * TalkBack skip it.
 */
export function Platform({ width, segments, turn }: { width: number; segments: readonly SegmentStatus[]; turn?: SharedValue<number> }) {
  const { theme } = useUnistyles();
  const color = useSegmentColor();
  const still = useSharedValue(0);
  const id = `platform-${useId().replace(/:/g, '')}`;
  const { scene } = theme;
  const rgb = ([r, g, b]: readonly [number, number, number, number]) => `rgb(${r}, ${g}, ${b})`;
  return (
    <Svg
      width={width}
      height={(width * PLATFORM.height) / PLATFORM.width}
      viewBox={`0 0 ${PLATFORM.width} ${PLATFORM.height}`}
      fill="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <LinearGradient id={`${id}-top`} x1="195" y1="6" x2="195" y2="86" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={scene.top[0]} />
          <Stop offset="1" stopColor={scene.top[1]} />
        </LinearGradient>
        <LinearGradient id={`${id}-side`} x1="8" y1="50" x2="382" y2="50" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={scene.side[0]} />
          <Stop offset="0.35" stopColor={scene.side[1]} />
          <Stop offset="0.62" stopColor={scene.side[2]} />
          <Stop offset="1" stopColor={scene.side[3]} />
        </LinearGradient>
        <RadialGradient id={`${id}-floor`} cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0.55" stopColor={rgb(scene.floor)} stopOpacity={scene.floor[3]} />
          <Stop offset="1" stopColor={rgb(scene.floor)} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx="195" cy="80" rx="190" ry="22" fill={`url(#${id}-floor)`} />
      <Path d="M9 43v10c0 22.6 83.3 41 186 41s186-18.4 186-41V43z" fill={`url(#${id}-side)`} />
      <Ellipse cx="195" cy="43" rx="186" ry="41" fill={`url(#${id}-top)`} />
      <Ellipse cx="195" cy="43" rx="185.5" ry="40.5" stroke={scene.rim} strokeWidth="1" />
      {segments.map((status, i) => (
        <Segment key={`${segments.length}-${i}`} index={i} count={segments.length} color={color(status)} turn={turn ?? still} />
      ))}
    </Svg>
  );
}
