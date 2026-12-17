import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import Svg, { Circle, Path } from 'react-native-svg';

import type { MileageRecord, VehicleView } from '@/data/garage/types';
import { formatDay, formatNumber, isoDate } from '@/lib/format';
import { paintColor, paintLabel } from '@/lib/paint';
import { Button } from '@/ui/button';
import { Card, RowDivider } from '@/ui/card';
import { Icon } from '@/ui/icon';
import { PressScale, usePressed } from '@/ui/press';
import { Text } from '@/ui/text';
import { useWithdrawWithConfirm } from '@/vehicle/use-withdraw';

import { latestReadings } from './detail-logic';

/** The readings listed under their line. */
const SHOWN = 5;

/** Ficha: the car's facts, each one a way to change it, its odometer readings, and «Retirar auto». */
export function FichaTab({ vehicle }: { vehicle: VehicleView }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const withdraw = useWithdrawWithConfirm();
  const edit = () => router.push(`/vehicle/${vehicle.id}/edit`);
  const usage = vehicle.usage ? `~${formatNumber(vehicle.usage.perDay * 7)} ${vehicle.measure}` : null;
  const retire = async () => {
    if (await withdraw.run(vehicle)) router.navigate('/fleet');
  };
  return (
    <>
      <View style={styles.grid}>
        <Fact testID="ficha-brand" label={t('ficha.brand')} value={vehicle.brand} onPress={edit} />
        <Fact testID="ficha-model" label={t('ficha.model')} value={vehicle.model} onPress={edit} />
        <Fact testID="ficha-year" label={t('ficha.year')} value={String(vehicle.year)} onPress={edit} />
        <Fact testID="ficha-plate" label={t('ficha.plate')} value={vehicle.plate} onPress={() => router.push(`/vehicle/${vehicle.id}/edit?field=plate`)} />
        <Fact testID="ficha-color" label={t('ficha.color')} value={vehicle.color ? paintLabel(vehicle.color, t) : null} onPress={edit}>
          {vehicle.color ? <View style={[styles.swatch, { backgroundColor: paintColor(vehicle.color, theme.art.paint) }]} /> : null}
        </Fact>
        <Fact testID="ficha-usage" label={t('ficha.usage')} value={usage} onPress={() => router.push({ pathname: '/weekly-usage', params: { vehicleId: vehicle.id } })} />
        {vehicle.engine ? <Fact testID="ficha-engine" label={t('ficha.engine')} value={vehicle.engine} onPress={edit} /> : null}
        {vehicle.trimLevel ? <Fact testID="ficha-trim" label={t('ficha.trim')} value={vehicle.trimLevel} onPress={edit} /> : null}
      </View>
      <Text step="subhead" tone="muted" style={styles.note}>
        {t(vehicle.usage?.source === 'readings' ? 'ficha.usageFromReadings' : vehicle.usage ? 'ficha.usageStated' : 'ficha.usageAsk')}
      </Text>
      {vehicle.readings.length > 0 ? <Readings vehicle={vehicle} /> : null}
      <Button testID="ficha-withdraw" variant="ghostDanger" size="lg" block label={t('ficha.withdraw')} loading={withdraw.isPending} onPress={() => void retire()} />
    </>
  );
}

