import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { useGarage } from '@/data/garage/use-garage';
import { useProfile } from '@/data/profile/queries';
import { useFirstRun, useStep } from '@/onboarding/state';
import { ContinueButton, FirstRunStep } from '@/onboarding/step';
import { dueItems, needsAttention, ringItems } from '@/reminders/due';
import { DueRow, useTaskLabel } from '@/reminders/due-row';
import { Card } from '@/ui/card';
import { Text } from '@/ui/text';
import { carOnItsWay } from '@/vehicle/car-image';
import { CarStage } from '@/vehicle/car-stage';
import { EMPTY_SEGMENTS } from '@/vehicle/platform';

/** «Tu Yaris está listo»: the car on its platform with everything it has coming up, and the first Reminder. */
export default function ReadyStep() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { car, vehicle } = useFirstRun();
  const { advance } = useStep('ready');
  const { tasks } = useGarage();
  const label = useTaskLabel(tasks, useProfile().data?.knowledgeLevel);
  const items = vehicle ? dueItems(vehicle) : [];
  const ring = ringItems(items);
  const attention = needsAttention(items).length;
  const unknown = items.filter((item) => item.status === 'unknown').length;
  const first = items.find((item) => item.status !== 'unknown');
  const line = attention > 0 ? t('onboarding.ready.attention', { count: attention }) : unknown > 0 ? t('onboarding.ready.unknown', { count: unknown }) : t('onboarding.ready.fine');

  return (
    <FirstRunStep step="ready" title={t('onboarding.ready.title', { model: car.model })} paint={car.color} footer={<ContinueButton step="ready" label={t('onboarding.ready.next')} onPress={() => advance()} />}>
      <View style={styles.wide}>
        <CarStage testID="first-run-ready-stage" vehicle={vehicle} segments={ring.length > 0 ? ring.map((item) => item.status) : EMPTY_SEGMENTS} width={width} />
      </View>
      {vehicle && carOnItsWay(vehicle) ? (
        <Text step="subhead" tone="muted" align="center">
          {t('onboarding.ready.drawing')}
        </Text>
      ) : null}
      {vehicle && first ? (
        <Card style={styles.card}>
          <DueRow testID="first-run-first-due" item={first} measure={vehicle.measure} label={label} onPress={() => advance()} />
        </Card>
      ) : null}
      <Text step="subhead" tone="muted" align="center" testID="first-run-ready-line">
        {line}
      </Text>
    </FirstRunStep>
  );
}

const styles = StyleSheet.create((theme) => ({
  wide: {
    marginHorizontal: -theme.space[5],
  },
  card: {
    overflow: 'hidden',
  },
}));
