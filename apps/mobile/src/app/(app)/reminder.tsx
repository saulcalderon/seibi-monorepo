import { useLocalSearchParams } from 'expo-router';

import { ReminderScreen } from '@/reminders/reminder-screen';

/** A Reminder's page over the tabs: `task` for a Maintenance task of `vehicleId`, `manual` for a hand-written one. */
export default function ReminderRoute() {
  const { vehicleId, task, manual } = useLocalSearchParams<{ vehicleId?: string; task?: string; manual?: string }>();
  return <ReminderScreen vehicleId={vehicleId} taskCode={task} manualId={manual} />;
}
