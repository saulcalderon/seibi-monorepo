import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { errorMessage } from '@/data/errors';
import type { VehicleView } from '@/data/garage/types';
import { useReminderState } from '@/data/reminder/mutations';
import { PressScale, usePressed } from '@/ui/press';
import { SheetBody, SheetHeader } from '@/ui/sheet';
import { Text } from '@/ui/text';
import { notify } from '@/ui/toast';

import { snoozeOptions, type SnoozeOption } from './detail-logic';
import { SheetError, WithGarage } from './sheet-parts';

/** «Posponer» (`/snooze?vehicleId=&tasks=`): a week, a month or 500 km. It comes back to the list by itself. */
export function SnoozeSheet({ vehicleId, taskCodes }: { vehicleId?: string; taskCodes: string[] }) {
  return (
    <WithGarage testID="snooze">
      {({ vehicles }) => {
        const vehicle = vehicles.find((v) => v.id === vehicleId);
        return vehicle ? <Options vehicle={vehicle} taskCodes={taskCodes} /> : null;
      }}
    </WithGarage>
  );
}

function Options({ vehicle, taskCodes }: { vehicle: VehicleView; taskCodes: string[] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const setState = useReminderState();
  const [chosen, setChosen] = useState<SnoozeOption['id'] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const choose = async (option: SnoozeOption) => {
    if (chosen) return;
    setChosen(option.id);
    setError(null);
    try {
      for (const taskCode of taskCodes) {
        const count = vehicle.states.find((s) => s.taskCode === taskCode)?.snoozeCount ?? 0;
        await setState.mutateAsync({ vehicleId: vehicle.id, taskCode, patch: { ...option.patch, snooze_count: count + 1 } });
      }
      notify.success(t('snooze.done'), t(option.id === 'distance' ? 'snooze.untilReading' : 'snooze.untilDay', { day: option.until, reading: option.until, measure: option.unit }));
      router.back();
    } catch (e) {
      setError(errorMessage(e, t));
      setChosen(null);
    }
  };
  return (
    <SheetBody testID="snooze-sheet">
      <SheetHeader title={t('snooze.title')} subtitle={t('snooze.body')} onClose={() => router.back()} testID="snooze" />
      {error ? <SheetError testID="snooze-error" message={error} /> : null}
      <View style={styles.row}>
        {snoozeOptions(vehicle, t).map((option) => (
          <Option key={option.id} option={option} busy={chosen === option.id} onPress={() => void choose(option)} />
        ))}
      </View>
    </SheetBody>
  );
}

function Option({ option, busy, onPress }: { option: SnoozeOption; busy: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const { pressed, pressHandlers } = usePressed();
  const back = t(option.id === 'distance' ? 'snooze.backAt' : 'snooze.backOn');
  return (
    <Pressable testID={`snooze-${option.id}`} accessibilityRole="button" accessibilityLabel={`${option.value} ${option.unit}. ${back} ${option.until}`} accessibilityState={{ busy }} onPress={onPress} style={styles.slot} {...pressHandlers}>
      <PressScale pressed={pressed}>
        <View style={styles.option}>
          {busy ? (
            <ActivityIndicator color={theme.colors.ink} style={styles.busy} />
          ) : (
            <Text step="display" family="display" numeric numberOfLines={1} adjustsFontSizeToFit>
              {option.value}
            </Text>
          )}
          <Text step="headline" weight={600}>
            {option.unit}
          </Text>
          <Text step="footnote" tone="muted" align="center" style={styles.until}>
            {`${back}\n${option.until}`}
          </Text>
        </View>
      </PressScale>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    gap: theme.space[2],
  },
  slot: {
    flex: 1,
  },
  option: {
    alignItems: 'center',
    paddingHorizontal: theme.space[2],
    paddingVertical: theme.space[4],
    borderRadius: theme.radius['3xl'],
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface3,
  },
  busy: {
    height: theme.type.display.lineHeight,
  },
  until: {
    paddingTop: theme.space[2],
  },
}));
