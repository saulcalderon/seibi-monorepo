import { useLocalSearchParams } from 'expo-router';

import { SnoozeSheet } from '@/reminders/snooze-sheet';

export default function SnoozeRoute() {
  const { vehicleId, tasks } = useLocalSearchParams<{ vehicleId?: string; tasks?: string }>();
  return <SnoozeSheet vehicleId={vehicleId} taskCodes={tasks?.split(',').filter(Boolean) ?? []} />;
}
