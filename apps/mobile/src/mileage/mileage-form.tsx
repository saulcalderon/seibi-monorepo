import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { errorMessage } from '@/data/errors';
import type { VehicleView } from '@/data/garage/types';
import { useAddReading, useCorrectReading } from '@/data/mileage/mutations';
import { useActiveVehicle } from '@/data/preferences/store';
import { formatDay, formatDistance, measureLabel } from '@/lib/format';
import { SheetError, SheetMessage, WithGarage } from '@/reminders/sheet-parts';
import { Button } from '@/ui/button';
import { Keypad, NumberReadout, typed } from '@/ui/keypad';
import { SheetBody, SheetHeader } from '@/ui/sheet';
import { Text } from '@/ui/text';
import { confirm, notify } from '@/ui/toast';

import { MAX_DIGITS, suspiciousJump } from './mileage-logic';

/**
 * «Actualizar kilometraje» (`/update-mileage?vehicleId=`): today's odometer,
 * on a number pad, strictly above the last one. A jump too large to be a
 * drive is asked about first. With no `vehicleId` it is the active car.
 */
export function MileageSheet({ vehicleId }: { vehicleId?: string }) {
  return (
    <WithGarage testID="mileage">
      {({ vehicles }) => <UpdateMileage vehicles={vehicles} vehicleId={vehicleId} />}
    </WithGarage>
  );
}

function UpdateMileage({ vehicles, vehicleId }: { vehicles: VehicleView[]; vehicleId?: string }) {
  const { t } = useTranslation();
  const { active } = useActiveVehicle(vehicles);
  const add = useAddReading();
  const vehicle = vehicles.find((v) => v.id === vehicleId) ?? active;
  if (!vehicle) return <Gone />;
  const measure = measureLabel(vehicle.measure);
  return (
    <ReadingPad
      testID="mileage"
      title={t('mileage.title')}
      subtitle={
        vehicle.odometer == null
          ? t('mileage.first', { model: vehicle.model })
          : t(vehicles.length > 1 ? 'mileage.beforeOf' : 'mileage.before', { model: vehicle.model, reading: formatDistance(vehicle.odometer, vehicle.measure) })
      }
      placeholder={vehicle.odometer}
      unit={measure}
      note={vehicle.odometer == null ? t('mileage.hint') : t('mileage.corrections')}
      saving={add.isPending}
      onSave={async (reading) => {
        const jump = suspiciousJump(reading, vehicle.odometer);
        if (jump !== null) {
          const sure = await confirm({
            title: t('mileage.jump.title', { reading: formatDistance(reading, vehicle.measure) }),
            message: t('mileage.jump.body', { more: formatDistance(jump, vehicle.measure) }),
            confirmLabel: t('mileage.jump.confirm'),
            cancelLabel: t('mileage.jump.cancel'),
          });
          if (!sure) return false;
        }
        await add.mutateAsync({ vehicle, reading });
        notify.success(t('mileage.saved'));
        return true;
      }}
    />
  );
}

/** «Corregir lectura» (`/correct-reading?readingId=&vehicleId=`): a wrong number is fixed, never deleted, and keeps its day. */
export function CorrectReadingSheet({ vehicleId, readingId }: { vehicleId?: string; readingId?: string }) {
  const { t } = useTranslation();
  const correct = useCorrectReading();
  return (
    <WithGarage testID="correct">
      {({ vehicles }) => {
        const vehicle = vehicles.find((v) => v.id === vehicleId);
        const reading = vehicle?.readings.find((r) => r.id === readingId);
        if (!vehicle || !reading) return <Gone />;
        return (
          <ReadingPad
            testID="correct"
            title={t('vehicleDetail.correct.title')}
            subtitle={t('vehicleDetail.correct.was', { day: formatDay(reading.recordedOn, 'long'), reading: formatDistance(reading.reading, vehicle.measure) })}
            placeholder={reading.reading}
            unit={measureLabel(vehicle.measure)}
            note={t('vehicleDetail.correct.note')}
            saving={correct.isPending}
            onSave={async (next) => {
              await correct.mutateAsync({ readingId: reading.id, reading: next });
              notify.success(t('vehicleDetail.correct.saved'));
              return true;
            }}
          />
        );
      }}
    </WithGarage>
  );
}

function Gone() {
  const { t } = useTranslation();
  return (
    <SheetMessage testID="mileage-gone">
      <Text tone="muted">{t('reminders.detail.gone')}</Text>
    </SheetMessage>
  );
}

/** One odometer number: what is typed, the pad and «Guardar». `onSave` resolves to whether the sheet is done. */
function ReadingPad({
  title,
  subtitle,
  placeholder,
  unit,
  note,
  saving,
  onSave,
  testID,
}: {
  title: string;
  subtitle: string;
  placeholder: number | null;
  unit: string;
  note: string;
  saving: boolean;
  onSave: (reading: number) => Promise<boolean>;
  testID: string;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setError(null);
    try {
      if (await onSave(Number(value))) router.back();
    } catch (e) {
      setError(errorMessage(e, t));
    }
  };
  return (
    <SheetBody testID={`${testID}-sheet`}>
      <SheetHeader title={title} subtitle={subtitle} onClose={() => router.back()} testID={testID} />
      <NumberReadout testID={`${testID}-reading`} value={value} placeholder={placeholder} unit={unit} />
      {error ? <SheetError testID={`${testID}-error`} message={error} /> : null}
      <Keypad
        onKey={(key) => {
          setError(null);
          setValue((v) => typed(v, key, MAX_DIGITS));
        }}
      />
      <Button testID={`${testID}-save`} size="lg" block label={t('common.save')} disabled={value === ''} loading={saving} onPress={() => void save()} />
      <Text step="subhead" tone="muted" align="center">
        {note}
      </Text>
    </SheetBody>
  );
}
