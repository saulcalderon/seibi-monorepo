import { useLocalSearchParams } from 'expo-router';

import { AppointmentSheet } from '@/appointments/appointment-form';

/**
 * «Agendar cita», a sheet over the tabs. `vehicleId`, else the active car;
 * `tasks`, what it is for, as comma-separated codes; `appointmentId` to
 * change or cancel one.
 */
export default function ScheduleAppointmentRoute() {
  const { vehicleId, tasks, appointmentId } = useLocalSearchParams<{ vehicleId?: string; tasks?: string; appointmentId?: string }>();
  return <AppointmentSheet vehicleId={vehicleId} appointmentId={appointmentId} taskCodes={tasks ? tasks.split(',').filter(Boolean) : undefined} />;
}
