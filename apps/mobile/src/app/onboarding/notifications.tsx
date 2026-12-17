import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { useFinishFirstRun } from '@/data/profile/queries';
import { formatDistance } from '@/lib/format';
import { useFirstRun, useStep } from '@/onboarding/state';
import { FirstRunStep } from '@/onboarding/step';
import { usePushSwitch } from '@/push/hooks';
import { dueItems, ringItems } from '@/reminders/due';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { Text } from '@/ui/text';
import { CarStage } from '@/vehicle/car-stage';
import { EMPTY_SEGMENTS } from '@/vehicle/platform';

/**
 * «Avísame a tiempo»: the last step. Whatever the phone answers, the
 * questions end here and the root layout opens Inicio once `onboarded_at` is
 * saved; a save that fails says so and can be tried again.
 */
export default function NotificationsStep() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { car, vehicle, country } = useFirstRun();
  useStep('notifications');
  const push = usePushSwitch();
  const finish = useFinishFirstRun();
  const [choice, setChoice] = useState<'on' | 'later' | null>(null);
  const distance = formatDistance(country === 'US' ? 300 : 500, country === 'US' ? 'mi' : 'km');
  const busy = push.busy || finish.isPending || finish.isSuccess;

  const end = async (next: 'on' | 'later') => {
    setChoice(next);
    if (next === 'on') await push.enable();
    finish.mutate();
  };

  return (
    <FirstRunStep
      step="notifications"
      title={t('onboarding.notifications.title')}
      body={t('onboarding.notifications.body', { distance })}
      paint={car.color}
      error={finish.isError ? t('onboarding.failed') : null}
      footer={
        <>
          <Button testID="first-run-notifications-on" block size="lg" label={t('onboarding.notifications.on')} loading={busy && choice === 'on'} disabled={busy && choice !== 'on'} onPress={() => void end('on')} />
          <Button testID="first-run-notifications-later" block size="lg" variant="ghost" label={t('onboarding.notifications.later')} loading={busy && choice === 'later'} disabled={busy && choice !== 'later'} onPress={() => void end('later')} />
        </>
      }
    >
      <Card style={styles.card} accessible accessibilityLabel={t('onboarding.notifications.example', { model: car.model || t('onboarding.notifications.yourCar'), distance })}>
        <View style={styles.app}>
          <Text step="title3" family="display" tone="onAccent" maxFontSizeMultiplier={1}>
            {t('onboarding.initial')}
          </Text>
        </View>
        <View style={styles.words}>
          <View style={styles.top}>
            <Text weight={600}>{t('brand.name')}</Text>
            <Text step="subhead" tone="muted">
              {t('onboarding.notifications.now')}
            </Text>
          </View>
          <Text>{t('onboarding.notifications.example', { model: car.model || t('onboarding.notifications.yourCar'), distance })}</Text>
        </View>
      </Card>
      <View style={styles.wide}>
        <CarStage vehicle={vehicle} segments={vehicle ? ringItems(dueItems(vehicle)).map((item) => item.status) : EMPTY_SEGMENTS} width={width} share={0.76} />
      </View>
    </FirstRunStep>
  );
}

const styles = StyleSheet.create((theme) => ({
  wide: {
    marginHorizontal: -theme.space[5],
    paddingTop: theme.space[4],
  },
  card: {
    flexDirection: 'row',
    gap: theme.space[3],
    padding: theme.space[3.5],
    boxShadow: theme.shadow.float,
  },
  app: {
    width: theme.size.target,
    height: theme.size.target,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.md,
    borderCurve: 'continuous',
    backgroundColor: theme.colors.accentStrong,
  },
  words: {
    flex: 1,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: theme.space[2],
  },
}));
