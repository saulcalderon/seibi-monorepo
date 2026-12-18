import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { errorMessage } from '@/data/errors';
import type { VehicleView } from '@/data/garage/types';
import { useSaveWeeklyDistance } from '@/data/vehicle/mutations';
import { formatNumber, measureLabel } from '@/lib/format';
import { SheetError, SheetMessage, WithGarage } from '@/reminders/sheet-parts';
import { Button } from '@/ui/button';
import { Keypad, NumberReadout, typed } from '@/ui/keypad';
import { SheetBody, SheetHeader } from '@/ui/sheet';
import { Text } from '@/ui/text';
import { notify } from '@/ui/toast';

/** «Uso estimado» (`/weekly-usage?vehicleId=`): what the person drives a week, when the estimate is off. Once set it wins over the readings, until they hand it back. */
export function WeeklyUsageSheet({ vehicleId }: { vehicleId?: string }) {
  const { t } = useTranslation();
  return (
    <WithGarage testID="usage">
      {({ vehicles }) => {
        const vehicle = vehicles.find((v) => v.id === vehicleId);
        return vehicle ? (
          <WeeklyUsage vehicle={vehicle} />
        ) : (
          <SheetMessage testID="usage-gone">
            <Text tone="muted">{t('reminders.detail.gone')}</Text>
          </SheetMessage>
        );
      }}
    </WithGarage>
  );
}

function WeeklyUsage({ vehicle }: { vehicle: VehicleView }) {
  const { t } = useTranslation();
  const router = useRouter();
  const save = useSaveWeeklyDistance();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const perWeek = vehicle.usage ? Math.round(vehicle.usage.perDay * 7) : null;
  const unit = measureLabel(vehicle.measure);
  const run = async (next: number | null) => {
    setError(null);
    try {
      await save.mutateAsync({ vehicleId: vehicle.id, perWeek: next, fixed: true });
      notify.success(t('usage.saved'));
      router.back();
    } catch (e) {
      setError(errorMessage(e, t));
    }
  };
  const subtitle =
    perWeek === null
      ? t('usage.none')
      : t(vehicle.usage?.source === 'readings' ? 'usage.fromReadings' : 'usage.stated', { distance: formatNumber(perWeek), unit });
  return (
    <SheetBody testID="usage-sheet">
      <SheetHeader title={t('usage.title')} subtitle={subtitle} onClose={() => router.back()} testID="usage" />
      <NumberReadout testID="usage-value" value={value} placeholder={perWeek} unit={t('usage.unit', { unit })} />
      {error ? <SheetError testID="usage-error" message={error} /> : null}
      <Keypad onKey={(key) => setValue((v) => typed(v, key, 4))} />
      <Button testID="usage-save" size="lg" block label={t('common.save')} disabled={value === '' || Number(value) === 0} loading={save.isPending} onPress={() => void run(Number(value))} />
      {vehicle.weeklyDistanceFixed ? (
        <Button testID="usage-auto" variant="ghost" size="lg" block label={t('usage.auto')} disabled={save.isPending} onPress={() => void run(null)} />
      ) : null}
    </SheetBody>
  );
}
