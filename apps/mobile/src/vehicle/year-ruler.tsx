import { useEffect, useRef, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, useWindowDimensions, View, type AccessibilityActionEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Text } from '@/ui/text';

import { FIRST_YEAR, lastYear, rulerYear } from './year-ruler-logic';

/** Four short marks between one year and the next. */
const BETWEEN = [1, 2, 3, 4] as const;

/**
 * The car's year, on a ruler that slides under a mark: the year in large,
 * its neighbours at the sides (a tap goes to them). One adjustable control
 * for VoiceOver and TalkBack. It spans the screen, so its parent gives it no
 * side padding.
 */
export function YearRuler({ value, onChange, testID }: { value: number; onChange: (year: number) => void; testID?: string }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const step = theme.size.ruler.year;
  const last = lastYear();
  /** The year the ruler itself is on, so a change that came from it doesn't move it again. */
  const on = useRef(value);

  useEffect(() => {
    if (on.current === value) return;
    on.current = value;
    scroller.current?.scrollTo({ x: (value - FIRST_YEAR) * step, animated: !reduced });
  }, [value, step, reduced]);

  const go = (year: number) => {
    if (year >= FIRST_YEAR && year <= last) onChange(year);
  };
  const onAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') go(value + 1);
    if (event.nativeEvent.actionName === 'decrement') go(value - 1);
  };
  const years = Array.from({ length: last - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t('vehicleForm.year')}
      accessibilityValue={{ text: String(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAction}
      style={styles.ruler}
    >
      <View style={styles.years}>
        <Neighbour year={value - 1} shown={value > FIRST_YEAR} onPress={() => go(value - 1)} testID={testID ? `${testID}-before` : undefined} />
        <Text testID={testID ? `${testID}-value` : undefined} step="figure" family="display" numeric maxFontSizeMultiplier={1.2} numberOfLines={1}>
          {value}
        </Text>
        <Neighbour year={value + 1} shown={value < last} onPress={() => go(value + 1)} testID={testID ? `${testID}-after` : undefined} />
      </View>
      <View>
        <ScrollView
          ref={scroller}
          testID={testID ? `${testID}-scroll` : undefined}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={step}
          decelerationRate="fast"
          contentOffset={{ x: (value - FIRST_YEAR) * step, y: 0 }}
          contentContainerStyle={{ paddingHorizontal: width / 2 - step / 2 }}
          scrollEventThrottle={16}
          onScroll={(event) => {
            const year = rulerYear(event.nativeEvent.contentOffset.x, step, last);
            if (year === on.current) return;
            on.current = year;
            onChange(year);
          }}
        >
          {years.map((year) => (
            <View key={year} style={styles.year}>
              <View style={styles.mark} />
              {year < last ? BETWEEN.map((i) => <View key={i} style={[styles.short, { left: step / 2 + (step / 5) * i }]} />) : null}
            </View>
          ))}
        </ScrollView>
        <View pointerEvents="none" style={[styles.needle, { left: width / 2 - theme.size.ruler.needle / 2 }]} />
      </View>
    </View>
  );
}

function Neighbour({ year, shown, onPress, testID }: { year: number; shown: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} disabled={!shown} onPress={onPress} style={shown ? undefined : styles.hidden}>
      <Text step="odometer" family="display" numeric tone="subtle" maxFontSizeMultiplier={1.2} numberOfLines={1} style={styles.neighbour}>
        {year}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  ruler: {
    gap: theme.space[2],
    overflow: 'hidden',
  },
  // Wider than the screen on purpose: the neighbours run off its sides.
  years: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space[5],
  },
  neighbour: {
    opacity: theme.opacity.disabled,
  },
  hidden: {
    opacity: 0,
  },
  year: {
    width: theme.size.ruler.year,
    height: theme.size.ruler.height,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mark: {
    width: theme.size.border.focus,
    height: theme.space[8],
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.ink,
  },
  short: {
    position: 'absolute',
    width: theme.size.border.thin,
    height: theme.space[4],
    backgroundColor: theme.colors.subtle,
  },
  needle: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: theme.size.ruler.needle,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accent,
  },
}));
