import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Text } from '@/ui/text';

import type { PriceBar } from './assistant-logic';

/** The Shop's and the dealership's prices as two stretches of one scale. */
export function PriceRanges({ bars }: { bars: readonly PriceBar[] }) {
  const { t } = useTranslation();
  return (
    <View style={styles.bars}>
      {bars.map((bar) => (
        <Range key={bar.id} bar={bar} label={t(`estimates.result.${bar.id}`)} />
      ))}
    </View>
  );
}

function Range({ bar, label }: { bar: PriceBar; label: string }) {
  styles.useVariants({ place: bar.id });
  return (
    <View style={styles.bar} accessible accessibilityLabel={`${label}: ${bar.range}`} testID={`estimate-${bar.id}`}>
      <View style={styles.line}>
        <Text step="subhead" weight={500} style={styles.grow}>
          {label}
        </Text>
        <Text weight={600} numeric>
          {bar.range}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.stretch, { left: `${bar.from * 100}%`, width: `${bar.length * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  bars: {
    gap: theme.space[3],
  },
  bar: {
    gap: theme.space[1.5],
  },
  line: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.space[3],
  },
  grow: {
    flex: 1,
  },
  track: {
    height: theme.size.priceTrack,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.scene.track,
  },
  stretch: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: theme.radius.pill,
    variants: {
      place: {
        independent: { backgroundColor: theme.colors.inverse },
        dealership: { backgroundColor: theme.colors.subtle },
      },
    },
  },
}));
