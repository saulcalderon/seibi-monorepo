import { useLocalSearchParams } from 'expo-router';

import { ServiceSheet } from '@/service/service-sheet';

export default function ServiceRoute() {
  const { serviceId } = useLocalSearchParams<{ serviceId?: string }>();
  return <ServiceSheet serviceId={serviceId} />;
}
