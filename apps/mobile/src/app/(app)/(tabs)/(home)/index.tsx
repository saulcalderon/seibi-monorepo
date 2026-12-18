import { useRouter } from 'expo-router';

import { useGarage } from '@/data/garage/use-garage';
import { useActiveVehicle } from '@/data/preferences/store';
import { useProfile } from '@/data/profile/queries';
import { HomeScreen } from '@/home/home-screen';

/** Inicio: the active Vehicle, which is the one picked last on this phone (`useActiveVehicle`), else the first. */
export default function HomeRoute() {
  const router = useRouter();
  const garage = useGarage();
  const profile = useProfile();
  const { active } = useActiveVehicle(garage.vehicles);
  const params = (vehicleId: string) => ({ params: { vehicleId } });
  return (
    <HomeScreen
      // With saved data on screen a failed refresh is a line at the top, not an empty screen.
      state={garage.isLoading ? 'loading' : garage.isError && garage.vehicles.length === 0 ? 'error' : 'ready'}
      stale={garage.isError}
      name={profile.data?.displayName ?? null}
      vehicles={garage.vehicles}
      active={active}
      tasks={garage.tasks}
      knowledgeLevel={profile.data?.knowledgeLevel}
      refreshing={garage.isFetching}
      onSwitch={() => router.push('/switch-vehicle')}
      onOpenService={(serviceId) => router.push({ pathname: '/service', params: { serviceId } })}
      onUpdateMileage={(id) => router.push({ pathname: '/update-mileage', ...params(id) })}
      onRecordService={(id) => router.push({ pathname: '/record-service', ...params(id) })}
      onSeeAll={() => router.navigate('/reminders')}
      onAddVehicle={() => router.push('/vehicle/new')}
      onRetry={garage.refetch}
    />
  );
}