function Fact({ label, value, onPress, children, testID }: { label: string; value: string | null; onPress: () => void; children?: ReactNode; testID: string }) {
  const { t } = useTranslation();
  const { pressed, pressHandlers } = usePressed();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${label}: ${value ?? t('ficha.none')}`} accessibilityHint={t('ficha.change')} onPress={onPress} style={styles.cell} {...pressHandlers}>
      <PressScale pressed={pressed}>
        <Card style={styles.fact}>
          <Text step="subhead" tone="muted">
            {label}
          </Text>
          <View style={styles.factValue}>
            <Text step="title3" family={value ? 'display' : undefined} tone={value ? 'ink' : 'accent'} style={styles.shrink}>
              {value ?? t('ficha.add')}
            </Text>
            {children}
          </View>
        </Card>
      </PressScale>
    </Pressable>
  );
}

function Readings({ vehicle }: { vehicle: VehicleView }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [all, setAll] = useState(false);
  const readings = latestReadings(vehicle.readings, all ? vehicle.readings.length : SHOWN);
  const today = isoDate();
  return (
    <Card style={styles.readings} testID="ficha-readings">
      <Text step="headline" weight={600} heading style={styles.readingsTitle}>
        {t('ficha.readings', { measure: vehicle.measure })}
      </Text>
      {vehicle.readings.length > 1 ? <ReadingsLine readings={latestReadings(vehicle.readings, 12)} /> : null}
      <View>
        {readings.map((reading, i) => {
          const day = reading.recordedOn === today ? t('ficha.today') : formatDay(reading.recordedOn);
          const value = formatNumber(reading.reading);
          return (
            <View key={reading.id}>
              {i > 0 ? <RowDivider /> : null}
              <Pressable
                testID={`reading-${i}`}
                accessibilityRole="button"
                accessibilityLabel={`${day}, ${value} ${vehicle.measure}`}
                accessibilityHint={t('vehicleDetail.correct.title')}
                onPress={() => router.push({ pathname: '/correct-reading', params: { readingId: reading.id, vehicleId: vehicle.id } })}
                style={styles.reading}
              >
                <Text tone="muted" style={styles.grow}>
                  {day}
                </Text>
                <Text weight={600} numeric>
                  {value}
                </Text>
                <Icon name="forward" size="xs" tone="subtle" />
              </Pressable>
            </View>
          );
        })}
      </View>
      {vehicle.readings.length > SHOWN ? (
        <Button testID="readings-all" variant="ghost" block label={t(all ? 'ficha.readingsLess' : 'ficha.readingsAll', { count: vehicle.readings.length })} onPress={() => setAll((a) => !a)} />
      ) : null}
    </Card>
  );
}

const LINE_HEIGHT = 84;
const LINE_PAD = 12;

/** The readings on a line by date, the latest one marked. The numbers are listed under it. */
function ReadingsLine({ readings }: { readings: readonly MileageRecord[] }) {
  const { theme } = useUnistyles();
  const [width, setWidth] = useState(0);
  const points = [...readings].reverse();
  const days = points.map((p) => Date.parse(p.recordedOn));
  const values = points.map((p) => p.reading);
  const span = (list: number[]) => Math.max(1, Math.max(...list) - Math.min(...list));
  const at = points.map((_, i) => ({
    // All on one day: side by side.
    x: LINE_PAD + (days.at(-1) === days[0] ? i / Math.max(1, points.length - 1) : (days[i] - days[0]) / span(days)) * (width - LINE_PAD * 2),
    y: LINE_HEIGHT - LINE_PAD - ((values[i] - Math.min(...values)) / span(values)) * (LINE_HEIGHT - LINE_PAD * 2),
  }));
  return (
    <View style={styles.line} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {width > 0 ? (
        <Svg width={width} height={LINE_HEIGHT} fill="none">
          <Path d={at.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join('')} stroke={theme.colors.ink} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {at.map((p, i) =>
            i === at.length - 1 ? (
              <Circle key={points[i].id} cx={p.x} cy={p.y} r={6.5} fill={theme.colors.accent} stroke={theme.colors.surface} strokeWidth={2} />
            ) : (
              <Circle key={points[i].id} cx={p.x} cy={p.y} r={5} fill={theme.colors.surface} stroke={theme.colors.ink} strokeWidth={2.5} />
            ),
          )}
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  grow: {
    flex: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2.5],
  },
  cell: {
    flexGrow: 1,
    flexBasis: rt.fontScale >= theme.largeTextScale ? '100%' : '45%',
  },
  fact: {
    borderRadius: theme.radius['3xl'],
    paddingHorizontal: theme.space[4],
    paddingVertical: theme.space[3],
  },
  factValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
  },
  swatch: {
    width: theme.space[5],
    height: theme.space[5],
    borderRadius: theme.radius.pill,
    borderWidth: theme.size.border.thin,
    borderColor: theme.art.paintRing,
  },
  note: {
    paddingHorizontal: theme.space[1.5],
  },
  readings: {
    paddingVertical: theme.space[4],
  },
  readingsTitle: {
    paddingHorizontal: theme.space[4.5],
  },
  line: {
    marginHorizontal: theme.space[2],
  },
  reading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space[4.5],
    paddingVertical: theme.space[2.5],
  },
}));
