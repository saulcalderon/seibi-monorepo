import { useLocalSearchParams } from 'expo-router';

import { ServiceForm } from '@/service/service-form';

/**
 * «Registrar servicio», a modal over the tabs. Params: `vehicleId`, else the
 * active Vehicle; `serviceId` to edit one; `tasks`, Maintenance task codes
 * comma-separated, to start with; `appointmentId`, the Appointment it
 * completes, which fills in its tasks, day and Shop.
 */
export default function RecordServiceRoute() {
  const { vehicleId, serviceId, tasks, appointmentId } = useLocalSearchParams<{ vehicleId?: string; serviceId?: string; tasks?: string; appointmentId?: string }>();
  return <ServiceForm vehicleId={vehicleId} serviceId={serviceId} taskCodes={tasks ? tasks.split(',').filter(Boolean) : undefined} appointmentId={appointmentId} />;
}
