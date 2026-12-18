import { useLocalSearchParams } from 'expo-router';

import { CompleteRecordSheet } from '@/reminders/complete-record-sheet';

/** «Completa tu ficha» (`vehicleId`, else the active car), a tall sheet over the tabs. */
export default function CompleteRecordRoute() {
  const { vehicleId } = useLocalSearchParams<{ vehicleId?: string }>();
  return <CompleteRecordSheet vehicleId={vehicleId} />;
}
