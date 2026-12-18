import { useLocalSearchParams } from 'expo-router';

import { CorrectReadingSheet } from '@/mileage/mileage-form';

export default function CorrectReadingRoute() {
  const { readingId, vehicleId } = useLocalSearchParams<{ readingId?: string; vehicleId?: string }>();
  return <CorrectReadingSheet readingId={readingId} vehicleId={vehicleId} />;
}
