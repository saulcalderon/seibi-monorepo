import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { errorMessage } from '@/data/errors';
import { useCreateVehicle, useUpdateVehicle } from '@/data/vehicle/mutations';
import { useFirstRun, useStep } from '@/onboarding/state';
import { ContinueButton, FirstRunStep } from '@/onboarding/step';
import { Text } from '@/ui/text';
import { CarStage } from '@/vehicle/car-stage';
import { PaintPicker } from '@/vehicle/paint-picker';
import { EMPTY_SEGMENTS } from '@/vehicle/platform';

/**
 * «¿De qué color es?». With its name and its paint the car goes into the
 * garage, so its image and its schedule are on their way while the next
 * questions are answered. Coming back and changing it corrects the same car.
 */
export default function PaintStep() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { car, setCar, vehicle } = useFirstRun();
  const { advance } = useStep('paint');
  const create = useCreateVehicle();
  const update = useUpdateVehicle();
  const [error, setError] = useState<string | null>(null);

  const next = async () => {
    setError(null);
    const input = { ...car, plate: vehicle?.plate ?? null, engine: vehicle?.engine ?? null, trimLevel: vehicle?.trimLevel ?? null };
    try {
      if (vehicle) await update.mutateAsync({ vehicle, input });
      else await create.mutateAsync({ ...input, odometer: null });
      advance();
    } catch (cause) {
      setError(errorMessage(cause, t));
    }
  };

  return (
    <FirstRunStep
      step="paint"
      title={t('onboarding.paint.title')}
      paint={car.color}
      error={error}
      footer={<ContinueButton step="paint" disabled={car.color === null} loading={create.isPending || update.isPending} onPress={() => void next()} />}
    >
      <View style={styles.wide}>
        <CarStage testID="first-run-paint-stage" vehicle={vehicle ?? { ...car, bodyType: null, render: null }} segments={EMPTY_SEGMENTS} width={width} />
      </View>
      <PaintPicker testID="first-run-paint" value={car.color} onChange={(color) => setCar({ color })} />
      <Text step="subhead" tone="muted" align="center">
        {t('onboarding.paint.hint', { model: car.model })}
      </Text>
    </FirstRunStep>
  );
}

const styles = StyleSheet.create((theme) => ({
  wide: {
    marginHorizontal: -theme.space[5],
  },
}));
