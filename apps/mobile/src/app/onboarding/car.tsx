import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { useFirstRun, useStep } from '@/onboarding/state';
import { ContinueButton, FirstRunStep } from '@/onboarding/step';
import { Button } from '@/ui/button';
import { Text } from '@/ui/text';
import { CarNameFields } from '@/vehicle/car-name-fields';
import { CarStage } from '@/vehicle/car-stage';
import { EMPTY_SEGMENTS } from '@/vehicle/platform';
import { YearRuler } from '@/vehicle/year-ruler';

/** «¿Qué carro tienes?»: make, model and year. «Lo agrego después» goes on without one. */
export default function CarStep() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { car, setCar, vehicle, setWithCar } = useFirstRun();
  const { advance } = useStep('car');
  const [asked, setAsked] = useState(false);
  const ready = car.brand !== '' && car.model !== '';

  const go = (withCar: boolean) => {
    setWithCar(withCar);
    advance(withCar);
  };
  const next = () => (ready ? go(true) : setAsked(true));

  return (
    <FirstRunStep
      step="car"
      title={t('onboarding.car.title')}
      paint={car.color}
      error={asked && !ready ? t(car.brand ? 'errors.model_required' : 'errors.brand_required') : null}
      footer={
        <>
          <ContinueButton step="car" onPress={next} />
          {/* Once a car is in the garage there is nothing to leave for later. */}
          {vehicle ? null : <Button testID="first-run-car-later" block size="lg" variant="ghost" label={t('onboarding.car.later')} onPress={() => go(false)} />}
        </>
      }
    >
      <View style={styles.wide}>
        <CarStage testID="first-run-car-stage" vehicle={ready ? (vehicle ?? { ...car, bodyType: null, render: null }) : null} segments={EMPTY_SEGMENTS} width={width} share={0.68} />
      </View>
      <CarNameFields
        testID="first-run-car"
        route="/onboarding/pick"
        value={car}
        onChange={setCar}
        invalid={asked ? { brand: !car.brand, model: !car.model } : undefined}
      />
      <View style={styles.wide}>
        <YearRuler testID="first-run-year" value={car.year} onChange={(year) => setCar({ year })} />
      </View>
      <Text step="subhead" tone="muted" align="center">
        {t('onboarding.car.hint')}
      </Text>
    </FirstRunStep>
  );
}

const styles = StyleSheet.create((theme) => ({
  wide: {
    marginHorizontal: -theme.space[5],
  },
}));
