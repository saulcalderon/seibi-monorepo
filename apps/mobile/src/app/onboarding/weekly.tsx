import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { errorMessage } from '@/data/errors';
import { useSaveWeeklyDistance } from '@/data/vehicle/mutations';
import { formatNumber, measureLabel } from '@/lib/format';
import { useFirstRun, useStep } from '@/onboarding/state';
import { ContinueButton, FirstRunStep } from '@/onboarding/step';
import { Chip } from '@/ui/chip';
import { PressScale, usePressed } from '@/ui/press';
import { Text } from '@/ui/text';
import { WEEKLY_OPTIONS, weeklyDistance, weeklyLimit, weeklyOption, type WeeklyOption } from '@/vehicle/weekly';

type Answer = WeeklyOption | 'unknown';

/** «¿Cuánto manejas por semana?»: until there are readings, this is how Seibi knows when things are due. */
export default function WeeklyStep() {
  const { t } = useTranslation();
  const { car, vehicle } = useFirstRun();
  const { advance } = useStep('weekly');
  const save = useSaveWeeklyDistance();
  const [answer, setAnswer] = useState<Answer | null>(() => (vehicle?.weeklyDistance == null ? null : weeklyOption(vehicle.weeklyDistance, car.measure)));
  const [error, setError] = useState<string | null>(null);

  const label = (option: (typeof WEEKLY_OPTIONS)[number]) => {
    const unit = measureLabel(car.measure);
    const [from, to] = [option.from, option.to].map((km) => (km === null ? null : formatNumber(weeklyLimit(km, car.measure))));
    if (from === null) return t('onboarding.weekly.less', { to, unit });
    if (to === null) return t('onboarding.weekly.more', { from, unit });
    return t('onboarding.weekly.between', { from, to, unit });
  };
  const next = () => {
    if (!vehicle || answer === null) return advance();
    setError(null);
    save
      .mutateAsync({ vehicleId: vehicle.id, perWeek: answer === 'unknown' ? null : weeklyDistance(answer, car.measure), fixed: false })
      .then(() => advance(), (cause: unknown) => setError(errorMessage(cause, t)));
  };

  return (
    <FirstRunStep
      step="weekly"
      title={t('onboarding.weekly.title')}
      body={t('onboarding.weekly.body')}
      paint={car.color}
      error={error}
      footer={<ContinueButton step="weekly" disabled={answer === null} loading={save.isPending} onPress={next} />}
    >
      <View accessibilityRole="radiogroup" accessibilityLabel={t('onboarding.weekly.title')} style={styles.group}>
        <View style={styles.bars}>
          {WEEKLY_OPTIONS.map((option) => (
            <Bar key={option.id} id={option.id} label={label(option)} selected={answer === option.id} onPress={() => setAnswer(option.id)} />
          ))}
        </View>
        <View style={styles.unknown}>
          <Chip radio testID="first-run-weekly-unknown" label={t('onboarding.weekly.unknown')} selected={answer === 'unknown'} onPress={() => setAnswer('unknown')} />
        </View>
      </View>
    </FirstRunStep>
  );
}

function Bar({ id, label, selected, onPress }: { id: WeeklyOption; label: string; selected: boolean; onPress: () => void }) {
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ selected, height: id });
  return (
    <Pressable testID={`first-run-weekly-${id}`} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={label} onPress={onPress} style={styles.slot} {...pressHandlers}>
      <PressScale pressed={pressed}>
        <View style={styles.bar}>
          <Text step="subhead" weight={600} align="center" tone={selected ? 'onInverse' : 'muted'} maxFontSizeMultiplier={1.3}>
            {label}
          </Text>
        </View>
      </PressScale>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  group: {
    gap: theme.space[6],
    paddingTop: theme.space[4],
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: theme.space[2.5],
  },
  slot: {
    flex: 1,
  },
  bar: {
    justifyContent: 'flex-end',
    paddingHorizontal: theme.space[1],
    paddingBottom: theme.space[4],
    borderRadius: theme.radius['3xl'],
    borderCurve: 'continuous',
    boxShadow: theme.shadow.card,
    variants: {
      height: {
        low: { minHeight: theme.size.weeklyBars.low },
        medium: { minHeight: theme.size.weeklyBars.medium },
        high: { minHeight: theme.size.weeklyBars.high },
        top: { minHeight: theme.size.weeklyBars.top },
      },
      selected: {
        true: { backgroundColor: theme.colors.inverse },
        false: { backgroundColor: theme.colors.surface },
      },
    },
  },
  unknown: {
    alignItems: 'center',
  },
}));
