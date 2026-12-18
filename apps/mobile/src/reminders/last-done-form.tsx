import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { errorMessage } from '@/data/errors';
import type { VehicleView } from '@/data/garage/types';
import { useGarageMutation } from '@/data/garage/use-garage';
import { useProfile } from '@/data/profile/queries';
import { rememberTasks } from '@/data/reminder/mutations';
import type { MaintenanceTask } from '@/data/task/catalog';
import { dayToDate, isoDate } from '@/lib/format';
import { Button } from '@/ui/button';
import { DateField } from '@/ui/controls';
import { MileageField } from '@/ui/fields';
import { FormLayout } from '@/ui/form';
import { SheetHeader } from '@/ui/sheet';
import { Text } from '@/ui/text';
import { notify } from '@/ui/toast';
import { useUnsavedGuard } from '@/ui/use-unsaved-guard';

import { useTaskLabel } from './due-row';
import { SheetError, SheetMessage, WithGarage } from './sheet-parts';

/**
 * «Sé la fecha exacta» (`/last-done?vehicleId=&task=`): the day a task was
 * last done and, if known, the odometer then. It is remembered on the
 * Reminder, not stored as a Service; with the receipt at hand, the full
 * Service is one tap away.
 */
export function LastDoneSheet({ vehicleId, taskCode }: { vehicleId?: string; taskCode?: string }) {
  const { t } = useTranslation();
  return (
    <WithGarage testID="last-done">
      {({ vehicles, tasks }) => {
        const vehicle = vehicles.find((v) => v.id === vehicleId);
        if (!vehicle || !taskCode) {
          return (
            <SheetMessage testID="last-done-gone">
              <Text tone="muted">{t('reminders.detail.gone')}</Text>
            </SheetMessage>
          );
        }
        return <LastDoneBody vehicle={vehicle} taskCode={taskCode} tasks={tasks} />;
      }}
    </WithGarage>
  );
}

function LastDoneBody({ vehicle, taskCode, tasks }: { vehicle: VehicleView; taskCode: string; tasks: MaintenanceTask[] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const label = useTaskLabel(tasks, useProfile().data?.knowledgeLevel);
  const [start] = useState(() => isoDate());
  const [day, setDay] = useState(start);
  const [reading, setReading] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const remember = useGarageMutation(() => rememberTasks(vehicle.id, [{ taskCode, rememberedOn: day, reading, unknown: false }]));
  const { leave } = useUnsavedGuard(reading !== null || day !== start, {
    title: t('reminders.lastDone.discard.title'),
    message: t('reminders.lastDone.discard.body'),
    confirmLabel: t('reminders.lastDone.discard.confirm'),
    cancelLabel: t('reminders.lastDone.discard.cancel'),
  });
  const save = async () => {
    setError(null);
    try {
      await remember.mutateAsync(undefined);
      notify.success(t('reminders.lastDone.saved'));
      leave();
    } catch (e) {
      setError(errorMessage(e, t));
    }
  };
  return (
    <FormLayout
      testID="last-done-sheet"
      divider={false}
      footer={
        <>
          {error ? <SheetError testID="last-done-error" message={error} /> : null}
          <Button testID="last-done-save-date" block size="lg" label={t('reminders.lastDone.saveDate')} loading={remember.isPending} onPress={() => void save()} />
          <Button testID="last-done-invoice" variant="ghost" size="lg" block label={t('reminders.lastDone.invoice')} onPress={() => router.replace({ pathname: '/record-service', params: { vehicleId: vehicle.id, tasks: taskCode } })} />
        </>
      }
    >
      <SheetHeader testID="last-done" title={t('reminders.detail.askTitle')} subtitle={`${label(taskCode)} · ${vehicle.model}`} onClose={() => router.back()} />
      <DateField testID="last-done-date" label={t('reminders.lastDone.date')} value={dayToDate(day)} maximumDate={new Date()} onChange={(date) => setDay(isoDate(date))} />
      <MileageField testID="last-done-reading" label={t('reminders.lastDone.reading')} optional measure={vehicle.measure} value={reading} onChange={setReading} />
    </FormLayout>
  );
}
