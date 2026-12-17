import { useLocalSearchParams } from 'expo-router';

import { ManualReminderSheet } from '@/reminders/manual-reminder-form';

/** «Nuevo aviso», a sheet over the tabs. `vehicleId`, else the active car; `reminderId` to edit one. */
export default function NewReminderRoute() {
  const { vehicleId, reminderId } = useLocalSearchParams<{ vehicleId?: string; reminderId?: string }>();
  return <ManualReminderSheet vehicleId={vehicleId} reminderId={reminderId} />;
}
