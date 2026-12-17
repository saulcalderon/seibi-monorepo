import { useLocalSearchParams } from 'expo-router';

import { MileageSheet } from '@/mileage/mileage-form';

export default function UpdateMileageRoute() {
  const { vehicleId } = useLocalSearchParams<{ vehicleId?: string }>();
  return <MileageSheet vehicleId={vehicleId} />;
}
