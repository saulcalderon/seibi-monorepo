import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import type { DueStatus } from '@/reminders/due';

import { Icon, type IconName } from './icon';
import { useStroke } from './use-stroke';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * An icon inside a ring that fills as its day comes closer, in the status's
 * colour. «Sin dato» is a dashed, empty ring. The status is always written
 * beside it, so the ring itself says nothing to VoiceOver or TalkBack.
 */
export function StatusRing({ icon, status, fill, size = 'md' }: { icon: IconName; status: DueStatus; fill: number; size?: 'md' | 'lg' }) {
  const { theme } = useUnistyles();
  const side = theme.size.ring[size];
  const stroke = size === 'lg' ? theme.size.ring.stroke + 1.5 : theme.size.ring.stroke;
  const r = side / 2 - stroke / 2 - 0.5;
  const color = { overdue: theme.colors.overdue, soon: theme.colors.soon, ok: theme.colors.ok, personal: theme.colors.accent, unknown: theme.scene.track }[status];
  return (
    <View style={[styles.ring, { width: side, height: side }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={side} height={side} style={styles.line}>
        <Circle cx={side / 2} cy={side / 2} r={r} stroke={theme.scene.track} strokeWidth={stroke} strokeDasharray={status === 'unknown' ? '3 5' : undefined} fill="none" />
        {fill > 0 && status !== 'unknown' ? (
          <Fill side={side} r={r} stroke={stroke} color={color} share={fill} />
        ) : null}
      </Svg>
      <Icon name={icon} size={size === 'lg' ? 'lg' : 'md'} tone="ink" fixed />
    </View>
  );
}

function Fill({ side, r, stroke, color, share }: { side: number; r: number; stroke: number; color: string; share: number }) {
  const length = 2 * Math.PI * r;
  const drawn = useStroke(length, share);
  return (
    <AnimatedCircle
      animatedProps={drawn}
      cx={side / 2}
      cy={side / 2}
      r={r}
      stroke={color}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeDasharray={`${length} ${length}`}
      transform={`rotate(-90 ${side / 2} ${side / 2})`}
      fill="none"
    />
  );
}

const styles = StyleSheet.create(() => ({
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  line: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
}));
