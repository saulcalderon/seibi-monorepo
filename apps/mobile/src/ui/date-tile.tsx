import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { dayToDate, formatMonthShort, formatWeekday } from '@/lib/format';

import { Text } from './text';

/** A day as a small calendar page. `top` is its weekday («Sáb», for days close by) or its month («ene»). Hidden from VoiceOver: the day is written beside it. */
export function DateTile({ day, top = 'weekday' }: { day: string; top?: 'weekday' | 'month' }) {
  return (
    <View style={styles.tile} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.top}>
        <Text step="footnote" weight={600} tone="onAccent" maxFontSizeMultiplier={1}>
          {top === 'weekday' ? formatWeekday(day, 'short') : formatMonthShort(day)}
        </Text>
      </View>
      <Text step="title2" family="display" numeric maxFontSizeMultiplier={1} style={styles.day}>
        {dayToDate(day).getDate()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  tile: {
    width: theme.size.tile.lg,
    alignItems: 'center',
    overflow: 'hidden',
    borderRadius: theme.radius.xl,
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface,
    boxShadow: theme.shadow.card,
  },
  top: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: theme.space[0.5],
    backgroundColor: theme.colors.accentStrong,
  },
  day: {
    paddingVertical: theme.space[1],
  },
}));
