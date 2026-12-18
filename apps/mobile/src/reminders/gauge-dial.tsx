import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Icon, type IconName } from '@/ui/icon';
import { Text } from '@/ui/text';
import { useStroke } from '@/ui/use-stroke';

import type { Gauge } from './detail-logic';

const SIDE = 252;
const STROKE = 15;
const R = (SIDE - STROKE) / 2;
/** Three quarters of a turn, open at the bottom. */
const SWEEP = 270;
const LENGTH = (2 * Math.PI * R * SWEEP) / 360;

const point = (degrees: number) => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return `${(SIDE / 2 + R * Math.cos(a)).toFixed(2)} ${(SIDE / 2 + R * Math.sin(a)).toFixed(2)}`;
};
const ARC = `M${point(-SWEEP / 2)}A${R} ${R} 0 1 1 ${point(SWEEP / 2)}`;

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** How much of the interval is gone, like a car's dial: ink up to its limit, red past it, and the distance or time in the middle. */
export function GaugeDial({ gauge, icon }: { gauge: Gauge; icon: IconName }) {
  const { theme } = useUnistyles();
  const over = gauge.over > 0;
  // «16,480 km» at the largest step would run into the arc.
  const step = gauge.value.length > 5 ? 'odometer' : 'figure';
  const spoken = [gauge.label, gauge.value, gauge.unit].join(' ');
  return (
    <View style={styles.dial} accessible accessibilityLabel={[spoken, gauge.from && `${gauge.from.caption}: ${gauge.from.value}`, gauge.to && `${gauge.to.caption}: ${gauge.to.value}`].filter(Boolean).join('. ')}>
      <Svg width={SIDE} height={SIDE} fill="none">
        <Path d={ARC} stroke={theme.scene.track} strokeWidth={STROKE} strokeLinecap="round" />
        {over ? <Sweep share={1} color={theme.colors.overdue} /> : null}
        <Sweep share={gauge.used} color={theme.colors.ink} />
      </Svg>
      <View style={styles.middle}>
        <Icon name={icon} size="xl" fixed />
        <Text weight={500} tone="muted" maxFontSizeMultiplier={1.4}>
          {gauge.label}
        </Text>
        <View style={styles.number}>
          <Text testID="reminder-gauge-value" step={step} family="display" numeric tone={over ? 'overdue' : 'ink'} maxFontSizeMultiplier={1.15}>
            {gauge.value}
          </Text>
          <Text step="title3" weight={500} tone={over ? 'overdue' : 'muted'} maxFontSizeMultiplier={1.15} style={styles.unit}>
            {gauge.unit}
          </Text>
        </View>
      </View>
      <View style={styles.ends}>
        <End end={gauge.from} />
        <End end={gauge.to} />
      </View>
    </View>
  );
}

function End({ end }: { end: Gauge['from'] }) {
  return (
    <View style={styles.end}>
      {end ? (
        <>
          <Text weight={600} numeric maxFontSizeMultiplier={1.3}>
            {end.value}
          </Text>
          <Text step="footnote" tone="muted" maxFontSizeMultiplier={1.3}>
            {end.caption}
          </Text>
        </>
      ) : null}
    </View>
  );
}

function Sweep({ share, color }: { share: number; color: string }) {
  const drawn = useStroke(LENGTH, share);
  return <AnimatedPath animatedProps={drawn} d={ARC} stroke={color} strokeWidth={STROKE} strokeLinecap="round" strokeDasharray={`${LENGTH} ${LENGTH}`} />;
}

const styles = StyleSheet.create((theme) => ({
  dial: {
    alignSelf: 'center',
    width: SIDE,
  },
  middle: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: SIDE,
    height: SIDE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: theme.space[1],
  },
  unit: {
    paddingBottom: theme.space[2.5],
  },
  // Under the two ends of the arc, which leaves the bottom open.
  ends: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -theme.space[8],
  },
  end: {
    alignItems: 'center',
    minWidth: theme.size.thumb.width,
  },
}));
