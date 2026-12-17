import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { errorMessage } from '@/data/errors';
import { useAddReading, useCorrectReading } from '@/data/mileage/mutations';
import { useUpdateVehicle } from '@/data/vehicle/mutations';
import { isoDate, measureLabel } from '@/lib/format';
import { useFirstRun, useStep } from '@/onboarding/state';
import { ContinueButton, FirstRunStep } from '@/onboarding/step';
import { Button } from '@/ui/button';
import { Segmented } from '@/ui/fields';
import { Keypad, NumberReadout, typed } from '@/ui/keypad';
import { Text } from '@/ui/text';

/** Seven digits: no odometer shows more. */
const DIGITS = 7;

/**
 * «¿Cuántos km marca hoy?»: today's Mileage reading, in the measure on the
 * dashboard (many cars here came from the U.S. and count miles). Not knowing
 * it is fine.
 */
export default function MileageStep() {
  const { t } = useTranslation();
  const { car, setCar, vehicle } = useFirstRun();
  const { advance } = useStep('mileage');
  const add = useAddReading();
  const correct = useCorrectReading();
  const update = useUpdateVehicle();
  const [value, setValue] = useState(() => (vehicle?.odometer == null ? '' : String(vehicle.odometer)));
  const [error, setError] = useState<string | null>(null);
  const busy = add.isPending || correct.isPending || update.isPending;

  const next = async () => {
    if (!vehicle) return advance();
    setError(null);
    try {
      if (car.measure !== vehicle.measure) {
        await update.mutateAsync({ vehicle, input: { ...car, plate: vehicle.plate, engine: vehicle.engine, trimLevel: vehicle.trimLevel } });
      }
      const reading = Number(value);
      // Coming back to this step corrects today's reading instead of adding another.
      const today = vehicle.readings.find((r) => r.recordedOn === isoDate());
      if (value !== '' && today) await correct.mutateAsync({ readingId: today.id, reading });
      else if (value !== '' && reading !== vehicle.odometer) await add.mutateAsync({ vehicle, reading });
      advance();
    } catch (cause) {
      setError(errorMessage(cause, t));
    }
  };

  return (
    <FirstRunStep
      step="mileage"
      title={t(car.measure === 'mi' ? 'onboarding.mileage.titleMiles' : 'onboarding.mileage.title')}
      paint={car.color}
      error={error}
      footer={
        <>
          {value === '' ? null : <ContinueButton step="mileage" loading={busy} onPress={() => void next()} />}
          {value === '' ? <Button testID="first-run-mileage-later" block size="lg" variant="secondary" loading={busy} label={t('onboarding.mileage.later')} onPress={() => void next()} /> : null}
        </>
      }
    >
      <NumberReadout testID="first-run-mileage-value" value={value} placeholder={0} unit={measureLabel(car.measure)} />
      <Keypad testID="first-run-keypad" onCard={false} onKey={(key) => setValue((v) => typed(v, key, DIGITS))} />
      <Segmented
        testID="first-run-measure"
        label={t('vehicleForm.measureSpoken')}
        value={car.measure}
        onChange={(measure) => setCar({ measure })}
        options={[
          { value: 'km', label: t('vehicleForm.km') },
          { value: 'mi', label: t('vehicleForm.mi') },
        ]}
      />
      <Text step="subhead" tone="muted" align="center">
        {t('onboarding.mileage.body')}
      </Text>
    </FirstRunStep>
  );
}
