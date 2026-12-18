import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import Svg, { Circle, Path } from 'react-native-svg';

import type { VehicleView } from '@/data/garage/types';
import { useEstimateHistory } from '@/data/estimate/queries';
import { yearMoney } from '@/data/service/year';
import { formatUsd, isoDate } from '@/lib/format';
import { wash } from '@/theme/scene';
import { Card } from '@/ui/card';
import { Text } from '@/ui/text';

/**
 * This year's money for one car: what it saved against the dealership, when
 * Seibi can tell, and what was put into it. The line climbs with each
 * Service. Hidden until something has been paid this year.
 */
export function YearCard({ vehicle, testID }: { vehicle: VehicleView; testID?: string }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const estimates = useEstimateHistory();
  const money = yearMoney(vehicle, estimates.data ?? [], isoDate());
  if (money.invested === 0) return null;
  const saved = money.saved > 0;
  return (
    <Card testID={testID} style={[styles.card, saved && { backgroundImage: wash(theme.colors.surface, theme.colors.okSoft) }]}>
      <View
        accessible
        accessibilityLabel={
          saved
            ? t('home.year.spokenSaved', { saved: formatUsd(money.saved), invested: formatUsd(money.invested), model: vehicle.model })
            : t('home.year.spokenInvested', { invested: formatUsd(money.invested), model: vehicle.model })
        }
      >
        <Text step="subhead" weight={500} tone="muted">
          {t('home.year.title')}
        </Text>
        {saved ? (
          <>
            <Text step="largeTitle" family="display" tone="ok">
              {t('home.year.saved', { amount: formatUsd(money.saved) })}
            </Text>
            <Text step="subhead" tone="muted">
              {t('home.year.against')}
            </Text>
            <Text step="subhead" tone="muted" style={styles.invested}>
              {t('home.year.investedIn', { model: vehicle.model })} <Text step="subhead" weight={600}>{formatUsd(money.invested)}</Text>
            </Text>
          </>
        ) : (
          <>
            <Text step="largeTitle" family="display" numeric>
              {formatUsd(money.invested)}
            </Text>
            <Text step="subhead" tone="muted">
              {t('home.year.invested', { model: vehicle.model })}
            </Text>
          </>
        )}
      </View>
      <YearLine steps={money.steps} color={saved ? theme.colors.ok : theme.colors.ink} />
      <View style={styles.months} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Text step="footnote" tone="muted">
          {t('home.year.january')}
        </Text>
        <Text step="footnote" tone="muted">
          {t('home.year.december')}
        </Text>
      </View>
    </Card>
  );
}

const HEIGHT = 48;
const EDGE = 7;

/** A step up in each month something was paid, up to this month, on a line as long as the year. */
function YearLine({ steps, color }: { steps: readonly number[]; color: string }) {
  const { theme } = useUnistyles();
  const [width, setWidth] = useState(0);
  const month = (width - EDGE * 2) / 12;
  const y = (value: number) => HEIGHT - EDGE - value * (HEIGHT - EDGE * 2);
  let d = `M${EDGE} ${y(0)}`;
  steps.forEach((value, i) => {
    const before = i === 0 ? 0 : steps[i - 1];
    const start = EDGE + i * month;
    // The climb is a short slope in the middle of its month.
    if (value !== before) d += `H${start + month * 0.3}L${start + month * 0.7} ${y(value)}`;
    d += `H${start + month}`;
  });
  const end = { x: EDGE + steps.length * month, y: y(steps.at(-1) ?? 0) };
  return (
    <View style={styles.line} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {width > 0 ? (
        <Svg width={width} height={HEIGHT} fill="none">
          <Path d={d} stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={end.x} cy={end.y} r={5.5} fill={color} stroke={theme.colors.surface} strokeWidth={2.5} />
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  card: {
    paddingHorizontal: theme.space[5],
    paddingTop: theme.space[4.5],
    paddingBottom: theme.space[3],
    overflow: 'hidden',
  },
  invested: {
    paddingTop: theme.space[2.5],
  },
  line: {
    alignSelf: 'stretch',
    paddingTop: theme.space[1.5],
  },
  months: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
}));
