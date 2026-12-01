import { useLocalSearchParams } from 'expo-router';

import { detailFocus } from '@/vehicle-detail/detail-logic';
import { detailTab, VehicleDetail } from '@/vehicle-detail/vehicle-detail';

/**
 * Detalle del Vehículo (S6, SEI-61). It opens inside whichever tab it was
 * opened from, and a link opens it in Mi flota — `seibi-dev://vehicle/<id>`
 * — with `?tab=` for Mantenimiento (default), historial, uso or datos, and
 * `?focus=overdue|soon` (Inicio's «N por atender») to scroll Mantenimiento
 * to that group; any other `focus` is ignored.
 */
export default function VehicleScreen() {
  const { id, tab, focus } = useLocalSearchParams<{ id: string; tab?: string; focus?: string }>();
  return <VehicleDetail vehicleId={id} tab={detailTab(tab)} focus={detailFocus(focus)} />;
}
