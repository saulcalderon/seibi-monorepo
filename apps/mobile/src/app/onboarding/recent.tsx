import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { errorMessage } from '@/data/errors';
import { useGarageMutation } from '@/data/garage/use-garage';
import type { VehicleView } from '@/data/garage/types';
import { rememberTasks } from '@/data/reminder/mutations';
import { isoDate } from '@/lib/format';
import { RECENT_WORK, recentChanges, type RecentWork } from '@/onboarding/flow';
import { useFirstRun, useStep } from '@/onboarding/state';
import { ContinueButton, FirstRunStep } from '@/onboarding/step';
import { rememberedTask } from '@/reminders/last-done-logic';
import { Chip } from '@/ui/chip';
import { Text } from '@/ui/text';
import { CarStage } from '@/vehicle/car-stage';

/** «¿Qué le hiciste en los últimos 6 meses?»: each answer lights its part of the platform, and its Reminder starts from there. */
export default function RecentStep() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { car, vehicle, recent, setRecent, savedRecent, setSavedRecent } = useFirstRun();
  const { advance } = useStep('recent');
  const [error, setError] = useState<string | null>(null);
  const save = useGarageMutation((saving: VehicleView) => {
    const { done, unknown } = recentChanges(savedRecent, recent);
    const today = isoDate();
    return rememberTasks(saving.id, [...done.map((task) => rememberedTask(task, 'recent', saving, today)), ...unknown.map((task) => rememberedTask(task, 'unknown', saving, today))]);
  });

  const toggle = (id: RecentWork) => setRecent(RECENT_WORK.map((work) => work.id).filter((other) => (other === id ? !recent.includes(other) : recent.includes(other))));
  const next = () => {
    if (!vehicle) return advance();
    setError(null);
    save.mutateAsync(vehicle).then(
      () => {
        setSavedRecent([...recent]);
        advance();
      },
      (cause: unknown) => setError(errorMessage(cause, t)),
    );
  };

  return (
    <FirstRunStep
      step="recent"
      title={t('onboarding.recent.title')}
      paint={car.color}
      error={error}
      footer={<ContinueButton step="recent" label={recent.length === 0 ? t('onboarding.recent.none') : undefined} loading={save.isPending} onPress={next} />}
    >
      <View style={styles.wide}>
        <CarStage testID="first-run-recent-stage" vehicle={vehicle} segments={RECENT_WORK.map((work) => (recent.includes(work.id) ? 'ok' : 'off'))} width={width} />
      </View>
      <View style={styles.chips}>
        {RECENT_WORK.map((work) => (
          <Chip key={work.id} testID={`first-run-recent-${work.id}`} icon={work.icon} label={t(`onboarding.recent.${work.id}`)} selected={recent.includes(work.id)} onPress={() => toggle(work.id)} />
        ))}
      </View>
      <Text step="subhead" tone="muted" align="center">
        {t('onboarding.recent.body')}
      </Text>
    </FirstRunStep>
  );
}

const styles = StyleSheet.create((theme) => ({
  wide: {
    marginHorizontal: -theme.space[5],
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: theme.space[2],
  },
}));
