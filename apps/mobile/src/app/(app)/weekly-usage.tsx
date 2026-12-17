import { useLocalSearchParams } from 'expo-router';

import { WeeklyUsageSheet } from '@/vehicle/weekly-usage-sheet';

export default function WeeklyUsageRoute() {
  const { vehicleId } = useLocalSearchParams<{ vehicleId?: string }>();
  return <WeeklyUsageSheet vehicleId={vehicleId} />;
}
