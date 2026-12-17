import { useLocalSearchParams } from 'expo-router';

import { detailTab } from '@/vehicle-detail/detail-logic';
import { VehicleDetail } from '@/vehicle-detail/vehicle-detail';

/**
 * One car: Historial · Plan · Ficha. It opens inside whichever tab it was
 * opened from, and a link opens it in Mi flota (`seibi-dev://vehicle/<id>`),
 * with `?tab=` for `historial` (default), `plan` or `ficha`.
 */
export default function VehicleScreen() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  return <VehicleDetail vehicleId={id} tab={detailTab(tab)} />;
}
